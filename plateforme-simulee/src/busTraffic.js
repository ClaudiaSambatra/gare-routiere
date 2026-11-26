// WebSocket « bus-traffic » simulé : positions des bus en temps réel.
// Un bus commence à rouler dès que sa sortie de la gare est enregistrée.
const { WebSocketServer } = require('ws');
const d = require('./donnees');

const PERIODE_MS = 3000;
const DUREE_SIMULEE_MS = 10 * 60 * 1000; // un trajet complet est simulé en 10 minutes

function creerBusTraffic(evenements) {
  const wss = new WebSocketServer({ noServer: true });
  const trajets = new Map();

  function demarrer(immatriculation) {
    const aff = d.AFFECTATIONS.find((a) => a.immatriculation === immatriculation);
    if (!aff) return;
    const ligne = d.LIGNES.find((l) => l.id === aff.id_ligne);
    trajets.set(immatriculation, { aff, ligne, debut: Date.now() });
  }

  // Deux bus sont déjà en route au démarrage, pour que la carte ne soit pas vide.
  demarrer('4410 TBA');
  demarrer('6650 TBA');
  trajets.forEach((t) => { t.debut -= DUREE_SIMULEE_MS * 0.3; });

  evenements.on('sortie_vehicule', (h) => demarrer(h.immatriculation));

  function positions() {
    const maintenant = Date.now();
    const liste = [];
    trajets.forEach((t, immatriculation) => {
      const avancement = Math.min(1, (maintenant - t.debut) / DUREE_SIMULEE_MS);
      const [a, b] = t.ligne.stops;
      liste.push({
        immatriculation,
        id_cooperative: t.aff.id_cooperative,
        ligne: t.ligne.nom,
        destination: b.nom,
        destination_lat: b.lat,
        destination_lng: b.lng,
        lat: a.lat + (b.lat - a.lat) * avancement,
        lng: a.lng + (b.lng - a.lng) * avancement,
        avancement: Math.round(avancement * 100),
        statut: avancement >= 1 ? 'arrive' : 'en_route',
        horodatage: new Date(maintenant).toISOString(),
      });
      if (avancement >= 1 && maintenant - t.debut > DUREE_SIMULEE_MS * 1.5) trajets.delete(immatriculation);
    });
    return liste;
  }

  setInterval(() => {
    const message = JSON.stringify({ type: 'positions', bus: positions() });
    wss.clients.forEach((c) => { if (c.readyState === 1) c.send(message); });
  }, PERIODE_MS);

  wss.on('connection', (ws) => ws.send(JSON.stringify({ type: 'positions', bus: positions() })));

  return wss;
}

module.exports = { creerBusTraffic };
