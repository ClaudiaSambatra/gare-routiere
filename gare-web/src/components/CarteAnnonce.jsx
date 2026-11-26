import Icone from './Icone';
import { dateHeure, estRecent, tempsRelatif } from '../utils/format';

// Une annonce : « À la une » (mise en avant) ou compacte (icône, titre et date sur une ligne)
export default function CarteAnnonce({ annonce, une = false }) {
  const nouveau = estRecent(annonce.date_publication);
  return (
    <article className={`annonce-carte${une ? ' une' : ''}`}>
      <div className="annonce-entete">
        <span className="annonce-icone"><Icone nom="annonce" taille={une ? 20 : 16} /></span>
        <h3>{annonce.titre}</h3>
        <div className="annonce-meta">
          {une && <span className="etiquette-une">À la une</span>}
          {nouveau && <span className="etiquette-nouveau">Nouveau</span>}
          <time dateTime={annonce.date_publication} title={dateHeure(annonce.date_publication)}>{tempsRelatif(annonce.date_publication)}</time>
        </div>
      </div>
      <p>{annonce.contenu}</p>
    </article>
  );
}
