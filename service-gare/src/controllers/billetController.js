const billetService = require('../services/billetService');

module.exports = {
  vendre: async (req, res) => res.status(201).json(await billetService.vendreAuGuichet(req.body, req.utilisateur)),
  reserverEnLigne: async (req, res) => res.status(201).json(await billetService.reserverEnLigne(req.body, req.utilisateur)),
  annuler: async (req, res) => res.json(await billetService.annuler(req.params.id, req.body?.motif, req.utilisateur)),
  verifierQr: async (req, res) => res.json(await billetService.verifierQr(req.body.qrCode, req.body.idDepart, req.utilisateur)),
  trouver: async (req, res) => res.json(await billetService.trouver(req.params.id, req.utilisateur)),
  parDepart: async (req, res) => res.json(await billetService.parDepart(req.params.id)),
  mesBillets: async (req, res) => res.json(await billetService.mesBillets(req.utilisateur)),
};
