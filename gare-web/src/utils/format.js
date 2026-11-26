export const ariary = (n) => `${Number(n || 0).toLocaleString('fr-FR')} Ar`;

export const heure = (d) => (d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—');

export const dateHeure = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export const aujourdhui = () => new Date().toLocaleDateString('sv-SE');

// Valeur par défaut d'un champ datetime-local (heure locale)
export const dansMinutes = (minutes) => {
  const d = new Date(Date.now() + minutes * 60000);
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const LIBELLES_DEPART = {
  programme: 'Programmé',
  en_chargement: 'Embarquement',
  complet: 'Complet',
  parti: 'Parti',
  annule: 'Annulé',
};

export const LIBELLES_BILLET = { reserve: 'Réservé', paye: 'Payé', embarque: 'Embarqué', annule: 'Annulé' };

export const LIBELLES_COLIS = {
  enregistre: 'Enregistré',
  charge: 'Chargé',
  en_route: 'En route',
  arrive: 'Arrivé',
  livre: 'Livré',
};

export const ORDRE_COLIS = ['enregistre', 'charge', 'en_route', 'arrive', 'livre'];

export const LIBELLES_ROLE = {
  gestionnaire: 'Gestionnaire de la gare',
  guichetier: 'Guichetier',
  agent_quai: 'Agent de quai',
  cooperative: 'Responsable de coopérative',
  voyageur: 'Voyageur',
  commune: 'Service transport de la Commune',
};

// Page d'accueil de chaque rôle après la connexion
export const ACCUEIL = {
  gestionnaire: '/tableau-de-bord',
  commune: '/tableau-de-bord',
  guichetier: '/guichet',
  agent_quai: '/quai',
  cooperative: '/planification',
  voyageur: '/reserver',
};

// « à l'instant », « il y a 25 min », « il y a 3 h », « hier à 14:05 », « 21 nov. »
export function tempsRelatif(date, maintenant = new Date()) {
  const d = new Date(date);
  const minutes = Math.round((maintenant - d) / 60000);
  if (minutes < 1) return 'à l\'instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60 && d.getDate() === maintenant.getDate()) return `il y a ${Math.floor(minutes / 60)} h`;
  const hier = new Date(maintenant); hier.setDate(hier.getDate() - 1);
  if (d.toDateString() === hier.toDateString()) return `hier à ${heure(d)}`;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// Regroupe une liste par jour : « Aujourd'hui », « Hier », « Lundi 16 novembre »…
export function libelleJour(date, maintenant = new Date()) {
  const d = new Date(date);
  const hier = new Date(maintenant); hier.setDate(hier.getDate() - 1);
  if (d.toDateString() === maintenant.toDateString()) return 'Aujourd\'hui';
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  const texte = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export const estRecent = (date, heures = 24) => Date.now() - new Date(date) < heures * 3600000;
