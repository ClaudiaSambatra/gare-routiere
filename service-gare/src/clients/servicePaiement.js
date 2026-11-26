// Client HTTP du Service Paiement de la plateforme (mobile money).
const axios = require('axios');

const api = axios.create({
  baseURL: process.env.SERVICE_PAIEMENT_URL,
  timeout: 8000,
  headers: { Authorization: `Bearer ${process.env.SERVICE_FLOTTE_TOKEN}` },
});

module.exports = {
  async demanderPaiement({ montant, telephone, operateur, referenceExterne }) {
    const { data } = await api.post('/mobile-money', {
      montant, telephone, operateur, reference_externe: referenceExterne,
    });
    return data;
  },
  async getPaiement(reference) {
    const { data } = await api.get(`/${encodeURIComponent(reference)}`);
    return data;
  },
};
