const colisService = require('../services/colisService');

module.exports = {
  enregistrer: async (req, res) => res.status(201).json(await colisService.enregistrer(req.body, req.utilisateur)),
  rechercher: async (req, res) => res.json(await colisService.rechercher(req.utilisateur, req.query)),
  detail: async (req, res) => res.json(await colisService.detail(req.params.id)),
  changerStatut: async (req, res) => res.json(await colisService.changerStatut(req.params.id, req.body, req.utilisateur)),
  suivre: async (req, res) => res.json(await colisService.suivrePublic(req.params.code)),
};
