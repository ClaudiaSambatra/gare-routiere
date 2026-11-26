// Lecture de l'identité transmise par l'API Gateway (RG01).
// Le Gateway authentifie l'utilisateur et injecte les en-têtes user-id,
// user-role, municipality-id et citizen-id (ainsi que cooperative-id pour
// les guichetiers et les responsables de coopérative, et gare-id pour le
// personnel rattaché à une gare : gestionnaire, guichetier, agent de quai).
function lireIdentite(req) {
  const userId = req.header('user-id');
  if (!userId) return null;
  return {
    userId,
    role: req.header('user-role'),
    municipalityId: req.header('municipality-id') || process.env.MUNICIPALITY_ID,
    citizenId: req.header('citizen-id') || null,
    cooperativeId: req.header('cooperative-id') || null,
    gareId: req.header('gare-id') ? Number(req.header('gare-id')) : null,
    nom: decodeURIComponent(req.header('user-name') || ''),
  };
}

function contexteGateway(req, res, next) {
  req.utilisateur = lireIdentite(req);
  if (!req.utilisateur) {
    return res.status(401).json({ message: 'Requête non authentifiée par l\'API Gateway' });
  }
  return next();
}

// Pour les pages publiques (tableau des départs, suivi de colis) : l'identité est facultative.
function contextePublic(req, res, next) {
  req.utilisateur = lireIdentite(req) || {
    userId: null, role: 'public', municipalityId: process.env.MUNICIPALITY_ID, gareId: null,
  };
  next();
}

module.exports = { contexteGateway, contextePublic };
