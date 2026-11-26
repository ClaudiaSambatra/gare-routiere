// Fonctions de la plateforme communale réutilisées telles quelles (US21, US22)
// et référentiels utiles aux écrans du Service Gare.
const flotte = require('../clients/serviceFlotte');
const { diffuser } = require('../sockets');
const { ErreurMetier } = require('../utils/erreurs');

async function publierAnnonce(d, u) {
  if (!d.titre?.trim() || !d.contenu?.trim()) throw new ErreurMetier('Titre et contenu obligatoires');
  const annonce = await flotte.publierAnnonce({ titre: d.titre.trim(), contenu: d.contenu.trim() }, u);
  diffuser(u.municipalityId, 'annonce:nouvelle', annonce);
  return annonce;
}

async function signalerInfraction(d, u) {
  if (!d.immatriculation || !d.typeInfraction) throw new ErreurMetier('Véhicule et type d\'infraction obligatoires');
  return flotte.signalerInfraction({
    immatriculation: d.immatriculation,
    type_infraction: d.typeInfraction,
    description: d.description,
    montant_amende: d.montantAmende,
  }, u);
}

module.exports = {
  annonces: (u) => flotte.getAnnonces(u),
  publierAnnonce,
  infractions: (u) => flotte.getInfractions(u),
  signalerInfraction,
  cooperatives: (u) => flotte.getCooperatives(u),
  lignes: (idCooperative, u) => flotte.getLignes(idCooperative, u),
};
