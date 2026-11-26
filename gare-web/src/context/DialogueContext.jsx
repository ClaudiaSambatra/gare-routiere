import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const DialogueContext = createContext(null);

// Fenêtres de confirmation et de saisie intégrées à l'application,
// à la place de window.confirm et window.prompt du navigateur.
// Utilisation : const ok = await dialogue.confirmer({ titre, message });
//               const texte = await dialogue.saisir({ titre, libelle, valeur });
//               const choix = await dialogue.choisir({ titre, options: [{ valeur, libelle }] });
export function DialogueProvider({ children }) {
  const [courant, setCourant] = useState(null);

  const ouvrir = useCallback((type, options) => new Promise((resolve) => {
    setCourant({ type, ...options, resolve });
  }), []);

  const fermer = (resultat) => {
    courant?.resolve(resultat);
    setCourant(null);
  };

  const api = useRef({
    confirmer: (o) => ouvrir('confirmer', o),
    saisir: (o) => ouvrir('saisir', o),
    choisir: (o) => ouvrir('choisir', o),
  });

  return (
    <DialogueContext.Provider value={api.current}>
      {children}
      {courant && <Dialogue {...courant} onFermer={fermer} />}
    </DialogueContext.Provider>
  );
}

function Dialogue({ type, titre, message, libelle, valeur = '', placeholder, options = [], confirmer = 'Confirmer', danger, obligatoire, onFermer }) {
  const [texte, setTexte] = useState(valeur);
  const [choix, setChoix] = useState(options[0]?.valeur ?? null);
  const champ = useRef(null);

  useEffect(() => {
    champ.current?.focus();
    const echap = (e) => { if (e.key === 'Escape') onFermer(type === 'confirmer' ? false : null); };
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [onFermer, type]);

  const valider = (e) => {
    e.preventDefault();
    if (type === 'confirmer') onFermer(true);
    else if (type === 'saisir') onFermer(texte.trim());
    else onFermer(choix);
  };
  const invalide = type === 'saisir' && obligatoire && !texte.trim();

  return (
    <div className="modale-fond" onMouseDown={() => onFermer(type === 'confirmer' ? false : null)}>
      <form className="modale dialogue" onMouseDown={(e) => e.stopPropagation()} onSubmit={valider} role="dialog" aria-modal="true" aria-labelledby="dialogue-titre">
        <h2 id="dialogue-titre">{titre}</h2>
        {message && <p className="dialogue-message">{message}</p>}
        {type === 'saisir' && (
          <label>{libelle}
            <input ref={champ} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={placeholder} />
          </label>
        )}
        {type === 'choisir' && (
          <div className="dialogue-options">
            {options.map((o) => (
              <label key={o.valeur} className={`option${choix === o.valeur ? ' choisie' : ''}`}>
                <input type="radio" name="choix" checked={choix === o.valeur} onChange={() => setChoix(o.valeur)} />
                <span>{o.libelle}{o.detail && <small>{o.detail}</small>}</span>
              </label>
            ))}
          </div>
        )}
        <div className="actions">
          <button type="button" className="btn btn-clair" onClick={() => onFermer(type === 'confirmer' ? false : null)}>Retour</button>
          <button ref={type === 'confirmer' ? champ : undefined} type="submit" className={`btn${danger ? ' btn-rouge' : ''}`} disabled={invalide}>{confirmer}</button>
        </div>
      </form>
    </div>
  );
}

export const useDialogue = () => useContext(DialogueContext);
