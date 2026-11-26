// Préparation des tests : base « gare_test » réinitialisée et Service Flotte simulé en mémoire.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { EventEmitter } = require('events');

process.env.NODE_ENV = 'test';
process.env.TZ = 'Indian/Antananarivo';
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST
  || 'postgres://gare_user:motdepasse_a_changer@localhost:5442/gare_test';
process.env.QR_SECRET = 'cle-de-test';
process.env.MUNICIPALITY_ID = 'mun-fianar';

const express = require('express');
const { creerServiceFlotte } = require('../../plateforme-simulee/src/serviceFlotte');
const { creerServicePaiement } = require('../../plateforme-simulee/src/servicePaiement');

let serveurFlotte;

async function demarrerFlotte() {
  const evenements = new EventEmitter();
  const app = express();
  app.use(express.json());
  app.use('/serviceflotte', creerServiceFlotte(evenements));
  app.use('/paiement', creerServicePaiement(evenements));
  serveurFlotte = http.createServer(app);
  await new Promise((ok) => serveurFlotte.listen(0, ok));
  const { port } = serveurFlotte.address();
  process.env.SERVICE_FLOTTE_URL = `http://localhost:${port}/serviceflotte`;
  process.env.SERVICE_PAIEMENT_URL = `http://localhost:${port}/paiement`;
  return evenements;
}

async function reinitialiserBase() {
  const { pool } = require('../src/config/db');
  const dossier = path.join(__dirname, '..', 'database');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await pool.query(fs.readFileSync(path.join(dossier, 'schema.sql'), 'utf8'));
  await pool.query(fs.readFileSync(path.join(dossier, 'seed.sql'), 'utf8'));
}

async function arreter() {
  const { pool } = require('../src/config/db');
  await pool.end();
  await new Promise((ok) => serveurFlotte.close(ok));
}

// En-têtes injectés par l'API Gateway pour chaque rôle de démonstration
// gare-id : 1 = Ankazondrano, 2 = gare de démonstration
const IDENTITES = {
  gestionnaire: { 'user-id': 'usr-001', 'user-role': 'gestionnaire', 'gare-id': '1' },
  gestionnaire2: { 'user-id': 'usr-011', 'user-role': 'gestionnaire', 'gare-id': '2' },
  guichetier: { 'user-id': 'usr-002', 'user-role': 'guichetier', 'cooperative-id': 'coop-001', 'gare-id': '1' },
  guichetier2: { 'user-id': 'usr-003', 'user-role': 'guichetier', 'cooperative-id': 'coop-002', 'gare-id': '1' },
  guichetier3: { 'user-id': 'usr-013', 'user-role': 'guichetier', 'cooperative-id': 'coop-001', 'gare-id': '2' },
  agent_quai: { 'user-id': 'usr-004', 'user-role': 'agent_quai', 'gare-id': '1' },
  agent_quai2: { 'user-id': 'usr-014', 'user-role': 'agent_quai', 'gare-id': '2' },
  cooperative: { 'user-id': 'usr-005', 'user-role': 'cooperative', 'cooperative-id': 'coop-001' },
  voyageur: { 'user-id': 'usr-006', 'user-role': 'voyageur', 'citizen-id': 'cit-001' },
  commune: { 'user-id': 'usr-007', 'user-role': 'commune' },
};

function entetes(role) {
  return { 'municipality-id': 'mun-fianar', ...IDENTITES[role] };
}

module.exports = { demarrerFlotte, reinitialiserBase, arreter, entetes };
