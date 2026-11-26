const { pool } = require('../config/db');

const STATUTS_ACTIFS = `('programme','en_chargement','complet')`;

const SELECT_QUAI = `
  SELECT q.*, g.nom AS nom_gare, g.statut_gare, (SELECT COUNT(*)::int FROM depart d WHERE d.id_quai = q.id_quai
                 AND d.statut_depart IN ${STATUTS_ACTIFS}) AS occupes
    FROM quai q JOIN gare g ON g.id_gare = q.id_gare`;

module.exports = {
  lister: async (municipalityId, idGare) => (await pool.query(
    `${SELECT_QUAI} WHERE q.municipality_id = $1 AND ($2::int IS NULL OR q.id_gare = $2)
      ORDER BY q.id_gare, q.code_quai`, [municipalityId, idGare || null],
  )).rows,

  trouver: async (idQuai, db = pool) => (await db.query(`${SELECT_QUAI} WHERE q.id_quai = $1`, [idQuai])).rows[0],

  creer: async (q) => (await pool.query(
    `INSERT INTO quai (id_gare, code_quai, libelle, capacite, statut_quai, municipality_id)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [q.idGare, q.codeQuai, q.libelle, q.capacite, q.statutQuai || 'actif', q.municipalityId],
  )).rows[0],

  modifier: async (idQuai, q) => (await pool.query(
    `UPDATE quai SET libelle = COALESCE($2, libelle), capacite = COALESCE($3, capacite),
                     statut_quai = COALESCE($4, statut_quai)
      WHERE id_quai = $1 RETURNING *`,
    [idQuai, q.libelle, q.capacite, q.statutQuai],
  )).rows[0],
};
