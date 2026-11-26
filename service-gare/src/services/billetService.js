const QRCode = require('qrcode');
const { pool, transaction } = require('../config/db');
const billets = require('../repositories/billetRepository');
const departs = require('../repositories/departRepository');
const caisse = require('../repositories/caisseRepository');
const paiement = require('../clients/servicePaiement');
const { diffuser, notifierCitoyen } = require('../sockets');
const { signer, verifier } = require('../utils/qr');
const { ErreurMetier } = require('../utils/erreurs');
const { verifierGare } = require('../utils/perimetre');

const STATUTS_VENTE = ['programme', 'en_chargement'];
const DELAI_RESERVATION_MIN = Number(process.env.DELAI_RESERVATION_MIN || 15);

function validerVoyageur(v) {
  if (!v?.nom?.trim()) throw new ErreurMetier('Le nom du voyageur est obligatoire');
  if (!/^[0-9 +]{9,15}$/.test(v.telephone || '')) throw new ErreurMetier('Numéro de téléphone invalide');
}

function validerPlace(numPlace, depart) {
  const n = Number(numPlace);
  if (!Number.isInteger(n) || n < 1 || n > depart.nb_places) {
    throw new ErreurMetier(`La place doit être comprise entre 1 et ${depart.nb_places}`);
  }
  return n;
}

async function avecQr(billet) {
  if (!billet?.qr_code) return billet;
  return { ...billet, qr_image: await QRCode.toDataURL(billet.qr_code, { margin: 1, width: 220 }) };
}

function diffuserPlaces(municipalityId, etat) {
  diffuser(municipalityId, 'depart:places', {
    id_depart: etat.id_depart, places_libres: etat.places_libres, statut_depart: etat.statut_depart,
  });
}

// Insère le billet ; l'index unique ux_place_occupee garantit RG07 même en cas de ventes simultanées.
async function insererBillet(db, valeurs) {
  try {
    const { rows: [b] } = await db.query(
      `INSERT INTO billet (num_billet, id_depart, id_voyageur, id_session, num_place, prix,
                           mode_paiement, reference_paiement, canal, statut_billet, qr_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`, valeurs,
    );
    return b;
  } catch (err) {
    if (err.code === '23505') throw new ErreurMetier('Cette place est déjà vendue', 409); // RG07
    throw err;
  }
}

// Vente d'un billet au guichet (RG07 à RG12)
async function vendreAuGuichet(d, u) {
  validerVoyageur(d.voyageur);
  const resultat = await transaction(async (db) => {
    // Le départ est verrouillé : deux guichetiers ne vendent pas la dernière place en même temps
    const depart = await departs.verrouiller(d.idDepart, db);
    if (!depart) throw new ErreurMetier('Départ introuvable', 404);
    if (!STATUTS_VENTE.includes(depart.statut_depart)) {
      throw new ErreurMetier(`Vente impossible : départ ${depart.statut_depart}`); // RG11, RG08
    }
    verifierGare(u, depart.id_gare, 'Ce départ');
    if (u.cooperativeId && depart.id_cooperative !== u.cooperativeId) {
      throw new ErreurMetier('Ce départ appartient à une autre coopérative', 403);
    }
    const session = await caisse.sessionOuverte(u.userId, db);
    if (!session) throw new ErreurMetier('Ouvrez d\'abord votre session de caisse'); // RG12
    const numPlace = validerPlace(d.numPlace, depart);

    const voyageur = await billets.creerVoyageur(d.voyageur, db);
    const numBillet = await billets.prochainNumero(db);
    const b = await insererBillet(db, [
      numBillet, depart.id_depart, voyageur.id_voyageur, session.id_session, numPlace,
      depart.prix_place, 'especes', null, 'guichet', 'paye', signer(numBillet), // RG09 : prix copié
    ]);
    await caisse.ajouterOperation({
      idSession: session.id_session, type: 'vente_billet', sens: 'entree',
      montant: b.prix, idBillet: b.id_billet, reference: b.num_billet,
    }, db);

    // RG08 : le départ passe à « complet » quand toutes les places sont vendues
    const etat = await departs.recalculerStatut(depart.id_depart, db);
    return { idBillet: b.id_billet, etat: { id_depart: depart.id_depart, ...etat } };
  });

  diffuserPlaces(u.municipalityId, resultat.etat);
  const billet = await billets.trouver(resultat.idBillet);
  return avecQr({ ...billet, places_libres: resultat.etat.places_libres, statut_depart: resultat.etat.statut_depart });
}

