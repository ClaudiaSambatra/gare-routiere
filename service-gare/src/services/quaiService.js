const quais = require('../repositories/quaiRepository');
const { ErreurMetier } = require('../utils/erreurs');
const { gareDe, verifierGare } = require('../utils/perimetre');

async function creer(d, u) {
  if (!d.codeQuai || !d.libelle) throw new ErreurMetier('Le code et le libellé du quai sont obligatoires');
  if (!(Number(d.capacite) > 0)) throw new ErreurMetier('La capacité du quai doit être supérieure à 0');
  try {
    const idGare = gareDe(u, d.idGare);
    if (!idGare) throw new ErreurMetier('Choisissez la gare du quai');
    return await quais.creer({ ...d, idGare, codeQuai: d.codeQuai.trim().toUpperCase(), municipalityId: u.municipalityId });
  } catch (err) {
    if (err.code === '23505') throw new ErreurMetier('Ce code de quai existe déjà dans cette gare', 409);
    throw err;
  }
}

async function modifier(idQuai, d, u) {
  const quai = await quais.trouver(idQuai);
  if (!quai) throw new ErreurMetier('Quai introuvable', 404);
  verifierGare(u, quai.id_gare, 'Ce quai');
  if (d.capacite !== undefined && !(Number(d.capacite) > 0)) {
    throw new ErreurMetier('La capacité du quai doit être supérieure à 0');
  }
  if (d.capacite !== undefined && Number(d.capacite) < quai.occupes) {
    throw new ErreurMetier(`Le quai a ${quai.occupes} départ(s) actif(s) : capacité insuffisante`);
  }
  if (d.statutQuai === 'inactif' && quai.occupes > 0) {
    throw new ErreurMetier('Impossible de désactiver un quai qui a des départs actifs');
  }
  return quais.modifier(idQuai, d);
}

module.exports = { lister: (u, q = {}) => quais.lister(u.municipalityId, gareDe(u, q.gare)), creer, modifier };
