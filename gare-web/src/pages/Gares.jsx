import { useState } from 'react';
import api, { messageErreur } from '../services/api';
import { useDialogue } from '../context/DialogueContext';
import { rechargerGares, useGares } from '../utils/gares';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';
import Icone from '../components/Icone';

const VIDE = { codeGare: '', nom: '', adresse: '', latitude: '', longitude: '' };

// Gares routières de la Commune (réservé au service transport de la Commune)
export default function Gares() {
  const gares = useGares();
  const dialogue = useDialogue();
  const [form, setForm] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const champ = (nom) => ({ value: form[nom], onChange: (e) => setForm({ ...form, [nom]: e.target.value }) });

  const action = async (fn, succes) => {
    try {
      await fn();
      await rechargerGares();
      setMessage({ type: 'succes', texte: succes });
      return true;
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
      return false;
    }
  };

  async function creer(e) {
    e.preventDefault();
    if (await action(() => api.post('/gares', form), `Gare « ${form.nom} » créée. Le gestionnaire peut maintenant y ajouter ses quais.`)) setForm(VIDE);
  }

  async function renommer(g) {
    const nom = await dialogue.saisir({
      titre: 'Renommer la gare', libelle: 'Nom de la gare', valeur: g.nom, confirmer: 'Enregistrer', obligatoire: true,
    });
    if (nom && nom !== g.nom) action(() => api.put(`/gares/${g.id_gare}`, { nom }), 'Gare renommée');
  }

  async function adresse(g) {
    const texte = await dialogue.saisir({
      titre: `Adresse de la ${g.nom}`, libelle: 'Quartier, rue ou repère', valeur: g.adresse || '', confirmer: 'Enregistrer',
    });
    if (texte !== null) action(() => api.put(`/gares/${g.id_gare}`, { adresse: texte }), 'Adresse enregistrée');
  }

  async function basculer(g) {
    const fermer = g.statut_gare === 'active';
    const ok = await dialogue.confirmer({
      titre: fermer ? `Fermer la ${g.nom} ?` : `Rouvrir la ${g.nom} ?`,
      message: fermer ? 'La gare n\'apparaîtra plus pour le public et aucun départ ne pourra y être planifié.' : 'La gare sera de nouveau visible et utilisable.',
      confirmer: fermer ? 'Fermer la gare' : 'Rouvrir', danger: fermer,
    });
    if (ok) action(() => api.put(`/gares/${g.id_gare}`, { statutGare: fermer ? 'inactive' : 'active' }), fermer ? 'Gare fermée' : 'Gare rouverte');
  }

  return (
    <div>
      <h1>Gares routières</h1>
      <p className="sous-titre">Les gares de la Commune gérées dans I-Dia. Chaque gare a son gestionnaire, ses quais, ses guichets et ses agents de quai.</p>
      <Alerte message={message} onFermer={() => setMessage(null)} />

      <div className="grille-gares">
        {gares.map((g) => (
          <article key={g.id_gare} className={`carte gare-carte${g.statut_gare === 'active' ? '' : ' attenue'}`}>
            <div className="titre-section">
              <h2>{g.nom}</h2>
              <Statut valeur={g.statut_gare === 'active' ? 'actif' : 'inactif'} />
            </div>
            <p className="aide"><Icone nom="carte" taille={16} /> {g.adresse || 'Adresse non renseignée'}
              {g.latitude && <> · {Number(g.latitude).toFixed(4)}, {Number(g.longitude).toFixed(4)}</>}</p>
            <div className="chiffres">
              <div><small>Code</small><strong>{g.code_gare}</strong></div>
              <div><small>Quais actifs</small><strong>{g.nb_quais}</strong></div>
              <div><small>Départs en cours</small><strong>{g.departs_actifs}</strong></div>
            </div>
            <div className="actions-ligne">
              <button type="button" className="btn btn-petit btn-clair" onClick={() => renommer(g)}>Renommer</button>
              <button type="button" className="btn btn-petit btn-clair" onClick={() => adresse(g)}>Adresse</button>
              <button type="button" className={`btn btn-petit ${g.statut_gare === 'active' ? 'btn-danger' : ''}`} onClick={() => basculer(g)}>
                {g.statut_gare === 'active' ? 'Fermer' : 'Rouvrir'}
              </button>
            </div>
          </article>
        ))}
      </div>

      <form className="carte grille-form" onSubmit={creer}>
        <h2 className="pleine">Ajouter une gare</h2>
        <label>Code (court)<input {...champ('codeGare')} required maxLength={10} placeholder="ex. SUD" /></label>
        <label>Nom<input {...champ('nom')} required maxLength={80} placeholder="ex. Gare routière du Sud" /></label>
        <label>Adresse<input {...champ('adresse')} maxLength={150} placeholder="Quartier, repère" /></label>
        <label>Latitude (carte)<input type="number" step="0.000001" {...champ('latitude')} placeholder="-21.44" /></label>
        <label>Longitude (carte)<input type="number" step="0.000001" {...champ('longitude')} placeholder="47.08" /></label>
        <button className="btn" type="submit">Ajouter la gare</button>
      </form>
    </div>
  );
}
