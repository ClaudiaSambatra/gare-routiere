// Temps réel : Socket.IO côté serveur (tableau des départs, notifications)
// et abonnement aux événements du Service Flotte (new_paiement, new_affectation).
const { Server } = require('socket.io');
const { io: connecterClient } = require('socket.io-client');

let io = null;

function initialiserSockets(serveurHttp) {
  io = new Server(serveurHttp, {
    path: '/gare/socket.io',
    cors: { origin: process.env.CORS_ORIGIN || '*' },
  });
  io.on('connection', (socket) => {
    // Chaque écran rejoint la salle de sa commune (tableau des départs)
    socket.on('rejoindre', (municipalityId) => socket.join(`mun:${municipalityId}`));
    // Le voyageur connecté reçoit la confirmation de ses paiements
    socket.on('rejoindre-citoyen', (citizenId) => socket.join(`cit:${citizenId}`));
  });
  return io;
}

function diffuser(municipalityId, evenement, donnees) {
  if (io) io.to(`mun:${municipalityId}`).emit(evenement, donnees);
}

function notifierCitoyen(citizenId, evenement, donnees) {
  if (io && citizenId) io.to(`cit:${citizenId}`).emit(evenement, donnees);
}

function ecouterServiceFlotte(gestionnaires) {
  const url = process.env.SERVICE_FLOTTE_SOCKET_URL;
  if (!url) return null;
  const socket = connecterClient(url, {
    path: '/serviceflotte/socket.io',
    auth: { token: process.env.SERVICE_FLOTTE_TOKEN },
    reconnectionDelay: 2000,
  });
  socket.on('connect', () => console.log('Abonné aux événements du Service Flotte'));
  Object.entries(gestionnaires).forEach(([evenement, fn]) => {
    socket.on(evenement, (donnees) => Promise.resolve(fn(donnees)).catch((e) => console.error(evenement, e)));
  });
  return socket;
}

module.exports = { initialiserSockets, diffuser, notifierCitoyen, ecouterServiceFlotte };
