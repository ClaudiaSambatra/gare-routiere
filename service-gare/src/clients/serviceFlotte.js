// Client HTTP du Service Flotte : toutes les communications avec le Service Flotte
// passent par ce module. L'identité de l'utilisateur est retransmise dans les en-têtes.
const axios = require('axios');

const api = axios.create({
  baseURL: process.env.SERVICE_FLOTTE_URL,
  timeout: 8000,
  headers: { Authorization: `Bearer ${process.env.SERVICE_FLOTTE_TOKEN}` },
});

function entetes(u = {}) {
  const h = {};
  if (u.userId) h['user-id'] = u.userId;
  if (u.role) h['user-role'] = u.role;
  if (u.municipalityId) h['municipality-id'] = u.municipalityId;
  if (u.citizenId) h['citizen-id'] = u.citizenId;
  return h;
}

const get = async (url, u, params) => (await api.get(url, { headers: entetes(u), params })).data;
const post = async (url, body, u) => (await api.post(url, body, { headers: entetes(u) })).data;

module.exports = {
  getAffectation: (idAffectation, u) => get(`/affectations/${encodeURIComponent(idAffectation)}`, u),
  getAffectations: (u, params) => get('/affectations', u, { municipality_id: u.municipalityId, ...params }),
  getStatutStationnement: (immatriculation, u) => get(
    `/stationnement/bus/${encodeURIComponent(immatriculation)}/statut/${u.municipalityId}`, u,
  ),
  getCooperatives: (u) => get(`/cooperatives/municipality/${u.municipalityId}`, u),
  getLignes: (idCooperative, u) => get(`/lignes/cooperative/${encodeURIComponent(idCooperative)}`, u),
  enregistrerEntree: (immatriculation, u, idParking) => post('/historiqueparkings', { immatriculation, id_parking: idParking }, u),
  verifierQrParking: (qrCode, u) => post('/historiqueparkings/verify-qr', { qr_code: qrCode }, u),
  enregistrerSortie: (idHistorique, u) => post(`/historiqueparkings/${encodeURIComponent(idHistorique)}/sortie`, {}, u),
  getRecettes: (u) => get(`/recettes/${u.municipalityId}`, u),
  getStatistiquesPaiements: (u) => get('/paiements/statistiques', u),
  getAnnonces: (u) => get('/annonces', u),
  publierAnnonce: (annonce, u) => post('/annonces', { ...annonce, municipality_id: u.municipalityId }, u),
  getInfractions: (u) => get('/infractions', u),
  signalerInfraction: (infraction, u) => post('/infractions', { ...infraction, agent_id: u.userId }, u),
};
