import { useMemo, useState } from 'react';
import api, { messageErreur } from '../services/api';
import { useAuth } from '../context/AuthContext';
import useCharger from '../utils/useCharger';
import { ariary } from '../utils/format';
import Alerte from '../components/Alerte';

// Tarifs des trajets (US06) : un nouveau tarif remplace l'ancien de la même ligne.
export default function Tarifs() {
  const { utilisateur } = useAuth();
  const estCoop = utilisateur.role === 'cooperative';
  const [idCooperative, setIdCooperative] = useState(utilisateur.cooperativeId || '');
  const [form, setForm] = useState({ idLigne: '', prixPlace: '', prixColisKg: '', dateEffet: '' });
  const [message, setMessage] = useState(null);

  const cooperatives = useCharger(() => api.get('/cooperatives').then((r) => r.data));
  const tarifs = useCharger(() => api.get('/tarifs').then((r) => r.data));
  const lignes = useCharger(
    () => (idCooperative ? api.get('/lignes', { params: { idCooperative } }).then((r) => r.data) : Promise.resolve([])),
    [idCooperative],
  );
  const nomCoop = useMemo(() => Object.fromEntries((cooperatives.donnees || []).map((c) => [c.id, c.nom])), [cooperatives.donnees]);
  const nomLigne = useMemo(() => Object.fromEntries((lignes.donnees || []).map((l) => [l.id, l.nom])), [lignes.donnees]);

  async function creer(e) {
    e.preventDefault();
    try {
      await api.post('/tarifs', {
        idCooperative, idLigne: form.idLigne, prixPlace: Number(form.prixPlace),
        prixColisKg: Number(form.prixColisKg || 0), dateEffet: form.dateEffet || undefined,
      });
      setMessage({ type: 'succes', texte: 'Tarif enregistré. Il s\'applique aux prochaines ventes.' });
      setForm({ idLigne: '', prixPlace: '', prixColisKg: '', dateEffet: '' });
      tarifs.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function desactiver(t) {
    try {
      await api.put(`/tarifs/${t.id_tarif}/desactiver`);
      tarifs.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  return (
    <div>
      <h1>Tarifs des trajets</h1>
      <p className="sous-titre">Prix des places et des colis par ligne ; un nouveau tarif remplace l'ancien.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />
      <form className="carte grille-form" onSubmit={creer}>
        {!estCoop && (
          <label>Coopérative
            <select value={idCooperative} onChange={(e) => { setIdCooperative(e.target.value); setForm({ ...form, idLigne: '' }); }} required>
              <option value="">— Choisir —</option>
              {(cooperatives.donnees || []).map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </label>
        )}
        <label>Ligne
          <select value={form.idLigne} onChange={(e) => setForm({ ...form, idLigne: e.target.value })} required>
            <option value="">— Choisir —</option>
            {(lignes.donnees || []).map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
          </select>
        </label>
        <label>Prix d'une place (Ar)<input type="number" min={1} value={form.prixPlace} onChange={(e) => setForm({ ...form, prixPlace: e.target.value })} required /></label>
        <label>Prix colis / kg (Ar)<input type="number" min={0} value={form.prixColisKg} onChange={(e) => setForm({ ...form, prixColisKg: e.target.value })} /></label>
        <label>En vigueur le<input type="date" value={form.dateEffet} onChange={(e) => setForm({ ...form, dateEffet: e.target.value })} /></label>
        <button className="btn" type="submit">Enregistrer le tarif</button>
      </form>
      <div className="carte tableau-defilant">
        <table className="tableau">
          <thead><tr><th>Coopérative</th><th>Ligne</th><th>Destination</th><th>Place</th><th>Colis / kg</th><th>Depuis le</th><th>État</th><th /></tr></thead>
          <tbody>
            {(tarifs.donnees || []).map((t) => (
              <tr key={t.id_tarif} className={t.actif ? '' : 'attenue'}>
                <td>{nomCoop[t.id_cooperative] || t.id_cooperative}</td>
                <td>{nomLigne[t.id_ligne] || t.id_ligne}</td>
                <td>{t.destination}</td>
                <td>{ariary(t.prix_place)}</td>
                <td>{ariary(t.prix_colis_kg)}</td>
                <td>{new Date(t.date_effet).toLocaleDateString('fr-FR')}</td>
                <td>{t.actif ? 'En vigueur' : 'Remplacé'}</td>
                <td>{t.actif && <button type="button" className="btn btn-petit btn-clair" onClick={() => desactiver(t)}>Désactiver</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
