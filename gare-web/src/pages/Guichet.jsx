import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { messageErreur } from '../services/api';
import socket, { connecter } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useDialogue } from '../context/DialogueContext';
import useCharger from '../utils/useCharger';
import { ariary, heure, LIBELLES_BILLET } from '../utils/format';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';
import PlanSieges from '../components/PlanSieges';
import { Ticket } from '../components/Ticket';

const VIDE = { nom: '', prenom: '', telephone: '', numCin: '' };

// Vente d'un billet au guichet (US07), annulation (US09) et manifeste (US10)
export default function Guichet() {
  const { utilisateur } = useAuth();
  const dialogue = useDialogue();
  const [idDepart, setIdDepart] = useState(null);
  const [place, setPlace] = useState(null);
  const [voyageur, setVoyageur] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  const session = useCharger(() => api.get('/caisse/session').then((r) => r.data));
  const departs = useCharger(() => api.get('/departs', {
    params: { statut: 'programme,en_chargement,complet', idCooperative: utilisateur.cooperativeId },
  }).then((r) => r.data));
  const plan = useCharger(
    () => (idDepart ? api.get(`/departs/${idDepart}/places`).then((r) => r.data) : Promise.resolve(null)), [idDepart],
  );
  const billets = useCharger(
    () => (idDepart ? api.get(`/departs/${idDepart}/billets`).then((r) => r.data) : Promise.resolve([])), [idDepart],
  );

  const rafraichir = useCallback((maj) => {
    departs.recharger();
    if (!maj || maj.id_depart === idDepart) { plan.recharger(); billets.recharger(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idDepart]);

  // Les places vendues par les autres guichets apparaissent immédiatement
  useEffect(() => {
    const deconnecter = connecter(utilisateur.municipalityId);
    socket.on('depart:places', rafraichir);
    socket.on('depart:maj', rafraichir);
    socket.on('depart:nouveau', rafraichir);
    return () => {
      socket.off('depart:places', rafraichir); socket.off('depart:maj', rafraichir);
      socket.off('depart:nouveau', rafraichir); deconnecter();
    };
  }, [rafraichir, utilisateur.municipalityId]);

  async function vendre(e) {
    e.preventDefault();
    if (!place) { setMessage({ type: 'erreur', texte: 'Choisissez une place sur le plan' }); return; }
    setEnvoi(true);
    try {
      const { data } = await api.post('/billets', { idDepart, numPlace: place, voyageur });
      setTicket(data);
      setMessage({ type: 'succes', texte: `Billet ${data.num_billet} vendu – place ${data.num_place} – ${ariary(data.prix)}` });
      setPlace(null);
      setVoyageur(VIDE);
      rafraichir();
      session.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
      plan.recharger();
    } finally {
      setEnvoi(false);
    }
  }

  async function annuler(b) {
    const motif = await dialogue.saisir({
      titre: `Annuler le billet ${b.num_billet} ?`,
      message: `Place ${b.num_place} – ${[b.nom, b.prenom].filter(Boolean).join(' ')}.${b.statut_billet === 'paye' ? ` Le remboursement de ${ariary(b.prix)} sortira de votre caisse.` : ''}`,
      libelle: 'Motif de l\'annulation', valeur: 'Désistement', confirmer: 'Annuler le billet', danger: true, obligatoire: true,
    });
    if (motif === null) return;
    try {
      const { data } = await api.put(`/billets/${b.id_billet}/annuler`, { motif });
      setMessage({ type: 'succes', texte: `Billet annulé. ${data.montant_rembourse ? `Rembourser ${ariary(data.montant_rembourse)}.` : ''}` });
      rafraichir();
      session.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function voirBillet(b) {
    try {
      setTicket((await api.get(`/billets/${b.id_billet}`)).data);
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function manifeste() {
    try {
      const r = await api.get(`/departs/${idDepart}/manifeste`, { params: { format: 'pdf' }, responseType: 'blob' });
      window.open(URL.createObjectURL(r.data), '_blank');
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  const depart = plan.donnees?.depart;
  const venteOuverte = depart && ['programme', 'en_chargement'].includes(depart.statut_depart);

  return (
    <div>
      <h1>Billetterie</h1>
      <p className="sous-titre">Choisissez un départ, une place libre, puis encaissez : le billet à QR code s'imprime aussitôt.</p>
      {!session.chargement && !session.donnees && (
        <Alerte message={{ type: 'avertissement', texte: <>Votre session de caisse est fermée. <Link to="/caisse">Ouvrir la caisse</Link> avant de vendre.</> }} />
      )}
      <Alerte message={message} onFermer={() => setMessage(null)} />

      <div className="grille-guichet">
        <div className="carte">
          <h2>Départs</h2>
          {(departs.donnees || []).length === 0 && <p className="vide">Aucun départ ouvert à la vente</p>}
          <ul className="liste-departs">
            {(departs.donnees || []).map((d) => (
              <li key={d.id_depart}>
                <button type="button" className={d.id_depart === idDepart ? 'actif' : ''} onClick={() => { setIdDepart(d.id_depart); setPlace(null); }}>
                  <span className="heure">{heure(d.date_heure_prevue)}</span>
                  <span className="destination">{d.destination}<small>{d.immatriculation} · quai {d.code_quai}</small></span>
                  <span className="places">{d.places_libres}<small>libres</small></span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {depart ? (
          <>
            <div className="carte">
              <div className="titre-section">
                <h2>{depart.destination} · {heure(depart.date_heure_prevue)}</h2>
                <Statut valeur={depart.statut_depart} />
              </div>
              <p className="aide">{depart.immatriculation} · quai {depart.code_quai} · {ariary(depart.prix_place)} la place</p>
              <PlanSieges nbPlaces={depart.nb_places} occupees={plan.donnees.occupees} selection={place} onChoisir={setPlace} />
            </div>

            <form className="carte" onSubmit={vendre}>
              <h2>Voyageur {place && <span className="badge">Place {place}</span>}</h2>
              <label>Nom<input value={voyageur.nom} onChange={(e) => setVoyageur({ ...voyageur, nom: e.target.value })} required /></label>
              <label>Prénoms<input value={voyageur.prenom} onChange={(e) => setVoyageur({ ...voyageur, prenom: e.target.value })} /></label>
              <label>Téléphone<input value={voyageur.telephone} onChange={(e) => setVoyageur({ ...voyageur, telephone: e.target.value })} required inputMode="tel" placeholder="034 00 000 00" /></label>
              <label>N° CIN (facultatif)<input value={voyageur.numCin} onChange={(e) => setVoyageur({ ...voyageur, numCin: e.target.value })} maxLength={12} /></label>
              <div className="total">À encaisser : <strong>{ariary(depart.prix_place)}</strong></div>
              <button className="btn btn-large" type="submit" disabled={!venteOuverte || !session.donnees || envoi}>
                {venteOuverte ? 'Encaisser et imprimer le billet' : 'Vente fermée'}
              </button>
            </form>
          </>
        ) : (
          <div className="carte vide large">Choisissez un départ pour vendre des billets.</div>
        )}
      </div>

      {depart && (
        <div className="carte">
          <div className="titre-section">
            <h2>Passagers ({(billets.donnees || []).filter((b) => b.statut_billet !== 'annule').length}/{depart.nb_places})</h2>
            <button type="button" className="btn btn-clair" onClick={manifeste}>📄 Manifeste (PDF)</button>
          </div>
          <div className="tableau-defilant">
            <table className="tableau">
              <thead><tr><th>Place</th><th>Billet</th><th>Voyageur</th><th>Téléphone</th><th>Canal</th><th>État</th><th /></tr></thead>
              <tbody>
                {(billets.donnees || []).map((b) => (
                  <tr key={b.id_billet} className={b.statut_billet === 'annule' ? 'attenue' : ''}>
                    <td><strong>{b.num_place}</strong></td>
                    <td>{b.num_billet}</td>
                    <td>{b.nom} {b.prenom}</td>
                    <td>{b.telephone}</td>
                    <td>{b.canal === 'en_ligne' ? 'En ligne' : 'Guichet'}</td>
                    <td><Statut valeur={b.statut_billet} /></td>
                    <td className="actions-ligne">
                      {b.qr_code && <button type="button" className="btn btn-petit btn-clair" onClick={() => voirBillet(b)}>Billet</button>}
                      {['paye', 'reserve'].includes(b.statut_billet) && (
                        <button type="button" className="btn btn-petit btn-danger" onClick={() => annuler(b)} title={LIBELLES_BILLET[b.statut_billet]}>Annuler</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {ticket && <Ticket billet={ticket} onFermer={() => setTicket(null)} />}
    </div>
  );
}
