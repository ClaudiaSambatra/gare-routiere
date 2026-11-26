import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const ICONES = { succes: '✓', erreur: '!', avertissement: '!', info: 'i' };

// Les succès s'affichent en notification (toast) qui disparaît seule ;
// les erreurs et avertissements restent dans la page jusqu'à leur fermeture.
export default function Alerte({ message, onFermer }) {
  const { type = 'info', texte } = !message ? {} : typeof message === 'string' ? { texte: message } : message;
  const toast = type === 'succes' && !!onFermer;
  const fermer = useRef(onFermer);
  fermer.current = onFermer;

  useEffect(() => {
    if (!message || !toast) return undefined;
    const t = setTimeout(() => fermer.current?.(), 4500);
    return () => clearTimeout(t);
  }, [message, toast]);

  if (!message) return null;
  const contenu = (
    <div className={`alerte alerte-${type}${toast ? ' toast' : ''}`} role={type === 'erreur' ? 'alert' : 'status'}>
      <span className="alerte-icone">{ICONES[type]}</span>
      <span className="alerte-texte">{texte}</span>
      {onFermer && <button type="button" onClick={onFermer} aria-label="Fermer">×</button>}
    </div>
  );
  return toast ? createPortal(contenu, document.body) : contenu;
}
