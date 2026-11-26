const { pool } = require('../config/db');

// Gares avec leurs chiffres du jour (quais actifs, départs à venir)
const SELECT_GARE = `
  SELECT g.*,
         (SELECT COUNT(*)::int FROM quai q WHERE q.id_gare = g.id_gare AND q.statut_quai = 'actif') AS nb_quais,
         (SELECT COUNT(*)::int FROM depart d WHERE d.id_gare = g.id_gare
             AND d.statut_depart IN ('programme','en_chargement','complet')) AS departs_actifs
    FROM gare g`;

module.exports = {
  lister: async (municipalityId, activesSeulement) => (await pool.query(
    `${SELECT_GARE} WHERE g.municipality_id = $1 ${activesSeulement ? "AND g.statut_gare = 'active'" : ''}
      ORDER BY g.id_gare`, [municipalityId],
  )).rows,

  trouver: async (idGare, db = pool) => (await db.query(`${SELECT_GARE} WHERE g.id_gare = $1`, [idGare])).rows[0],

  creer: async (g) => (await pool.query(
    `INSERT INTO gare (code_gare, nom, adresse, latitude, longitude, municipality_id)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [g.codeGare, g.nom, g.adresse || null, g.latitude ?? null, g.longitude ?? null, g.municipalityId],
  )).rows[0],

  modifier: async (idGare, g) => (await pool.query(
    `UPDATE gare SET nom = COALESCE($2, nom), adresse = COALESCE($3, adresse),
                     latitude = COALESCE($4, latitude), longitude = COALESCE($5, longitude),
                     statut_gare = COALESCE($6, statut_gare)
      WHERE id_gare = $1 RETURNING *`,
    [idGare, g.nom, g.adresse, g.latitude, g.longitude, g.statutGare],
  )).rows[0],
};
