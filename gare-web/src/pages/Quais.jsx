import { useState } from 'react';
import api, { messageErreur } from '../services/api';
import useCharger from '../utils/useCharger';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';

// Gestion des quais de la gare (US02)
export default function Quais() {
  const { donnees: quais, recharger } = useCharger(() => api.get('/quais').then((r) => r.data));
  const [form, setForm] = useState({ codeQuai: '', libelle: '', capacite: 2 });
  const [message, setMessage] = useState(null);

  const action = async (fn, succes) => {
    try {
      await fn();
      setMessage({ type: 'succes', texte: succes });
      recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  };

  return (
    <div>
      <h1>Quais de la gare</h1>
      <p className="sous-titre">Créez les quais, ajustez leur capacité ou désactivez-les.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />
      <form className="carte ligne-form" onSubmit={(e) => {
        e.preventDefault();
        action(() => api.post('/quais', { ...form, capacite: Number(form.capacite) }), 'Quai créé');
        setForm({ codeQuai: '', libelle: '', capacite: 2 });
      }}>
        <input placeholder="Code (ex. Q05)" value={form.codeQuai} onChange={(e) => setForm({ ...form, codeQuai: e.target.value })} required maxLength={10} />
        <input placeholder="Libellé (ex. Axe RN7 Nord)" value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} required maxLength={50} />
        <input type="number" min={1} value={form.capacite} onChange={(e) => setForm({ ...form, capacite: e.target.value })} title="Capacité" />
        <button className="btn" type="submit">Ajouter le quai</button>
      </form>
      <div className="carte tableau-defilant">
        <table className="tableau">
          <thead><tr><th>Code</th><th>Libellé</th><th>Capacité</th><th>Départs actifs</th><th>État</th><th /></tr></thead>
          <tbody>
            {(quais || []).map((q) => (
              <tr key={q.id_quai}>
                <td><strong>{q.code_quai}</strong></td>
                <td>{q.libelle}</td>
                <td>
                  <input type="number" min={1} defaultValue={q.capacite} className="champ-court"
                    onBlur={(e) => Number(e.target.value) !== q.capacite
                      && action(() => api.put(`/quais/${q.id_quai}`, { capacite: Number(e.target.value) }), 'Capacité modifiée')} />
                </td>
                <td>{q.occupes}</td>
                <td><Statut valeur={q.statut_quai} /></td>
                <td>
                  <button type="button" className="btn btn-petit btn-clair" onClick={() => action(
                    () => api.put(`/quais/${q.id_quai}`, { statutQuai: q.statut_quai === 'actif' ? 'inactif' : 'actif' }),
                    q.statut_quai === 'actif' ? 'Quai désactivé' : 'Quai activé',
                  )}>{q.statut_quai === 'actif' ? 'Désactiver' : 'Activer'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
