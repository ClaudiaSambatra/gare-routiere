const crypto = require('crypto');
const { transaction } = require('../config/db');
const colisRepo = require('../repositories/colisRepository');
const tarifs = require('../repositories/tarifRepository');
const departs = require('../repositories/departRepository');
const caisse = require('../repositories/caisseRepository');
const { diffuser } = require('../sockets');
const { avertirArriveeColis } = require('./notificationService');
const { ErreurMetier } = require('../utils/erreurs');
const { gareDe, exigerGare } = require('../utils/perimetre');

// RG16 : ordre obligatoire des statuts
const ORDRE = ['enregistre', 'charge', 'en_route', 'arrive', 'livre'];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0, O, 1, I pour éviter les confusions

function genererCode() {
  const octets = crypto.randomBytes(8);
  return `CL${Array.from(octets, (o) => ALPHABET[o % ALPHABET.length]).join('')}`;
}

// Enregistrement d'un colis au guichet (US12, RG12, RG15)
async function enregistrer(d, u) {
  const obligatoires = ['expediteurNom', 'expediteurTel', 'destinataireNom', 'destinataireTel'];
  if (obligatoires.some((c) => !String(d[c] || '').trim())) {
    throw new ErreurMetier('Expéditeur et destinataire (nom et téléphone) sont obligatoires');
  }
  const poids = Number(d.poidsKg);
  if (!(poids > 0)) throw new ErreurMetier('Le poids du colis doit être supérieur à 0');

  const tarif = await tarifs.trouver(d.idTarif);
  if (!tarif || !tarif.actif) throw new ErreurMetier('Tarif introuvable ou inactif');
  if (u.cooperativeId && tarif.id_cooperative !== u.cooperativeId) {
    throw new ErreurMetier('Ce tarif appartient à une autre coopérative', 403);
  }
  if (!(tarif.prix_colis_kg > 0)) throw new ErreurMetier('Cette ligne n\'accepte pas les colis (prix au kg nul)');

  const idGare = exigerGare(u);
  const idColis = await transaction(async (db) => {
    const session = await caisse.sessionOuverte(u.userId, db);
    if (!session) throw new ErreurMetier('Ouvrez d\'abord votre session de caisse'); // RG12
    // RG15 : prix = poids × tarif au kilogramme
    const prix = Math.round(poids * tarif.prix_colis_kg * 100) / 100;
    let colis;
    for (let essai = 0; !colis; essai += 1) {
      try {
        await db.query('SAVEPOINT code');
        colis = await colisRepo.creer({
          ...d, codeSuivi: genererCode(), idGare: idGare || session.id_gare, idCooperative: tarif.id_cooperative, idTarif: tarif.id_tarif,
          idSession: session.id_session, destination: tarif.destination, poidsKg: poids, prix,
        }, db);
      } catch (err) {
        if (err.code !== '23505' || essai >= 3) throw err; // code de suivi déjà pris : on en tire un autre
        await db.query('ROLLBACK TO SAVEPOINT code');
      }
    }
    await colisRepo.historiser(colis.id_colis, 'enregistre', 'Dépôt au guichet', u.userId, db);
    await caisse.ajouterOperation({
      idSession: session.id_session, type: 'colis', sens: 'entree',
      montant: prix, idColis: colis.id_colis, reference: colis.code_suivi,
    }, db);
    return colis.id_colis;
  });
  return detail(idColis);
}

async function detail(idColis) {
  const colis = await colisRepo.trouver(idColis);
  if (!colis) throw new ErreurMetier('Colis introuvable', 404);
  return { ...colis, historique: await colisRepo.historique(idColis) };
}

// Changement de statut (US13, RG16 à RG18)
async function changerStatut(idColis, d, u) {
  const colis = await colisRepo.trouver(idColis);
  if (!colis) throw new ErreurMetier('Colis introuvable', 404);
  if (u.cooperativeId && colis.id_cooperative !== u.cooperativeId) {
    throw new ErreurMetier('Ce colis appartient à une autre coopérative', 403);
  }
  const attendu = ORDRE[ORDRE.indexOf(colis.statut_colis) + 1];
  if (!attendu) throw new ErreurMetier('Ce colis est déjà livré');
  if (d.statut !== attendu) {
    throw new ErreurMetier(`Statut suivant attendu : « ${attendu} » (actuel : « ${colis.statut_colis} »)`); // RG16
  }

  let idDepart = null;
  if (d.statut === 'charge') {
    // RG17 : un colis chargé est rattaché à un départ de la même coopérative et de la même destination
    if (!d.idDepart) throw new ErreurMetier('Choisissez le départ sur lequel le colis est chargé');
    const depart = await departs.trouver(d.idDepart);
    if (!depart || !['programme', 'en_chargement', 'complet'].includes(depart.statut_depart)) {
      throw new ErreurMetier('Départ introuvable ou déjà parti');
    }
    if (depart.id_gare !== colis.id_gare) throw new ErreurMetier('Ce départ part d\'une autre gare que celle du dépôt');
    if (depart.id_cooperative !== colis.id_cooperative || depart.destination !== colis.destination) {
      throw new ErreurMetier('Ce départ ne va pas vers la destination du colis');
    }
    idDepart = depart.id_depart;
  }
  if (d.statut === 'livre') {
    // RG18 : remise au destinataire sur présentation du code de suivi
    if (String(d.codeSuivi || '').trim().toUpperCase() !== colis.code_suivi) {
      throw new ErreurMetier('Code de suivi incorrect : colis non remis');
    }
  }

  await transaction(async (db) => {
    await colisRepo.changerStatut(idColis, d.statut, idDepart, db);
    await colisRepo.historiser(idColis, d.statut, d.commentaire, u.userId, db);
  });
  const maj = await detail(idColis);
  if (d.statut === 'arrive') {
    maj.notification = await avertirArriveeColis(maj);
    diffuser(u.municipalityId, 'colis:arrive', { code_suivi: maj.code_suivi, destination: maj.destination });
  }
  return maj;
}

// Suivi public par code (US14) : sans données personnelles complètes
async function suivrePublic(code) {
  const c = await colisRepo.trouverParCode(String(code || '').trim());
  if (!c) throw new ErreurMetier('Aucun colis ne correspond à ce code', 404);
  const masquer = (nom) => nom.split(' ').map((m, i) => (i === 0 ? m : `${m[0]}.`)).join(' ');
  return {
    code_suivi: c.code_suivi,
    destination: c.destination,
    statut_colis: c.statut_colis,
    date_depot: c.date_depot,
    expediteur: masquer(c.expediteur_nom),
    destinataire: masquer(c.destinataire_nom),
    poids_kg: c.poids_kg,
    vehicule: c.immatriculation || null,
    historique: await colisRepo.historique(c.id_colis),
  };
}

module.exports = {
  ORDRE,
  enregistrer,
  detail,
  changerStatut,
  suivrePublic,
  rechercher: (u, q) => colisRepo.rechercher({
    idGare: gareDe(u, q.gare),
    idCooperative: u.cooperativeId || q.idCooperative,
    statut: q.statut,
    idDepart: q.idDepart,
    recherche: q.q,
  }),
};
