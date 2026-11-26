// Plan des sièges d'un taxi-brousse : 1 place à côté du chauffeur, puis des rangées de 3 ou 4.
export default function PlanSieges({ nbPlaces, occupees = [], selection, onChoisir }) {
  const etat = Object.fromEntries(occupees.map((o) => [o.num_place, o.statut_billet]));
  const parRangee = nbPlaces > 18 ? 4 : 3;
  const rangees = [];
  for (let n = 2; n <= nbPlaces; n += parRangee) {
    rangees.push(Array.from({ length: Math.min(parRangee, nbPlaces - n + 1) }, (_, i) => n + i));
  }

  const siege = (n) => {
    const statut = etat[n];
    const classe = statut ? `siege siege-${statut}` : `siege${selection === n ? ' siege-choisi' : ''}`;
    return (
      <button key={n} type="button" className={classe} disabled={!!statut} onClick={() => onChoisir?.(n)}
        title={statut ? `Place ${n} : ${statut}` : `Place ${n} libre`}>
        {n}
      </button>
    );
  };

  return (
    <div className="plan-sieges">
      <div className="rangee">
        <span className="siege siege-chauffeur" title="Chauffeur">🚐</span>
        <span className="allee" />
        {siege(1)}
      </div>
      {rangees.map((r) => <div className="rangee" key={r[0]}>{r.map(siege)}</div>)}
      <div className="legende">
        <span><i className="siege mini" /> Libre</span>
        <span><i className="siege mini siege-choisi" /> Choisie</span>
        <span><i className="siege mini siege-paye" /> Vendue</span>
        <span><i className="siege mini siege-reserve" /> Réservée</span>
        <span><i className="siege mini siege-embarque" /> Embarquée</span>
      </div>
    </div>
  );
}
