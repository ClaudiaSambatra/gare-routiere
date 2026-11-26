import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Connexion from './pages/Connexion';
import Accueil from './pages/Accueil';
import TableauDeparts from './pages/TableauDeparts';
import SuiviColis from './pages/SuiviColis';
import TableauDeBord from './pages/TableauDeBord';
import Planification from './pages/Planification';
import Quais from './pages/Quais';
import Tarifs from './pages/Tarifs';
import Recettes from './pages/Recettes';
import Annonces from './pages/Annonces';
import Guichet from './pages/Guichet';
import Colis from './pages/Colis';
import Caisse from './pages/Caisse';
import AgentQuai from './pages/AgentQuai';
import Reservation from './pages/Reservation';
import MesBillets from './pages/MesBillets';
import CartePage from './pages/CartePage';
import Gares from './pages/Gares';
import { ACCUEIL } from './utils/format';

// Routes par rôle (RG01 côté interface ; le Service Gare contrôle aussi chaque appel)
function Protegee({ roles, children }) {
  const { utilisateur } = useAuth();
  if (!utilisateur) return <Navigate to="/connexion" replace />;
  if (!roles.includes(utilisateur.role)) return <Navigate to={ACCUEIL[utilisateur.role] || '/'} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/affichage" element={<TableauDeparts plein />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Accueil />} />
        <Route path="/departs" element={<TableauDeparts />} />
        <Route path="/suivi" element={<SuiviColis />} />
        <Route path="/suivi/:code" element={<SuiviColis />} />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/carte" element={<CartePage />} />
        <Route path="/annonces" element={<Annonces />} />

        <Route path="/tableau-de-bord" element={<Protegee roles={['gestionnaire', 'commune']}><TableauDeBord /></Protegee>} />
        <Route path="/planification" element={<Protegee roles={['gestionnaire', 'cooperative']}><Planification /></Protegee>} />
        <Route path="/gares" element={<Protegee roles={['commune']}><Gares /></Protegee>} />
        <Route path="/quais" element={<Protegee roles={['gestionnaire']}><Quais /></Protegee>} />
        <Route path="/tarifs" element={<Protegee roles={['gestionnaire', 'cooperative']}><Tarifs /></Protegee>} />
        <Route path="/recettes" element={<Protegee roles={['gestionnaire', 'cooperative', 'commune']}><Recettes /></Protegee>} />
        <Route path="/guichet" element={<Protegee roles={['guichetier']}><Guichet /></Protegee>} />
        <Route path="/colis" element={<Protegee roles={['guichetier']}><Colis /></Protegee>} />
        <Route path="/caisse" element={<Protegee roles={['guichetier']}><Caisse /></Protegee>} />
        <Route path="/quai" element={<Protegee roles={['agent_quai', 'gestionnaire']}><AgentQuai /></Protegee>} />
        <Route path="/reserver" element={<Protegee roles={['voyageur']}><Reservation /></Protegee>} />
        <Route path="/mes-billets" element={<Protegee roles={['voyageur']}><MesBillets /></Protegee>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
