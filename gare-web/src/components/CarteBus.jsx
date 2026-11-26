import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { couleur } from '../utils/theme';
import { useGares } from '../utils/gares';

const GARE = [-21.4405, 47.0855];

// Durée restante calculée par OSRM (API gratuite), en minutes
async function dureeOsrm(bus) {
  const url = `https://router.project-osrm.org/route/v1/driving/${bus.lng},${bus.lat};${bus.destination_lng},${bus.destination_lat}?overview=false`;
  const r = await fetch(url);
  const d = await r.json();
  if (d.code !== 'Ok') throw new Error(d.code);
  return { minutes: Math.round(d.routes[0].duration / 60), km: Math.round(d.routes[0].distance / 1000) };
}

function Recentrer({ position }) {
  const map = useMap();
  useEffect(() => { if (position) map.flyTo(position, 11); }, [position, map]);
  return null;
}

function PopupBus({ bus }) {
  const [trajet, setTrajet] = useState(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    if (bus.statut !== 'en_route') return;
    dureeOsrm(bus).then(setTrajet).catch(() => setErreur(true));
    // On ne recalcule pas à chaque position : une fois à l'ouverture suffit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus.immatriculation]);
  return (
    <div>
      <strong>{bus.immatriculation}</strong><br />
      {bus.ligne}<br />
      {bus.statut === 'arrive' ? 'Arrivé à destination' : `Trajet effectué : ${bus.avancement} %`}<br />
      {trajet && <>Arrivée estimée dans {Math.floor(trajet.minutes / 60)} h {trajet.minutes % 60} min ({trajet.km} km)</>}
      {erreur && <small>Durée indisponible (OSRM injoignable)</small>}
    </div>
  );
}

// Positions des bus en temps réel, reçues du WebSocket bus-traffic du Service Flotte (US20)
export default function CarteBus({ hauteur = 420 }) {
  const gares = useGares();
  const [bus, setBus] = useState([]);
  const [connecte, setConnecte] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [cible, setCible] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let ws;
    let arret = false;
    let relance;
    const ouvrir = () => {
      const protocole = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${protocole}://${window.location.host}/serviceflotte/ws/bus-traffic`);
      ws.onopen = () => setConnecte(true);
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.type === 'positions') setBus(m.bus);
      };
      ws.onclose = () => {
        setConnecte(false);
        if (!arret) relance = setTimeout(ouvrir, 3000);
      };
    };
    ouvrir();
    return () => { arret = true; clearTimeout(relance); ws?.close(); };
  }, []);

  // Géocodage d'un lieu avec Nominatim (API gratuite d'OpenStreetMap)
  async function chercher(e) {
    e.preventDefault();
    if (!recherche.trim()) return;
    setMessage(null);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mg&q=${encodeURIComponent(recherche)}`);
      const [lieu] = await r.json();
      if (!lieu) { setMessage('Lieu introuvable'); return; }
      setCible([Number(lieu.lat), Number(lieu.lon)]);
    } catch {
      setMessage('Recherche indisponible (pas de connexion Internet ?)');
    }
  }

  return (
    <div className="carte-bus">
      <div className="barre-carte">
        <span className={`point ${connecte ? 'vert' : 'rouge'}`} />
        {connecte ? `${bus.filter((b) => b.statut === 'en_route').length} bus en route` : 'Connexion au suivi des bus…'}
        <form onSubmit={chercher} className="ligne-form">
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un lieu (ex. Ambalavao)" />
          <button className="btn btn-clair" type="submit">Chercher</button>
        </form>
        {message && <small className="erreur-texte">{message}</small>}
      </div>
      <MapContainer center={GARE} zoom={7} style={{ height: hauteur }} scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recentrer position={cible} />
        {gares.filter((g) => g.latitude && g.statut_gare === 'active').map((g) => (
          <CircleMarker key={g.id_gare} center={[Number(g.latitude), Number(g.longitude)]} radius={9}
            pathOptions={{ color: couleur('primaire-fonce'), fillColor: couleur('primaire'), fillOpacity: 0.9 }}>
            <Tooltip permanent direction="top">{g.nom}</Tooltip>
          </CircleMarker>
        ))}
        {bus.map((b) => (
          <CircleMarker key={b.immatriculation} center={[b.lat, b.lng]} radius={7}
            pathOptions={{ color: b.statut === 'arrive' ? couleur('gris') : couleur('accent-fonce'), fillColor: b.statut === 'arrive' ? '#cfd8cd' : couleur('accent'), fillOpacity: 1 }}>
            <Tooltip direction="right">{b.immatriculation} → {b.destination}</Tooltip>
            <Popup><PopupBus bus={b} /></Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
