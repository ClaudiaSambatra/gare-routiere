import { ariary, dateHeure } from '../utils/format';
import { MARQUE } from '../utils/marque';

// Billet imprimable (imprimante thermique ou A4) avec son QR code signé
export function Ticket({ billet, onFermer }) {
  return (
    <div className="modale-fond" onClick={onFermer}>
      <div className="modale" onClick={(e) => e.stopPropagation()}>
        <div className="ticket imprimable">
          <h3>{MARQUE.nom}</h3>
          <p className="petit">{billet.nom_gare || MARQUE.lieu} · {MARQUE.ville}</p>
          <hr />
          <p className="grand">{billet.destination}</p>
          <table>
            <tbody>
              <tr><th>Billet</th><td>{billet.num_billet}</td></tr>
              <tr><th>Voyageur</th><td>{billet.nom} {billet.prenom}</td></tr>
              <tr><th>Départ</th><td>{dateHeure(billet.date_heure_prevue)}</td></tr>
              <tr><th>Quai</th><td>{billet.code_quai}</td></tr>
              <tr><th>Véhicule</th><td>{billet.immatriculation}</td></tr>
              <tr><th>Place</th><td className="grand">{billet.num_place}</td></tr>
              <tr><th>Prix</th><td>{ariary(billet.prix)}</td></tr>
            </tbody>
          </table>
          {billet.qr_image && <img src={billet.qr_image} alt="QR code du billet" className="qr" />}
          <p className="petit">Présentez ce QR code à l'agent de quai lors de l'embarquement.</p>
        </div>
        <div className="actions non-imprimable">
          <button type="button" className="btn" onClick={() => window.print()}>🖨 Imprimer</button>
          <button type="button" className="btn btn-clair" onClick={onFermer}>Fermer</button>
        </div>
      </div>
    </div>
  );
}

// Reçu de dépôt d'un colis
export function RecuColis({ colis, onFermer }) {
  return (
    <div className="modale-fond" onClick={onFermer}>
      <div className="modale" onClick={(e) => e.stopPropagation()}>
        <div className="ticket imprimable">
          <h3>Reçu de colis</h3>
          <p className="petit">{MARQUE.nom} · {colis.nom_gare || MARQUE.lieu}</p>
          <hr />
          <p className="petit">Code de suivi</p>
          <p className="grand code">{colis.code_suivi}</p>
          <table>
            <tbody>
              <tr><th>Destination</th><td>{colis.destination}</td></tr>
              <tr><th>Expéditeur</th><td>{colis.expediteur_nom} – {colis.expediteur_tel}</td></tr>
              <tr><th>Destinataire</th><td>{colis.destinataire_nom} – {colis.destinataire_tel}</td></tr>
              <tr><th>Poids</th><td>{colis.poids_kg} kg</td></tr>
              {colis.valeur_declaree && <tr><th>Valeur déclarée</th><td>{ariary(colis.valeur_declaree)}</td></tr>}
              <tr><th>Prix payé</th><td>{ariary(colis.prix)}</td></tr>
              <tr><th>Déposé le</th><td>{dateHeure(colis.date_depot)}</td></tr>
            </tbody>
          </table>
          <p className="petit">Suivez votre colis sur {window.location.host}/suivi avec ce code. Le colis n'est remis
            qu'au destinataire sur présentation du code.</p>
        </div>
        <div className="actions non-imprimable">
          <button type="button" className="btn" onClick={() => window.print()}>🖨 Imprimer</button>
          <button type="button" className="btn btn-clair" onClick={onFermer}>Fermer</button>
        </div>
      </div>
    </div>
  );
}
