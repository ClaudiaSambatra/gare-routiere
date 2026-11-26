// Service Paiement simulé (mobile money : MVola, Orange Money, Airtel Money).
// Le paiement est confirmé quelques secondes après la demande, comme si le
// voyageur validait l'opération sur son téléphone, puis l'événement
// « new_paiement » est émis vers les services abonnés.
const express = require('express');
const crypto = require('crypto');

const DELAI_CONFIRMATION_MS = Number(process.env.DELAI_PAIEMENT_MS || 5000);

function creerServicePaiement(evenements) {
  const r = express.Router();
  const paiements = new Map();

  r.post('/mobile-money', (req, res) => {
    const { montant, telephone, operateur, reference_externe: referenceExterne } = req.body;
    if (!(Number(montant) > 0) || !telephone) {
      return res.status(400).json({ message: 'Montant et téléphone obligatoires' });
    }
    const p = {
      reference: `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      montant: Number(montant),
      telephone,
      operateur: operateur || 'mvola',
      reference_externe: referenceExterne,
      statut: 'en_attente',
      date: new Date().toISOString(),
    };
    paiements.set(p.reference, p);

    // Un numéro se terminant par 0000 simule un paiement refusé.
    setTimeout(() => {
      p.statut = String(telephone).replace(/\s/g, '').endsWith('0000') ? 'echoue' : 'reussi';
      evenements.emit('new_paiement', p);
    }, DELAI_CONFIRMATION_MS);

    return res.status(201).json(p);
  });

  r.get('/:reference', (req, res) => {
    const p = paiements.get(req.params.reference);
    return p ? res.json(p) : res.status(404).json({ message: 'Paiement introuvable' });
  });

  return r;
}

module.exports = { creerServicePaiement };
