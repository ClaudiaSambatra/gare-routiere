// Erreur liée à une règle de gestion : son message est affiché tel quel à l'utilisateur.
class ErreurMetier extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Transmet les erreurs des contrôleurs asynchrones au gestionnaire d'erreurs d'Express.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// eslint-disable-next-line no-unused-vars
function gestionnaireErreurs(err, req, res, next) {
  if (err instanceof ErreurMetier) {
    return res.status(err.status).json({ message: err.message });
  }
  if (err.isAxiosError) {
    const status = err.response?.status;
    const message = err.response?.data?.message;
    if (status && status < 500 && message) return res.status(status).json({ message });
    console.error('[Service Flotte]', err.message);
    return res.status(502).json({ message: 'Service de la plateforme communale indisponible' });
  }
  console.error(err);
  return res.status(500).json({ message: 'Erreur interne du Service Gare' });
}

module.exports = { ErreurMetier, asyncHandler, gestionnaireErreurs };
