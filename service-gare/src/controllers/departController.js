const departService = require('../services/departService');
const manifeste = require('../services/manifesteService');

module.exports = {
  duJour: async (req, res) => res.json(await departService.duJour(req.utilisateur, req.query)),
  rechercher: async (req, res) => res.json(await departService.rechercher(req.utilisateur, req.query)),
  trouver: async (req, res) => res.json(await departService.trouver(req.params.id)),
  plan: async (req, res) => res.json(await departService.plan(req.params.id)),
  planifier: async (req, res) => res.status(201).json(await departService.planifier(req.body, req.utilisateur)),
  parti: async (req, res) => res.json(await departService.enregistrerSortie(req.params.id, req.utilisateur)),
  annuler: async (req, res) => res.json(await departService.annuler(req.params.id, req.utilisateur)),
  affectations: async (req, res) => res.json(await departService.affectationsPlanifiables(req.utilisateur)),
  entreeVehicule: async (req, res) => res.status(201).json(
    await departService.enregistrerEntree(req.body.immatriculation, req.utilisateur),
  ),
  verifierQrParking: async (req, res) => res.json(await departService.verifierQrParking(req.body.qrCode, req.utilisateur)),
  manifeste: async (req, res) => {
    const m = await manifeste.construire(req.params.id, req.utilisateur);
    if (req.query.format !== 'pdf') return res.json(m);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="manifeste-depart-${m.depart.id_depart}.pdf"`);
    return manifeste.enPdf(m, res);
  },
};
