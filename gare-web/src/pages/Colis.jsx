import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { messageErreur } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDialogue } from '../context/DialogueContext';
import useCharger from '../utils/useCharger';
import { ariary, dateHeure, heure, LIBELLES_COLIS, ORDRE_COLIS } from '../utils/format';
import Alerte from '../components/Alerte';
import Statut from '../components/Statut';
import { RecuColis } from '../components/Ticket';

const VIDE = {
  idTarif: '', expediteurNom: '', expediteurTel: '', destinataireNom: '', destinataireTel: '',
  destinataireEmail: '', poidsKg: '', valeurDeclaree: '', description: '',
};

// Enregistrement (US12) et suivi des colis jusqu'à leur livraison (US13)
export default function Colis() {
  const { utilisateur } = useAuth();
  const dialogue = useDialogue();
  const [form, setForm] = useState(VIDE);
  const [message, setMessage] = useState(null);
  const [recu, setRecu] = useState(null);
  const [filtre, setFiltre] = useState({ statut: '', q: '' });

  const session = useCharger(() => api.get('/caisse/session').then((r) => r.data));
  const tarifs = useCharger(() => api.get('/tarifs', { params: { actifs: 'true' } }).then((r) => r.data));
  const colis = useCharger(() => api.get('/colis', { params: filtre }).then((r) => r.data), [filtre.statut, filtre.q]);
  const departs = useCharger(() => api.get('/departs', {
    params: { statut: 'programme,en_chargement,complet', idCooperative: utilisateur.cooperativeId },
  }).then((r) => r.data));

  const tarif = (tarifs.donnees || []).find((t) => String(t.id_tarif) === String(form.idTarif));
  const prix = tarif && Number(form.poidsKg) > 0 ? Number(form.poidsKg) * tarif.prix_colis_kg : null;
  const champ = (nom) => ({ value: form[nom], onChange: (e) => setForm({ ...form, [nom]: e.target.value }) });

  async function enregistrer(e) {
    e.preventDefault();
    try {
      const { data } = await api.post('/colis', {
        ...form, idTarif: Number(form.idTarif), poidsKg: Number(form.poidsKg),
        valeurDeclaree: form.valeurDeclaree ? Number(form.valeurDeclaree) : null,
      });
      setRecu(data);
      setForm(VIDE);
      setMessage({ type: 'succes', texte: `Colis ${data.code_suivi} enregistré – ${ariary(data.prix)}` });
      colis.recharger(); session.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  async function avancer(c, statut) {
    const corps = { statut };
    if (statut === 'charge') {
      const possibles = (departs.donnees || []).filter((d) => d.destination === c.destination);
      if (!possibles.length) { setMessage({ type: 'erreur', texte: `Aucun départ ouvert vers ${c.destination}` }); return; }
      const idDepart = await dialogue.choisir({
        titre: `Charger le colis ${c.code_suivi}`,
        message: `Choisissez le véhicule qui part vers ${c.destination}.`,
        options: possibles.map((d) => ({
          valeur: d.id_depart,
          libelle: `${heure(d.date_heure_prevue)} · ${d.immatriculation}`,
          detail: `Quai ${d.code_quai} · ${d.nb_places - d.places_libres}/${d.nb_places} passagers`,
        })),
        confirmer: 'Charger',
      });
      if (!idDepart) return;
      corps.idDepart = idDepart;
    }
    if (statut === 'livre') {
      corps.codeSuivi = await dialogue.saisir({
        titre: `Remettre le colis à ${c.destinataire_nom}`,
        message: 'Le colis n\'est remis qu\'au destinataire, sur présentation de son code de suivi.',
        libelle: 'Code de suivi présenté', placeholder: 'CL………', confirmer: 'Remettre le colis', obligatoire: true,
      });
      if (!corps.codeSuivi) return;
    }
    try {
      const { data } = await api.put(`/colis/${c.id_colis}/statut`, corps);
      let texte = `Colis ${data.code_suivi} : ${LIBELLES_COLIS[data.statut_colis]}`;
      if (data.notification?.envoye) texte += ' – destinataire averti par e-mail';
      setMessage({ type: 'succes', texte });
      colis.recharger();
    } catch (err) {
      setMessage({ type: 'erreur', texte: messageErreur(err) });
    }
  }

  // Le passage « en route » est automatique à la sortie du véhicule
  const prochain = (s) => {
    const suivant = ORDRE_COLIS[ORDRE_COLIS.indexOf(s) + 1];
    return suivant === 'en_route' ? null : suivant;
  };

  return (
    <div>
      <h1>Colis et bagages</h1>
      <p className="sous-titre">Enregistrez les colis, imprimez le reçu et suivez-les jusqu'à la remise.</p>
      {!session.chargement && !session.donnees && (
        <Alerte message={{ type: 'avertissement', texte: <>Ouvrez votre <Link to="/caisse">session de caisse</Link> pour enregistrer un colis.</> }} />
      )}
      <Alerte message={message} onFermer={() => setMessage(null)} />

      <form className="carte grille-form" onSubmit={enregistrer}>
        <h2 className="pleine">Nouveau colis</h2>
        <label>Destination
          <select {...champ('idTarif')} required>
            <option value="">— Choisir —</option>
            {(tarifs.donnees || []).filter((t) => t.prix_colis_kg > 0).map((t) => (
              <option key={t.id_tarif} value={t.id_tarif}>{t.destination} ({ariary(t.prix_colis_kg)}/kg)</option>
            ))}
          </select>
        </label>
        <label>Poids (kg)<input type="number" step="0.1" min="0.1" {...champ('poidsKg')} required /></label>
        <label>Expéditeur<input {...champ('expediteurNom')} required /></label>
        <label>Tél. expéditeur<input {...champ('expediteurTel')} required inputMode="tel" /></label>
        <label>Destinataire<input {...champ('destinataireNom')} required /></label>
        <label>Tél. destinataire<input {...champ('destinataireTel')} required inputMode="tel" /></label>
        <label>E-mail du destinataire (avis d'arrivée)<input type="email" {...champ('destinataireEmail')} /></label>
        <label>Valeur déclarée (Ar)<input type="number" min={0} {...champ('valeurDeclaree')} /></label>
        <label className="pleine">Description<input {...champ('description')} placeholder="ex. carton de vêtements" /></label>
        <div className="total pleine">Prix : <strong>{prix !== null ? ariary(prix) : '—'}</strong></div>
        <button className="btn btn-large pleine" type="submit" disabled={!session.donnees}>Encaisser et imprimer le reçu</button>
      </form>

      <div className="carte">
        <div className="titre-section">
          <h2>Colis de la coopérative</h2>
          <div className="ligne-form">
            <input placeholder="Code, expéditeur, destinataire…" value={filtre.q} onChange={(e) => setFiltre({ ...filtre, q: e.target.value })} />
            <select value={filtre.statut} onChange={(e) => setFiltre({ ...filtre, statut: e.target.value })}>
              <option value="">Tous</option>
              {ORDRE_COLIS.map((s) => <option key={s} value={s}>{LIBELLES_COLIS[s]}</option>)}
            </select>
          </div>
        </div>
        <div className="tableau-defilant">
          <table className="tableau">
            <thead><tr><th>Code</th><th>Dépôt</th><th>Destination</th><th>Destinataire</th><th>Poids</th><th>Véhicule</th><th>État</th><th /></tr></thead>
            <tbody>
              {(colis.donnees || []).map((c) => {
                const suivant = prochain(c.statut_colis);
                return (
                  <tr key={c.id_colis}>
                    <td><strong>{c.code_suivi}</strong></td>
                    <td>{dateHeure(c.date_depot)}</td>
                    <td>{c.destination}</td>
                    <td>{c.destinataire_nom}<br /><small>{c.destinataire_tel}</small></td>
                    <td>{c.poids_kg} kg</td>
                    <td>{c.immatriculation || '—'}</td>
                    <td><Statut valeur={c.statut_colis} /></td>
                    <td className="actions-ligne">
                      <button type="button" className="btn btn-petit btn-clair" onClick={async () => setRecu((await api.get(`/colis/${c.id_colis}`)).data)}>Reçu</button>
                      {suivant && <button type="button" className="btn btn-petit" onClick={() => avancer(c, suivant)}>→ {LIBELLES_COLIS[suivant]}</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {recu && <RecuColis colis={recu} onFermer={() => setRecu(null)} />}
    </div>
  );
}
