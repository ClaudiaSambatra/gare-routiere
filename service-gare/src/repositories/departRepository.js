const { pool } = require('../config/db');

// Départ avec son quai, son tarif et le nombre de places libres
const SELECT_DEPART = `
  SELECT d.*, q.code_quai, q.libelle AS libelle_quai, g.nom AS nom_gare, g.code_gare, t.prix_place, t.prix_colis_kg,
         d.nb_places - (SELECT COUNT(*)::int FROM billet b
                         WHERE b.id_depart = d.id_depart AND b.statut_billet <> 'annule') AS places_libres
    FROM depart d
    JOIN quai q ON q.id_quai = d.id_quai
    JOIN gare g ON g.id_gare = d.id_gare
    JOIN tarif_trajet t ON t.id_tarif = d.id_tarif`;

module.exports = {
  SELECT_DEPART,

  duJour: async (municipalityId, idGare) => (await pool.query(
    `${SELECT_DEPART}
      WHERE d.municipality_id = $1 AND ($2::int IS NULL OR d.id_gare = $2)
        AND (d.date_heure_prevue::date = CURRENT_DATE
             OR d.date_heure_reelle::date = CURRENT_DATE
             OR (d.statut_depart IN ('programme','en_chargement','complet')
                 AND d.date_heure_prevue::date < CURRENT_DATE))
      ORDER BY d.date_heure_prevue`,
    [municipalityId, idGare || null],
  )).rows,

  rechercher: async ({ municipalityId, idGare, date, statuts, idCooperative, destination }) => {
    const valeurs = [municipalityId];
    const conditions = ['d.municipality_id = $1'];
    if (idGare) { valeurs.push(idGare); conditions.push(`d.id_gare = $${valeurs.length}`); }
    if (date) { valeurs.push(date); conditions.push(`d.date_heure_prevue::date = $${valeurs.length}`); }
    if (statuts?.length) { valeurs.push(statuts); conditions.push(`d.statut_depart = ANY($${valeurs.length})`); }
    if (idCooperative) { valeurs.push(idCooperative); conditions.push(`d.id_cooperative = $${valeurs.length}`); }
    if (destination) { valeurs.push(`%${destination}%`); conditions.push(`d.destination ILIKE $${valeurs.length}`); }
    return (await pool.query(
      `${SELECT_DEPART} WHERE ${conditions.join(' AND ')} ORDER BY d.date_heure_prevue`, valeurs,
    )).rows;
  },

  trouver: async (idDepart, db = pool) => (await db.query(
    `${SELECT_DEPART} WHERE d.id_depart = $1`, [idDepart],
  )).rows[0],

  verrouiller: async (idDepart, db) => (await db.query(
    `SELECT d.*, t.prix_place FROM depart d JOIN tarif_trajet t ON t.id_tarif = d.id_tarif
      WHERE d.id_depart = $1 FOR UPDATE OF d`, [idDepart],
  )).rows[0],

  actifParImmatriculation: async (immatriculation) => (await pool.query(
    `SELECT * FROM depart WHERE immatriculation = $1
        AND statut_depart IN ('programme','en_chargement','complet')`, [immatriculation],
  )).rows[0],

  creer: async (d, db = pool) => (await db.query(
    `INSERT INTO depart (id_affectation, immatriculation, id_cooperative, id_ligne, id_gare, id_quai, id_tarif,
                         destination, date_heure_prevue, nb_places, id_historique_parking, municipality_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [d.idAffectation, d.immatriculation, d.idCooperative, d.idLigne, d.idGare, d.idQuai, d.idTarif,
      d.destination, d.dateHeurePrevue, d.nbPlaces, d.idHistoriqueParking || null, d.municipalityId],
  )).rows[0],

  changerStatut: (idDepart, statut, db = pool) => db.query(
    'UPDATE depart SET statut_depart = $1 WHERE id_depart = $2', [statut, idDepart],
  ),

  // Après une vente ou une annulation : programme, en_chargement ou complet (RG08)
  recalculerStatut: async (idDepart, db = pool) => (await db.query(
    `UPDATE depart d SET statut_depart = CASE
        WHEN s.vendus >= d.nb_places THEN 'complet'
        WHEN s.vendus > 0 THEN 'en_chargement'
        ELSE 'programme' END
       FROM (SELECT COUNT(*)::int AS vendus FROM billet
              WHERE id_depart = $1 AND statut_billet <> 'annule') s
      WHERE d.id_depart = $1 AND d.statut_depart IN ('programme','en_chargement','complet')
      RETURNING d.statut_depart, d.nb_places - s.vendus AS places_libres`,
    [idDepart],
  )).rows[0],

  rattacherParking: (idDepart, idHistorique, db = pool) => db.query(
    'UPDATE depart SET id_historique_parking = $1 WHERE id_depart = $2', [idHistorique, idDepart],
  ),

  marquerParti: async (idDepart, db = pool) => (await db.query(
    `UPDATE depart SET statut_depart = 'parti', date_heure_reelle = NOW()
      WHERE id_depart = $1 RETURNING *`, [idDepart],
  )).rows[0],
};
