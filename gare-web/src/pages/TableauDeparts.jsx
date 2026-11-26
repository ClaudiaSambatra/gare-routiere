import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { messageErreur } from '../services/api';
import socket, { connecter, MUNICIPALITY_ID } from '../services/socket';
import { heure, LIBELLES_DEPART } from '../utils/format';
import Alerte from '../components/Alerte';
import Logo from '../components/Logo';
import DefilementAnnonces from '../components/DefilementAnnonces';
import SelecteurGare from '../components/SelecteurGare';
import { nomGare, useGareChoisie, useGares } from '../utils/gares';
import { useAuth } from '../context/AuthContext';

// « dans 25 min », « dans 1 h 10 », « maintenant »
function compteARebours(date, maintenant) {
  const minutes = Math.round((new Date(date) - maintenant) / 60000);
  if (minutes < -5) {
    const retard = -minutes;
    return retard < 60 ? `retard ${retard} min` : `retard ${Math.floor(retard / 60)} h ${String(retard % 60).padStart(2, '0')}`;
  }
  if (minutes <= 0) return 'maintenant';
  if (minutes < 60) return `dans ${minutes} min`;
  return `dans ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

const trier = (liste) => [...liste].sort((a, b) => new Date(a.date_heure_prevue) - new Date(b.date_heure_prevue));

// Tableau des départs du jour, mis à jour en temps réel (US05).
// Chaque vente met à jour le nombre de places libres sur tous les écrans, sans recharger la page.
export default function TableauDeparts({ plein = false }) {
  const [departs, setDeparts] = useState([]);
  const [erreur, setErreur] = useState(null);
  const [annonces, setAnnonces] = useState([]);
  const [eclairs, setEclairs] = useState({});
  const [maintenant, setMaintenant] = useState(new Date());
  const { utilisateur } = useAuth();
  const gares = useGares();
  const [parametres] = useSearchParams();
  const [filtre, setFiltre] = useState(parametres.get('destination') || '');
  const [gareChoisie, choisirGare] = useGareChoisie();
  // Écran d'une gare : /affichage?gare=1 ; personnel : sa gare ; public : la gare choisie (ou toutes)
  const gare = parametres.get('gare') || (utilisateur?.gareId ? String(utilisateur.gareId) : gareChoisie);

  useEffect(() => {
    api.get('/departs/aujourdhui').then((res) => setDeparts(trier(res.data))).catch((e) => setErreur(messageErreur(e)));
    api.get('/annonces').then((res) => setAnnonces(res.data.slice(0, 6))).catch(() => {});
    const deconnecter = connecter(MUNICIPALITY_ID);
    const nouveau = (d) => setDeparts((liste) => trier([...liste.filter((x) => x.id_depart !== d.id_depart), d]));
    const majLigne = (maj) => {
      setDeparts((liste) => liste.map((d) => (d.id_depart === maj.id_depart ? { ...d, ...maj } : d)));
      // La ligne modifiée clignote brièvement pour attirer l'œil
      setEclairs((e) => ({ ...e, [maj.id_depart]: Date.now() }));
      setTimeout(() => setEclairs((e) => { const { [maj.id_depart]: _, ...reste } = e; return reste; }), 1600);
    };
    socket.on('depart:nouveau', nouveau);
    socket.on('depart:places', majLigne);
    socket.on('depart:maj', majLigne);
    const nouvelleAnnonce = (a) => setAnnonces((liste) => [a, ...liste].slice(0, 6));
    socket.on('annonce:nouvelle', nouvelleAnnonce);
    const horloge = setInterval(() => setMaintenant(new Date()), 20000);
    return () => {
      socket.off('depart:nouveau', nouveau); socket.off('depart:places', majLigne);
      socket.off('depart:maj', majLigne); socket.off('annonce:nouvelle', nouvelleAnnonce);
      clearInterval(horloge); deconnecter();
    };
  }, []);

  // Les départs partis restent affichés 30 minutes, puis disparaissent du tableau
  const visibles = departs.filter((d) => {
    if (d.statut_depart === 'annule') return new Date(d.date_heure_prevue) > new Date(maintenant - 3600000);
    if (d.statut_depart !== 'parti') return true;
    return maintenant - new Date(d.date_heure_reelle) < 30 * 60000;
  }).filter((d) => !gare || d.id_gare === Number(gare))
    .filter((d) => !filtre || d.destination.toLowerCase().includes(filtre.toLowerCase()));
  const toutesGares = !gare;

  return (
    <div className={plein ? 'affichage-plein' : ''}>
      {plein && <div className="logo-affichage"><Logo taille={52} sousTitre={gare ? nomGare(gares, gare) : 'Toutes les gares de Fianarantsoa'} /></div>}
      <div className="titre-page">
        <div>
          <h1>Départs du jour</h1>
          <p className="sous-titre">Heure, quai et places libres mis à jour en temps réel.</p>
        </div>
        <div className="horloge">{maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {heure(maintenant)}</div>
      </div>
      <DefilementAnnonces annonces={annonces} lienTout={!plein} />
      <Alerte message={erreur && { type: 'erreur', texte: erreur }} />
      {!plein && (
        <div className="barre-outils">
          {!utilisateur?.gareId && !parametres.get('gare') && <SelecteurGare valeur={gareChoisie} onChange={choisirGare} />}
          <input placeholder="Filtrer par destination…" value={filtre} onChange={(e) => setFiltre(e.target.value)} />
          <Link to={gare ? `/affichage?gare=${gare}` : '/affichage'} className="btn btn-clair" target="_blank">Affichage plein écran</Link>
        </div>
      )}
      <div className="tableau-defilant">
        <table className="tableau-departs">
          <thead>
            <tr><th>Heure</th><th>Destination</th>{toutesGares && <th>Gare</th>}<th>Quai</th><th>Véhicule</th><th>Places libres</th><th>État</th></tr>
          </thead>
          <tbody>
            {visibles.length === 0 && <tr><td colSpan={toutesGares ? 7 : 6} className="vide">Aucun départ programmé pour le moment</td></tr>}
            {visibles.map((d) => (
              <tr key={d.id_depart} className={`ligne-${d.statut_depart}${eclairs[d.id_depart] ? ' eclair' : ''}`}>
                <td className="heure">
                  {heure(d.date_heure_reelle || d.date_heure_prevue)}
                  {['programme', 'en_chargement', 'complet'].includes(d.statut_depart) && (
                    <small className={`rebours${new Date(d.date_heure_prevue) < maintenant - 300000 ? ' retard' : ''}`}>{compteARebours(d.date_heure_prevue, maintenant)}</small>
                  )}
                </td>
                <td className="destination">{d.destination}</td>
                {toutesGares && <td className="nom-gare">{d.nom_gare}</td>}
                <td><span className="quai">{d.code_quai}</span></td>
                <td>{d.immatriculation}</td>
                <td className="places">
                  {['parti', 'annule'].includes(d.statut_depart) ? '—' : (
                    <>
                      <span>{d.places_libres}<small> / {d.nb_places}</small></span>
                      <span className="jauge mini"><span style={{ width: `${((d.nb_places - d.places_libres) / d.nb_places) * 100}%` }} /></span>
                    </>
                  )}
                </td>
                <td><span className={`etat etat-${d.statut_depart}`}>{LIBELLES_DEPART[d.statut_depart]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
