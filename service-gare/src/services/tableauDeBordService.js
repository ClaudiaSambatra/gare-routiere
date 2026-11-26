// Indicateurs des gares pour le gestionnaire (sa gare) et la Commune (une gare ou toutes) (US19, US23)
const { pool } = require('../config/db');
const { periode } = require('./recetteService');
const { gareDe } = require('../utils/perimetre');

// Condition « toutes les gares » ou « une gare », le paramètre $4 valant l'identifiant ou NULL
const G = (colonne) => `($4::int IS NULL OR ${colonne} = $4)`;

async function indicateurs(u, q) {
  const { du, au } = periode(q);
  const idGare = gareDe(u, q.gare);
  const p = [u.municipalityId, du, au, idGare];

  const [departs, passagers, colis, recettes, enLigne, parDestination, parJour, quais, parHeure, parGare] = await Promise.all([
    pool.query(
      `SELECT statut_depart, COUNT(*)::int AS n FROM depart
        WHERE municipality_id = $1 AND date_heure_prevue::date BETWEEN $2 AND $3 AND ${G('id_gare')}
        GROUP BY statut_depart`, p,
    ),
    pool.query(
      `SELECT COUNT(*) FILTER (WHERE b.statut_billet IN ('paye','embarque'))::int AS vendus,
              COUNT(*) FILTER (WHERE b.statut_billet = 'embarque')::int AS embarques,
              COUNT(*) FILTER (WHERE b.canal = 'en_ligne' AND b.statut_billet IN ('paye','embarque'))::int AS en_ligne,
              COUNT(*) FILTER (WHERE b.statut_billet = 'annule')::int AS annules
         FROM billet b JOIN depart d ON d.id_depart = b.id_depart
        WHERE d.municipality_id = $1 AND d.date_heure_prevue::date BETWEEN $2 AND $3 AND ${G('d.id_gare')}`, p,
    ),
    pool.query(
      `SELECT statut_colis, COUNT(*)::int AS n FROM colis
        WHERE $1::text IS NOT NULL AND date_depot::date BETWEEN $2 AND $3 AND ${G('id_gare')}
        GROUP BY statut_colis`, p,
    ),
    pool.query(
      `SELECT COALESCE(SUM(CASE WHEN o.sens = 'entree' THEN o.montant ELSE -o.montant END), 0)::numeric AS guichets
         FROM operation_caisse o JOIN session_caisse s ON s.id_session = o.id_session
        WHERE $1::text IS NOT NULL AND o.date_operation::date BETWEEN $2 AND $3 AND ${G('s.id_gare')}`, p,
    ),
    pool.query(
      `SELECT COALESCE(SUM(b.prix), 0)::numeric AS en_ligne FROM billet b JOIN depart d ON d.id_depart = b.id_depart
        WHERE d.municipality_id = $1 AND b.canal = 'en_ligne' AND b.statut_billet IN ('paye','embarque')
          AND b.date_emission::date BETWEEN $2 AND $3 AND ${G('d.id_gare')}`, p,
    ),
    pool.query(
      `SELECT d.destination, COUNT(*)::int AS departs, SUM(n.n)::int AS passagers, SUM(d.nb_places)::int AS places
         FROM depart d
         CROSS JOIN LATERAL (SELECT COUNT(*) AS n FROM billet b
                              WHERE b.id_depart = d.id_depart AND b.statut_billet IN ('paye','embarque')) n
        WHERE d.municipality_id = $1 AND d.date_heure_prevue::date BETWEEN $2 AND $3 AND d.statut_depart <> 'annule'
          AND ${G('d.id_gare')}
        GROUP BY d.destination ORDER BY passagers DESC`, p,
    ),
    // Évolution sur les 7 jours qui précèdent la fin de la période
    pool.query(
      `SELECT j::date AS jour,
              (SELECT COUNT(*)::int FROM billet b JOIN depart d ON d.id_depart = b.id_depart
                WHERE d.municipality_id = $1 AND ${G('d.id_gare')} AND b.statut_billet IN ('paye','embarque')
                  AND b.date_emission::date = j::date) AS passagers,
              (SELECT COALESCE(SUM(CASE WHEN o.sens = 'entree' THEN o.montant ELSE -o.montant END), 0)::numeric
                 FROM operation_caisse o JOIN session_caisse s ON s.id_session = o.id_session
                WHERE ${G('s.id_gare')} AND o.date_operation::date = j::date)
              + (SELECT COALESCE(SUM(b.prix), 0)::numeric FROM billet b JOIN depart d ON d.id_depart = b.id_depart
                  WHERE d.municipality_id = $1 AND ${G('d.id_gare')} AND b.canal = 'en_ligne'
                    AND b.statut_billet IN ('paye','embarque') AND b.date_emission::date = j::date) AS recettes
         FROM generate_series($3::date - 6, $3::date, '1 day') j
        WHERE $2::date IS NOT NULL ORDER BY j`, p,
    ),
    pool.query(
      `SELECT q.id_gare, g.nom AS nom_gare, q.code_quai, q.libelle, q.capacite, q.statut_quai,
              (SELECT COUNT(*)::int FROM depart d WHERE d.id_quai = q.id_quai
                 AND d.statut_depart IN ('programme','en_chargement','complet')) AS occupes
         FROM quai q JOIN gare g ON g.id_gare = q.id_gare
        WHERE q.municipality_id = $1 AND ${G('q.id_gare')} AND $2::date IS NOT NULL AND $3::date IS NOT NULL
        ORDER BY q.id_gare, q.code_quai`, p,
    ),
    pool.query(
      `SELECT EXTRACT(HOUR FROM COALESCE(date_heure_reelle, date_heure_prevue))::int AS heure, COUNT(*)::int AS departs
         FROM depart WHERE municipality_id = $1 AND date_heure_prevue::date BETWEEN $2 AND $3
          AND statut_depart <> 'annule' AND ${G('id_gare')}
        GROUP BY heure ORDER BY heure`, p,
    ),
    // Comparaison des gares sur la période
    pool.query(
      `SELECT g.id_gare, g.nom, g.statut_gare,
              (SELECT COUNT(*)::int FROM depart d WHERE d.id_gare = g.id_gare AND d.statut_depart <> 'annule'
                  AND d.date_heure_prevue::date BETWEEN $2 AND $3) AS departs,
              (SELECT COUNT(*)::int FROM billet b JOIN depart d ON d.id_depart = b.id_depart
                WHERE d.id_gare = g.id_gare AND b.statut_billet IN ('paye','embarque')
                  AND d.date_heure_prevue::date BETWEEN $2 AND $3) AS passagers,
              (SELECT COUNT(*)::int FROM colis c WHERE c.id_gare = g.id_gare
                  AND c.date_depot::date BETWEEN $2 AND $3) AS colis,
              COALESCE((SELECT SUM(CASE WHEN o.sens = 'entree' THEN o.montant ELSE -o.montant END)
                          FROM operation_caisse o JOIN session_caisse s ON s.id_session = o.id_session
                         WHERE s.id_gare = g.id_gare AND o.date_operation::date BETWEEN $2 AND $3), 0)::numeric
              + COALESCE((SELECT SUM(b.prix) FROM billet b JOIN depart d ON d.id_depart = b.id_depart
                           WHERE d.id_gare = g.id_gare AND b.canal = 'en_ligne' AND b.statut_billet IN ('paye','embarque')
                             AND b.date_emission::date BETWEEN $2 AND $3), 0)::numeric AS recettes
         FROM gare g WHERE g.municipality_id = $1 AND ${G('g.id_gare')} ORDER BY g.id_gare`, p,
    ),
  ]);

  const parStatut = Object.fromEntries(departs.rows.map((r) => [r.statut_depart, r.n]));
  const colisParStatut = Object.fromEntries(colis.rows.map((r) => [r.statut_colis, r.n]));
  const partis = parDestination.rows;
  const placesOffertes = partis.reduce((s, r) => s + (r.places || 0), 0);
  const passagersVendus = passagers.rows[0].vendus;
  const guichets = Number(recettes.rows[0].guichets);
  const ligne = Number(enLigne.rows[0].en_ligne);

  return {
    periode: { du, au },
    id_gare: idGare,
    departs: {
      total: Object.entries(parStatut).filter(([s]) => s !== 'annule').reduce((s, [, n]) => s + n, 0),
      par_statut: parStatut,
    },
    passagers: passagers.rows[0],
    colis: { total: Object.values(colisParStatut).reduce((s, n) => s + n, 0), par_statut: colisParStatut },
    recettes: { guichets, en_ligne: ligne, total: guichets + ligne },
    taux_remplissage: placesOffertes ? Math.round((passagersVendus / placesOffertes) * 100) : 0,
    par_destination: partis,
    evolution: parJour.rows,
    par_heure: parHeure.rows,
    quais: quais.rows,
    par_gare: parGare.rows.map((r) => ({ ...r, recettes: Number(r.recettes) })),
  };
}

module.exports = { indicateurs };
