import { useState } from 'react';
import api from '../services/api';
import useCharger from '../utils/useCharger';
import { ariary, dateHeure } from '../utils/format';
import Statut from '../components/Statut';
import { Ticket } from '../components/Ticket';

export default function MesBillets() {
  const { donnees: billets, chargement } = useCharger(() => api.get('/billets/mes-billets').then((r) => r.data));
  const [ouvert, setOuvert] = useState(null);

  return (
    <div className="etroit">
      <h1>Mes billets</h1>
      <p className="sous-titre">Vos réservations et vos QR codes à présenter à l'embarquement.</p>
      {!chargement && !billets?.length && <p className="vide">Vous n'avez pas encore de billet.</p>}
      {(billets || []).map((b) => (
        <div key={b.id_billet} className="carte billet-ligne">
          <div>
            <strong>{b.destination}</strong> · place {b.num_place}<br />
            {dateHeure(b.date_heure_prevue)} · quai {b.code_quai} · {b.immatriculation}<br />
            <small>{b.num_billet} · {ariary(b.prix)}</small>
          </div>
          <div className="actions-ligne">
            <Statut valeur={b.statut_billet} />
            {b.qr_image && <button type="button" className="btn btn-petit" onClick={() => setOuvert(b)}>QR code</button>}
          </div>
        </div>
      ))}
      {ouvert && <Ticket billet={ouvert} onFermer={() => setOuvert(null)} />}
    </div>
  );
}
