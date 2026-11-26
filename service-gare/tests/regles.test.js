// Tests des règles de gestion (mémoire, tableau « Résultats des tests »).
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerFlotte, reinitialiserBase, arreter, entetes } = require('./preparation');

let requete;
let app;
const dans = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();

before(async () => {
  await demarrerFlotte();
  await reinitialiserBase();
  app = require('../src/app');
  requete = require('supertest')(app);
});
after(arreter);

const appel = (methode, url, role, corps) => {
  const r = requete[methode](`/gare${url}`);
  if (role) r.set(entetes(role));
  return corps ? r.send(corps) : r;
};

describe('Départs', () => {
  test('RG01 : requête sans identité du Gateway refusée', async () => {
    const r = await appel('post', '/departs', null, {});
    assert.equal(r.status, 401);
  });

  test('RG02 : départ refusé pour une affectation rejetée', async () => {
    const r = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-003', idQuai: 1, dateHeurePrevue: dans(60) });
    assert.equal(r.status, 400);
    assert.equal(r.body.message, 'Affectation non valide (statut : rejete)');
  });

  test('RG03 : départ refusé si le droit de stationnement n\'est pas payé', async () => {
    const r = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-005', idQuai: 2, dateHeurePrevue: dans(60) });
    assert.equal(r.body.message, 'Droit de stationnement mensuel non payé');
  });

  test('RG05 : départ refusé sur un quai inactif', async () => {
    const r = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-002', idQuai: 4, dateHeurePrevue: dans(60) });
    assert.equal(r.body.message, 'Quai inexistant ou inactif');
  });

  test('Planification valide puis RG04 : un seul départ actif par véhicule', async () => {
    const ok = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-001', idQuai: 1, dateHeurePrevue: dans(60) });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.statut_depart, 'programme');
    assert.equal(ok.body.nb_places, 18);
    assert.equal(ok.body.prix_place, 45000);
    const r = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-001', idQuai: 1, dateHeurePrevue: dans(120) });
    assert.equal(r.status, 409);
    assert.equal(r.body.message, 'Ce véhicule a déjà un départ actif');
  });

  test('RG05 : capacité du quai respectée', async () => {
    await appel('put', '/quais/3', 'gestionnaire', { capacite: 1 });
    const a = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-006', idQuai: 3, dateHeurePrevue: dans(60) });
    assert.equal(a.status, 201);
    const b = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-004', idQuai: 3, dateHeurePrevue: dans(60) });
    assert.equal(b.body.message, 'Quai complet');
  });

  test('Une coopérative ne planifie que ses propres véhicules', async () => {
    const r = await appel('post', '/departs', 'cooperative', { idAffectation: 'aff-004', idQuai: 2, dateHeurePrevue: dans(60) });
    assert.equal(r.status, 403);
  });

  test('Le tableau des départs est public', async () => {
    const r = await appel('get', '/departs/aujourdhui');
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 1);
  });
});

