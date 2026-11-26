import { useEffect, useRef, useState } from 'react';

// Nombre qui compte de 0 jusqu'à sa valeur quand il devient visible
export default function Compteur({ valeur, duree = 1200 }) {
  const [affiche, setAffiche] = useState(0);
  const ref = useRef(null);
  const dejaVu = useRef(false);

  useEffect(() => {
    const el = ref.current;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!el || reduit) { setAffiche(valeur); return undefined; }
    let frame;
    const animer = () => {
      const debut = performance.now();
      const pas = (t) => {
        const p = Math.min(1, (t - debut) / duree);
        setAffiche(Math.round(valeur * (1 - (1 - p) ** 3)));   // ralentit à la fin
        if (p < 1) frame = requestAnimationFrame(pas);
      };
      frame = requestAnimationFrame(pas);
    };
    if (dejaVu.current) { animer(); return () => cancelAnimationFrame(frame); }
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { dejaVu.current = true; animer(); obs.disconnect(); }
    }, { threshold: 0.4 });
    obs.observe(el);
    return () => { obs.disconnect(); cancelAnimationFrame(frame); };
  }, [valeur, duree]);

  return <span ref={ref}>{affiche.toLocaleString('fr-FR')}</span>;
}
