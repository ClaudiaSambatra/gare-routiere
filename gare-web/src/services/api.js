import axios from 'axios';

// Toutes les requêtes passent par l'API Gateway, qui authentifie l'utilisateur
// et transmet son identité au Service Gare.
const api = axios.create({ baseURL: '/gare', timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('gare_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('gare_token')) {
      localStorage.removeItem('gare_token');
      window.location.assign('/connexion');
    }
    return Promise.reject(err);
  },
);

export const messageErreur = (err) => err.response?.data?.message || err.message || 'Erreur inconnue';

export const auth = {
  connexion: (username, password) => axios.post('/auth/login', { username, password }).then((r) => r.data),
  comptesDemo: () => axios.get('/auth/comptes-demo').then((r) => r.data),
};

export default api;
