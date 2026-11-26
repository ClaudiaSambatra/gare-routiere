import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

// Lecture d'un QR code par la caméra du smartphone ou de l'ordinateur (US11).
// Une saisie manuelle reste possible si la caméra est indisponible.
export default function ScannerQr({ onLecture, libelle = 'Scanner le QR code' }) {
  const [actif, setActif] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [saisie, setSaisie] = useState('');
  const lecteur = useRef(null);
  const dernier = useRef({ texte: null, temps: 0 });

  useEffect(() => {
    if (!actif) return undefined;
    const scanner = new Html5Qrcode('lecteur-qr');
    lecteur.current = scanner;
    scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: 230 },
      (texte) => {
        // Évite de traiter dix fois le même billet pendant qu'il est devant la caméra
        const maintenant = Date.now();
        if (texte === dernier.current.texte && maintenant - dernier.current.temps < 4000) return;
        dernier.current = { texte, temps: maintenant };
        onLecture(texte);
      },
      () => {},
    ).catch((e) => { setErreur(`Caméra indisponible : ${e?.message || e}`); setActif(false); });
    return () => {
      if (scanner.isScanning) scanner.stop().then(() => scanner.clear()).catch(() => {});
    };
  }, [actif, onLecture]);

  return (
    <div className="scanner">
      <div id="lecteur-qr" className={actif ? 'actif' : ''} />
      <button type="button" className="btn" onClick={() => { setErreur(null); setActif(!actif); }}>
        {actif ? 'Arrêter la caméra' : `📷 ${libelle}`}
      </button>
      {erreur && <p className="erreur-texte">{erreur}</p>}
      <form className="ligne-form" onSubmit={(e) => { e.preventDefault(); if (saisie.trim()) { onLecture(saisie.trim()); setSaisie(''); } }}>
        <input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="ou saisir le code du QR" />
        <button type="submit" className="btn btn-clair">Valider</button>
      </form>
    </div>
  );
}
