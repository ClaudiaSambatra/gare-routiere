import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import socket, { connecter, MUNICIPALITY_ID } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { ariary, heure, LIBELLES_DEPART } from '../utils/format';
import Icone from '../components/Icone';
import { MARQUE } from '../utils/marque';
import { useGareChoisie, useGares } from '../utils/gares';

const SERVICES = [
  ['billet', 'Billet à QR code', 'Votre place est attribuée à vous seul. Fini les doubles ventes : le billet est contrôlé à l\'embarquement.'],
  ['telephone', 'Réservation mobile money', 'Choisissez votre place en ligne et payez avec MVola, Orange Money ou Airtel Money, sans vous déplacer.'],
  ['colis', 'Colis suivis', 'Chaque colis reçoit un code de suivi. Le destinataire est averti à l\'arrivée et seul lui peut le retirer.'],
  ['horloge', 'Départs en temps réel', 'Heure, quai et places libres sont mis à jour en direct, ici comme sur les écrans de la gare.'],
];

const ETAPES = [
  ['Choisissez votre départ', 'Destination, heure et place sur le plan du véhicule.'],
  ['Payez par mobile money', 'Validez le paiement sur votre téléphone : la place vous est réservée.'],
  ['Présentez votre QR code', 'À l\'embarquement, l\'agent de quai scanne votre billet.'],
];

