import { LIBELLES_BILLET, LIBELLES_COLIS, LIBELLES_DEPART } from '../utils/format';

const LIBELLES = { ...LIBELLES_DEPART, ...LIBELLES_BILLET, ...LIBELLES_COLIS, actif: 'Actif', inactif: 'Inactif', ouverte: 'Ouverte', cloturee: 'Clôturée' };

export default function Statut({ valeur }) {
  return <span className={`pastille pastille-${valeur}`}>{LIBELLES[valeur] || valeur}</span>;
}