describe('Billetterie et caisse', () => {
  let idDepart;
  let qr;

  before(async () => {
    const { body } = await appel('get', '/departs/aujourdhui');
    idDepart = body.find((d) => d.immatriculation === '2154 TBA').id_depart;
  });

  const vendre = (place, role = 'guichetier') => appel('post', '/billets', role, {
    idDepart, numPlace: place, voyageur: { nom: 'Rabe', prenom: 'Jean', telephone: '0341234567' },
  });

  test('RG01 : un agent de quai ne peut pas vendre de billet', async () => {
    const r = await vendre(1, 'agent_quai');
    assert.equal(r.status, 403);
    assert.equal(r.body.message, 'Accès refusé pour ce rôle');
  });

  test('RG12 : vente refusée sans session de caisse ouverte', async () => {
    const r = await vendre(1);
    assert.equal(r.body.message, 'Ouvrez d\'abord votre session de caisse');
  });

  test('RG13 : une seule session ouverte par guichetier', async () => {
    const a = await appel('post', '/caisse/ouvrir', 'guichetier', { fondInitial: 10000 });
    assert.equal(a.status, 201);
    const b = await appel('post', '/caisse/ouvrir', 'guichetier', { fondInitial: 0 });
    assert.equal(b.status, 409);
  });

  test('Vente : prix copié du tarif (RG09) et QR code signé', async () => {
    const r = await vendre(1);
    assert.equal(r.status, 201);
    assert.equal(r.body.prix, 45000);
    assert.equal(r.body.statut_billet, 'paye');
    assert.match(r.body.num_billet, /^GA-\d{8}-0001$/);
    assert.ok(r.body.qr_image.startsWith('data:image/png'));
    assert.equal(r.body.statut_depart, 'en_chargement');
    qr = r.body.qr_code;
  });

  test('RG07 : une place ne peut pas être vendue deux fois', async () => {
    const r = await vendre(1);
    assert.equal(r.status, 409);
    assert.equal(r.body.message, 'Cette place est déjà vendue');
  });

  test('RG07 : deux ventes simultanées de la même place', async () => {
    const [a, b] = await Promise.all([vendre(2), vendre(2)]);
    assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  });

  test('Un guichetier ne vend pas pour une autre coopérative', async () => {
    await appel('post', '/caisse/ouvrir', 'guichetier2', {});
    const r = await vendre(3, 'guichetier2');
    assert.equal(r.status, 403);
  });

  test('RG08 : le départ passe à « complet » à la dernière place', async () => {
    for (let place = 3; place <= 17; place += 1) {
      const r = await vendre(place);
      assert.equal(r.status, 201, `place ${place}`);
    }
    const derniere = await vendre(18);
    assert.equal(derniere.body.statut_depart, 'complet');
    assert.equal(derniere.body.places_libres, 0);
    const refus = await vendre(19);
    assert.equal(refus.body.message, 'Vente impossible : départ complet');
  });

  test('US09 : l\'annulation libère la place et rembourse en caisse', async () => {
    const { body: billets } = await appel('get', `/departs/${idDepart}/billets`, 'guichetier');
    const b = billets.find((x) => x.num_place === 18);
    const r = await appel('put', `/billets/${b.id_billet}/annuler`, 'guichetier', { motif: 'Désistement' });
    assert.equal(r.status, 200);
    assert.equal(r.body.montant_rembourse, 45000);
    const { body: depart } = await appel('get', `/departs/${idDepart}`, 'guichetier');
    assert.equal(depart.statut_depart, 'en_chargement');
    assert.equal(depart.places_libres, 1);
  });

  test('US11 : contrôle du QR code à l\'embarquement', async () => {
    const faux = await appel('post', '/billets/verifier-qr', 'agent_quai', { qrCode: qr.replace(/.$/, 'x') });
    assert.equal(faux.body.message, 'QR code invalide ou falsifié');
    const ok = await appel('post', '/billets/verifier-qr', 'agent_quai', { qrCode: qr });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.statut_billet, 'embarque');
    const encore = await appel('post', '/billets/verifier-qr', 'agent_quai', { qrCode: qr });
    assert.equal(encore.status, 409);
  });

  test('RG19 : le manifeste liste les billets payés ou embarqués', async () => {
    const r = await appel('get', `/departs/${idDepart}/manifeste`, 'guichetier');
    assert.equal(r.body.passagers.length, 17);
    assert.equal(r.body.affectation.chauffeur, 'Rakoto Jean');
    const pdf = await appel('get', `/departs/${idDepart}/manifeste?format=pdf`, 'guichetier');
    assert.equal(pdf.headers['content-type'], 'application/pdf');
  });

  test('RG14 : un écart de caisse non justifié est refusé', async () => {
    const { body: s } = await appel('get', '/caisse/session', 'guichetier');
    assert.equal(s.montant_theorique_courant, 10000 + 17 * 45000);
    const r = await appel('post', '/caisse/cloturer', 'guichetier', { montantDeclare: s.montant_theorique_courant - 1000 });
    assert.equal(r.body.message, 'Un écart de caisse doit être justifié');
    const ok = await appel('post', '/caisse/cloturer', 'guichetier', {
      montantDeclare: s.montant_theorique_courant - 1000, justification: 'Erreur de rendu de monnaie',
    });
    assert.equal(ok.body.ecart, -1000);
    assert.equal(ok.body.statut_session, 'cloturee');
  });
});

