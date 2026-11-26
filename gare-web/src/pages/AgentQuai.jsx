import { useCallback, useEffect, useState } from 'react';
import api, { messageErreur } from '../services/api';
import socket, { connecter } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useDialogue } from '../context/DialogueContext';
import useCharger from '../utils/useCharger';
import { dateHeure, heure } from '../utils/format';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';
import ScannerQr from '../components/ScannerQr';

const ONGLETS = [['controle', 'Embarquement'], ['vehicules', 'Entrées / sorties'], ['infractions', 'Infractions']];
const TYPES_INFRACTION = [
  'Stationnement hors emplacement', 'Surcharge de passagers', 'Racolage (rabatteur)',
  'Départ hors quai', 'Défaut de document', 'Autre',
];

// Écran mobile de l'agent de quai : entrée et sortie des véhicules (US04),
// contrôle des billets par QR code (US11) et signalement des infractions (US22).
export default function AgentQuai() {
  const { utilisateur } = useAuth();
  const dialogue = useDialogue();
  const [onglet, setOnglet] = useState('controle');
  const [message, setMessage] = useState(null);
  const [idDepart, setIdDepart] = useState('');
  const [resultat, setResultat] = useState(null);
  const [immatriculation, setImmatriculation] = useState('');
  const [infraction, setInfraction] = useState({ immatriculation: '', typeInfraction: TYPES_INFRACTION[0], description: '', montantAmende: '' });

  const departs = useCharger(() => api.get('/departs/aujourdhui').then((r) => r.data));
  const affectations = useCharger(() => api.get('/affectations').then((r) => r.data));
  const infractions = useCharger(() => api.get('/infractions').then((r) => r.data));
  const actifs = (departs.donnees || []).filter((d) => ['programme', 'en_chargement', 'complet'].includes(d.statut_depart));

  useEffect(() => {
    const deconnecter = connecter(utilisateur.municipalityId);
    socket.on('depart:nouveau', departs.recharger);
    socket.on('depart:places', departs.recharger);
    socket.on('depart:maj', departs.recharger);
    return () => {
      socket.off('depart:nouveau', departs.recharger); socket.off('depart:places', departs.recharger);
      socket.off('depart:maj', departs.recharger); deconnecter();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const controler = useCallback(async (qrCode) => {
    try {
      const { data } = await api.post('/billets/verifier-qr', { qrCode, idDepart: idDepart ? Number(idDepart) : undefined });
      setResultat({ ok: true, billet: data });
      if (navigator.vibrate) navigator.vibrate(100);
    } catch (err) {
      setResultat({ ok: false, texte: messageErreur(err) });
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  }, [idDepart]);

  async function entree(e) {
    e.preventDefault();
    try {
      const { data } = await api.post('/vehicules/entree', { immatriculation });
      const avert = data.stationnement?.a_jour ? '' : ' ⚠ Droit de stationnement mensuel NON payé';
      setMessage({ type: data.stationnement?.a_jour ? 'succes' : 'avertissement', texte: `Entrée enregistrée (${data.historique.qr_code}).${avert}` });
      setImmatriculation('');
      departs.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function sortie(d) {
    const ok = await dialogue.confirmer({
      titre: 'Enregistrer la sortie ?',
      message: `${d.immatriculation} quitte la gare vers ${d.destination} avec ${d.nb_places - d.places_libres} passager(s). Après la sortie, plus aucun billet ne peut être vendu pour ce départ.`,
      confirmer: 'Confirmer la sortie',
    });
    if (!ok) return;
    try {
      const { data } = await api.put(`/departs/${d.id_depart}/parti`);
      setMessage({
        type: data.avertissement ? 'avertissement' : 'succes',
        texte: `${d.immatriculation} est parti. ${data.colis_en_route} colis en route.${data.avertissement ? ` ${data.avertissement}` : ''}`,
      });
      departs.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function manifeste(d) {
    try {
      const r = await api.get(`/departs/${d.id_depart}/manifeste`, { params: { format: 'pdf' }, responseType: 'blob' });
      window.open(URL.createObjectURL(r.data), '_blank');
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function signaler(e) {
    e.preventDefault();
    try {
      await api.post('/infractions', { ...infraction, montantAmende: Number(infraction.montantAmende || 0) });
      setMessage({ type: 'succes', texte: 'Infraction transmise au Service Flotte' });
      setInfraction({ ...infraction, immatriculation: '', description: '', montantAmende: '' });
      infractions.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  return (
    <div className="ecran-mobile">
      <h1>Contrôle du quai</h1>
      <p className="sous-titre">Scannez les billets, enregistrez les entrées et sorties des véhicules, signalez les infractions.</p>
      <div className="onglets">
        {ONGLETS.map(([id, libelle]) => (
          <button key={id} type="button" className={onglet === id ? 'actif' : ''} onClick={() => { setOnglet(id); setMessage(null); }}>{libelle}</button>
        ))}
      </div>
      <Alerte message={message} onFermer={() => setMessage(null)} />

      {onglet === 'controle' && (
        <div className="carte">
          <label>Véhicule contrôlé
            <select value={idDepart} onChange={(e) => { setIdDepart(e.target.value); setResultat(null); }}>
              <option value="">Tous les départs</option>
              {actifs.map((d) => <option key={d.id_depart} value={d.id_depart}>{heure(d.date_heure_prevue)} · {d.destination} · {d.immatriculation}</option>)}
            </select>
          </label>
          <ScannerQr onLecture={controler} libelle="Scanner un billet" />
          {resultat && (
            <div className={`resultat-controle ${resultat.ok ? 'ok' : 'ko'}`}>
              {resultat.ok ? (
                <>
                  <div className="icone">✓</div>
                  <div><strong>Embarquement autorisé</strong><br />
                    {resultat.billet.nom} {resultat.billet.prenom} · place <strong>{resultat.billet.num_place}</strong><br />
                    {resultat.billet.destination} · {resultat.billet.immatriculation} · quai {resultat.billet.code_quai}</div>
                </>
              ) : (
                <><div className="icone">✕</div><div><strong>Refusé</strong><br />{resultat.texte}</div></>
              )}
            </div>
          )}
        </div>
      )}

      {onglet === 'vehicules' && (
        <>
          <form className="carte ligne-form" onSubmit={entree}>
            <select value={immatriculation} onChange={(e) => setImmatriculation(e.target.value)} required>
              <option value="">Véhicule qui entre…</option>
              {(affectations.donnees || []).map((a) => <option key={a.id_affectation} value={a.immatriculation}>{a.immatriculation} – {a.ligne}</option>)}
            </select>
            <button className="btn" type="submit">Enregistrer l'entrée</button>
          </form>
          <div className="carte">
            <h2>Départs en cours</h2>
            {actifs.length === 0 && <p className="vide">Aucun départ en cours</p>}
            <ul className="cartes-depart">
              {actifs.map((d) => (
                <li key={d.id_depart}>
                  <div>
                    <strong>{heure(d.date_heure_prevue)} · {d.destination}</strong><br />
                    {d.immatriculation} · quai {d.code_quai} · {d.nb_places - d.places_libres}/{d.nb_places} passagers<br />
                    <Statut valeur={d.statut_depart} /> {d.id_historique_parking ? '🅿 entré' : <small>entrée non enregistrée</small>}
                  </div>
                  <div className="actions-ligne">
                    <button type="button" className="btn btn-clair btn-petit" onClick={() => manifeste(d)}>Manifeste</button>
                    <button type="button" className="btn btn-petit" onClick={() => sortie(d)}>Sortie ▶</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {onglet === 'infractions' && (
        <>
          <form className="carte" onSubmit={signaler}>
            <h2>Signaler une infraction</h2>
            <label>Véhicule
              <select value={infraction.immatriculation} onChange={(e) => setInfraction({ ...infraction, immatriculation: e.target.value })} required>
                <option value="">— Choisir —</option>
                {(affectations.donnees || []).map((a) => <option key={a.id_affectation} value={a.immatriculation}>{a.immatriculation}</option>)}
              </select>
            </label>
            <label>Type
              <select value={infraction.typeInfraction} onChange={(e) => setInfraction({ ...infraction, typeInfraction: e.target.value })}>
                {TYPES_INFRACTION.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Description<textarea rows={2} value={infraction.description} onChange={(e) => setInfraction({ ...infraction, description: e.target.value })} /></label>
            <label>Amende (Ar)<input type="number" min={0} value={infraction.montantAmende} onChange={(e) => setInfraction({ ...infraction, montantAmende: e.target.value })} /></label>
            <button className="btn btn-large" type="submit">Signaler</button>
          </form>
          <div className="carte">
            <h2>Infractions récentes</h2>
            <ul className="historique">
              {(infractions.donnees || []).map((i) => (
                <li key={i.id}><strong>{i.immatriculation}</strong> — {i.type_infraction} · {dateHeure(i.date_infraction)}{i.description && <> · {i.description}</>}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