// Page d'accueil publique de la gare routière
export default function Accueil() {
  const { utilisateur } = useAuth();
  const lienReserver = utilisateur?.role === 'voyageur' ? '/reserver' : '/connexion';
  const navigate = useNavigate();
  const [departs, setDeparts] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [code, setCode] = useState('');
  const [destinationCherchee, setDestinationCherchee] = useState('');
  const [gare, choisirGare] = useGareChoisie();
  const gares = useGares().filter((g) => g.statut_gare === 'active');

  // Les sections apparaissent en douceur quand on fait défiler la page
  useEffect(() => {
    const observateur = new IntersectionObserver((entrees) => entrees.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('visible'); observateur.unobserve(e.target); }
    }), { threshold: 0.12 });
    document.querySelectorAll('.apparition:not(.visible)').forEach((el) => observateur.observe(el));
    return () => observateur.disconnect();
  });

  useEffect(() => {
    const charger = () => api.get('/departs/aujourdhui').then((r) => setDeparts(r.data)).catch(() => {});
    charger();
    api.get('/destinations').then((r) => setDestinations(r.data)).catch(() => {});
    const deconnecter = connecter(MUNICIPALITY_ID);
    ['depart:nouveau', 'depart:places', 'depart:maj'].forEach((e) => socket.on(e, charger));
    return () => {
      ['depart:nouveau', 'depart:places', 'depart:maj'].forEach((e) => socket.off(e, charger));
      deconnecter();
    };
  }, []);

  const prochains = departs
    .filter((d) => !gare || d.id_gare === Number(gare))
    .filter((d) => ['programme', 'en_chargement', 'complet'].includes(d.statut_depart))
    .sort((a, b) => new Date(a.date_heure_prevue) - new Date(b.date_heure_prevue))
    .slice(0, 5);

  function rechercher(e) {
    e.preventDefault();
    navigate(destinationCherchee ? `/departs?destination=${encodeURIComponent(destinationCherchee)}` : '/departs');
  }

  return (
    <div className="accueil">
      <section className="heros">
        <div className="heros-texte">
          <h1 className="titre-anime"><span className="mot">Voyagez</span> <span className="mot orange">sereinement</span></h1>
          <p className="chapo">Trouvez votre départ, réservez votre place et suivez vos colis.</p>
          <form className="recherche-trajet" onSubmit={rechercher}>
            <label>
              <span><Icone nom="carte" taille={16} /> Où allez-vous ?</span>
              <select value={destinationCherchee} onChange={(e) => setDestinationCherchee(e.target.value)}>
                <option value="">Toutes les destinations</option>
                {destinations.map((d) => <option key={d.destination} value={d.destination}>{d.destination}</option>)}
              </select>
            </label>
            <label>
              <span><Icone nom="quai" taille={16} /> Gare de départ</span>
              <select value={gare} onChange={(e) => choisirGare(e.target.value)}>
                <option value="">Toutes les gares</option>
                {gares.map((g) => <option key={g.id_gare} value={g.id_gare}>{g.nom}</option>)}
              </select>
            </label>
            <button type="submit" className="btn btn-heros"><Icone nom="recherche" taille={20} /> Rechercher</button>
          </form>
        </div>

        <aside className="carte panneau-direct">
          <div className="titre-section">
            <h2><span className="point vert pulse" /> Prochains départs</h2>
            <Link to="/departs" className="lien-fleche">Tout voir <Icone nom="fleche" taille={16} /></Link>
          </div>
          {prochains.length === 0 ? (
            <p className="vide">Aucun départ programmé pour le moment.</p>
          ) : (
            <ul className="mini-departs">
              {prochains.map((d) => (
                <li key={d.id_depart}>
                  <span className="heure">{heure(d.date_heure_prevue)}</span>
                  <span className="destination">
                    {d.destination}
                    <small>{!gare && <b className="badge-gare" title={d.nom_gare}>{d.code_gare}</b>}Quai {d.code_quai} · {d.immatriculation}</small>
                  </span>
                  <span className={`etat-mini etat-mini-${d.statut_depart}`}>
                    {d.statut_depart === 'complet' ? LIBELLES_DEPART.complet : `${d.places_libres} places`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form className="suivi-rapide" onSubmit={(e) => { e.preventDefault(); if (code.trim()) navigate(`/suivi/${code.trim().toUpperCase()}`); }}>
            <label htmlFor="code-colis">Suivre un colis</label>
            <div className="ligne-form">
              <input id="code-colis" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code de suivi, ex. CLAB23CD45" />
              <button type="submit" className="btn" aria-label="Suivre ce colis"><Icone nom="recherche" taille={18} /></button>
            </div>
          </form>
        </aside>
              <div className="route-animee" aria-hidden="true">
          <div className="route" />
          <svg className="bus-anime" viewBox="0 0 64 40" width="58" height="36">
            <rect x="2" y="4" width="56" height="26" rx="7" fill="var(--primaire)" />
            <rect x="8" y="9" width="12" height="9" rx="2" fill="#fff" opacity=".9" />
            <rect x="23" y="9" width="12" height="9" rx="2" fill="#fff" opacity=".9" />
            <rect x="38" y="9" width="14" height="9" rx="2" fill="#fff" opacity=".9" />
            <rect x="53" y="20" width="5" height="4" rx="1" fill="var(--accent)" />
            <circle className="roue" cx="15" cy="31" r="5" fill="#1e293b" stroke="#fff" strokeWidth="2" />
            <circle className="roue" cx="46" cy="31" r="5" fill="#1e293b" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>
</section>

      <section className="bloc apparition">
        <div className="entete-bloc"><h2 className="titre-bloc">Nos <span className="orange">services</span></h2><p>Tout ce dont vous avez besoin pour voyager ou envoyer un colis depuis Fianarantsoa.</p></div>
        <div className="grille-services">
          {SERVICES.map(([icone, titre, texte]) => (
            <article key={titre} className="carte service">
              <div className="pastille-icone"><Icone nom={icone} taille={26} /></div>
              <h3>{titre}</h3>
              <p>{texte}</p>
            </article>
          ))}
        </div>
      </section>

      {gares.length > 0 && (
        <section className="bloc apparition">
          <div className="entete-bloc"><h2 className="titre-bloc">Nos <span className="orange">gares</span></h2><p>Choisissez votre gare pour voir ses départs en direct.</p></div>
          <div className="grille-nos-gares">
            {gares.map((g) => {
              const aVenir = departs.filter((d) => d.id_gare === g.id_gare && ['programme', 'en_chargement', 'complet'].includes(d.statut_depart));
              return (
                <button key={g.id_gare} type="button" className={`nos-gares-carte${gare === String(g.id_gare) ? ' choisie' : ''}`}
                  onClick={() => { choisirGare(String(g.id_gare)); navigate('/departs'); }}>
                  <span className="pastille-icone"><Icone nom="quai" taille={24} /></span>
                  <span className="nos-gares-texte">
                    <strong>{g.nom}</strong>
                    <small>{g.adresse || MARQUE.ville}</small>
                  </span>
                  <span className="nos-gares-chiffre"><b>{aVenir.length}</b>départ{aVenir.length > 1 ? 's' : ''} à venir</span>
                  <Icone nom="fleche" taille={18} />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {destinations.length > 0 && (
        <section className="bloc apparition">
          <div className="entete-bloc"><h2 className="titre-bloc">Destinations <span className="orange">desservies</span></h2><p>Cliquez sur une ville pour voir les prochains départs.</p></div>
          <div className="grille-destinations">
            {destinations.map((d) => (
              <Link key={d.destination} to={`/departs?destination=${encodeURIComponent(d.destination)}`} className="destination-carte">
                <Icone nom="carte" taille={22} />
                <div>
                  <strong>{d.destination}</strong>
                  <small>{d.nb_cooperatives} coopérative{d.nb_cooperatives > 1 ? 's' : ''}</small>
                </div>
                <span className="prix">à partir de<b>{ariary(d.prix_min)}</b></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="bloc etapes-bloc apparition">
        <div className="entete-bloc"><h2 className="titre-bloc">Réserver en <span className="orange">3 étapes</span></h2><p>Votre place est garantie avant même d'arriver à la gare.</p></div>
        <ol className="etapes">
          {ETAPES.map(([titre, texte], i) => (
            <li key={titre}><span className="numero">{i + 1}</span><h3>{titre}</h3><p>{texte}</p></li>
          ))}
        </ol>
        <div className="centre">
          <Link to={lienReserver} className="btn btn-heros">Commencer ma réservation <Icone nom="fleche" taille={20} /></Link>
        </div>
      </section>


    </div>
  );
}
