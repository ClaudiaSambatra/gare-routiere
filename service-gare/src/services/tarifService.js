const tarifs = require('../repositories/tarifRepository');
const flotte = require('../clients/serviceFlotte');
const { transaction } = require('../config/db');
const { ErreurMetier } = require('../utils/erreurs');

// Un responsable de coopérative ne gère que les tarifs de sa coopérative.
function cooperativeAutorisee(u, idCooperative) {
  if (u.role === 'cooperative' && u.cooperativeId !== idCooperative) {
    throw new ErreurMetier('Vous ne pouvez gérer que les tarifs de votre coopérative', 403);
  }
}

async function lister(u, query) {
  const idCooperative = u.role === 'cooperative' || u.role === 'guichetier' ? u.cooperativeId : query.idCooperative;
  return tarifs.lister({ idCooperative, actifsSeulement: query.actifs === 'true' });
}

async function creer(d, u) {
  const idCooperative = u.role === 'cooperative' ? u.cooperativeId : d.idCooperative;
  cooperativeAutorisee(u, idCooperative);
  if (!(Number(d.prixPlace) > 0)) throw new ErreurMetier('Le prix d\'une place doit être supérieur à 0');
  if (Number(d.prixColisKg) < 0) throw new ErreurMetier('Le prix du colis au kilogramme ne peut pas être négatif');

  // La ligne doit appartenir à la coopérative dans le Service Flotte
  const lignes = await flotte.getLignes(idCooperative, u);
  const ligne = lignes.find((l) => l.id === d.idLigne);
  if (!ligne) throw new ErreurMetier('Cette ligne n\'appartient pas à la coopérative');
  const destination = d.destination || ligne.stops?.[ligne.stops.length - 1]?.nom || ligne.nom;

  return transaction(async (db) => {
    const t = await tarifs.creer({ ...d, idCooperative, destination }, db);
    await tarifs.desactiverAnciens(idCooperative, d.idLigne, t.id_tarif, db);
    return t;
  });
}

async function desactiver(idTarif, u) {
  const t = await tarifs.trouver(idTarif);
  if (!t) throw new ErreurMetier('Tarif introuvable', 404);
  cooperativeAutorisee(u, t.id_cooperative);
  return tarifs.desactiver(idTarif);
}

module.exports = { lister, creer, desactiver };
