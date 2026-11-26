const { pool, transaction } = require('../config/db');
const flotte = require('../clients/serviceFlotte');
const departs = require('../repositories/departRepository');
const quais = require('../repositories/quaiRepository');
const tarifs = require('../repositories/tarifRepository');
const colisRepo = require('../repositories/colisRepository');
const { diffuser } = require('../sockets');
const { ErreurMetier } = require('../utils/erreurs');
const { gareDe, exigerGare, verifierGare } = require('../utils/perimetre');
const garesRepo = require('../repositories/gareRepository');

const AFFECTATIONS_AUTORISEES = ['valide'];
const STATUTS_ACTIFS = ['programme', 'en_chargement', 'complet'];

// Planification d'un départ (RG02 à RG06)
async function planifier(d, u) {
  if (!d.idAffectation || !d.idQuai || !d.dateHeurePrevue) {
    throw new ErreurMetier('Affectation, quai et heure de départ sont obligatoires');
  }

  // RG02 : l'affectation doit être validée dans le Service Flotte
  const affectation = await flotte.getAffectation(d.idAffectation, u);
  if (!AFFECTATIONS_AUTORISEES.includes(affectation.status_coop)) {
    throw new ErreurMetier(`Affectation non valide (statut : ${affectation.status_coop})`);
  }
  if (u.role === 'cooperative' && affectation.id_cooperative !== u.cooperativeId) {
    throw new ErreurMetier('Cette affectation n\'appartient pas à votre coopérative', 403);
  }

  // RG03 : le droit de stationnement mensuel doit être à jour
  const stationnement = await flotte.getStatutStationnement(affectation.immatriculation, u);
  if (!stationnement.a_jour) throw new ErreurMetier('Droit de stationnement mensuel non payé');

  // RG09 : le tarif doit être celui de la coopérative et de la ligne de l'affectation
  const tarif = d.idTarif
    ? await tarifs.trouver(d.idTarif)
    : await tarifs.enVigueur(affectation.id_cooperative, affectation.id_ligne);
  if (!tarif || !tarif.actif) throw new ErreurMetier('Aucun tarif en vigueur pour cette ligne');
  if (tarif.id_cooperative !== affectation.id_cooperative || tarif.id_ligne !== affectation.id_ligne) {
    throw new ErreurMetier('Le tarif ne correspond pas à la ligne de l\'affectation');
  }

  const depart = await transaction(async (db) => {
    // Verrou sur le quai : deux planifications simultanées ne dépassent pas sa capacité
    await db.query('SELECT id_quai FROM quai WHERE id_quai = $1 FOR UPDATE', [d.idQuai]);
    // RG05 : quai actif et capacité non dépassée
    const quai = await quais.trouver(d.idQuai, db);
    if (!quai || quai.statut_quai !== 'actif') throw new ErreurMetier('Quai inexistant ou inactif');
    verifierGare(u, quai.id_gare, 'Ce quai');                           // le gestionnaire planifie dans sa gare
    if (quai.statut_gare !== 'active') throw new ErreurMetier('Cette gare est fermée');
    if (quai.occupes >= quai.capacite) throw new ErreurMetier('Quai complet');

    try {
      // RG04 est garanti par l'index unique ux_depart_actif_vehicule
      const cree = await departs.creer({
        idAffectation: affectation.id_affectation,
        immatriculation: affectation.immatriculation,
        idCooperative: affectation.id_cooperative,
        idLigne: affectation.id_ligne,
        idGare: quai.id_gare,
        idQuai: quai.id_quai,
        idTarif: tarif.id_tarif,
        destination: tarif.destination,
        dateHeurePrevue: d.dateHeurePrevue,
        nbPlaces: affectation.nb_places,
        idHistoriqueParking: d.idHistoriqueParking,
        municipalityId: u.municipalityId,
      }, db);
      return departs.trouver(cree.id_depart, db);
    } catch (err) {
      if (err.code === '23505') throw new ErreurMetier('Ce véhicule a déjà un départ actif', 409);
      throw err;
    }
  });

  diffuser(u.municipalityId, 'depart:nouveau', depart);
  return depart;
}

// Entrée d'un véhicule dans la gare (US04) : ouverture de la session de stationnement
async function enregistrerEntree(immatriculation, u) {
  if (!immatriculation) throw new ErreurMetier('Immatriculation obligatoire');
  const idGare = exigerGare(u);
  const gare = idGare ? await garesRepo.trouver(idGare) : null;
  const stationnement = await flotte.getStatutStationnement(immatriculation, u);
  const historique = await flotte.enregistrerEntree(immatriculation, u, gare?.code_gare);
  const depart = await departs.actifParImmatriculation(immatriculation);
  if (depart && !depart.id_historique_parking && (!idGare || depart.id_gare === idGare)) {
    await departs.rattacherParking(depart.id_depart, historique.id);
  }
  return { historique, stationnement, depart: depart ? await departs.trouver(depart.id_depart) : null };
}

