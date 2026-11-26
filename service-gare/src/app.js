const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const routes = require('./routes');
const { gestionnaireErreurs } = require('./utils/erreurs');

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '100kb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/gare/sante', (req, res) => res.json({ service: 'gare', statut: 'ok' }));
app.use('/gare', routes);
app.use((req, res) => res.status(404).json({ message: 'Ressource introuvable' }));
app.use(gestionnaireErreurs);

module.exports = app;
