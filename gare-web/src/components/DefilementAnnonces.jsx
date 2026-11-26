import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icone from './Icone';
import { dateHeure, estRecent, tempsRelatif } from '../utils/format';

const DUREE_MS = 6000;

// Bandeau d'une ligne qui fait défiler les annonces une à une (pause au survol)
export default function DefilementAnnonces({ annonces = [], lienTout = true }) {
  const [indice, setIndice] = useState(0);
  const [pause, setPause] = useState(false);
  const total = annonces.length;

  useEffect(() => {
    if (total < 2 || pause) return undefined;
    const t = setInterval(() => setIndice((i) => (i + 1) % total), DUREE_MS);
    return () => clearInterval(t);
  }, [total, pause]);

  useEffect(() => { if (indice >= total) setIndice(0); }, [indice, total]);

  if (!total) return null;
  const a = annonces[Math.min(indice, total - 1)];
  const aller = (pas) => setIndice((i) => (i + pas + total) % total);

  return (
    <div className="defilement-annonces" onMouseEnter={() => setPause(true)} onMouseLeave={() => setPause(false)}
      onFocus={() => setPause(true)} onBlur={() => setPause(false)} role="region" aria-label="Annonces" aria-live="polite">
      <span className="defilement-etiquette"><Icone nom="annonce" taille={16} /> Infos</span>
      <div className="defilement-contenu" key={a.id}>
        {estRecent(a.date_publication) && <span className="etiquette-nouveau">Nouveau</span>}
        <strong>{a.titre}</strong>
        <span className="defilement-texte">{a.contenu}</span>
        <time dateTime={a.date_publication} title={dateHeure(a.date_publication)}>{tempsRelatif(a.date_publication)}</time>
      </div>
      {total > 1 && (
        <div className="defilement-commandes">
          <button type="button" onClick={() => aller(-1)} aria-label="Annonce précédente">‹</button>
          <span className="defilement-points" aria-hidden="true">
            {annonces.map((x, i) => <i key={x.id} className={i === indice ? 'actif' : ''} />)}
          </span>
          <button type="button" onClick={() => aller(1)} aria-label="Annonce suivante">›</button>
        </div>
      )}
      {lienTout && <Link to="/annonces" className="defilement-lien">Tout voir <Icone nom="fleche" taille={14} /></Link>}
      {!pause && total > 1 && <span className="defilement-progression" key={`p-${indice}`} style={{ animationDuration: `${DUREE_MS}ms` }} />}
    </div>
  );
}
