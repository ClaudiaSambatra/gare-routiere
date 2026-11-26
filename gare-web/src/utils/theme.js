// Lit les couleurs de la palette définie dans styles.css (:root),
// pour que les graphiques et la carte suivent automatiquement le thème.
export function couleur(nom) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${nom}`).trim();
}

// Thème de couleur (bleu par défaut, vert I-zotra en option), mémorisé dans le navigateur
export const THEME_DEFAUT = 'bleu';
export const THEMES = [
  { id: 'bleu', libelle: 'Bleu', echantillon: '#1d5fbf' },
  { id: 'vert', libelle: 'Vert', echantillon: '#098e00' },
];
const CLE = 'idia_theme_v2';

export function themeCourant() {
  return localStorage.getItem(CLE) || THEME_DEFAUT;
}

export function appliquerTheme(id) {
  if (id === 'vert') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  localStorage.setItem(CLE, id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = THEMES.find((t) => t.id === id)?.echantillon || '#1d5fbf';
}
