import CarteBus from '../components/CarteBus';

export default function CartePage() {
  return (
    <div>
      <h1>Position des bus</h1>
      <p className="sous-titre">Positions transmises en temps réel par le Service Flotte. Cliquez sur un bus pour la durée estimée du trajet (OSRM).</p>
      <CarteBus hauteur={560} />
    </div>
  );
}
