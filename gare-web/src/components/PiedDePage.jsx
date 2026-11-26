import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MARQUE } from '../utils/marque';
import { choisirGare, useGares } from '../utils/gares';
import { THEMES } from '../utils/theme';
import { LogoSymbole } from './Logo';
import Icone from './Icone';

const LIENS_VOYAGEURS = [
  ['/departs', 'bus', 'Départs du jour'],
  ['/suivi', 'colis', 'Suivre un colis'],
  ['/carte', 'carte', 'Carte des bus'],
  ['/annonces', 'annonce', 'Annonces'],
];
const PAIEMENTS = ['MVola', 'Orange Money', 'Airtel Money', 'Espèces au guichet'];

// Pied de page : présentation, liens utiles, gares, partenaires et choix de couleur
export default function PiedDePage({ theme, onTheme }) {
  const { utilisateur } = useAuth();
  const navigate = useNavigate();
  const gares = useGares().filter((g) => g.statut_gare === 'active');
  const annee = new Date().getFullYear();

  const voirGare = (id) => {
    choisirGare(id);
    navigate('/departs');
    window.scrollTo({ top: 0 });
  };

  return (
    <footer className="pied">
      <div className="pied-colonnes">
        <section className="pied-marque">
          <Link to="/" className="pied-logo">
            <LogoSymbole taille={40} />
            <span><b>{MARQUE.nom}</b><small>{MARQUE.slogan}</small></span>
          </Link>
          <p>
            Billets à QR code, réservation par mobile money, colis suivis et départs en temps réel
            dans les gares routières de {MARQUE.ville}.
          </p>
          <div className="pied-paiements" aria-label="Moyens de paiement acceptés">
            {PAIEMENTS.map((p) => <span key={p}>{p}</span>)}
          </div>
        </section>

        <nav className="pied-bloc" aria-label="Voyageurs">
          <h3>Voyageurs</h3>
          <ul>
            {LIENS_VOYAGEURS.map(([to, icone, libelle]) => (
              <li key={to}><Link to={to}><Icone nom={icone} taille={16} />{libelle}</Link></li>
            ))}
            <li>
              <Link to={utilisateur?.role === 'voyageur' ? '/reserver' : '/connexion'}>
                <Icone nom="billet" taille={16} />Réserver ma place
              </Link>
            </li>
          </ul>
        </nav>

        <nav className="pied-bloc" aria-label="Nos gares">
          <h3>Nos gares</h3>
          <ul>
            {gares.map((g) => (
              <li key={g.id_gare}>
                <button type="button" className="lien-pied" onClick={() => voirGare(g.id_gare)}>
                  <Icone nom="quai" taille={16} />
                  <span>{g.nom}<small>{g.departs_actifs} départ{g.departs_actifs > 1 ? 's' : ''} en cours</small></span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section className="pied-bloc">
          <h3>Partenaires</h3>
          <ul className="pied-partenaires">
            <li><Icone nom="bouclier" taille={16} />Commune de {MARQUE.ville}</li>
            <li><Icone nom="graphique" taille={16} />ILAFITANY FABLAB</li>
            <li><Icone nom="utilisateurs" taille={16} />Université de {MARQUE.ville}</li>
          </ul>
          {!utilisateur && (
            <Link to="/connexion" className="btn btn-petit btn-clair pied-pro">Espace professionnel <Icone nom="fleche" taille={14} /></Link>
          )}
        </section>
      </div>

      <div className="pied-bas">
        <div className="pied-bas-interieur">
          <span>© {annee} {MARQUE.nom} · Commune de {MARQUE.ville} · Plateforme numérique communale</span>
          <div className="choix-theme" role="group" aria-label="Couleur de l'application">
            Couleur :
            {THEMES.map((t) => (
              <button key={t.id} type="button" className={theme === t.id ? 'actif' : ''} onClick={() => onTheme(t.id)} aria-pressed={theme === t.id}>
                <i style={{ background: t.echantillon }} />{t.libelle}
              </button>
            ))}
          </div>
          <button type="button" className="haut-de-page" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            Haut de page <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
