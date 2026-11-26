const { pool } = require('../config/db');

const SELECT_BILLET = `
  SELECT b.*, v.nom, v.prenom, v.telephone, v.num_cin, v.id_citizen,
         d.destination, d.date_heure_prevue, d.immatriculation, d.id_cooperative, d.statut_depart,
         d.id_gare, q.code_quai, g.nom AS nom_gare
    FROM billet b
    JOIN voyageur v ON v.id_voyageur = b.id_voyageur
    JOIN depart d ON d.id_depart = b.id_depart
    JOIN quai q ON q.id_quai = d.id_quai
    JOIN gare g ON g.id_gare = d.id_gare`;

module.exports = {
  trouver: async (idBillet, db = pool) => (await db.query(
    `${SELECT_BILLET} WHERE b.id_billet = $1`, [idBillet],
  )).rows[0],

  trouverParNumero: async (numBillet, db = pool) => (await db.query(
    `${SELECT_BILLET} WHERE b.num_billet = $1`, [numBillet],
  )).rows[0],

  trouverParReferencePaiement: async (reference, db = pool) => (await db.query(
    `${SELECT_BILLET} WHERE b.reference_paiement = $1`, [reference],
  )).rows[0],

  parDepart: async (idDepart) => (await pool.query(
    `${SELECT_BILLET} WHERE b.id_depart = $1 ORDER BY b.num_place`, [idDepart],
  )).rows,

  parCitoyen: async (citizenId) => (await pool.query(
    `${SELECT_BILLET} WHERE v.id_citizen = $1 ORDER BY b.date_emission DESC`, [citizenId],
  )).rows,

  placesOccupees: async (idDepart) => (await pool.query(
    `SELECT num_place, statut_billet FROM billet
      WHERE id_depart = $1 AND statut_billet <> 'annule' ORDER BY num_place`, [idDepart],
  )).rows,

  compterNonAnnules: async (idDepart, db = pool) => (await db.query(
    `SELECT COUNT(*)::int AS n FROM billet WHERE id_depart = $1 AND statut_billet <> 'annule'`, [idDepart],
  )).rows[0].n,

  // Numéro du jour : GA-AAAAMMJJ-0001. Le verrou évite deux numéros identiques.
  prochainNumero: async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('num_billet'))");
    const { rows: [r] } = await db.query(
      `SELECT to_char(CURRENT_DATE, 'YYYYMMDD') AS jour,
              COUNT(*)::int + 1 AS rang
         FROM billet WHERE num_billet LIKE 'GA-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-%'`,
    );
    return `GA-${r.jour}-${String(r.rang).padStart(4, '0')}`;
  },

  creerVoyageur: async (v, db) => (await db.query(
    `INSERT INTO voyageur (nom, prenom, telephone, num_cin, id_citizen)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [v.nom, v.prenom || null, v.telephone, v.numCin || null, v.idCitizen || null],
  )).rows[0],

  changerStatut: async (idBillet, statut, db = pool) => (await db.query(
    'UPDATE billet SET statut_billet = $1 WHERE id_billet = $2 RETURNING *', [statut, idBillet],
  )).rows[0],
};
