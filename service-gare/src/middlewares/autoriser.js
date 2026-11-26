// Autorise uniquement les rôles listés, ex. autoriser('guichetier', 'gestionnaire') (RG01)
function autoriser(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.utilisateur.role)) {
      return res.status(403).json({ message: 'Accès refusé pour ce rôle' });
    }
    return next();
  };
}

module.exports = { autoriser };
