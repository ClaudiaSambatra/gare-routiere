const { pool } = require('../config/db');

module.exports = {
  // Destinations desservies et prix le plus bas, pour la page d'accueil publique
  destinations: async () => (await pool.query(
    `SELECT destination, MIN(prix_place)::numeric AS prix_min, COUNT(DISTINCT id_cooperative)::int AS nb_cooperatives
       FROM tarif_trajet WHERE actif AND date_effet <= CURRENT_DATE
      GROUP BY destination ORDER BY destination`,
  )).rows,

  lister: async ({ idCooperative, actifsSeulement }) => {
    const conditions = [];
    const valeurs = [];
    if (idCooperative) { valeurs.push(idCooperative); conditions.push(`id_cooperative = $${valeurs.length}`); }
    if (actifsSeulement) conditions.push('actif AND date_effet <= CURRENT_DATE');
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return (await pool.query(
      `SELECT * FROM tarif_trajet ${where} ORDER BY id_cooperative, destination, date_effet DESC`, valeurs,
    )).rows;
  },

  trouver: async (idTarif, db = pool) => (await db.query(
    'SELECT * FROM tarif_trajet WHERE id_tarif = $1', [idTarif],
  )).rows[0],

  // Tarif en vigueur pour une coopérative et une ligne (RG09)
  enVigueur: async (idCooperative, idLigne, db = pool) => (await db.query(
    `SELECT * FROM tarif_trajet
      WHERE id_cooperative = $1 AND id_ligne = $2 AND actif AND date_effet <= CURRENT_DATE
      ORDER BY date_effet DESC, id_tarif DESC LIMIT 1`,
    [idCooperative, idLigne],
  )).rows[0],

  creer: async (t, db = pool) => (await db.query(
    `INSERT INTO tarif_trajet (id_cooperative, id_ligne, destination, prix_place, prix_colis_kg, date_effet)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE)) RETURNING *`,
    [t.idCooperative, t.idLigne, t.destination, t.prixPlace, t.prixColisKg || 0, t.dateEffet || null],
  )).rows[0],

  // Un nouveau tarif remplace les anciens tarifs de la même ligne déjà en vigueur
  desactiverAnciens: (idCooperative, idLigne, idNouveau, db = pool) => db.query(
    `UPDATE tarif_trajet SET actif = FALSE
      WHERE id_cooperative = $1 AND id_ligne = $2 AND id_tarif <> $3 AND actif
        AND date_effet <= (SELECT date_effet FROM tarif_trajet WHERE id_tarif = $3)`,
    [idCooperative, idLigne, idNouveau],
  ),

  desactiver: async (idTarif) => (await pool.query(
    'UPDATE tarif_trajet SET actif = FALSE WHERE id_tarif = $1 RETURNING *', [idTarif],
  )).rows[0],
};
