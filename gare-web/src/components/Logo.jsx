import { MARQUE } from '../utils/marque';

// Logo I-Dia : une route qui part vers l'horizon, avec un point doré (le voyageur)
export function LogoSymbole({ taille = 36 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="logo-fond" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primaire-vif, #2aa61f)" />
          <stop offset="1" stopColor="var(--primaire, #098e00)" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill="url(#logo-fond)" />
      <path d="M17 40 22 14h4l5 26" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity=".95" />
      <path d="M24 19v3M24 26v3M24 33v3" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".7" />
      <circle cx="33.5" cy="13.5" r="5" fill="var(--accent, #e2a31b)" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

// Logo complet : symbole + nom + sous-titre
export default function Logo({ taille = 36, sousTitre = `${MARQUE.lieu}` }) {
  return (
    <span className="logo">
      <LogoSymbole taille={taille} />
      <span className="logo-texte">
        <span className="logo-nom"><span className="logo-prefixe">{MARQUE.prefixe}</span>{MARQUE.radical}</span>
        {sousTitre && <small>{sousTitre}</small>}
      </span>
    </span>
  );
}