// Sortie du véhicule (RG20) : le départ passe à « parti », la session de parking est
// clôturée dans le Service Flotte, les colis chargés partent avec lui et les
// réservations en ligne non payées sont annulées.
async function enregistrerSortie(idDepart, u) {
  const resultat = await transaction(async (db) => {
    const depart = await departs.verrouiller(idDepart, db);
    if (!depart) throw new ErreurMetier('Départ introuvable', 404);
    verifierGare(u, depart.id_gare, 'Ce départ');
    if (!STATUTS_ACTIFS.includes(depart.statut_depart)) {
      throw new ErreurMetier(`Sortie impossible : départ ${depart.statut_depart}`);
    }
    await departs.marquerParti(idDepart, db);
    await db.query(
      `UPDATE billet SET statut_billet = 'annule' WHERE id_depart = $1 AND statut_billet = 'reserve'`, [idDepart],
    );
    const { rows: colisPartis } = await db.query(
      `UPDATE colis SET statut_colis = 'en_route' WHERE id_depart = $1 AND statut_colis = 'charge' RETURNING id_colis`,
      [idDepart],
    );
    for (const c of colisPartis) {
      await colisRepo.historiser(c.id_colis, 'en_route', `Départ du véhicule ${depart.immatriculation}`, u.userId, db);
    }
    return { depart, nbColis: colisPartis.length };
  });

  let avertissement = null;
  if (resultat.depart.id_historique_parking) {
    try {
      await flotte.enregistrerSortie(resultat.depart.id_historique_parking, u);
    } catch (err) {
      // Le départ reste enregistré : la sortie sera régularisée dans le Service Flotte.
      avertissement = 'Sortie non transmise au Service Flotte : à régulariser';
      console.error('[Service Flotte] sortie', err.message);
    }
  }

  const maj = await departs.trouver(idDepart);
  diffuser(u.municipalityId, 'depart:maj', maj);
  return { ...maj, colis_en_route: resultat.nbColis, avertissement };
}

async function annuler(idDepart, u) {
  const depart = await departs.trouver(idDepart);
  if (!depart) throw new ErreurMetier('Départ introuvable', 404);
  verifierGare(u, depart.id_gare, 'Ce départ');
  if (!STATUTS_ACTIFS.includes(depart.statut_depart)) {
    throw new ErreurMetier(`Annulation impossible : départ ${depart.statut_depart}`);
  }
  const { rows: [{ n }] } = await pool.query(
    `SELECT COUNT(*)::int AS n FROM billet WHERE id_depart = $1 AND statut_billet IN ('paye','embarque')`,
    [idDepart],
  );
  if (n > 0) throw new ErreurMetier(`Annulez ou reportez d'abord les ${n} billet(s) payé(s) de ce départ`);
  const { rows: [{ c }] } = await pool.query(
    `SELECT COUNT(*)::int AS c FROM colis WHERE id_depart = $1`, [idDepart],
  );
  if (c > 0) throw new ErreurMetier(`Déchargez d'abord les ${c} colis de ce départ`);

  await transaction(async (db) => {
    await db.query(`UPDATE billet SET statut_billet = 'annule' WHERE id_depart = $1 AND statut_billet = 'reserve'`, [idDepart]);
    await departs.changerStatut(idDepart, 'annule', db);
  });
  const maj = await departs.trouver(idDepart);
  diffuser(u.municipalityId, 'depart:maj', maj);
  return maj;
}

async function plan(idDepart) {
  const depart = await departs.trouver(idDepart);
  if (!depart) throw new ErreurMetier('Départ introuvable', 404);
  const { rows } = await pool.query(
    `SELECT num_place, statut_billet FROM billet WHERE id_depart = $1 AND statut_billet <> 'annule'`, [idDepart],
  );
  return { depart, occupees: rows };
}

// Affectations de la commune, avec l'état du droit de stationnement (écran de planification)
async function affectationsPlanifiables(u) {
  const params = u.role === 'cooperative' ? { id_cooperative: u.cooperativeId } : {};
  const liste = await flotte.getAffectations(u, params);
  return Promise.all(liste.map(async (a) => {
    let stationnementAJour = null;
    try {
      stationnementAJour = (await flotte.getStatutStationnement(a.immatriculation, u)).a_jour;
    } catch { /* indisponible : affiché comme inconnu */ }
    const actif = await departs.actifParImmatriculation(a.immatriculation);
    return { ...a, stationnement_a_jour: stationnementAJour, depart_actif: actif?.id_depart || null };
  }));
}

module.exports = {
  planifier,
  enregistrerEntree,
  enregistrerSortie,
  annuler,
  plan,
  affectationsPlanifiables,
  duJour: (u, q = {}) => departs.duJour(u.municipalityId, gareDe(u, q.gare)),
  rechercher: (u, q) => departs.rechercher({
    municipalityId: u.municipalityId,
    idGare: gareDe(u, q.gare),
    date: q.date,
    statuts: q.statut ? String(q.statut).split(',') : null,
    idCooperative: q.idCooperative || (u.role === 'cooperative' ? u.cooperativeId : null),
    destination: q.destination,
  }),
  trouver: async (id) => {
    const d = await departs.trouver(id);
    if (!d) throw new ErreurMetier('Départ introuvable', 404);
    return d;
  },
  verifierQrParking: (qr, u) => flotte.verifierQrParking(qr, u),
};
