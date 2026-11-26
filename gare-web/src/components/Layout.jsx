import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LIBELLES_ROLE } from '../utils/format';
import BarreChargement from './BarreChargement';
import Icone from './Icone';
import Logo from './Logo';
import PiedDePage from './PiedDePage';
import { MARQUE } from '../utils/marque';
import { appliquerTheme, themeCourant } from '../utils/theme';
import { nomGare, useGares } from '../utils/gares';

const MENUS = {
  public: [['/', 'Accueil'], ['/departs', 'Départs'], ['/annonces', 'Annonces']],
  gestionnaire: [
    ['/tableau-de-bord', 'Tableau de bord'], ['/planification', 'Départs'], ['/quai', 'Contrôle'],
    ['/quais', 'Quais'], ['/tarifs', 'Tarifs'], ['/recettes', 'Recettes'], ['/annonces', 'Annonces'],
    ['/departs', 'Écran public'],
  ],
  commune: [['/tableau-de-bord', 'Activité des gares'], ['/gares', 'Gares'], ['/recettes', 'Recettes'], ['/carte', 'Carte des bus'], ['/departs', 'Départs']],
  guichetier: [['/guichet', 'Billetterie'], ['/colis', 'Colis'], ['/caisse', 'Ma caisse'], ['/departs', 'Départs']],
  agent_quai: [['/quai', 'Contrôle du quai'], ['/departs', 'Départs'], ['/carte', 'Carte des bus']],
  cooperative: [['/planification', 'Départs'], ['/tarifs', 'Tarifs'], ['/recettes', 'Recettes'], ['/carte', 'Carte des bus']],
  voyageur: [['/reserver', 'Réserver'], ['/mes-billets', 'Mes billets'], ['/suivi', 'Suivre un colis'], ['/carte', 'Carte des bus']],
};

// Icône de chaque entrée du menu
const ICONES_MENU = {
  '/': 'maison', '/departs': 'bus', '/suivi': 'colis', '/carte': 'carte', '/annonces': 'annonce',
  '/tableau-de-bord': 'graphique', '/planification': 'calendrier', '/quai': 'qr', '/quais': 'quai',
  '/tarifs': 'tarif', '/gares': 'quai', '/recettes': 'caisse', '/guichet': 'billet', '/colis': 'colis', '/caisse': 'caisse',
  '/reserver': 'billet', '/mes-billets': 'qr',
};

const initiales = (nom = '') => nom.split(' ').filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase();

export default function Layout() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const [theme, setTheme] = useState(themeCourant);
  const changerTheme = (id) => { appliquerTheme(id); setTheme(id); };
  const menu = MENUS[utilisateur?.role] || MENUS.public;
  const { pathname } = useLocation();
  const gares = useGares();
  // Le personnel d'une gare voit le nom de sa gare sous le logo
  const sousTitre = utilisateur?.gareId ? nomGare(gares, utilisateur.gareId) || MARQUE.lieu : MARQUE.lieu;

  // Titre de l'onglet : « Billetterie · I-Dia »
  useEffect(() => {
    const page = Object.values(MENUS).flat().find(([to]) => to === pathname)?.[1];
    const libelle = pathname === '/connexion' ? 'Connexion' : pathname.startsWith('/suivi') ? 'Suivre un colis' : page;
    document.title = !libelle || pathname === '/' ? `${MARQUE.nom} – ${MARQUE.lieu}` : `${libelle} · ${MARQUE.nom}`;
  }, [pathname]);

  return (
    <div className="app">
      <BarreChargement />
      <a href="#contenu" className="lien-evitement">Aller au contenu</a>
      <header className="entete">
        <NavLink to="/" className="marque" onClick={() => setOuvert(false)}>
          <Logo sousTitre={sousTitre} />
        </NavLink>
        <button type="button" className="burger" onClick={() => setOuvert(!ouvert)} aria-label="Menu" aria-expanded={ouvert}>{ouvert ? '✕' : '☰'}</button>
        <nav className={ouvert ? 'ouvert' : ''}>
          {menu.map(([to, libelle]) => (
            <NavLink key={to} to={to} end onClick={() => setOuvert(false)}><Icone nom={ICONES_MENU[to] || 'fleche'} taille={16} />{libelle}</NavLink>
          ))}
        </nav>
        <div className={`compte${utilisateur ? ' connecte' : ''}`}>
          {utilisateur ? (
            <>
              <span className="avatar" title={`${utilisateur.nom} – ${LIBELLES_ROLE[utilisateur.role]}`}>{initiales(utilisateur.nom)}</span>
              <span className="qui">{utilisateur.nom}<small>{LIBELLES_ROLE[utilisateur.role]}</small></span>
              <button type="button" className="btn btn-clair btn-petit" onClick={() => { deconnexion(); navigate('/'); }}>Déconnexion</button>
            </>
          ) : (
            <NavLink to="/connexion" className="btn btn-clair">Se connecter</NavLink>
          )}
        </div>
      </header>
      <main className="contenu entree-page" id="contenu" key={pathname}>
        <Outlet />
      </main>
      <PiedDePage theme={theme} onTheme={changerTheme} />
    </div>
  );
}
