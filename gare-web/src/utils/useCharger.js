import { useCallback, useEffect, useState } from 'react';
import { messageErreur } from '../services/api';

// Charge une ressource au montage ; recharger() la relit après une action.
export default function useCharger(fonction, dependances = []) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [chargement, setChargement] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recharger = useCallback(async () => {
    setChargement(true);
    try {
      setDonnees(await fonction());
      setErreur(null);
    } catch (err) {
      setErreur(messageErreur(err));
    } finally {
      setChargement(false);
    }
  }, dependances);

  useEffect(() => { recharger(); }, [recharger]);

  return { donnees, setDonnees, erreur, chargement, recharger };
}
