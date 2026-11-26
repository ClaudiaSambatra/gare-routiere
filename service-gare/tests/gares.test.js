// Tests du fonctionnement multi-gares : chaque membre du personnel n'agit que dans sa gare.
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerFlotte, reinitialiserBase, arreter, entetes } = require('./preparation');

let requete;
const dans = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const appel = (methode, url, role, corps) => {
  const r = requete[methode](`/gare${url}`);
  if (role) r.set(entetes(role));
  return corps ? r.send(corps) : r;
};

before(async () => {
  await demarrerFlotte();
  await reinitialiserBase();
  requete = require('supertest')(require('../src/app'));
});
after(arreter);

describe('Plusieurs gares', () => {
  let departGare1;
  let departGare2;

  test('La liste publique des gares contient les deux gares', async () => {
    const r = await appel('get', '/gares');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.map((g) => g.code_gare), ['ANK', 'DEMO']);
  });

  test('Un gestionnaire ne voit que les quais de sa gare', async () => {
    const r1 = await appel('get', '/quais', 'gestionnaire');
    const r2 = await appel('get', '/quais', 'gestionnaire2');
    assert.ok(r1.body.every((q) => q.id_gare === 1) && r1.body.length === 4);
    assert.ok(r2.body.every((q) => q.id_gare === 2) && r2.body.length === 2);
  });

  test('Un gestionnaire ne planifie pas sur un quai d\'une autre gare', async () => {
    const r = await appel('post', '/departs', 'gestionnaire2', { idAffectation: 'aff-001', idQuai: 1, dateHeurePrevue: dans(60) });
    assert.equal(r.status, 403);
    assert.equal(r.body.message, 'Ce quai appartient à une autre gare');
  });

  test('Chaque gestionnaire planifie dans sa gare', async () => {
    const a = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-001', idQuai: 1, dateHeurePrevue: dans(60) });
    const b = await appel('post', '/departs', 'gestionnaire2', { idAffectation: 'aff-002', idQuai: 5, dateHeurePrevue: dans(90) });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal(a.body.nom_gare, 'Gare routière d\'Ankazondrano');
    assert.equal(b.body.id_gare, 2);
    departGare1 = a.body.id_depart;
    departGare2 = b.body.id_depart;
  });

  test('Le tableau des départs se filtre par gare', async () => {
    const tous = await appel('get', '/departs/aujourdhui');
    const g2 = await appel('get', '/departs/aujourdhui?gare=2');
    assert.equal(tous.body.length, 2);
    assert.deepEqual(g2.body.map((d) => d.id_depart), [departGare2]);
  });

  test('Un guichetier ne vend pas pour un départ d\'une autre gare', async () => {
    await appel('post', '/caisse/ouvrir', 'guichetier3', {});
    const r = await appel('post', '/billets', 'guichetier3', {
      idDepart: departGare1, numPlace: 1, voyageur: { nom: 'Rabe', telephone: '0341234567' },
    });
    assert.equal(r.status, 403);
    assert.equal(r.body.message, 'Ce départ appartient à une autre gare');
  });

  test('La caisse est rattachée à la gare du guichetier', async () => {
    const { body } = await appel('get', '/caisse/session', 'guichetier3');
    assert.equal(body.id_gare, 2);
  });

  test('Un agent de quai ne fait pas sortir un véhicule d\'une autre gare', async () => {
    const r = await appel('put', `/departs/${departGare1}/parti`, 'agent_quai2');
    assert.equal(r.status, 403);
  });

  test('Un billet est refusé à l\'embarquement dans une autre gare', async () => {
    await appel('post', '/caisse/ouvrir', 'guichetier', {});
    const vente = await appel('post', '/billets', 'guichetier', {
      idDepart: departGare1, numPlace: 2, voyageur: { nom: 'Rasoa', telephone: '0349998877' },
    });
    const r = await appel('post', '/billets/verifier-qr', 'agent_quai2', { qrCode: vente.body.qr_code });
    assert.match(r.body.message, /^Mauvaise gare/);
    const ok = await appel('post', '/billets/verifier-qr', 'agent_quai', { qrCode: vente.body.qr_code });
    assert.equal(ok.body.statut_billet, 'embarque');
  });

  test('La Commune compare les gares ; un gestionnaire ne voit que la sienne', async () => {
    const commune = await appel('get', '/tableau-de-bord', 'commune');
    assert.equal(commune.body.par_gare.length, 2);
    assert.equal(commune.body.par_gare[0].passagers, 1);
    const g2 = await appel('get', '/tableau-de-bord?gare=1', 'gestionnaire2');
    assert.equal(g2.body.id_gare, 2);                  // le paramètre est ignoré : gare imposée
    assert.equal(g2.body.passagers.vendus, 0);
  });

  test('Seule la Commune crée et renomme les gares', async () => {
    const refus = await appel('post', '/gares', 'gestionnaire', { codeGare: 'SUD', nom: 'Gare du Sud' });
    assert.equal(refus.status, 403);
    const cree = await appel('post', '/gares', 'commune', { codeGare: 'sud', nom: 'Gare du Sud', latitude: -21.46, longitude: 47.09 });
    assert.equal(cree.status, 201);
    assert.equal(cree.body.code_gare, 'SUD');
    const renomme = await appel('put', '/gares/2', 'commune', { nom: 'Gare de l\'Est' });
    assert.equal(renomme.body.nom, 'Gare de l\'Est');
    const fermeture = await appel('put', '/gares/2', 'commune', { statutGare: 'inactive' });
    assert.match(fermeture.body.message, /départ\(s\) en cours/);
  });
});
