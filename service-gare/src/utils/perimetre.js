// Périmètre « gare » d'un utilisateur.
// Le personnel d'une gare (gestionnaire, guichetier, agent de quai) n'agit que dans sa gare.
// La Commune, les coopératives et le public peuvent choisir une gare (ou toutes : null).
const { ErreurMetier } = require('./erreurs');

const ROLES_DE_GARE = ['gestionnaire', 'guichetier', 'agent_quai'];

function gareDe(u, demandee) {
  if (u.gareId) return u.gareId;
  const n = Number(demandee);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function exigerGare(u) {
  if (ROLES_DE_GARE.includes(u.role) && !u.gareId) {
    throw new ErreurMetier('Votre compte n\'est rattaché à aucune gare', 403);
  }
  return u.gareId;
}

function verifierGare(u, idGare, objet = 'Cet élément') {
  if (u.gareId && Number(idGare) !== u.gareId) {
    throw new ErreurMetier(`${objet} appartient à une autre gare`, 403);
  }
}

// Ajoute « AND <colonne> = $n » à une requête si une gare est fixée
function filtreGare(idGare, valeurs, colonne) {
  if (!idGare) return '';
  valeurs.push(idGare);
  return ` AND ${colonne} = $${valeurs.length}`;
}

module.exports = { gareDe, exigerGare, verifierGare, filtreGare, ROLES_DE_GARE };
