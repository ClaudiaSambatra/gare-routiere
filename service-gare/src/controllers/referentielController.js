const quaiService = require('../services/quaiService');
const tarifService = require('../services/tarifService');
const plateforme = require('../services/plateformeService');
const tarifs = require('../repositories/tarifRepository');
const gareService = require('../services/gareService');

module.exports = {
  gares: async (req, res) => res.json(await gareService.lister(req.utilisateur, req.query)),
  creerGare: async (req, res) => res.status(201).json(await gareService.creer(req.body, req.utilisateur)),
  modifierGare: async (req, res) => res.json(await gareService.modifier(req.params.id, req.body)),
  destinations: async (req, res) => res.json(await tarifs.destinations()),
  quais: async (req, res) => res.json(await quaiService.lister(req.utilisateur, req.query)),
  creerQuai: async (req, res) => res.status(201).json(await quaiService.creer(req.body, req.utilisateur)),
  modifierQuai: async (req, res) => res.json(await quaiService.modifier(req.params.id, req.body, req.utilisateur)),
  tarifs: async (req, res) => res.json(await tarifService.lister(req.utilisateur, req.query)),
  creerTarif: async (req, res) => res.status(201).json(await tarifService.creer(req.body, req.utilisateur)),
  desactiverTarif: async (req, res) => res.json(await tarifService.desactiver(req.params.id, req.utilisateur)),
  cooperatives: async (req, res) => res.json(await plateforme.cooperatives(req.utilisateur)),
  lignes: async (req, res) => res.json(await plateforme.lignes(
    req.utilisateur.cooperativeId || req.query.idCooperative, req.utilisateur,
  )),
  annonces: async (req, res) => res.json(await plateforme.annonces(req.utilisateur)),
  publierAnnonce: async (req, res) => res.status(201).json(await plateforme.publierAnnonce(req.body, req.utilisateur)),
  infractions: async (req, res) => res.json(await plateforme.infractions(req.utilisateur)),
  signalerInfraction: async (req, res) => res.status(201).json(await plateforme.signalerInfraction(req.body, req.utilisateur)),
  moi: (req, res) => res.json(req.utilisateur),
};