// Réservation en ligne avec paiement mobile money (US08, RG10)
async function reserverEnLigne(d, u) {
  if (!u.citizenId) throw new ErreurMetier('Un compte citoyen est nécessaire pour réserver en ligne', 403);
  validerVoyageur(d.voyageur);
  const resultat = await transaction(async (db) => {
    const depart = await departs.verrouiller(d.idDepart, db);
    if (!depart) throw new ErreurMetier('Départ introuvable', 404);
    if (!STATUTS_VENTE.includes(depart.statut_depart)) {
      throw new ErreurMetier(`Réservation impossible : départ ${depart.statut_depart}`);
    }
    const numPlace = validerPlace(d.numPlace, depart);
    const voyageur = await billets.creerVoyageur({ ...d.voyageur, idCitizen: u.citizenId }, db);
    const numBillet = await billets.prochainNumero(db);
    const b = await insererBillet(db, [
      numBillet, depart.id_depart, voyageur.id_voyageur, null, numPlace,
      depart.prix_place, 'mobile_money', null, 'en_ligne', 'reserve', null,
    ]);
    const etat = await departs.recalculerStatut(depart.id_depart, db);
    return { billet: b, etat: { id_depart: depart.id_depart, ...etat } };
  });
  diffuserPlaces(u.municipalityId, resultat.etat);

  // La place est bloquée ; le paiement est demandé au Service Paiement.
  let demande;
  try {
    demande = await paiement.demanderPaiement({
      montant: resultat.billet.prix,
      telephone: d.voyageur.telephone,
      operateur: d.operateur,
      referenceExterne: resultat.billet.num_billet,
    });
  } catch (err) {
    await libererReservation(resultat.billet.id_billet, u.municipalityId);
    throw new ErreurMetier('Le Service Paiement est indisponible, réessayez plus tard', 502);
  }
  await pool.query('UPDATE billet SET reference_paiement = $1 WHERE id_billet = $2',
    [demande.reference, resultat.billet.id_billet]);

  return {
    ...(await billets.trouver(resultat.billet.id_billet)),
    paiement: demande,
    expire_dans_minutes: DELAI_RESERVATION_MIN,
  };
}

async function libererReservation(idBillet, municipalityId) {
  const etat = await transaction(async (db) => {
    const { rows: [b] } = await db.query(
      `UPDATE billet SET statut_billet = 'annule' WHERE id_billet = $1 AND statut_billet = 'reserve' RETURNING id_depart`,
      [idBillet],
    );
    if (!b) return null;
    return { id_depart: b.id_depart, ...(await departs.recalculerStatut(b.id_depart, db)) };
  });
  if (etat) diffuserPlaces(municipalityId, etat);
  return etat;
}

// Événement new_paiement du Service Paiement : confirmation ou refus de la réservation
async function traiterPaiement(p) {
  const billet = await billets.trouverParReferencePaiement(p.reference);
  if (!billet || billet.statut_billet !== 'reserve') return;
  const { rows: [{ municipality_id: municipalityId }] } = await pool.query(
    'SELECT municipality_id FROM depart WHERE id_depart = $1', [billet.id_depart],
  );
  if (p.statut === 'reussi') {
    await pool.query(
      `UPDATE billet SET statut_billet = 'paye', qr_code = $1 WHERE id_billet = $2 AND statut_billet = 'reserve'`,
      [signer(billet.num_billet), billet.id_billet],
    );
    notifierCitoyen(billet.id_citizen, 'billet:paye', await avecQr(await billets.trouver(billet.id_billet)));
  } else {
    await libererReservation(billet.id_billet, municipalityId);
    notifierCitoyen(billet.id_citizen, 'billet:refuse', { id_billet: billet.id_billet, message: 'Paiement refusé' });
  }
}

// RG10 : une réservation en ligne non payée est annulée après le délai prévu
async function annulerReservationsExpirees() {
  const { rows } = await pool.query(
    `SELECT b.id_billet, d.municipality_id, v.id_citizen FROM billet b
       JOIN depart d ON d.id_depart = b.id_depart
       JOIN voyageur v ON v.id_voyageur = b.id_voyageur
      WHERE b.canal = 'en_ligne' AND b.statut_billet = 'reserve'
        AND b.date_emission < NOW() - make_interval(mins => $1)`,
    [DELAI_RESERVATION_MIN],
  );
  for (const r of rows) {
    await libererReservation(r.id_billet, r.municipality_id);
    notifierCitoyen(r.id_citizen, 'billet:refuse', { id_billet: r.id_billet, message: 'Réservation expirée' });
  }
  return rows.length;
}

