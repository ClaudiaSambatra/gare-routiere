import { useEffect, useMemo, useState } from 'react';
import api, { messageErreur } from '../services/api';
import socket, { connecter } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useDialogue } from '../context/DialogueContext';
import useCharger from '../utils/useCharger';
import { ariary, aujourdhui, dansMinutes, dateHeure } from '../utils/format';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';

// Planification d'un départ (US03) : le gestionnaire choisit une affectation validée,
// un quai et un tarif ; un message s'affiche si le véhicule n'est pas en règle.
export default function Planification() {
  const { utilisateur } = useAuth();
  const dialogue = useDialogue();
  const [date, setDate] = useState(aujourdhui());
  const [message, setMessage] = useState(null);
  const [form, setForm] = useState({ idAffectation: '', idQuai: '', idTarif: '', dateHeurePrevue: dansMinutes(60) });

  const affectations = useCharger(() => api.get('/affectations').then((r) => r.data));
  const quais = useCharger(() => api.get('/quais').then((r) => r.data));
  const tarifs = useCharger(() => api.get('/tarifs', { params: { actifs: 'true' } }).then((r) => r.data));
  const cooperatives = useCharger(() => api.get('/cooperatives').then((r) => r.data));
  const departs = useCharger(() => api.get('/departs', { params: { date } }).then((r) => r.data), [date]);

  const nomCoop = useMemo(
    () => Object.fromEntries((cooperatives.donnees || []).map((c) => [c.id, c.nom])), [cooperatives.donnees],
  );
  const affectation = (affectations.donnees || []).find((a) => a.id_affectation === form.idAffectation);
  const tarifsLigne = (tarifs.donnees || []).filter(
    (t) => affectation && t.id_cooperative === affectation.id_cooperative && t.id_ligne === affectation.id_ligne,
  );

  useEffect(() => {
    const deconnecter = connecter(utilisateur.municipalityId);
    const maj = () => { departs.recharger(); quais.recharger(); affectations.recharger(); };
    socket.on('depart:maj', maj);
    socket.on('depart:nouveau', maj);
    socket.on('depart:places', departs.recharger);
    socket.on('affectation:maj', affectations.recharger);
    return () => {
      socket.off('depart:maj', maj); socket.off('depart:nouveau', maj);
      socket.off('depart:places', departs.recharger); socket.off('affectation:maj', affectations.recharger);
      deconnecter();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  // Le tarif en vigueur de la ligne est proposé par défaut
  useEffect(() => {
    setForm((f) => ({ ...f, idTarif: tarifsLigne[0]?.id_tarif || '' }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.idAffectation, tarifs.donnees]);

  async function planifier(e) {
    e.preventDefault();
    setMessage(null);
    try {
      const d = await api.post('/departs', {
        ...form, idQuai: Number(form.idQuai), idTarif: form.idTarif ? Number(form.idTarif) : undefined,
      });
      setMessage({ type: 'succes', texte: `Départ planifié : ${d.data.destination}, quai ${d.data.code_quai}, ${dateHeure(d.data.date_heure_prevue)}` });
      setForm((f) => ({ ...f, idAffectation: '' }));
      departs.recharger(); quais.recharger(); affectations.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function annuler(d) {
    const ok = await dialogue.confirmer({
      titre: 'Annuler ce départ ?',
      message: `${d.immatriculation} vers ${d.destination}, prévu le ${dateHeure(d.date_heure_prevue)}. Les réservations non payées seront annulées.`,
      confirmer: 'Annuler le départ', danger: true,
    });
    if (!ok) return;
    try {
      await api.put(`/departs/${d.id_depart}/annuler`);
      departs.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  const etatAffectation = (a) => {
    if (a.status_coop !== 'valide') return `affectation ${a.status_coop}`;
    if (a.stationnement_a_jour === false) return 'stationnement non payé';
    if (a.depart_actif) return 'départ déjà actif';
    return null;
  };

  return (
    <div>
      <h1>Planification des départs</h1>
      <p className="sous-titre">Seuls les véhicules à l'affectation validée et au stationnement payé peuvent partir.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />
      <Alerte message={affectations.erreur && { type: 'erreur', texte: affectations.erreur }} />
      <div className="grille-2">
        <form className="carte" onSubmit={planifier}>
          <h2>Nouveau départ</h2>
          <label>Véhicule (affectation du Service Flotte)
            <select value={form.idAffectation} onChange={(e) => setForm({ ...form, idAffectation: e.target.value })} required>
              <option value="">— Choisir —</option>
              {(affectations.donnees || []).map((a) => {
                const probleme = etatAffectation(a);
                return (
                  <option key={a.id_affectation} value={a.id_affectation}>
                    {a.immatriculation} · {a.ligne} · {a.nb_places} pl.{probleme ? ` ⚠ ${probleme}` : ''}
                  </option>
                );
              })}
            </select>
          </label>
          {affectation && (
            <div className="info-bloc">
              <div><strong>{nomCoop[affectation.id_cooperative] || affectation.id_cooperative}</strong></div>
              <div>Chauffeur : {affectation.chauffeur} · {affectation.marque}</div>
              <div>Affectation : <Statut valeur={affectation.status_coop} />
                {' '}· Stationnement : {affectation.stationnement_a_jour === null ? 'inconnu'
                  : affectation.stationnement_a_jour ? '✅ à jour' : '❌ non payé'}</div>
            </div>
          )}
          <label>Quai
            <select value={form.idQuai} onChange={(e) => setForm({ ...form, idQuai: e.target.value })} required>
              <option value="">— Choisir —</option>
              {[...new Set((quais.donnees || []).map((q) => q.nom_gare))].map((nom) => (
                <optgroup key={nom} label={nom}>
                  {(quais.donnees || []).filter((q) => q.nom_gare === nom).map((q) => (
                    <option key={q.id_quai} value={q.id_quai}
                      disabled={q.statut_quai !== 'actif' || q.statut_gare !== 'active' || q.occupes >= q.capacite}>
                      {q.code_quai} – {q.libelle} ({q.occupes}/{q.capacite}){q.statut_quai !== 'actif' ? ' – inactif' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>Tarif
            <select value={form.idTarif} onChange={(e) => setForm({ ...form, idTarif: e.target.value })} required disabled={!affectation}>
              {tarifsLigne.length === 0 && <option value="">Aucun tarif pour cette ligne</option>}
              {tarifsLigne.map((t) => (
                <option key={t.id_tarif} value={t.id_tarif}>{t.destination} – {ariary(t.prix_place)} / place</option>
              ))}
            </select>
          </label>
          <label>Heure de départ prévue
            <input type="datetime-local" value={form.dateHeurePrevue} onChange={(e) => setForm({ ...form, dateHeurePrevue: e.target.value })} required />
          </label>
          <button className="btn btn-large" type="submit">Planifier le départ</button>
        </form>

        <div className="carte">
          <h2>Occupation des quais</h2>
          {(quais.donnees || []).map((q) => (
            <div key={q.id_quai} className="jauge-ligne">
              <span><strong>{q.code_quai}</strong> {q.libelle}{utilisateur.gareId ? '' : <small className="aide"> · {q.nom_gare}</small>}</span>
              <div className="jauge"><div style={{ width: `${Math.min(100, (q.occupes / q.capacite) * 100)}%` }} /></div>
              <span>{q.statut_quai === 'actif' ? `${q.occupes}/${q.capacite}` : 'inactif'}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="carte">
        <div className="titre-section">
          <h2>Départs</h2>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead><tr><th>Heure</th><th>Destination</th><th>Coopérative</th><th>Véhicule</th><th>Quai</th><th>Places</th><th>État</th><th /></tr></thead>
            <tbody>
              {(departs.donnees || []).length === 0 && <tr><td colSpan={8} className="vide">Aucun départ ce jour</td></tr>}
              {(departs.donnees || []).map((d) => (
                <tr key={d.id_depart}>
                  <td>{dateHeure(d.date_heure_prevue)}</td>
                  <td>{d.destination}</td>
                  <td>{nomCoop[d.id_cooperative] || d.id_cooperative}</td>
                  <td>{d.immatriculation}</td>
                  <td>{d.code_quai}</td>
                  <td>{d.nb_places - d.places_libres}/{d.nb_places}</td>
                  <td><Statut valeur={d.statut_depart} /></td>
                  <td>{['programme', 'en_chargement'].includes(d.statut_depart) && (
                    <button type="button" className="btn btn-petit btn-danger" onClick={() => annuler(d)}>Annuler</button>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
