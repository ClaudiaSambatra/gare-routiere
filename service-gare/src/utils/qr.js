// Jeton signé imprimé sous forme de QR code sur les billets.
// La signature HMAC empêche de fabriquer un faux billet à partir d'un numéro.
const crypto = require('crypto');

function signature(numBillet) {
  return crypto.createHmac('sha256', process.env.QR_SECRET || 'qr-secret')
    .update(numBillet).digest('base64url').slice(0, 22);
}

function signer(numBillet) {
  return `${numBillet}.${signature(numBillet)}`;
}

// Renvoie le numéro du billet si le jeton est authentique, sinon null.
function verifier(jeton) {
  const [numBillet, sig] = String(jeton || '').trim().split('.');
  if (!numBillet || !sig) return null;
  const attendu = Buffer.from(signature(numBillet));
  const recu = Buffer.from(sig);
  return attendu.length === recu.length && crypto.timingSafeEqual(attendu, recu) ? numBillet : null;
}

module.exports = { signer, verifier };
