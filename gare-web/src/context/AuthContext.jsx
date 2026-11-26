import { createContext, useContext, useMemo, useState } from 'react';
import { auth } from '../services/api';

const AuthContext = createContext(null);

function lireUtilisateur() {
  try {
    return JSON.parse(localStorage.getItem('gare_utilisateur'));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(lireUtilisateur);

  const valeur = useMemo(() => ({
    utilisateur,
    async connexion(username, password) {
      const { token, utilisateur: u } = await auth.connexion(username, password);
      localStorage.setItem('gare_token', token);
      localStorage.setItem('gare_utilisateur', JSON.stringify(u));
      setUtilisateur(u);
      return u;
    },
    deconnexion() {
      localStorage.removeItem('gare_token');
      localStorage.removeItem('gare_utilisateur');
      setUtilisateur(null);
    },
  }), [utilisateur]);

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
