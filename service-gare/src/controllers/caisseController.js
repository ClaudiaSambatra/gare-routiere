const caisseService = require('../services/caisseService');
const recetteService = require('../services/recetteService');
const tableauDeBord = require('../services/tableauDeBordService');

module.exports = {
  ouvrir: async (req, res) => res.status(201).json(await caisseService.ouvrir(req.body, req.utilisateur)),
  cloturer: async (req, res) => res.json(await caisseService.cloturer(req.body, req.utilisateur)),
  courante: async (req, res) => res.json(await caisseService.sessionCourante(req.utilisateur)),
  sessions: async (req, res) => res.json(await caisseService.sessions(req.utilisateur, req.query)),
  session: async (req, res) => res.json(await caisseService.detailSession(req.params.id, req.utilisateur)),
  recettes: async (req, res) => res.json(await recetteService.consulter(req.utilisateur, req.query)),
  tableauDeBord: async (req, res) => res.json(await tableauDeBord.indicateurs(req.utilisateur, req.query)),
};
