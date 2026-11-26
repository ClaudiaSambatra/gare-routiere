import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auth, messageErreur } from '../services/api';
import { ACCUEIL, LIBELLES_ROLE } from '../utils/format';
import Alerte from '../components/Alerte';
import Icone from '../components/Icone';
import { MARQUE } from '../utils/marque';
import { nomGare, useGares } from '../utils/gares';

const ICONE_ROLE = {
  gestionnaire: 'bouclier', guichetier: 'billet', agent_quai: 'qr',
  cooperative: 'bus', voyageur: 'telephone', commune: 'carte',
};

// L'utilisateur se connecte avec son compte de la plateforme communale ;
// il est ensuite dirigé vers l'espace de son rôle.
export default function Connexion() {
  const { connexion } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [comptes, setComptes] = useState([]);
  const [envoi, setEnvoi] = useState(false);
  const gares = useGares();

  useEffect(() => { auth.comptesDemo().then(setComptes).catch(() => {}); }, []);

  async function seConnecter(u, p) {
    setEnvoi(true);
    setErreur(null);
    try {
      const utilisateur = await connexion(u, p);
      navigate(ACCUEIL[utilisateur.role] || '/');
    } catch (err) {
      setErreur(messageErreur(err));
      setEnvoi(false);
    }
  }

  return (
    <div className="page-connexion">
      <section className="connexion-visuel">
        <span className="surtitre">Espace professionnel</span>
        <h1>Bienvenue sur <span className="orange">{MARQUE.nom}</span></h1>
        <p>{MARQUE.slogan} de {MARQUE.ville}. Guichetiers, agents de quai, coopératives, gestionnaire et Commune : chacun retrouve son espace après la connexion.</p>
        <ul className="atouts">
          <li><Icone nom="billet" taille={20} /> Billets à QR code et plan des sièges</li>
          <li><Icone nom="colis" taille={20} /> Colis suivis jusqu'à la remise</li>
          <li><Icone nom="horloge" taille={20} /> Départs et recettes en temps réel</li>
        </ul>
      </section>

      <div className="connexion-colonne">
        <form className="carte formulaire-connexion" onSubmit={(e) => { e.preventDefault(); seConnecter(username, password); }}>
          <h2>Connexion</h2>
          <p className="aide">Utilisez votre compte de la plateforme numérique de la Commune.</p>
          <Alerte message={erreur && { type: 'erreur', texte: erreur }} />
          <label>Identifiant<input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required autoComplete="username" /></label>
          <label>Mot de passe
            <span className="champ-mdp">
              <input type={voir ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              <button type="button" className="lien" onClick={() => setVoir(!voir)}>{voir ? 'Masquer' : 'Afficher'}</button>
            </span>
          </label>
          <button className="btn btn-large" type="submit" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
          <p className="aide centre">Vous voyagez ? <Link to="/departs">Consultez les départs</Link> sans compte.</p>
        </form>

        {comptes.length > 0 && (
          <div className="carte comptes-demo">
            <h2>Comptes de démonstration</h2>
            <p className="aide">Un clic pour entrer dans l'espace du rôle (mot de passe <code>demo123</code>).</p>
            <div className="grille-roles">
              {comptes.map((c) => (
                <button key={c.username} type="button" className="role-carte" disabled={envoi} onClick={() => seConnecter(c.username, 'demo123')}>
                  <span className="pastille-icone"><Icone nom={ICONE_ROLE[c.role]} taille={20} /></span>
                  <span><strong>{LIBELLES_ROLE[c.role]}</strong><small>{c.nom} · {c.username}</small>{c.gareId && <small className="role-gare">{nomGare(gares, c.gareId)}</small>}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
