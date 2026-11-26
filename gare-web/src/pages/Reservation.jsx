import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { messageErreur } from '../services/api';
import socket, { connecter } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import useCharger from '../utils/useCharger';
import { ariary, dateHeure, heure } from '../utils/format';
import Alerte from '../components/Alerte';
import PlanSieges from '../components/PlanSieges';
import { Ticket } from '../components/Ticket';
import SelecteurGare from '../components/SelecteurGare';
import { useGareChoisie } from '../utils/gares';

const OPERATEURS = [['mvola', 'MVola'], ['orange_money', 'Orange Money'], ['airtel_money', 'Airtel Money']];

// Réservation et paiement en ligne par mobile money (US08)
export default function Reservation() {
  const { utilisateur } = useAuth();
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [idDepart, setIdDepart] = useState(null);
  const [place, setPlace] = useState(null);
  const [form, setForm] = useState(() => {
    const [nom, ...prenoms] = (utilisateur.nom || '').split(' ');
    return { nom, prenom: prenoms.join(' '), telephone: '', operateur: 'mvola' };
  });
  const [attente, setAttente] = useState(null);
  const [message, setMessage] = useState(null);
  const [billet, setBillet] = useState(null);

  const departs = useCharger(() => api.get('/departs', { params: { statut: 'programme,en_chargement' } }).then((r) => r.data));
  const plan = useCharger(() => (idDepart ? api.get(`/departs/${idDepart}/places`).then((r) => r.data) : Promise.resolve(null)), [idDepart]);

  useEffect(() => {
    const deconnecter = connecter(utilisateur.municipalityId, utilisateur.citizenId);
    const places = (maj) => { departs.recharger(); if (maj.id_depart === idDepart) plan.recharger(); };
    const paye = (b) => { setAttente(null); setBillet(b); setMessage({ type: 'succes', texte: `Paiement reçu. Billet ${b.num_billet} confirmé.` }); };
    const refuse = (r) => { setAttente(null); setMessage({ type: 'erreur', texte: `${r.message} : la place a été libérée.` }); plan.recharger(); };
    socket.on('depart:places', places);
    socket.on('billet:paye', paye);
    socket.on('billet:refuse', refuse);
    return () => {
      socket.off('depart:places', places); socket.off('billet:paye', paye); socket.off('billet:refuse', refuse); deconnecter();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idDepart]);

  const [gare, choisirGare] = useGareChoisie();
  const dansGare = (departs.donnees || []).filter((d) => !gare || d.id_gare === Number(gare));
  const destinations = [...new Set(dansGare.map((d) => d.destination))].sort();
  const liste = dansGare.filter((d) => !destination || d.destination === destination);
  const depart = plan.donnees?.depart;

  async function reserver(e) {
    e.preventDefault();
    if (!place) { setMessage({ type: 'erreur', texte: 'Choisissez votre place' }); return; }
    try {
      const { data } = await api.post('/billets/en-ligne', {
        idDepart, numPlace: place, operateur: form.operateur,
        voyageur: { nom: form.nom, prenom: form.prenom, telephone: form.telephone },
      });
      setAttente(data);
      setMessage(null);
      setPlace(null);
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
      plan.recharger();
    }
  }

  return (
    <div>
      <h1>Réserver un voyage</h1>
      <p className="sous-titre">Choisissez votre départ et votre place, puis payez par mobile money.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />

      {attente && (
        <div className="carte attente-paiement">
          <div className="spinner" />
          <div>
            <strong>Validez le paiement de {ariary(attente.prix)} sur votre téléphone</strong><br />
            Référence {attente.paiement.reference} · place {attente.num_place} · {attente.destination}<br />
            <small>Sans paiement, la place est libérée après {attente.expire_dans_minutes} minutes.</small>
          </div>
        </div>
      )}

      <div className="grille-guichet">
        <div className="carte">
          <SelecteurGare valeur={gare} onChange={(g) => { choisirGare(g); setIdDepart(null); }} libelle="Gare de départ" className="selecteur-bloc" />
          <label>Destination
            <select value={destination} onChange={(e) => setDestination(e.target.value)}>
              <option value="">Toutes</option>
              {destinations.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          {liste.length === 0 && <p className="vide">Aucun départ disponible</p>}
          <ul className="liste-departs">
            {liste.map((d) => (
              <li key={d.id_depart}>
                <button type="button" className={d.id_depart === idDepart ? 'actif' : ''} onClick={() => { setIdDepart(d.id_depart); setPlace(null); }}>
                  <span className="heure">{heure(d.date_heure_prevue)}</span>
                  <span className="destination">{d.destination}<small>{ariary(d.prix_place)} · {gare ? '' : `${d.nom_gare} · `}quai {d.code_quai}</small></span>
                  <span className="places">{d.places_libres}<small>libres</small></span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {depart ? (
          <>
            <div className="carte">
              <h2>{depart.destination}</h2>
              <p className="aide">{dateHeure(depart.date_heure_prevue)} · {depart.immatriculation}</p>
              <PlanSieges nbPlaces={depart.nb_places} occupees={plan.donnees.occupees} selection={place} onChoisir={setPlace} />
            </div>
            <form className="carte" onSubmit={reserver}>
              <h2>Paiement {place && <span className="badge">Place {place}</span>}</h2>
              <label>Nom<input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required /></label>
              <label>Prénoms<input value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} /></label>
              <label>Opérateur
                <select value={form.operateur} onChange={(e) => setForm({ ...form, operateur: e.target.value })}>
                  {OPERATEURS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>Numéro mobile money<input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} required inputMode="tel" placeholder="034 00 000 00" /></label>
              <div className="total">Total : <strong>{ariary(depart.prix_place)}</strong></div>
              <button className="btn btn-large" type="submit" disabled={!!attente}>Payer et réserver</button>
            </form>
          </>
        ) : <div className="carte vide large">Choisissez un départ.</div>}
      </div>
      {billet && <Ticket billet={billet} onFermer={() => { setBillet(null); navigate('/mes-billets'); }} />}
    </div>
  );
}
