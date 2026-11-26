import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { messageErreur } from '../services/api';
import { dateHeure, LIBELLES_COLIS, ORDRE_COLIS } from '../utils/format';
import Alerte from '../components/Alerte';

// Suivi public d'un colis par son code (US14)
export default function SuiviColis() {
  const { code: codeUrl } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeUrl || '');
  const [colis, setColis] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    if (!codeUrl) return;
    setErreur(null);
    api.get(`/colis/suivi/${encodeURIComponent(codeUrl)}`)
      .then((r) => setColis(r.data))
      .catch((e) => { setColis(null); setErreur(messageErreur(e)); });
  }, [codeUrl]);

  const etape = colis ? ORDRE_COLIS.indexOf(colis.statut_colis) : -1;

  return (
    <div className="etroit">
      <h1>Suivre un colis</h1>
      <p className="sous-titre">Saisissez le code de suivi inscrit sur votre reçu.</p>
      <form className="ligne-form carte" onSubmit={(e) => { e.preventDefault(); navigate(`/suivi/${code.trim().toUpperCase()}`); }}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code de suivi (ex. CLAB23CD45)" required />
        <button className="btn" type="submit">Rechercher</button>
      </form>
      <Alerte message={erreur && { type: 'erreur', texte: erreur }} />
      {colis && (
        <div className="carte">
          <h2>{colis.code_suivi} → {colis.destination}</h2>
          <p>De <strong>{colis.expediteur}</strong> pour <strong>{colis.destinataire}</strong> · {colis.poids_kg} kg
            {colis.vehicule && <> · véhicule {colis.vehicule}</>}</p>
          <ol className="frise">
            {ORDRE_COLIS.map((s, i) => (
              <li key={s} className={i <= etape ? 'fait' : ''}>
                <span className="rond">{i <= etape ? '✓' : i + 1}</span>{LIBELLES_COLIS[s]}
              </li>
            ))}
          </ol>
          <h3>Historique</h3>
          <ul className="historique">
            {colis.historique.map((h) => (
              <li key={`${h.statut}-${h.date_statut}`}>
                <strong>{LIBELLES_COLIS[h.statut]}</strong> — {dateHeure(h.date_statut)}
                {h.commentaire && <> · {h.commentaire}</>}
              </li>
            ))}
          </ul>
          {colis.statut_colis === 'arrive' && (
            <Alerte message={{ type: 'succes', texte: 'Votre colis est arrivé. Présentez le code de suivi au guichet pour le récupérer.' }} />
          )}
        </div>
      )}
    </div>
  );
}
