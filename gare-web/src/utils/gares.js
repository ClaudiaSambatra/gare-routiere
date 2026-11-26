import { useEffect, useState } from 'react';
import api from '../services/api';

// Liste des gares, chargée une seule fois et partagée par tous les écrans
let cache = null;
let enCours = null;
const abonnes = new Set();

export function rechargerGares() {
  enCours = api.get('/gares', { params: { toutes: 'true' } }).then((r) => {
    cache = r.data;
    abonnes.forEach((f) => f(cache));
    return cache;
  }).finally(() => { enCours = null; });
  return enCours;
}

export function useGares() {
  const [gares, setGares] = useState(cache || []);
  useEffect(() => {
    abonnes.add(setGares);
    if (!cache && !enCours) rechargerGares().catch(() => {});
    return () => abonnes.delete(setGares);
  }, []);
  return gares;
}

export const nomGare = (gares, id) => gares.find((g) => g.id_gare === Number(id))?.nom || '';

// Gare choisie par le public (tableau des départs, accueil, réservation) ; '' = toutes les gares
const CLE = 'idia_gare';
const EVENEMENT = 'idia-gare';

// Change la gare choisie partout à la fois (pied de page, accueil, tableau des départs…)
export function choisirGare(id) {
  localStorage.setItem(CLE, id ? String(id) : '');
  window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: id ? String(id) : '' }));
}

export function useGareChoisie() {
  const [gare, setGare] = useState(() => localStorage.getItem(CLE) || '');
  useEffect(() => {
    const suivre = (e) => setGare(e.detail);
    window.addEventListener(EVENEMENT, suivre);
    return () => window.removeEventListener(EVENEMENT, suivre);
  }, []);
  return [gare, choisirGare];
}