describe('Colis', () => {
  let colis;
  let idDepart;

  before(async () => {
    await appel('post', '/caisse/ouvrir', 'guichetier', { fondInitial: 0 });
    const d = await appel('post', '/departs', 'gestionnaire', { idAffectation: 'aff-002', idQuai: 2, dateHeurePrevue: dans(90) });
    idDepart = d.body.id_depart;
  });

  test('RG15 : prix = poids × tarif au kg et code de suivi unique', async () => {
    const r = await appel('post', '/colis', 'guichetier', {
      idTarif: 2, expediteurNom: 'Rakoto Be', expediteurTel: '0341111111',
      destinataireNom: 'Rasoa Vola', destinataireTel: '0342222222', poidsKg: 4.5,
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.prix, 4.5 * 500);
    assert.match(r.body.code_suivi, /^CL[A-Z2-9]{8}$/);
    colis = r.body;
  });

  test('RG16 : l\'ordre des statuts est imposé', async () => {
    const r = await appel('put', `/colis/${colis.id_colis}/statut`, 'guichetier', { statut: 'arrive' });
    assert.match(r.body.message, /Statut suivant attendu/);
  });

  test('RG17 : un colis chargé est rattaché à un départ vers sa destination', async () => {
    const sans = await appel('put', `/colis/${colis.id_colis}/statut`, 'guichetier', { statut: 'charge' });
    assert.equal(sans.status, 400);
    const ok = await appel('put', `/colis/${colis.id_colis}/statut`, 'guichetier', { statut: 'charge', idDepart });
    assert.equal(ok.body.statut_colis, 'charge');
  });

  test('RG20 : à la sortie, le départ est « parti » et les colis passent « en route »', async () => {
    await appel('post', '/vehicules/entree', 'agent_quai', { immatriculation: '3307 TBA' });
    const r = await appel('put', `/departs/${idDepart}/parti`, 'agent_quai');
    assert.equal(r.body.statut_depart, 'parti');
    assert.equal(r.body.colis_en_route, 1);
    assert.equal(r.body.avertissement, null);
  });

  test('RG11 : plus de vente après le départ', async () => {
    const r = await appel('post', '/billets', 'guichetier', {
      idDepart, numPlace: 1, voyageur: { nom: 'Rabe', telephone: '0341234567' },
    });
    assert.equal(r.body.message, 'Vente impossible : départ parti');
  });

  test('RG18 : remise uniquement avec le bon code de suivi', async () => {
    await appel('put', `/colis/${colis.id_colis}/statut`, 'agent_quai', { statut: 'arrive' });
    const faux = await appel('put', `/colis/${colis.id_colis}/statut`, 'guichetier', { statut: 'livre', codeSuivi: 'CLXXXXXXXX' });
    assert.equal(faux.body.message, 'Code de suivi incorrect : colis non remis');
    const ok = await appel('put', `/colis/${colis.id_colis}/statut`, 'guichetier', { statut: 'livre', codeSuivi: colis.code_suivi.toLowerCase() });
    assert.equal(ok.body.statut_colis, 'livre');
    assert.equal(ok.body.historique.length, 5);
  });

  test('US14 : suivi public sans données personnelles complètes', async () => {
    const r = await appel('get', `/colis/suivi/${colis.code_suivi}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.destinataire, 'Rasoa V.');
    assert.equal(r.body.expediteur_tel, undefined);
  });
});

describe('Réservation en ligne et pilotage', () => {
  test('US08 et RG10 : réservation en ligne puis expiration', async () => {
    // Départ de « 6650 TBA » vers Manakara, planifié dans le test RG05
    const { body: departs } = await appel('get', '/departs/aujourdhui');
    const depart = departs.find((x) => x.immatriculation === '6650 TBA');

    const r = await appel('post', '/billets/en-ligne', 'voyageur', {
      idDepart: depart.id_depart, numPlace: 4, operateur: 'mvola',
      voyageur: { nom: 'Razafindrabe', telephone: '0349876543' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.statut_billet, 'reserve');
    assert.match(r.body.paiement.reference, /^PAY-/);

    const { pool } = require('../src/config/db');
    await pool.query("UPDATE billet SET date_emission = NOW() - interval '20 minutes' WHERE id_billet = $1", [r.body.id_billet]);
    const billetService = require('../src/services/billetService');
    assert.equal(await billetService.annulerReservationsExpirees(), 1);
    const { body: plan } = await appel('get', `/departs/${depart.id_depart}/places`, 'voyageur');
    assert.equal(plan.occupees.length, 0);
  });

  test('US17 : une coopérative ne voit que ses recettes', async () => {
    const r = await appel('get', '/recettes', 'cooperative');
    assert.equal(r.status, 200);
    assert.ok(r.body.guichets.every((g) => g.id_cooperative === 'coop-001'));
    assert.equal(r.body.commune, undefined);
  });

  test('US18 : recettes de la gare consolidées avec le Service Flotte', async () => {
    const r = await appel('get', '/recettes', 'gestionnaire');
    assert.ok(r.body.commune.recettes.droits_stationnement > 0);
    assert.equal(r.body.ecarts.length, 1);
  });

  test('US19 et US23 : tableau de bord pour le gestionnaire et la Commune', async () => {
    const r = await appel('get', '/tableau-de-bord', 'commune');
    assert.equal(r.status, 200);
    assert.ok(r.body.passagers.vendus >= 17);
    assert.equal(r.body.quais.length, 6);              // quais des deux gares
    assert.equal(r.body.par_gare.length, 2);
    const refus = await appel('get', '/tableau-de-bord', 'guichetier');
    assert.equal(refus.status, 403);
  });
});
