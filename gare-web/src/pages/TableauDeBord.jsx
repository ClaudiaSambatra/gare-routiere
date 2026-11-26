import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import socket, { connecter } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import useCharger from '../utils/useCharger';
import { ariary, aujourdhui, LIBELLES_COLIS, LIBELLES_DEPART } from '../utils/format';
import Alerte from '../components/Alerte';
import CarteBus from '../components/CarteBus';
import Icone from '../components/Icone';
import { couleur } from '../utils/theme';
import SelecteurGare from '../components/SelecteurGare';
import { nomGare, useGares } from '../utils/gares';


const jourCourt = (j) => new Date(j).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });

// Tableau de bord du gestionnaire et de la Commune (US19, US20, US23)
export default function TableauDeBord() {
  const [principale, accent, grille] = [couleur('primaire'), couleur('accent'), couleur('bord')];
  const { utilisateur } = useAuth();
  const [date, setDate] = useState(aujourdhui());
  const [gare, setGare] = useState('');
  const gares = useGares();
  const gareFixe = utilisateur.gareId;
  const { donnees: t, erreur, recharger } = useCharger(
    () => api.get('/tableau-de-bord', { params: { du: date, au: date, gare: gare || undefined } }).then((r) => r.data), [date, gare],
  );

  // Les indicateurs suivent l'activité de la gare en direct
  useEffect(() => {
    const deconnecter = connecter(utilisateur.municipalityId);
    let attente;
    const maj = () => { clearTimeout(attente); attente = setTimeout(recharger, 800); };
    ['depart:nouveau', 'depart:places', 'depart:maj', 'colis:arrive'].forEach((e) => socket.on(e, maj));
    return () => {
      clearTimeout(attente);
      ['depart:nouveau', 'depart:places', 'depart:maj', 'colis:arrive'].forEach((e) => socket.off(e, maj));
      deconnecter();
    };
  }, [recharger, utilisateur.municipalityId]);

  return (
    <div>
      <div className="titre-page">
        <div>
          <h1>{utilisateur.role === 'commune' ? 'Activité des gares' : 'Tableau de bord'}</h1>
          <p className="sous-titre">
            {gareFixe ? `${nomGare(gares, gareFixe)} : départs` : gare ? `${nomGare(gares, gare)} : départs` : 'Toutes les gares : départs'}
            , passagers, colis et recettes, mis à jour en direct.
          </p>
        </div>
        <div className="ligne-form">
          {!gareFixe && <SelecteurGare valeur={gare} onChange={setGare} />}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      {utilisateur.role === 'commune' && <p className="aide">Consultation en lecture seule pour le service transport de la Commune.</p>}
      <Alerte message={erreur && { type: 'erreur', texte: erreur }} />
      {t && (
        <>
          {!gareFixe && !gare && t.par_gare.length > 1 && (
            <div className="carte">
              <h2>Comparaison des gares</h2>
              <div className="tableau-defilant">
                <table className="tableau">
                  <thead><tr><th>Gare</th><th>Départs</th><th>Passagers</th><th>Colis</th><th>Recettes</th><th>Part des recettes</th><th /></tr></thead>
                  <tbody>
                    {t.par_gare.map((g) => (
                      <tr key={g.id_gare} className={g.statut_gare === 'active' ? '' : 'attenue'}>
                        <td><strong>{g.nom}</strong></td><td>{g.departs}</td><td>{g.passagers}</td><td>{g.colis}</td>
                        <td>{ariary(g.recettes)}</td>
                        <td><span className="jauge mini large"><span style={{ width: `${t.recettes.total ? (g.recettes / t.recettes.total) * 100 : 0}%` }} /></span></td>
                        <td><button type="button" className="btn btn-petit btn-clair" onClick={() => setGare(String(g.id_gare))}>Détail</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="tuiles">
            <div className="tuile"><span className="tuile-icone"><Icone nom="bus" taille={22} /></span><small>Départs</small><strong>{t.departs.total}</strong>
              <span>{Object.entries(t.departs.par_statut).map(([s, n]) => `${LIBELLES_DEPART[s]} ${n}`).join(' · ') || '—'}</span></div>
            <div className="tuile"><span className="tuile-icone"><Icone nom="utilisateurs" taille={22} /></span><small>Passagers</small><strong>{t.passagers.vendus}</strong>
              <span>{t.passagers.embarques} embarqués · {t.passagers.en_ligne} en ligne</span></div>
            <div className="tuile"><span className="tuile-icone"><Icone nom="graphique" taille={22} /></span><small>Taux de remplissage</small><strong>{t.taux_remplissage} %</strong>
              <span>{t.passagers.annules} annulation(s)</span></div>
            <div className="tuile"><span className="tuile-icone"><Icone nom="colis" taille={22} /></span><small>Colis</small><strong>{t.colis.total}</strong>
              <span>{Object.entries(t.colis.par_statut).map(([s, n]) => `${LIBELLES_COLIS[s]} ${n}`).join(' · ') || '—'}</span></div>
            <div className="tuile accent"><span className="tuile-icone"><Icone nom="caisse" taille={22} /></span><small>Recettes du jour</small><strong>{ariary(t.recettes.total)}</strong>
              <span>Guichets {ariary(t.recettes.guichets)} · en ligne {ariary(t.recettes.en_ligne)}</span></div>
          </div>

          <div className="grille-2">
            <div className="carte">
              <h2>Recettes des 7 derniers jours</h2>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={t.evolution.map((e) => ({ ...e, recettes: Number(e.recettes) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke={grille} />
                  <XAxis dataKey="jour" tickFormatter={jourCourt} fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v) => `${v / 1000}k`} />
                  <Tooltip formatter={(v) => ariary(v)} labelFormatter={jourCourt} />
                  <Line type="monotone" dataKey="recettes" stroke={principale} strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="carte">
              <h2>Passagers par destination</h2>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={t.par_destination}>
                  <CartesianGrid strokeDasharray="3 3" stroke={grille} />
                  <XAxis dataKey="destination" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="passagers" fill={principale} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="carte">
              <h2>Départs par heure</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={t.par_heure}>
                  <CartesianGrid strokeDasharray="3 3" stroke={grille} />
                  <XAxis dataKey="heure" tickFormatter={(h) => `${h}h`} fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip labelFormatter={(h) => `${h}h`} />
                  <Bar dataKey="departs" fill={accent} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="carte">
              <h2>Occupation des quais</h2>
              {t.quais.map((q) => (
                <div key={q.id_gare + q.code_quai} className="jauge-ligne">
                  <span><strong>{q.code_quai}</strong> {q.libelle}{!gareFixe && !gare && <small className="aide"> · {q.nom_gare}</small>}</span>
                  <div className="jauge"><div style={{ width: `${Math.min(100, (q.occupes / q.capacite) * 100)}%` }} /></div>
                  <span>{q.statut_quai === 'actif' ? `${q.occupes}/${q.capacite}` : 'inactif'}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="carte">
        <h2>Carte des bus</h2>
        <CarteBus hauteur={380} />
      </div>
    </div>
  );
}
