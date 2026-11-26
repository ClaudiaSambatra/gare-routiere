import { useGares } from '../utils/gares';
import Icone from './Icone';

// Liste déroulante « Toutes les gares / Gare X »
export default function SelecteurGare({ valeur, onChange, toutes = true, libelle = 'Gare', className = '' }) {
  const gares = useGares().filter((g) => g.statut_gare === 'active');
  return (
    <label className={`selecteur-gare ${className}`}>
      <span><Icone nom="quai" taille={16} /> {libelle}</span>
      <select value={valeur || ''} onChange={(e) => onChange(e.target.value)}>
        {toutes && <option value="">Toutes les gares</option>}
        {gares.map((g) => <option key={g.id_gare} value={g.id_gare}>{g.nom}</option>)}
      </select>
    </label>
  );
}
