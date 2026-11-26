// Endpoints du Service Gare (mémoire, tableau « Endpoints du Service Gare »)
const express = require('express');
const { contexteGateway, contextePublic } = require('../middlewares/contexteGateway');
const { autoriser } = require('../middlewares/autoriser');
const { asyncHandler: a } = require('../utils/erreurs');
const departs = require('../controllers/departController');
const billets = require('../controllers/billetController');
const colis = require('../controllers/colisController');
const caisse = require('../controllers/caisseController');
const ref = require('../controllers/referentielController');

const TOUS = ['gestionnaire', 'agent_quai', 'cooperative', 'guichetier', 'voyageur', 'commune'];
const r = express.Router();

// --- Pages publiques (tableau des départs, suivi de colis, annonces) --------
r.get('/departs/aujourdhui', contextePublic, a(departs.duJour));
r.get('/colis/suivi/:code', contextePublic, a(colis.suivre));
r.get('/annonces', contextePublic, a(ref.annonces));
r.get('/destinations', contextePublic, a(ref.destinations));
r.get('/gares', contextePublic, a(ref.gares));

// --- À partir d'ici, l'identité transmise par l'API Gateway est obligatoire (RG01)
r.use(contexteGateway);
r.get('/moi', ref.moi);

// Référentiels
r.post('/gares', autoriser('commune'), a(ref.creerGare));
r.put('/gares/:id', autoriser('commune'), a(ref.modifierGare));
r.get('/quais', autoriser(...TOUS), a(ref.quais));
r.post('/quais', autoriser('gestionnaire'), a(ref.creerQuai));
r.put('/quais/:id', autoriser('gestionnaire'), a(ref.modifierQuai));
r.get('/tarifs', autoriser(...TOUS), a(ref.tarifs));
r.post('/tarifs', autoriser('cooperative', 'gestionnaire'), a(ref.creerTarif));
r.put('/tarifs/:id/desactiver', autoriser('cooperative', 'gestionnaire'), a(ref.desactiverTarif));
r.get('/cooperatives', autoriser(...TOUS), a(ref.cooperatives));
r.get('/lignes', autoriser('cooperative', 'gestionnaire'), a(ref.lignes));
r.get('/affectations', autoriser('gestionnaire', 'cooperative', 'agent_quai'), a(departs.affectations));

// Départs
r.get('/departs', autoriser(...TOUS), a(departs.rechercher));
r.post('/departs', autoriser('gestionnaire', 'cooperative'), a(departs.planifier));
r.get('/departs/:id', autoriser(...TOUS), a(departs.trouver));
r.get('/departs/:id/places', autoriser(...TOUS), a(departs.plan));
r.put('/departs/:id/parti', autoriser('agent_quai', 'gestionnaire'), a(departs.parti));
r.put('/departs/:id/annuler', autoriser('gestionnaire', 'cooperative'), a(departs.annuler));
r.get('/departs/:id/manifeste', autoriser('guichetier', 'agent_quai', 'gestionnaire'), a(departs.manifeste));
r.get('/departs/:id/billets', autoriser('guichetier', 'agent_quai', 'gestionnaire'), a(billets.parDepart));
r.post('/vehicules/entree', autoriser('agent_quai', 'gestionnaire'), a(departs.entreeVehicule));
r.post('/vehicules/verifier-qr', autoriser('agent_quai', 'gestionnaire'), a(departs.verifierQrParking));

// Billetterie
r.post('/billets', autoriser('guichetier'), a(billets.vendre));
r.post('/billets/en-ligne', autoriser('voyageur'), a(billets.reserverEnLigne));
r.get('/billets/mes-billets', autoriser('voyageur'), a(billets.mesBillets));
r.post('/billets/verifier-qr', autoriser('agent_quai'), a(billets.verifierQr));
r.put('/billets/:id/annuler', autoriser('guichetier'), a(billets.annuler));
r.get('/billets/:id', autoriser('guichetier', 'agent_quai', 'gestionnaire', 'voyageur'), a(billets.trouver));

// Colis
r.post('/colis', autoriser('guichetier'), a(colis.enregistrer));
r.get('/colis', autoriser('guichetier', 'agent_quai', 'gestionnaire', 'cooperative'), a(colis.rechercher));
r.get('/colis/:id', autoriser('guichetier', 'agent_quai', 'gestionnaire', 'cooperative'), a(colis.detail));
r.put('/colis/:id/statut', autoriser('guichetier', 'agent_quai'), a(colis.changerStatut));

// Caisse et recettes
r.post('/caisse/ouvrir', autoriser('guichetier'), a(caisse.ouvrir));
r.post('/caisse/cloturer', autoriser('guichetier'), a(caisse.cloturer));
r.get('/caisse/session', autoriser('guichetier'), a(caisse.courante));
r.get('/caisse/sessions', autoriser('guichetier', 'cooperative', 'gestionnaire'), a(caisse.sessions));
r.get('/caisse/sessions/:id', autoriser('guichetier', 'cooperative', 'gestionnaire'), a(caisse.session));
r.get('/recettes', autoriser('cooperative', 'gestionnaire', 'commune'), a(caisse.recettes));
r.get('/tableau-de-bord', autoriser('gestionnaire', 'commune'), a(caisse.tableauDeBord));

// Information et contrôle (fonctions du Service Flotte)
r.post('/annonces', autoriser('gestionnaire'), a(ref.publierAnnonce));
r.get('/infractions', autoriser('agent_quai', 'gestionnaire', 'commune'), a(ref.infractions));
r.post('/infractions', autoriser('agent_quai', 'gestionnaire'), a(ref.signalerInfraction));

module.exports = r;
