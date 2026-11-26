// Avertissement du destinataire à l'arrivée d'un colis (US15).
// L'e-mail passe par un serveur SMTP gratuit si SMTP_HOST est renseigné ;
// sinon il est affiché dans la console (environnement de développement).
const nodemailer = require('nodemailer');

const transporteur = process.env.SMTP_HOST
  ? nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  })
  : nodemailer.createTransport({ jsonTransport: true });

async function avertirArriveeColis(colis) {
  if (!colis.destinataire_email) return { envoye: false, raison: 'Pas d\'adresse e-mail' };
  const message = {
    from: process.env.SMTP_FROM,
    to: colis.destinataire_email,
    subject: `I-Dia – Votre colis ${colis.code_suivi} est arrivé`,
    text: [
      `Bonjour ${colis.destinataire_nom},`,
      '',
      `Le colis envoyé par ${colis.expediteur_nom} est arrivé à ${colis.destination}.`,
      `Présentez le code de suivi ${colis.code_suivi} au guichet de la coopérative pour le récupérer.`,
      '',
      'I-Dia – Gare routière d\'Ankazondrano, Fianarantsoa',
    ].join('\n'),
  };
  try {
    const info = await transporteur.sendMail(message);
    if (!process.env.SMTP_HOST) console.log('[E-mail simulé]', message.to, '-', message.subject);
    return { envoye: true, id: info.messageId };
  } catch (err) {
    console.error('[E-mail]', err.message);
    return { envoye: false, raison: err.message };
  }
}

module.exports = { avertirArriveeColis };
