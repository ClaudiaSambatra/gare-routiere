import { useEffect, useState } from 'react';
import api, { messageErreur } from '../services/api';
import socket, { connecter, MUNICIPALITY_ID } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import useCharger from '../utils/useCharger';
import { libelleJour } from '../utils/format';
import Alerte from '../components/Alerte';
import Icone from '../components/Icone';
import CarteAnnonce from '../components/CarteAnnonce';

const MAX_TITRE = 120;
const MAX_CONTENU = 500;

// Annonces des gares (US21) : publiées par le gestionnaire via le Service Flotte,
// visibles par tous et diffusées en direct sur les écrans des gares.
export default function Annonces() {
  const { utilisateur } = useAuth();
  const { donnees: annonces, recharger, erreur, chargement } = useCharger(() => api.get('/annonces').then((r) => r.data));
  const [titre, setTitre] = useState('');
  const [contenu, setContenu] = useState('');
  const [recherche, setRecherche] = useState('');
  const [message, setMessage] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const peutPublier = utilisateur?.role === 'gestionnaire';

  // Une annonce publiée depuis une autre gare apparaît aussitôt
  useEffect(() => {
    const deconnecter = connecter(MUNICIPALITY_ID);
    socket.on('annonce:nouvelle', recharger);
    return () => { socket.off('annonce:nouvelle', recharger); deconnecter(); };
  }, [recharger]);

  async function publier(e) {
    e.preventDefault();
    setEnvoi(true);
    try {
      await api.post('/annonces', { titre, contenu });
      setTitre(''); setContenu('');
      setMessage({ type: 'succes', texte: 'Annonce publiée : elle s\'affiche maintenant sur l\'accueil et les écrans des gares.' });
      recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    } finally {
      setEnvoi(false);
    }
  }

  const filtrees = (annonces || []).filter((a) => !recherche
    || `${a.titre} ${a.contenu}`.toLowerCase().includes(recherche.toLowerCase()));
  // Regroupement par jour de publication
  const parJour = filtrees.reduce((groupes, a) => {
    const jour = libelleJour(a.date_publication);
    (groupes[jour] ||= []).push(a);
    return groupes;
  }, {});

  return (
    <div className={`page-annonces${peutPublier ? ' avec-formulaire' : ''}`}>
      <div className="titre-page">
        <div>
          <h1>Annonces</h1>
          <p className="sous-titre">Les informations des gares pour les voyageurs et les coopératives.</p>
        </div>
        <label className="champ-recherche">
          <Icone nom="recherche" taille={18} />
          <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une annonce…" aria-label="Rechercher une annonce" />
        </label>
      </div>
      <Alerte message={message} onFermer={() => setMessage(null)} />
      <Alerte message={erreur && { type: 'erreur', texte: erreur }} />

      <div className="annonces-mise-en-page">
        <div className="fil-annonces">
          {!chargement && filtrees.length === 0 && (
            <p className="vide">{recherche ? 'Aucune annonce ne correspond à votre recherche.' : 'Aucune annonce pour le moment.'}</p>
          )}
          {Object.entries(parJour).map(([jour, liste]) => (
            <section key={jour} className="groupe-jour">
              <h2 className="jour-annonces">{jour}</h2>
              {liste.map((a) => <CarteAnnonce key={a.id} annonce={a} />)}
            </section>
          ))}
        </div>

        {peutPublier && (
          <aside className="publier-annonce">
            <form className="carte" onSubmit={publier}>
              <h2>Publier une annonce</h2>
              <p className="aide">Elle sera visible sur l'accueil, la page Annonces et les écrans d'affichage des gares.</p>
              <label>Titre
                <input value={titre} onChange={(e) => setTitre(e.target.value)} required maxLength={MAX_TITRE} placeholder="ex. Départs retardés vers Manakara" />
                <small className="compteur">{titre.length}/{MAX_TITRE}</small>
              </label>
              <label>Message
                <textarea value={contenu} onChange={(e) => setContenu(e.target.value)} required rows={4} maxLength={MAX_CONTENU}
                  placeholder="Expliquez la situation et ce que les voyageurs doivent faire." />
                <small className="compteur">{contenu.length}/{MAX_CONTENU}</small>
              </label>
              {(titre || contenu) && (
                <div className="apercu-annonce">
                  <span className="aide">Aperçu</span>
                  <CarteAnnonce annonce={{ id: 'apercu', titre: titre || 'Titre de l\'annonce', contenu: contenu || '…', date_publication: new Date().toISOString() }} />
                </div>
              )}
              <button className="btn btn-large" type="submit" disabled={envoi || !titre.trim() || !contenu.trim()}>
                <Icone nom="annonce" taille={18} /> {envoi ? 'Publication…' : 'Publier l\'annonce'}
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
