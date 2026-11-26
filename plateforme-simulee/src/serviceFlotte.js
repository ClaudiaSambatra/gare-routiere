// Service Flotte simulé : reprend les endpoints utilisés par le Service Gare
// (mémoire, annexe « Endpoints du Service Flotte réutilisés »).
const express = require('express');
const crypto = require('crypto');
const d = require('./donnees');

function creerServiceFlotte(evenements) {
  const r = express.Router();
  const historiques = [];
  const annonces = [
    {
      id: 'ann-001',
      titre: 'Bienvenue à la gare routière d\'Ankazondrano',
      contenu: 'Les billets sont désormais vendus aux guichets avec un QR code. Conservez votre billet jusqu\'à l\'arrivée.',
      date_publication: new Date().toISOString(),
      municipality_id: d.MUNICIPALITY_ID,
    },
  ];
  const ilYa = (heures) => new Date(Date.now() - heures * 3600000).toISOString();
  annonces.unshift(
    {
      id: 'ann-002', titre: 'Travaux sur la RN7 vers Ambalavao',
      contenu: 'Ralentissements possibles entre Fianarantsoa et Ambalavao cette semaine. Prévoyez 30 minutes de plus.',
      date_publication: ilYa(50), municipality_id: d.MUNICIPALITY_ID,
    },
    {
      id: 'ann-003', titre: 'Paiement par mobile money',
      contenu: 'Vous pouvez réserver et payer votre place avec MVola, Orange Money ou Airtel Money depuis I-Dia.',
      date_publication: ilYa(26), municipality_id: d.MUNICIPALITY_ID,
    },
  );
  const infractions = [
    { id: 'inf-001', immatriculation: '7788 TBC', type_infraction: 'Stationnement hors emplacement', description: 'Véhicule garé devant le quai Q02', montant_amende: 10000, agent_id: 'usr-006', date_infraction: ilYa(30), statut: 'constatee' },
    { id: 'inf-002', immatriculation: '0981 TBB', type_infraction: 'Défaut de document', description: 'Affectation rejetée, véhicule présent sur le quai', montant_amende: 20000, agent_id: 'usr-006', date_infraction: ilYa(8), statut: 'constatee' },
    { id: 'inf-003', immatriculation: '9105 TBB', type_infraction: 'Racolage (rabatteur)', description: 'Rabatteur à l\'entrée de la gare', montant_amende: 5000, agent_id: 'usr-007', date_infraction: ilYa(3), statut: 'constatee' },
  ];
  const paiementsStationnement = d.VEHICULES.map((v, i) => ({
    id: `pst-${i + 1}`,
    immatriculation: v.immatriculation,
    type: 'droit_stationnement_mensuel',
    montant: 20000,
    statut: d.STATIONNEMENT[v.immatriculation].a_jour ? 'reussi' : 'en_attente',
    date: new Date().toISOString(),
  }));

  r.get('/cooperatives/municipality/:mid', (req, res) => {
    res.json(d.COOPERATIVES.filter((c) => c.municipality_id === req.params.mid));
  });

  r.get('/cooperatives/:id', (req, res) => {
    const c = d.COOPERATIVES.find((x) => x.id === req.params.id);
    return c ? res.json(c) : res.status(404).json({ message: 'Coopérative introuvable' });
  });

  r.get('/lignes/cooperative/:cid', (req, res) => {
    res.json(d.LIGNES.filter((l) => l.id_cooperative === req.params.cid));
  });

  r.get('/lignes', (req, res) => res.json(d.LIGNES));

  r.get('/vehicules', (req, res) => res.json(d.VEHICULES));

  r.get('/affectations', (req, res) => {
    let liste = d.AFFECTATIONS;
    if (req.query.municipality_id) liste = liste.filter((a) => a.municipality_id === req.query.municipality_id);
    if (req.query.id_cooperative) liste = liste.filter((a) => a.id_cooperative === req.query.id_cooperative);
    res.json(liste);
  });

  r.get('/affectations/:id', (req, res) => {
    const a = d.AFFECTATIONS.find((x) => x.id_affectation === req.params.id);
    return a ? res.json(a) : res.status(404).json({ message: 'Affectation introuvable' });
  });

  // Permet de modifier le statut d'une affectation pour la démonstration (émet new_affectation)
  r.put('/affectations/:id/statut', (req, res) => {
    const a = d.AFFECTATIONS.find((x) => x.id_affectation === req.params.id);
    if (!a) return res.status(404).json({ message: 'Affectation introuvable' });
    a.status_coop = req.body.status_coop;
    evenements.emit('new_affectation', a);
    return res.json(a);
  });

  r.get('/stationnement/bus/:immatriculation/statut/:mid', (req, res) => {
    const s = d.STATIONNEMENT[req.params.immatriculation];
    if (!s) return res.status(404).json({ message: 'Véhicule inconnu' });
    return res.json({ immatriculation: req.params.immatriculation, municipality_id: req.params.mid, ...s });
  });

  // Paiement du droit de stationnement (démonstration)
  r.post('/stationnement/bus/:immatriculation/payer', (req, res) => {
    const s = d.STATIONNEMENT[req.params.immatriculation];
    if (!s) return res.status(404).json({ message: 'Véhicule inconnu' });
    s.a_jour = true;
    const p = paiementsStationnement.find((x) => x.immatriculation === req.params.immatriculation);
    if (p) p.statut = 'reussi';
    return res.json({ immatriculation: req.params.immatriculation, ...s });
  });

  r.post('/historiqueparkings', (req, res) => {
    const { immatriculation } = req.body;
    if (!d.VEHICULES.some((v) => v.immatriculation === immatriculation)) {
      return res.status(404).json({ message: 'Véhicule inconnu' });
    }
    const ouvert = historiques.find((h) => h.immatriculation === immatriculation && !h.date_sortie);
    if (ouvert) return res.status(409).json({ message: 'Ce véhicule est déjà dans la gare', historique: ouvert });
    const h = {
      id: `hp-${crypto.randomUUID().slice(0, 8)}`,
      immatriculation,
      id_parking: req.body.id_parking || 'park-ankazondrano',
      date_entree: new Date().toISOString(),
      date_sortie: null,
      qr_code: `PARK-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    };
    historiques.push(h);
    return res.status(201).json(h);
  });

  r.get('/historiqueparkings', (req, res) => {
    res.json(req.query.ouverts === 'true' ? historiques.filter((h) => !h.date_sortie) : historiques);
  });

  r.post('/historiqueparkings/verify-qr', (req, res) => {
    const h = historiques.find((x) => x.qr_code === req.body.qr_code);
    if (!h) return res.status(404).json({ valide: false, message: 'QR de stationnement inconnu' });
    return res.json({ valide: !h.date_sortie, historique: h });
  });

  r.post('/historiqueparkings/:id/sortie', (req, res) => {
    const h = historiques.find((x) => x.id === req.params.id);
    if (!h) return res.status(404).json({ message: 'Session de stationnement introuvable' });
    if (h.date_sortie) return res.status(409).json({ message: 'Sortie déjà enregistrée' });
    h.date_sortie = new Date().toISOString();
    evenements.emit('sortie_vehicule', h);
    return res.json(h);
  });

  r.get('/recettes/:mid', (req, res) => {
    const reussis = paiementsStationnement.filter((p) => p.statut === 'reussi');
    res.json({
      municipality_id: req.params.mid,
      mois: new Date().toISOString().slice(0, 7),
      droits_stationnement: reussis.reduce((s, p) => s + p.montant, 0),
      nb_paiements: reussis.length,
      licences: 150000,
      amendes: infractions.reduce((s, i) => s + (i.montant_amende || 0), 0),
    });
  });

  r.get('/paiements/statistiques', (req, res) => {
    const parStatut = {};
    paiementsStationnement.forEach((p) => { parStatut[p.statut] = (parStatut[p.statut] || 0) + 1; });
    res.json({ total: paiementsStationnement.length, par_statut: parStatut });
  });

  r.get('/annonces', (req, res) => res.json([...annonces].reverse()));

  r.post('/annonces', (req, res) => {
    const a = {
      id: `ann-${crypto.randomUUID().slice(0, 8)}`,
      titre: req.body.titre,
      contenu: req.body.contenu,
      date_publication: new Date().toISOString(),
      municipality_id: req.body.municipality_id || d.MUNICIPALITY_ID,
    };
    annonces.push(a);
    return res.status(201).json(a);
  });

  r.get('/infractions', (req, res) => res.json([...infractions].reverse()));

  r.post('/infractions', (req, res) => {
    const i = {
      id: `inf-${crypto.randomUUID().slice(0, 8)}`,
      immatriculation: req.body.immatriculation,
      type_infraction: req.body.type_infraction,
      description: req.body.description,
      montant_amende: Number(req.body.montant_amende) || 0,
      agent_id: req.body.agent_id,
      date_infraction: new Date().toISOString(),
      statut: 'constatee',
    };
    infractions.push(i);
    return res.status(201).json(i);
  });

  return r;
}

module.exports = { creerServiceFlotte };
