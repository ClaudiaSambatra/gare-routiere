const { Pool } = require('pg');

// Les dates sont stockées en heure locale de Madagascar (TIMESTAMP sans fuseau).
const FUSEAU = process.env.TZ || 'Indian/Antananarivo';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  options: `-c timezone=${FUSEAU}`,
});

// Les montants NUMERIC sont renvoyés en nombre plutôt qu'en chaîne.
require('pg').types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

// Exécute fn(client) dans une transaction : tout est validé, ou rien.
async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultat = await fn(client);
    await client.query('COMMIT');
    return resultat;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, transaction };
