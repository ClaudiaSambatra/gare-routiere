// Génère des données de démonstration réalistes pour I-Dia :
// une semaine d'activité dans les gares (départs, billets, voyageurs, colis, caisses),
// plus les départs du jour en cours. Les règles de gestion sont respectées
// (une place par billet, un départ actif par véhicule, capacité des quais, écarts justifiés…).
//
// Utilisation :  npm run db:demo        (efface puis recrée toutes les données de gare_db)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { pool } = require('../src/config/db');
const { signer } = require('../src/utils/qr');
const flotte = require('../../plateforme-simulee/src/donnees');

const JOURS = 7;                 // aujourd'hui + 6 jours d'historique
const MAINTENANT = new Date();

// --- Hasard reproductible -------------------------------------------------
let graine = 20261123;
function hasard() {
  graine = (graine + 0x6D2B79F5) | 0;
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (min, max) => min + Math.floor(hasard() * (max - min + 1));
const unParmi = (liste) => liste[Math.floor(hasard() * liste.length)];
const proba = (p) => hasard() < p;

// --- Dates en heure locale (colonnes TIMESTAMP sans fuseau) ----------------
const pad = (n) => String(n).padStart(2, '0');
const sql = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const jourCompact = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const plusMinutes = (d, m) => new Date(d.getTime() + m * 60000);
const min = (a, b) => (a < b ? a : b);
function jourA(decalage, heure, minute) {
  const d = new Date(MAINTENANT);
  d.setDate(d.getDate() + decalage);
  d.setHours(heure, minute, 0, 0);
  return d;
}

// --- Référentiels ---------------------------------------------------------
const GARES = [
  { code: 'ANK', nom: 'Gare routière d\'Ankazondrano', adresse: 'Ankazondrano, Fianarantsoa', lat: -21.4405, lng: 47.0855 },
  { code: 'DEMO', nom: 'Gare de démonstration (à renommer)', adresse: 'À préciser', lat: null, lng: null },
];
// Quais par gare, avec les destinations qu'ils desservent
const QUAIS = [
  { gare: 1, code: 'Q01', libelle: 'Axe RN7 Nord (Antananarivo, Antsirabe, Ambositra)', capacite: 3, dest: ['Antananarivo', 'Antsirabe', 'Ambositra'] },
  { gare: 1, code: 'Q02', libelle: 'Axe RN7 Sud (Ambalavao, Ihosy, Toliara)', capacite: 3, dest: ['Ambalavao', 'Ihosy', 'Toliara'] },
  { gare: 1, code: 'Q03', libelle: 'Axe RN25 Est (Manakara)', capacite: 2, dest: ['Manakara'] },
  { gare: 1, code: 'Q04', libelle: 'Quai de réserve', capacite: 1, dest: [], inactif: true },
  { gare: 2, code: 'Q01', libelle: 'Axe Est (Mananjary, Ranomafana, Manakara)', capacite: 3, dest: ['Mananjary', 'Ranomafana', 'Manakara'] },
  { gare: 2, code: 'Q02', libelle: 'Axe Sud (Ambalavao)', capacite: 2, dest: ['Ambalavao'] },
];
// Tarifs par ligne du Service Flotte : prix d'une place et prix du colis au kg (en ariary)
const TARIFS = {
  'lig-001': [45000, 1500], 'lig-002': [8000, 500], 'lig-003': [60000, 2000], 'lig-004': [25000, 1000],
  'lig-005': [35000, 1200], 'lig-006': [15000, 800], 'lig-007': [30000, 1200], 'lig-008': [30000, 1200],
  'lig-009': [7000, 500], 'lig-010': [8000, 500],
};
// Durée du trajet en heures (pour l'arrivée des colis)
const DUREES = {
  Antananarivo: 9, Antsirabe: 6, Ambositra: 3.5, Ambalavao: 1.5, Ihosy: 4, Toliara: 12,
  Manakara: 6, Mananjary: 5, Ranomafana: 1.5,
};
// Gare de rattachement des coopératives et guichetier de chacune (identifiants de la plateforme)
const GARE_DE_COOP = { 'coop-001': 1, 'coop-002': 1, 'coop-003': 2, 'coop-004': 2 };
const GUICHETIER_DE_COOP = { 'coop-001': 'usr-003', 'coop-002': 'usr-004', 'coop-003': 'usr-005', 'coop-004': 'usr-011' };
const AGENT_DE_GARE = { 1: 'usr-006', 2: 'usr-007' };

const NOMS = ['Rakoto', 'Rabe', 'Randria', 'Rasoa', 'Ravelo', 'Razafy', 'Andrianina', 'Rakotomalala', 'Ramanantsoa',
  'Rajaonarison', 'Raharimanana', 'Rasolofo', 'Ratsimba', 'Rakotondrabe', 'Andriamanjato', 'Razanakolona',
  'Ranaivoson', 'Rabemananjara', 'Rasoanaivo', 'Andriambololona'];
const PRENOMS = ['Hery', 'Fara', 'Tiana', 'Mialy', 'Nirina', 'Lova', 'Haja', 'Solo', 'Fanja', 'Voahirana', 'Tojo',
  'Mamy', 'Faly', 'Sitraka', 'Ony', 'Rivo', 'Andry', 'Noro', 'Hanta', 'Zo', 'Miora', 'Fitia', 'Aina', 'Toky'];
const DESCRIPTIONS = ['Carton de vêtements', 'Sac de riz', 'Pièces de rechange', 'Documents administratifs',
  'Colis alimentaire', 'Matériel informatique', 'Médicaments', 'Artisanat (soie)', 'Sac de café', 'Ustensiles de cuisine'];
const MOTIFS_ECART = ['Erreur de rendu de monnaie', 'Billet de 2 000 Ar abîmé refusé', 'Pièces manquantes au comptage',
  'Remboursement noté en retard', 'Erreur de saisie du fond de caisse'];

const telephone = () => `${unParmi(['034', '033', '032', '038'])}${entre(1000000, 9999999)}`;
const personne = () => ({ nom: unParmi(NOMS), prenom: unParmi(PRENOMS) });
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codeSuivi = () => `CL${Array.from({ length: 8 }, () => unParmi(ALPHABET.split(''))).join('')}`;

async function main() {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query(`TRUNCATE operation_caisse, suivi_colis, colis, billet, session_caisse, voyageur, depart,
                    tarif_trajet, quai, gare RESTART IDENTITY CASCADE`);

    // Gares, quais, tarifs
    for (const g of GARES) {
      await db.query(
        `INSERT INTO gare (code_gare, nom, adresse, latitude, longitude, municipality_id) VALUES ($1,$2,$3,$4,$5,'mun-fianar')`,
        [g.code, g.nom, g.adresse, g.lat, g.lng],
      );
    }
    const quais = [];
    for (const q of QUAIS) {
      const { rows: [r] } = await db.query(
        `INSERT INTO quai (id_gare, code_quai, libelle, capacite, statut_quai, municipality_id)
         VALUES ($1,$2,$3,$4,$5,'mun-fianar') RETURNING id_quai`,
        [q.gare, q.code, q.libelle, q.capacite, q.inactif ? 'inactif' : 'actif'],
      );
      quais.push({ ...q, id: r.id_quai, actifs: 0 });
    }
    const tarifs = {};
    for (const l of flotte.LIGNES) {
      const [place, kg] = TARIFS[l.id];
      const { rows: [r] } = await db.query(
        `INSERT INTO tarif_trajet (id_cooperative, id_ligne, destination, prix_place, prix_colis_kg, date_effet)
         VALUES ($1,$2,$3,$4,$5, CURRENT_DATE - 30) RETURNING *`,
        [l.id_cooperative, l.id, l.stops[1].nom, place, kg],
      );
      tarifs[l.id] = r;
    }

    // Véhicules autorisés : affectation validée et stationnement payé (RG02, RG03)
    const vehicules = flotte.AFFECTATIONS.filter((a) => a.status_coop === 'valide' && flotte.STATIONNEMENT[a.immatriculation].a_jour);

    const compteurBillets = {};
    const sessions = {};         // clé `${jour}|${userId}` → session
    const totaux = { departs: 0, billets: 0, colis: 0, sessions: 0 };

    async function session(jour, idCoop) {
      const user = GUICHETIER_DE_COOP[idCoop];
      const cle = `${jour}|${user}`;
      if (!sessions[cle]) {
        const ouverture = jourA(jour, 5, entre(30, 55));
        const fond = unParmi([0, 10000, 20000, 50000]);
        const { rows: [s] } = await db.query(
          `INSERT INTO session_caisse (user_id, id_gare, id_cooperative, date_ouverture, fond_initial)
           VALUES ($1,$2,$3,$4,$5) RETURNING id_session`,
          [user, GARE_DE_COOP[idCoop], idCoop, sql(ouverture), fond],
        );
        sessions[cle] = { id: s.id_session, jour, fond, total: 0 };
        totaux.sessions += 1;
      }
      return sessions[cle];
    }

    async function operation(s, type, sens, montant, date, ref, idBillet, idColis) {
      await db.query(
        `INSERT INTO operation_caisse (id_session, type_operation, sens, montant, id_billet, id_colis, reference, date_operation)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [s.id, type, sens, montant, idBillet || null, idColis || null, ref.slice(0, 50), sql(date)],
      );
      s.total += sens === 'entree' ? montant : -montant;
    }

    // Clôture des caisses d'un jour passé (RG14) ; celles du jour restent ouvertes.
    // Elle a lieu chaque soir, avant l'ouverture du lendemain (RG13 : une seule session ouverte).
    async function cloturerJour(jourCible) {
    for (const s of Object.values(sessions)) {
      if (s.jour !== jourCible) continue;
      const theorique = s.fond + s.total;
      const ecart = proba(0.15) ? unParmi([-5000, -2000, -1000, -500, 500, 1000]) : 0;
      await db.query(
        `UPDATE session_caisse SET statut_session = 'cloturee', date_cloture = $2, montant_theorique = $3,
                montant_declare = $4, ecart = $5, justification = $6 WHERE id_session = $1`,
        [s.id, sql(jourA(s.jour, 18, entre(15, 50))), theorique, theorique + ecart, ecart, ecart ? unParmi(MOTIFS_ECART) : null],
      );
    }
    }


    for (let jour = -(JOURS - 1); jour <= 0; jour += 1) {
      // Chaque véhicule fait au plus un départ par jour, entre 6 h et 17 h
      const duJour = vehicules
        .filter(() => proba(jour === 0 ? 0.95 : 0.8))
        .map((a) => ({ a, heure: jourA(jour, entre(6, 17), unParmi([0, 15, 30, 45])) }))
        .sort((x, y) => x.heure - y.heure);

      for (const { a, heure } of duJour) {
        const idGare = GARE_DE_COOP[a.id_cooperative];
        const tarif = tarifs[a.id_ligne];
        const destination = tarif.destination;
        const quai = quais.find((q) => q.gare === idGare && !q.inactif && q.dest.includes(destination))
          || quais.find((q) => q.gare === idGare && !q.inactif);

        // État du départ selon l'heure
        let statut = 'parti';
        if (jour === 0) {
          const ecart = (heure - MAINTENANT) / 60000;
          if (ecart < -20) statut = 'parti';
          else if (quai.actifs >= quai.capacite) continue;          // RG05 : quai complet
          else statut = ecart < 60 ? 'en_chargement' : 'programme';
        }
        if (statut !== 'parti') quai.actifs += 1;

        const reelle = statut === 'parti' ? plusMinutes(heure, entre(0, 25)) : null;
        const { rows: [dep] } = await db.query(
          `INSERT INTO depart (id_affectation, immatriculation, id_cooperative, id_ligne, id_gare, id_quai, id_tarif,
                               destination, date_heure_prevue, date_heure_reelle, nb_places, statut_depart, municipality_id, cree_le)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'mun-fianar',$13) RETURNING id_depart`,
          [a.id_affectation, a.immatriculation, a.id_cooperative, a.id_ligne, idGare, quai.id, tarif.id_tarif,
            destination, sql(heure), reelle && sql(reelle), a.nb_places, statut, sql(plusMinutes(heure, -24 * 60))],
        );
        totaux.departs += 1;

        // Billets : remplissage selon l'état du départ
        const taux = statut === 'parti' ? 0.7 + hasard() * 0.3 : statut === 'en_chargement' ? 0.3 + hasard() * 0.5 : hasard() * 0.3;
        const nbBillets = Math.min(a.nb_places, Math.round(a.nb_places * taux));
        const places = Array.from({ length: a.nb_places }, (_, i) => i + 1).sort(() => hasard() - 0.5).slice(0, nbBillets);
        let vendus = 0;
        for (const numPlace of places) {
          const enLigne = proba(0.15);
          const emission = min(plusMinutes(heure, -entre(5, enLigne ? 36 * 60 : 180)), MAINTENANT);
          const dateNum = jourCompact(emission);
          compteurBillets[dateNum] = (compteurBillets[dateNum] || 0) + 1;
          const numBillet = `GA-${dateNum}-${String(compteurBillets[dateNum]).padStart(4, '0')}`;
          const p = personne();
          const estCitoyenDemo = enLigne && proba(0.08);
          const { rows: [v] } = await db.query(
            `INSERT INTO voyageur (nom, prenom, telephone, num_cin, id_citizen) VALUES ($1,$2,$3,$4,$5) RETURNING id_voyageur`,
            estCitoyenDemo ? ['Razafindrabe', 'Lova', '0349876543', null, 'cit-001']
              : [p.nom, p.prenom, telephone(), proba(0.4) ? String(entre(101000000000, 599999999999)) : null, null],
          );
          const statutBillet = statut === 'parti' ? (proba(0.95) ? 'embarque' : 'paye') : 'paye';
          const annule = statut !== 'parti' && proba(0.04);
          const s = enLigne ? null : await session(jour, a.id_cooperative);
          const { rows: [b] } = await db.query(
            `INSERT INTO billet (num_billet, id_depart, id_voyageur, id_session, num_place, prix, mode_paiement,
                                 reference_paiement, canal, statut_billet, qr_code, date_emission)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id_billet`,
            [numBillet, dep.id_depart, v.id_voyageur, s?.id || null, numPlace, tarif.prix_place,
              enLigne ? 'mobile_money' : 'especes', enLigne ? `PAY-${entre(100000000, 999999999).toString(16).toUpperCase()}` : null,
              enLigne ? 'en_ligne' : 'guichet', annule ? 'annule' : statutBillet, signer(numBillet), sql(emission)],
          );
          totaux.billets += 1;
          if (!annule) vendus += 1;
          if (s) {
            await operation(s, 'vente_billet', 'entree', tarif.prix_place, emission, numBillet, b.id_billet);
            if (annule) {
              await operation(s, 'annulation', 'sortie', tarif.prix_place, min(plusMinutes(emission, entre(10, 90)), MAINTENANT),
                `${numBillet} : Désistement`, b.id_billet);
            }
          }
        }
        if (statut !== 'parti') {
          const nouveau = vendus >= a.nb_places ? 'complet' : vendus > 0 ? 'en_chargement' : 'programme';
          await db.query('UPDATE depart SET statut_depart = $1 WHERE id_depart = $2', [nouveau, dep.id_depart]);
        }

        // Colis chargés sur ce départ
        const nbColis = entre(0, 3);
        for (let i = 0; i < nbColis; i += 1) {
          const exp = personne();
          const dst = personne();
          const poids = Math.round((0.5 + hasard() * 24) * 10) / 10;
          const depot = min(plusMinutes(heure, -entre(30, 240)), MAINTENANT);
          const s = await session(jour, a.id_cooperative);
          const etapes = [['enregistre', depot, 'Dépôt au guichet']];
          if (statut === 'parti' || proba(0.6)) etapes.push(['charge', min(plusMinutes(heure, -entre(5, 25)), MAINTENANT), `Chargé sur ${a.immatriculation}`]);
          if (statut === 'parti') {
            etapes.push(['en_route', reelle, `Départ du véhicule ${a.immatriculation}`]);
            const arrivee = plusMinutes(reelle, DUREES[destination] * 60 + entre(0, 60));
            if (arrivee < MAINTENANT) etapes.push(['arrive', arrivee, `Arrivé à ${destination}`]);
            const remise = plusMinutes(arrivee, entre(30, 24 * 60));
            if (arrivee < MAINTENANT && remise < MAINTENANT && proba(0.85)) etapes.push(['livre', remise, 'Remis au destinataire sur présentation du code']);
          }
          const final = etapes[etapes.length - 1][0];
          const prix = Math.round(poids * tarif.prix_colis_kg);
          const code = codeSuivi();
          const { rows: [c] } = await db.query(
            `INSERT INTO colis (code_suivi, id_gare, id_cooperative, id_tarif, id_depart, id_session, expediteur_nom, expediteur_tel,
                                destinataire_nom, destinataire_tel, destinataire_email, destination, description, poids_kg,
                                valeur_declaree, prix, statut_colis, date_depot)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id_colis`,
            [code, idGare, a.id_cooperative, tarif.id_tarif, final === 'enregistre' ? null : dep.id_depart, s.id,
              `${exp.nom} ${exp.prenom}`, telephone(), `${dst.nom} ${dst.prenom}`, telephone(),
              proba(0.3) ? `${dst.prenom.toLowerCase()}.${dst.nom.toLowerCase()}@exemple.mg` : null,
              destination, unParmi(DESCRIPTIONS), poids, proba(0.4) ? entre(2, 50) * 10000 : null, prix, final, sql(depot)],
          );
          for (const [st, date, commentaire] of etapes) {
            await db.query(
              'INSERT INTO suivi_colis (id_colis, statut, date_statut, commentaire, user_id) VALUES ($1,$2,$3,$4,$5)',
              [c.id_colis, st, sql(date), commentaire, st === 'en_route' ? AGENT_DE_GARE[idGare] : GUICHETIER_DE_COOP[a.id_cooperative]],
            );
          }
          await operation(s, 'colis', 'entree', prix, depot, code, null, c.id_colis);
          totaux.colis += 1;
        }
      }
      if (jour < 0) await cloturerJour(jour);
    }

    await db.query('COMMIT');
    console.log(`Données de démonstration créées : ${GARES.length} gares, ${quais.length} quais, ${Object.keys(tarifs).length} tarifs,`);
    console.log(`${totaux.departs} départs, ${totaux.billets} billets, ${totaux.colis} colis, ${totaux.sessions} sessions de caisse sur ${JOURS} jours.`);
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
    await pool.end();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
