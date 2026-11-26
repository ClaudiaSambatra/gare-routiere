import { useState } from 'react';
import api, { messageErreur } from '../services/api';
import useCharger from '../utils/useCharger';
import { ariary, dateHeure } from '../utils/format';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';

const LIBELLES_OPERATION = { vente_billet: 'Vente de billet', annulation: 'Remboursement', colis: 'Colis' };

// Ouverture et clôture de la session de caisse (US16, RG12 à RG14)
export default function Caisse() {
  const session = useCharger(() => api.get('/caisse/session').then((r) => r.data));
  const historique = useCharger(() => api.get('/caisse/sessions').then((r) => r.data));
  const [fond, setFond] = useState('');
  const [compte, setCompte] = useState('');
  const [justification, setJustification] = useState('');
  const [message, setMessage] = useState(null);
  const [bilan, setBilan] = useState(null);

  const s = session.donnees;
  const ecart = compte === '' || !s ? null : Number(compte) - s.montant_theorique_courant;

  async function ouvrir(e) {
    e.preventDefault();
    try {
      await api.post('/caisse/ouvrir', { fondInitial: Number(fond || 0) });
      setMessage({ type: 'succes', texte: 'Session de caisse ouverte' });
      setBilan(null);
      session.recharger(); historique.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function cloturer(e) {
    e.preventDefault();
    try {
      const { data } = await api.post('/caisse/cloturer', { montantDeclare: Number(compte), justification });
      setBilan(data);
      setMessage({ type: 'succes', texte: 'Session clôturée' });
      setCompte(''); setJustification(''); setFond('');
      session.recharger(); historique.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  return (
    <div>
      <h1>Ma caisse</h1>
      <p className="sous-titre">Ouvrez votre session, suivez vos encaissements et clôturez en fin de journée.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />
      {session.chargement && <p>Chargement…</p>}

      {!session.chargement && !s && (
        <form className="carte etroit" onSubmit={ouvrir}>
          <h2>Ouvrir la caisse</h2>
          <label>Fond de caisse initial (Ar)<input type="number" min={0} value={fond} onChange={(e) => setFond(e.target.value)} placeholder="0" /></label>
          <button className="btn btn-large" type="submit">Ouvrir ma session</button>
        </form>
      )}

      {bilan && (
        <div className="carte etroit imprimable">
          <h2>Bilan de la session n°{bilan.id_session}</h2>
          <table className="tableau">
            <tbody>
              <tr><th>Fond initial</th><td>{ariary(bilan.fond_initial)}</td></tr>
              <tr><th>Montant théorique</th><td>{ariary(bilan.montant_theorique)}</td></tr>
              <tr><th>Montant compté</th><td>{ariary(bilan.montant_declare)}</td></tr>
              <tr><th>Écart</th><td className={bilan.ecart ? 'negatif' : 'positif'}>{ariary(bilan.ecart)}</td></tr>
              {bilan.justification && <tr><th>Justification</th><td>{bilan.justification}</td></tr>}
            </tbody>
          </table>
          <button type="button" className="btn btn-clair non-imprimable" onClick={() => window.print()}>🖨 Imprimer</button>
        </div>
      )}

      {s && (
        <div className="grille-2">
          <div className="carte">
            <h2>Session ouverte le {dateHeure(s.date_ouverture)}</h2>
            <div className="chiffres">
              <div><small>Fond initial</small><strong>{ariary(s.fond_initial)}</strong></div>
              <div><small>Opérations</small><strong>{ariary(s.total_operations)}</strong></div>
              <div><small>Attendu en caisse</small><strong>{ariary(s.montant_theorique_courant)}</strong></div>
            </div>
            <table className="tableau">
              <thead><tr><th>Type</th><th>Nombre</th><th>Montant</th></tr></thead>
              <tbody>
                {s.resume.map((r) => (
                  <tr key={r.type_operation}><td>{LIBELLES_OPERATION[r.type_operation]}</td><td>{r.nombre}</td>
                    <td className={r.sens === 'sortie' ? 'negatif' : ''}>{r.sens === 'sortie' ? '−' : ''}{ariary(r.montant)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <form className="carte" onSubmit={cloturer}>
            <h2>Clôturer la caisse</h2>
            <label>Montant compté dans la caisse (Ar)
              <input type="number" min={0} value={compte} onChange={(e) => setCompte(e.target.value)} required />
            </label>
            {ecart !== null && (
              <div className={`ecart ${ecart === 0 ? 'positif' : 'negatif'}`}>
                Écart : {ecart > 0 ? '+' : ''}{ariary(ecart)} {ecart === 0 ? '✓' : '(justification obligatoire)'}
              </div>
            )}
            <label>Justification de l'écart
              <textarea value={justification} onChange={(e) => setJustification(e.target.value)} rows={2} required={ecart !== null && ecart !== 0} />
            </label>
            <button className="btn btn-large" type="submit">Clôturer ma session</button>
          </form>
        </div>
      )}

      {s && (
        <div className="carte">
          <h2>Opérations de la session</h2>
          <div className="tableau-defilant">
            <table className="tableau">
              <thead><tr><th>Heure</th><th>Type</th><th>Référence</th><th>Montant</th></tr></thead>
              <tbody>
                {s.operations.map((o) => (
                  <tr key={o.id_operation}>
                    <td>{dateHeure(o.date_operation)}</td><td>{LIBELLES_OPERATION[o.type_operation]}</td><td>{o.reference}</td>
                    <td className={o.sens === 'sortie' ? 'negatif' : 'positif'}>{o.sens === 'sortie' ? '−' : '+'}{ariary(o.montant)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="carte">
        <h2>Mes sessions précédentes</h2>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead><tr><th>Ouverture</th><th>Clôture</th><th>Théorique</th><th>Compté</th><th>Écart</th><th>État</th></tr></thead>
            <tbody>
              {(historique.donnees || []).map((h) => (
                <tr key={h.id_session}>
                  <td>{dateHeure(h.date_ouverture)}</td><td>{dateHeure(h.date_cloture)}</td>
                  <td>{h.montant_theorique !== null ? ariary(h.montant_theorique) : '—'}</td>
                  <td>{h.montant_declare !== null ? ariary(h.montant_declare) : '—'}</td>
                  <td className={h.ecart ? 'negatif' : ''}>{h.ecart !== null ? ariary(h.ecart) : '—'}</td>
                  <td><Statut valeur={h.statut_session} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
