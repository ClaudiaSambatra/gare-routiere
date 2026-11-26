// Plateforme communale simulée (environnement de développement et de test).
//  - /auth/*          : authentification (comptes de démonstration)
//  - /gare/*          : API Gateway → Service Gare, avec injection des en-têtes d'identité
//  - /serviceflotte/* : Service Flotte simulé (+ Socket.IO et WebSocket bus-traffic)
//  - /paiement/*      : Service Paiement simulé
const http = require('http');
const { EventEmitter } = require('events');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { Server } = require('socket.io');
const d = require('./donnees');
const { creerServiceFlotte } = require('./serviceFlotte');
const { creerServicePaiement } = require('./servicePaiement');
const { creerBusTraffic } = require('./busTraffic');

const PORT = Number(process.env.PORT || 5000);
const SERVICE_GARE_URL = process.env.SERVICE_GARE_URL || 'http://localhost:5030';
const JWT_SECRET = process.env.JWT_SECRET || 'secret-de-demonstration';
const MOT_DE_PASSE_DEMO = 'demo123';
const ENTETES_IDENTITE = ['user-id', 'user-role', 'municipality-id', 'citizen-id', 'cooperative-id', 'gare-id', 'user-name'];

const evenements = new EventEmitter();
const app = express();
app.use(cors());
app.use(morgan('dev'));

function lireJeton(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(h.slice(7), JWT_SECRET);
  } catch {
    return null;
  }
}

// --- API Gateway → Service Gare -------------------------------------------
// Le Gateway retire toute identité envoyée par le client, puis injecte celle
// du jeton vérifié. Le Service Gare n'a donc jamais à gérer de mot de passe.
const proxyGare = createProxyMiddleware({
  target: SERVICE_GARE_URL,
  changeOrigin: true,
  ws: true,
  pathFilter: '/gare',
  on: {
    proxyReq(proxyReq, req) {
      ENTETES_IDENTITE.forEach((e) => proxyReq.removeHeader(e));
      proxyReq.removeHeader('authorization');
      const u = lireJeton(req);
      if (!u) return;
      proxyReq.setHeader('user-id', u.id);
      proxyReq.setHeader('user-role', u.role);
      proxyReq.setHeader('municipality-id', u.municipalityId);
      proxyReq.setHeader('user-name', encodeURIComponent(u.nom));
      if (u.citizenId) proxyReq.setHeader('citizen-id', u.citizenId);
      if (u.cooperativeId) proxyReq.setHeader('cooperative-id', u.cooperativeId);
      if (u.gareId) proxyReq.setHeader('gare-id', String(u.gareId));
    },
    error(err, req, res) {
      if (res.writeHead && !res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Service Gare indisponible' }));
      }
    },
  },
});
app.use(proxyGare);

app.use(express.json());

// --- Authentification -------------------------------------------------------
app.post('/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = d.UTILISATEURS.find((x) => x.username === username);
  if (!u || password !== MOT_DE_PASSE_DEMO) {
    return res.status(401).json({ message: 'Identifiant ou mot de passe incorrect' });
  }
  const token = jwt.sign(u, JWT_SECRET, { expiresIn: '12h' });
  return res.json({ token, utilisateur: u });
});

app.get('/auth/moi', (req, res) => {
  const u = lireJeton(req);
  return u ? res.json(u) : res.status(401).json({ message: 'Non authentifié' });
});

app.get('/auth/comptes-demo', (req, res) => {
  res.json(d.UTILISATEURS.map(({ username, nom, role, gareId }) => ({ username, nom, role, gareId })));
});

// --- Services de la plateforme ---------------------------------------------
app.use('/serviceflotte', creerServiceFlotte(evenements));
app.use('/paiement', creerServicePaiement(evenements));

app.get('/', (req, res) => res.json({ plateforme: 'ILAFITANY (simulée)', services: ['gare', 'serviceflotte', 'paiement'] }));

// --- Temps réel -------------------------------------------------------------
const server = http.createServer(app);

// Socket.IO du Service Flotte : new_affectation, new_paiement
const io = new Server(server, { path: '/serviceflotte/socket.io', cors: { origin: '*' }, destroyUpgrade: false });
evenements.on('new_affectation', (a) => io.emit('new_affectation', a));
evenements.on('new_paiement', (p) => io.emit('new_paiement', p));

const busTraffic = creerBusTraffic(evenements);

server.on('upgrade', (req, socket, head) => {
  if (req.url.startsWith('/gare')) {
    proxyGare.upgrade(req, socket, head);
  } else if (req.url.startsWith('/serviceflotte/ws/bus-traffic')) {
    busTraffic.handleUpgrade(req, socket, head, (ws) => busTraffic.emit('connection', ws, req));
  }
});

server.listen(PORT, () => {
  console.log(`Plateforme simulée sur http://localhost:${PORT} (Service Gare : ${SERVICE_GARE_URL})`);
});
