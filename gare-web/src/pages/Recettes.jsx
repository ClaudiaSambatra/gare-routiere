import { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import useCharger from '../utils/useCharger';
import { ariary, aujourdhui, dateHeure } from '../utils/format';
import Alerte from '../components/Alerte';
import SelecteurGare from '../components/SelecteurGare';
import { nomGare, useGares } from '../utils/gares';

// Recettes des guichets par coopérative (US17) et recettes consolidées de la gare (US18)
export default function Recettes() {
  const { utilisateur } = useAuth();
  const [periode, setPeriode] = useState({ du: aujourdhui(), au: aujourdhui() });
  const [gare, setGare] = useState('');
  const gares = useGares();
  const gareFixe = utilisateur.gareId;
  const { donnees: r, erreur } = useCharger(
    () => api.get('/recettes', { params: { ...periode, gare: gare || undefined } }).then((x) => x.data), [periode.du, periode.au, gare],
  );
  const nom = (id) => r?.cooperatives?.[id] || id;
  const enLigne = Object.fromEntries((r?.en_ligne || []).map((x) => [x.id_cooperative, x]));
  const coops = [...new Set([...(r?.guichets || []).map((g) => g.id_cooperative), ...Object.keys(enLigne)])];
  const guichet = Object.fromEntries((r?.guichets || []).map((g) => [g.id_cooperative, g]));

  return (
    <div>
      <div className="titre-page">
        <div>
          <h1>Recettes {utilisateur.role === 'cooperative' ? 'de ma coopérative' : gareFixe ? 'de la gare' : 'des gares'}</h1>
          <p className="sous-titre">Guichets, ventes en ligne et écarts de caisse sur la période choisie.</p>
        </div>
        <div className="ligne-form">
          {!gareFixe && <SelecteurGare valeur={gare} onChange={setGare} />}
          <label>Du <input type="date" value={periode.du} onChange={(e) => setPeriode({ ...periode, du: e.target.value })} /></label>
          <label>au <input type="date" value={periode.au} onChange={(e) => setPeriode({ ...periode, au: e.target.value })} /></label>
        </div>
      </div>
      <Alerte message={erreur && { type: 'erreur', texte: erreur }} />
      <Alerte message={r?.avertissement && { type: 'avertissement', texte: r.avertissement }} />
      {r && (
        <>
          <div className="tuiles">
            <div className="tuile"><small>Guichets (net)</small><strong>{ariary(r.totaux.guichets)}</strong></div>
            <div className="tuile"><small>Ventes en ligne</small><strong>{ariary(r.totaux.en_ligne)}</strong></div>
            <div className="tuile"><small>Total transport</small><strong>{ariary(r.totaux.transport)}</strong></div>
            {r.commune && <div className="tuile"><small>Droits de stationnement (Commune, {r.commune.recettes.mois})</small><strong>{ariary(r.commune.recettes.droits_stationnement)}</strong></div>}
          </div>
          {!gareFixe && !gare && r.par_gare?.length > 1 && (
            <div className="carte tableau-defilant">
              <h2>Par gare</h2>
              <table className="tableau">
                <thead><tr><th>Gare</th><th>Guichets (net)</th><th>En ligne</th><th>Total</th></tr></thead>
                <tbody>
                  {r.par_gare.map((g) => (
                    <tr key={g.id_gare}><td><strong>{g.nom}</strong></td><td>{ariary(g.guichets)}</td><td>{ariary(g.en_ligne)}</td><td><strong>{ariary(g.total)}</strong></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="carte tableau-defilant">
            <h2>Par coopérative{gare ? ` – ${nomGare(gares, gare)}` : ''}</h2>
            <table className="tableau">
              <thead><tr><th>Coopérative</th><th>Billets guichet</th><th>Colis</th><th>Remboursements</th><th>Net guichets</th><th>En ligne</th><th>Total</th></tr></thead>
              <tbody>
                {coops.length === 0 && <tr><td colSpan={7} className="vide">Aucune recette sur la période</td></tr>}
                {coops.map((id) => {
                  const g = guichet[id] || { billets: 0, nb_billets: 0, colis: 0, nb_colis: 0, remboursements: 0, net: 0 };
                  const l = enLigne[id] || { montant: 0, nb_billets: 0 };
                  return (
                    <tr key={id}>
                      <td><strong>{nom(id)}</strong></td>
                      <td>{ariary(g.billets)} <small>({g.nb_billets})</small></td>
                      <td>{ariary(g.colis)} <small>({g.nb_colis})</small></td>
                      <td className="negatif">{g.remboursements ? `−${ariary(g.remboursements)}` : '—'}</td>
                      <td>{ariary(g.net)}</td>
                      <td>{ariary(l.montant)} <small>({l.nb_billets})</small></td>
                      <td><strong>{ariary(Number(g.net) + Number(l.montant))}</strong></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {r.commune && (
            <div className="carte">
              <h2>Recettes municipales du transport (Service Flotte)</h2>
              <table className="tableau">
                <tbody>
                  <tr><th>Droits de stationnement</th><td>{ariary(r.commune.recettes.droits_stationnement)} ({r.commune.recettes.nb_paiements} paiements)</td></tr>
                  <tr><th>Licences</th><td>{ariary(r.commune.recettes.licences)}</td></tr>
                  <tr><th>Amendes</th><td>{ariary(r.commune.recettes.amendes)}</td></tr>
                  <tr><th>Paiements par statut</th><td>{Object.entries(r.commune.statistiques.par_statut).map(([s, n]) => `${s} : ${n}`).join(' · ')}</td></tr>
                </tbody>
              </table>
            </div>
          )}
          <div className="carte">
            <h2>Écarts de caisse</h2>
            {r.ecarts.length === 0 ? <p className="vide">Aucun écart sur la période ✓</p> : (
              <table className="tableau">
                <thead><tr><th>Clôture</th><th>Coopérative</th><th>Guichetier</th><th>Théorique</th><th>Compté</th><th>Écart</th><th>Justification</th></tr></thead>
                <tbody>
                  {r.ecarts.map((e) => (
                    <tr key={e.id_session}>
                      <td>{dateHeure(e.date_cloture)}</td><td>{nom(e.id_cooperative)}</td><td>{e.user_id}</td>
                      <td>{ariary(e.montant_theorique)}</td><td>{ariary(e.montant_declare)}</td>
                      <td className="negatif">{ariary(e.ecart)}</td><td>{e.justification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
