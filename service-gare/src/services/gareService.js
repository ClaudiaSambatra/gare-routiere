// Gares routières de la Commune : consultées par tous, gérées par la Commune.
const gares = require('../repositories/gareRepository');
const { ErreurMetier } = require('../utils/erreurs');

function coordonnees(d) {
  const lat = d.latitude === '' || d.latitude == null ? null : Number(d.latitude);
  const lng = d.longitude === '' || d.longitude == null ? null : Number(d.longitude);
  if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) {
    throw new ErreurMetier('Coordonnées GPS invalides');
  }
  return { latitude: lat, longitude: lng };
}

async function creer(d, u) {
  if (!d.codeGare?.trim() || !d.nom?.trim()) throw new ErreurMetier('Le code et le nom de la gare sont obligatoires');
  try {
    return await gares.creer({
      ...d, ...coordonnees(d), codeGare: d.codeGare.trim().toUpperCase(), nom: d.nom.trim(), municipalityId: u.municipalityId,
    });
  } catch (err) {
    if (err.code === '23505') throw new ErreurMetier('Ce code de gare existe déjà', 409);
    throw err;
  }
}

async function modifier(idGare, d) {
  const gare = await gares.trouver(idGare);
  if (!gare) throw new ErreurMetier('Gare introuvable', 404);
  if (d.statutGare === 'inactive' && gare.departs_actifs > 0) {
    throw new ErreurMetier(`La gare a ${gare.departs_actifs} départ(s) en cours : impossible de la désactiver`);
  }
  return gares.modifier(idGare, { ...d, ...(d.latitude !== undefined || d.longitude !== undefined ? coordonnees(d) : {}) });
}

module.exports = {
  lister: (u, q) => gares.lister(u.municipalityId, q.toutes !== 'true'),
  creer,
  modifier,
};
