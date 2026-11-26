const { pool } = require('../config/db');

const SELECT_COLIS = `
  SELECT c.*, d.immatriculation, d.date_heure_prevue, d.statut_depart, g.nom AS nom_gare
    FROM colis c
    JOIN gare g ON g.id_gare = c.id_gare
    LEFT JOIN depart d ON d.id_depart = c.id_depart`;

module.exports = {
  trouver: async (idColis, db = pool) => (await db.query(
    `${SELECT_COLIS} WHERE c.id_colis = $1`, [idColis],
  )).rows[0],

  trouverParCode: async (code) => (await pool.query(
    `${SELECT_COLIS} WHERE c.code_suivi = $1`, [code.toUpperCase()],
  )).rows[0],

  rechercher: async ({ idGare, idCooperative, statut, idDepart, recherche }) => {
    const valeurs = [];
    const conditions = [];
    if (idGare) { valeurs.push(idGare); conditions.push(`c.id_gare = $${valeurs.length}`); }
    if (idCooperative) { valeurs.push(idCooperative); conditions.push(`c.id_cooperative = $${valeurs.length}`); }
    if (statut) { valeurs.push(statut); conditions.push(`c.statut_colis = $${valeurs.length}`); }
    if (idDepart) { valeurs.push(idDepart); conditions.push(`c.id_depart = $${valeurs.length}`); }
    if (recherche) {
      valeurs.push(`%${recherche}%`);
      const i = valeurs.length;
      conditions.push(`(c.code_suivi ILIKE $${i} OR c.destinataire_nom ILIKE $${i} OR c.expediteur_nom ILIKE $${i})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    return (await pool.query(`${SELECT_COLIS} ${where} ORDER BY c.date_depot DESC LIMIT 200`, valeurs)).rows;
  },

  historique: async (idColis) => (await pool.query(
    'SELECT statut, date_statut, commentaire FROM suivi_colis WHERE id_colis = $1 ORDER BY date_statut, id_suivi',
    [idColis],
  )).rows,

  creer: async (c, db) => (await db.query(
    `INSERT INTO colis (code_suivi, id_gare, id_cooperative, id_tarif, id_session, expediteur_nom, expediteur_tel,
                        destinataire_nom, destinataire_tel, destinataire_email, destination, description,
                        poids_kg, valeur_declaree, prix)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [c.codeSuivi, c.idGare, c.idCooperative, c.idTarif, c.idSession, c.expediteurNom, c.expediteurTel,
      c.destinataireNom, c.destinataireTel, c.destinataireEmail || null, c.destination,
      c.description || null, c.poidsKg, c.valeurDeclaree || null, c.prix],
  )).rows[0],

  historiser: (idColis, statut, commentaire, userId, db = pool) => db.query(
    `INSERT INTO suivi_colis (id_colis, statut, commentaire, user_id) VALUES ($1, $2, $3, $4)`,
    [idColis, statut, commentaire || null, userId || null],
  ),

  changerStatut: async (idColis, statut, idDepart, db = pool) => (await db.query(
    `UPDATE colis SET statut_colis = $2, id_depart = COALESCE($3, id_depart)
      WHERE id_colis = $1 RETURNING *`,
    [idColis, statut, idDepart || null],
  )).rows[0],

  chargesSurDepart: async (idDepart, db = pool) => (await db.query(
    `SELECT * FROM colis WHERE id_depart = $1 AND statut_colis <> 'enregistre' ORDER BY code_suivi`, [idDepart],
  )).rows,
};
