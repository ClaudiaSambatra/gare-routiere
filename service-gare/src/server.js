require('dotenv').config();
const http = require('http');
const app = require('./app');
const { initialiserSockets, ecouterServiceFlotte, diffuser } = require('./sockets');
const billetService = require('./services/billetService');

const PORT = Number(process.env.PORT || 5030);
const serveur = http.createServer(app);
initialiserSockets(serveur);

// Événements du Service Flotte et du Service Paiement
ecouterServiceFlotte({
  new_paiement: (p) => billetService.traiterPaiement(p),
  new_affectation: (a) => diffuser(a.municipality_id, 'affectation:maj', a),
});

// RG10 : contrôle des réservations en ligne expirées chaque minute
setInterval(() => {
  billetService.annulerReservationsExpirees()
    .then((n) => n && console.log(`${n} réservation(s) en ligne expirée(s) annulée(s)`))
    .catch((e) => console.error('RG10', e.message));
}, 60 * 1000);

serveur.listen(PORT, () => console.log(`Service Gare sur http://localhost:${PORT}/gare`));
