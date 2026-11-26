const { pool } = require('../config/db');

module.exports = {
  sessionOuverte: async (userId, db = pool) => (await db.query(
    `SELECT * FROM session_caisse WHERE user_id = $1 AND statut_session = 'ouverte'`, [userId],
  )).rows[0],

  trouver: async (idSession, db = pool) => (await db.query(
    'SELECT * FROM session_caisse WHERE id_session = $1', [idSession],
  )).rows[0],

  ouvrir: async ({ userId, idGare, idCooperative, fondInitial }) => (await pool.query(
    `INSERT INTO session_caisse (user_id, id_gare, id_cooperative, fond_initial) VALUES ($1, $2, $3, $4) RETURNING *`,
    [userId, idGare, idCooperative, fondInitial || 0],
  )).rows[0],

  ajouterOperation: async (o, db) => (await db.query(
    `INSERT INTO operation_caisse (id_session, type_operation, sens, montant, id_billet, id_colis, reference)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [o.idSession, o.type, o.sens, o.montant, o.idBillet || null, o.idColis || null, o.reference || null],
  )).rows[0],

  totalOperations: async (idSession, db = pool) => (await db.query(
    `SELECT COALESCE(SUM(CASE WHEN sens = 'entree' THEN montant ELSE -montant END), 0)::numeric AS total
       FROM operation_caisse WHERE id_session = $1`, [idSession],
  )).rows[0].total,

  resumeOperations: async (idSession) => (await pool.query(
    `SELECT type_operation, sens, COUNT(*)::int AS nombre, SUM(montant)::numeric AS montant
       FROM operation_caisse WHERE id_session = $1 GROUP BY type_operation, sens ORDER BY type_operation`,
    [idSession],
  )).rows,

  operations: async (idSession) => (await pool.query(
    `SELECT * FROM operation_caisse WHERE id_session = $1 ORDER BY date_operation DESC, id_operation DESC`,
    [idSession],
  )).rows,

  cloturer: async ({ idSession, theorique, declare, ecart, justification }, db) => (await db.query(
    `UPDATE session_caisse
        SET date_cloture = NOW(), montant_theorique = $2, montant_declare = $3, ecart = $4,
            justification = $5, statut_session = 'cloturee'
      WHERE id_session = $1 RETURNING *`,
    [idSession, theorique, declare, ecart, justification || null],
  )).rows[0],

  sessions: async ({ idGare, idCooperative, userId, du, au }) => {
    const valeurs = [];
    const conditions = [];
    if (idGare) { valeurs.push(idGare); conditions.push(`id_gare = $${valeurs.length}`); }
    if (idCooperative) { valeurs.push(idCooperative); conditions.push(`id_cooperative = $${valeurs.length}`); }
    if (userId) { valeurs.push(userId); conditions.push(`user_id = $${valeurs.length}`); }
    if (du) { valeurs.push(du); conditions.push(`date_ouverture::date >= $${valeurs.length}`); }
    if (au) { valeurs.push(au); conditions.push(`date_ouverture::date <= $${valeurs.length}`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return (await pool.query(
      `SELECT * FROM session_caisse ${where} ORDER BY date_ouverture DESC LIMIT 100`, valeurs,
    )).rows;
  },
};