// Annulation au guichet (US09, RG11, RG12) : la place est libérée et le remboursement sort de la caisse.
async function annuler(idBillet, motif, u) {
  const resultat = await transaction(async (db) => {
    const { rows: [b] } = await db.query('SELECT * FROM billet WHERE id_billet = $1 FOR UPDATE', [idBillet]);
    if (!b) throw new ErreurMetier('Billet introuvable', 404);
    const depart = await departs.verrouiller(b.id_depart, db);
    if (depart.statut_depart === 'parti') throw new ErreurMetier('Le véhicule est déjà parti : billet non modifiable'); // RG11
    if (b.statut_billet === 'annule') throw new ErreurMetier('Ce billet est déjà annulé');
    if (b.statut_billet === 'embarque') throw new ErreurMetier('Le voyageur est déjà embarqué');
    verifierGare(u, depart.id_gare, 'Ce billet');
    if (u.cooperativeId && depart.id_cooperative !== u.cooperativeId) {
      throw new ErreurMetier('Ce billet appartient à une autre coopérative', 403);
    }
    const session = await caisse.sessionOuverte(u.userId, db);
    if (!session) throw new ErreurMetier('Ouvrez d\'abord votre session de caisse'); // RG12

    await billets.changerStatut(b.id_billet, 'annule', db);
    if (b.statut_billet === 'paye') {
      await caisse.ajouterOperation({
        idSession: session.id_session, type: 'annulation', sens: 'sortie',
        montant: b.prix, idBillet: b.id_billet, reference: motif ? `${b.num_billet} : ${motif}`.slice(0, 50) : b.num_billet,
      }, db);
    }
    const etat = await departs.recalculerStatut(b.id_depart, db);
    return { idBillet: b.id_billet, etat: { id_depart: b.id_depart, ...etat }, rembourse: b.statut_billet === 'paye' ? b.prix : 0 };
  });
  diffuserPlaces(u.municipalityId, resultat.etat);
  return { ...(await billets.trouver(resultat.idBillet)), montant_rembourse: resultat.rembourse };
}

// Contrôle à l'embarquement par QR code (US11)
async function verifierQr(jeton, idDepart, u = {}) {
  const numBillet = verifier(jeton);
  if (!numBillet) throw new ErreurMetier('QR code invalide ou falsifié');
  const b = await billets.trouverParNumero(numBillet);
  if (!b) throw new ErreurMetier('Billet introuvable', 404);
  if (b.statut_billet === 'annule') throw new ErreurMetier(`Billet ${numBillet} annulé`);
  if (b.statut_billet === 'reserve') throw new ErreurMetier(`Billet ${numBillet} non payé`);
  if (b.statut_billet === 'embarque') throw new ErreurMetier(`Billet ${numBillet} déjà utilisé`, 409);
  if (b.statut_depart === 'parti') throw new ErreurMetier('Le véhicule de ce billet est déjà parti');
  if (b.statut_depart === 'annule') throw new ErreurMetier('Le départ de ce billet est annulé');
  if (u.gareId && b.id_gare !== u.gareId) throw new ErreurMetier(`Mauvaise gare : ce billet part de la ${b.nom_gare}`);
  if (idDepart && Number(idDepart) !== b.id_depart) {
    throw new ErreurMetier(`Mauvais véhicule : billet pour ${b.destination}, ${b.immatriculation}, quai ${b.code_quai}`);
  }
  await billets.changerStatut(b.id_billet, 'embarque');
  return { ...b, statut_billet: 'embarque' };
}

module.exports = {
  vendreAuGuichet,
  reserverEnLigne,
  traiterPaiement,
  annulerReservationsExpirees,
  annuler,
  verifierQr,
  trouver: async (id, u) => {
    const b = await billets.trouver(id);
    if (!b) throw new ErreurMetier('Billet introuvable', 404);
    if (u.role === 'voyageur' && b.id_citizen !== u.citizenId) throw new ErreurMetier('Billet introuvable', 404);
    return avecQr(b);
  },
  parDepart: (idDepart) => billets.parDepart(idDepart),
  mesBillets: async (u) => Promise.all((await billets.parCitoyen(u.citizenId)).map(avecQr)),
};
