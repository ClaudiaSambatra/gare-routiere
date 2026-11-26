// Recettes des guichets par coopérative (US17) et recettes consolidées de la gare (US18)
const { pool } = require('../config/db');
const flotte = require('../clients/serviceFlotte');
const { gareDe, filtreGare } = require('../utils/perimetre');

function periode(q) {
  const aujourdhui = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ en heure locale
  return { du: q.du || aujourdhui, au: q.au || q.du || aujourdhui };
}

async function recettesGuichets({ du, au, idCooperative, idGare }) {
  const valeurs = [du, au];
  let filtre = '';
  if (idCooperative) { valeurs.push(idCooperative); filtre = 'AND s.id_cooperative = $3'; }
  filtre += filtreGare(idGare, valeurs, 's.id_gare');
  const { rows } = await pool.query(
    `SELECT s.id_cooperative,
            COALESCE(SUM(o.montant) FILTER (WHERE o.type_operation = 'vente_billet'), 0)::numeric AS billets,
            COUNT(*) FILTER (WHERE o.type_operation = 'vente_billet')::int AS nb_billets,
            COALESCE(SUM(o.montant) FILTER (WHERE o.type_operation = 'colis'), 0)::numeric AS colis,
            COUNT(*) FILTER (WHERE o.type_operation = 'colis')::int AS nb_colis,
            COALESCE(SUM(o.montant) FILTER (WHERE o.type_operation = 'annulation'), 0)::numeric AS remboursements,
            COALESCE(SUM(CASE WHEN o.sens = 'entree' THEN o.montant ELSE -o.montant END), 0)::numeric AS net
       FROM operation_caisse o JOIN session_caisse s ON s.id_session = o.id_session
      WHERE o.date_operation::date BETWEEN $1 AND $2 ${filtre}
      GROUP BY s.id_cooperative ORDER BY s.id_cooperative`, valeurs,
  );
  return rows;
}

async function recettesEnLigne({ du, au, idCooperative, idGare }) {
  const valeurs = [du, au];
  let filtre = '';
  if (idCooperative) { valeurs.push(idCooperative); filtre = 'AND d.id_cooperative = $3'; }
  filtre += filtreGare(idGare, valeurs, 'd.id_gare');
  const { rows } = await pool.query(
    `SELECT d.id_cooperative, COUNT(*)::int AS nb_billets, COALESCE(SUM(b.prix), 0)::numeric AS montant
       FROM billet b JOIN depart d ON d.id_depart = b.id_depart
      WHERE b.canal = 'en_ligne' AND b.statut_billet IN ('paye','embarque')
        AND b.date_emission::date BETWEEN $1 AND $2 ${filtre}
      GROUP BY d.id_cooperative ORDER BY d.id_cooperative`, valeurs,
  );
  return rows;
}

async function ecartsCaisse({ du, au, idCooperative, idGare }) {
  const valeurs = [du, au];
  let filtre = '';
  if (idCooperative) { valeurs.push(idCooperative); filtre = 'AND id_cooperative = $3'; }
  filtre += filtreGare(idGare, valeurs, 'id_gare');
  const { rows } = await pool.query(
    `SELECT id_session, user_id, id_cooperative, id_gare, date_ouverture, date_cloture, montant_theorique,
            montant_declare, ecart, justification
       FROM session_caisse
      WHERE statut_session = 'cloturee' AND ecart <> 0 AND date_cloture::date BETWEEN $1 AND $2 ${filtre}
      ORDER BY date_cloture DESC`, valeurs,
  );
  return rows;
}

// Recettes de chaque gare (guichets + ventes en ligne), pour comparer les gares
async function recettesParGare({ du, au, idCooperative, idGare }) {
  const valeurs = [du, au];
  let coop = '';
  if (idCooperative) { valeurs.push(idCooperative); coop = `$${valeurs.length}`; }
  const filtre = filtreGare(idGare, valeurs, 'g.id_gare');
  const { rows } = await pool.query(
    `SELECT g.id_gare, g.nom,
            COALESCE((SELECT SUM(CASE WHEN o.sens = 'entree' THEN o.montant ELSE -o.montant END)
                        FROM operation_caisse o JOIN session_caisse s ON s.id_session = o.id_session
                       WHERE s.id_gare = g.id_gare AND o.date_operation::date BETWEEN $1 AND $2
                         ${coop ? `AND s.id_cooperative = ${coop}` : ''}), 0)::numeric AS guichets,
            COALESCE((SELECT SUM(b.prix) FROM billet b JOIN depart d ON d.id_depart = b.id_depart
                       WHERE d.id_gare = g.id_gare AND b.canal = 'en_ligne' AND b.statut_billet IN ('paye','embarque')
                         AND b.date_emission::date BETWEEN $1 AND $2
                         ${coop ? `AND d.id_cooperative = ${coop}` : ''}), 0)::numeric AS en_ligne
       FROM gare g WHERE TRUE ${filtre} ORDER BY g.id_gare`, valeurs,
  );
  return rows.map((r) => ({ ...r, total: Number(r.guichets) + Number(r.en_ligne) }));
}

async function consulter(u, q) {
  const p = periode(q);
  const idCooperative = u.role === 'cooperative' ? u.cooperativeId : q.idCooperative;
  const idGare = gareDe(u, q.gare);
  const filtres = { ...p, idCooperative, idGare };
  const [guichets, enLigne, ecarts, parGare] = await Promise.all([
    recettesGuichets(filtres), recettesEnLigne(filtres), ecartsCaisse(filtres), recettesParGare(filtres),
  ]);

  let cooperatives = [];
  const resultat = { periode: p, id_gare: idGare, guichets, en_ligne: enLigne, ecarts, par_gare: parGare };
  try {
    cooperatives = await flotte.getCooperatives(u);
  } catch { /* noms indisponibles */ }
  resultat.cooperatives = Object.fromEntries(cooperatives.map((c) => [c.id, c.nom]));

  const totalGuichets = guichets.reduce((s, r) => s + Number(r.net), 0);
  const totalEnLigne = enLigne.reduce((s, r) => s + Number(r.montant), 0);
  resultat.totaux = { guichets: totalGuichets, en_ligne: totalEnLigne, transport: totalGuichets + totalEnLigne };

  // US18 : consolidation avec les droits et taxes perçus par la Commune (Service Flotte)
  if (u.role !== 'cooperative') {
    try {
      const [recettes, statistiques] = await Promise.all([flotte.getRecettes(u), flotte.getStatistiquesPaiements(u)]);
      resultat.commune = { recettes, statistiques };
    } catch {
      resultat.commune = null;
      resultat.avertissement = 'Recettes de la Commune indisponibles (Service Flotte injoignable)';
    }
  }
  return resultat;
}

module.exports = { consulter, periode };
