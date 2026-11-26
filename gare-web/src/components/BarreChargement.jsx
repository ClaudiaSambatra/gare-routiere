import { useEffect, useState } from 'react';
import api from '../services/api';

// Fine barre animée en haut de l'écran tant qu'une requête est en cours
let enCours = 0;
const abonnes = new Set();
const notifier = () => abonnes.forEach((f) => f(enCours > 0));
api.interceptors.request.use((c) => { enCours += 1; notifier(); return c; });
api.interceptors.response.use(
  (r) => { enCours = Math.max(0, enCours - 1); notifier(); return r; },
  (e) => { enCours = Math.max(0, enCours - 1); notifier(); return Promise.reject(e); },
);

export default function BarreChargement() {
  const [actif, setActif] = useState(false);
  useEffect(() => {
    // Un court délai évite un clignotement pour les requêtes très rapides
    let t;
    const f = (v) => { clearTimeout(t); t = setTimeout(() => setActif(v), v ? 150 : 0); };
    abonnes.add(f);
    return () => { abonnes.delete(f); clearTimeout(t); };
  }, []);
  return <div className={`barre-chargement${actif ? ' active' : ''}`} aria-hidden="true" />;
}
