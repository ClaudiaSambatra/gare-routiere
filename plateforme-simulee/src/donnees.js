// Données simulées du Service Flotte pour la Commune de Fianarantsoa.
// Elles imitent la plateforme ILAFITANY FABLAB, à laquelle le Service Gare
// accède en production par l'API Gateway.

const MUNICIPALITY_ID = 'mun-fianar';

// Gare routière d'Ankazondrano et principales destinations (coordonnées approximatives)
const LIEUX = {
  fianarantsoa: { nom: 'Fianarantsoa (Ankazondrano)', lat: -21.4405, lng: 47.0855 },
  antananarivo: { nom: 'Antananarivo', lat: -18.9137, lng: 47.5361 },
  ambalavao: { nom: 'Ambalavao', lat: -21.8306, lng: 46.9358 },
  ihosy: { nom: 'Ihosy', lat: -22.4026, lng: 46.1265 },
  toliara: { nom: 'Toliara', lat: -23.3516, lng: 43.6855 },
  manakara: { nom: 'Manakara', lat: -22.1449, lng: 48.0126 },
  ambositra: { nom: 'Ambositra', lat: -20.5310, lng: 47.2440 },
  antsirabe: { nom: 'Antsirabe', lat: -19.8659, lng: 47.0333 },
  mananjary: { nom: 'Mananjary', lat: -21.2280, lng: 48.3440 },
  ranomafana: { nom: 'Ranomafana', lat: -21.2580, lng: 47.4570 },
};

// Comptes de démonstration (mot de passe commun : demo123)
// gareId : gare d'affectation (1 = Ankazondrano, 2 = gare de démonstration).
// La Commune, les coopératives et les voyageurs ne sont rattachés à aucune gare.
const UTILISATEURS = [
  { username: 'gestionnaire', nom: 'Rakotomalala Hery', role: 'gestionnaire', gareId: 1 },
  { username: 'gestionnaire2', nom: 'Andriamihaja Nirina', role: 'gestionnaire', gareId: 2 },
  { username: 'guichet1', nom: 'Rasoanirina Fara', role: 'guichetier', cooperativeId: 'coop-001', gareId: 1 },
  { username: 'guichet2', nom: 'Randriamanana Tiana', role: 'guichetier', cooperativeId: 'coop-002', gareId: 1 },
  { username: 'guichet3', nom: 'Rakotonirina Mialy', role: 'guichetier', cooperativeId: 'coop-003', gareId: 2 },
  { username: 'quai', nom: 'Rabemananjara Solo', role: 'agent_quai', gareId: 1 },
  { username: 'quai2', nom: 'Ratsimba Haja', role: 'agent_quai', gareId: 2 },
  { username: 'cooperative', nom: 'Andrianarisoa Mamy', role: 'cooperative', cooperativeId: 'coop-001' },
  { username: 'voyageur', nom: 'Razafindrabe Lova', role: 'voyageur', citizenId: 'cit-001' },
  { username: 'commune', nom: 'Service transport de la Commune', role: 'commune' },
  { username: 'guichet4', nom: 'Rasolofo Fanja', role: 'guichetier', cooperativeId: 'coop-004', gareId: 2 },
].map((u, i) => ({ ...u, id: `usr-${String(i + 1).padStart(3, '0')}`, municipalityId: MUNICIPALITY_ID }));

const COOPERATIVES = [
  { id: 'coop-001', nom: 'Coopérative Mitsinjo Trans', telephone: '034 11 222 33', municipality_id: MUNICIPALITY_ID },
  { id: 'coop-002', nom: 'Coopérative Fifanampiana Sud', telephone: '033 44 555 66', municipality_id: MUNICIPALITY_ID },
  { id: 'coop-003', nom: 'Coopérative Tsara Lalana', telephone: '032 77 888 99', municipality_id: MUNICIPALITY_ID },
  { id: 'coop-004', nom: 'Coopérative Soa Dia', telephone: '034 55 666 77', municipality_id: MUNICIPALITY_ID },
];

const LIGNES = [
  { id: 'lig-001', id_cooperative: 'coop-001', nom: 'Fianarantsoa – Antananarivo', depart: 'fianarantsoa', arrivee: 'antananarivo' },
  { id: 'lig-002', id_cooperative: 'coop-001', nom: 'Fianarantsoa – Ambalavao', depart: 'fianarantsoa', arrivee: 'ambalavao' },
  { id: 'lig-003', id_cooperative: 'coop-002', nom: 'Fianarantsoa – Toliara', depart: 'fianarantsoa', arrivee: 'toliara' },
  { id: 'lig-004', id_cooperative: 'coop-002', nom: 'Fianarantsoa – Ihosy', depart: 'fianarantsoa', arrivee: 'ihosy' },
  { id: 'lig-005', id_cooperative: 'coop-003', nom: 'Fianarantsoa – Manakara', depart: 'fianarantsoa', arrivee: 'manakara' },
  { id: 'lig-006', id_cooperative: 'coop-001', nom: 'Fianarantsoa – Ambositra', depart: 'fianarantsoa', arrivee: 'ambositra' },
  { id: 'lig-007', id_cooperative: 'coop-002', nom: 'Fianarantsoa – Antsirabe', depart: 'fianarantsoa', arrivee: 'antsirabe' },
  { id: 'lig-008', id_cooperative: 'coop-004', nom: 'Fianarantsoa – Mananjary', depart: 'fianarantsoa', arrivee: 'mananjary' },
  { id: 'lig-009', id_cooperative: 'coop-004', nom: 'Fianarantsoa – Ranomafana', depart: 'fianarantsoa', arrivee: 'ranomafana' },
  { id: 'lig-010', id_cooperative: 'coop-003', nom: 'Fianarantsoa – Ambalavao', depart: 'fianarantsoa', arrivee: 'ambalavao' },
].map((l) => ({ ...l, stops: [LIEUX[l.depart], LIEUX[l.arrivee]] }));

const VEHICULES = [
  { id: 'veh-001', immatriculation: '2154 TBA', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-001' },
  { id: 'veh-002', immatriculation: '3307 TBA', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-001' },
  { id: 'veh-003', immatriculation: '0981 TBB', marque: 'Toyota Hiace', nb_places: 15, id_cooperative: 'coop-001' },
  { id: 'veh-004', immatriculation: '4410 TBA', marque: 'Mazda T3500', nb_places: 22, id_cooperative: 'coop-002' },
  { id: 'veh-005', immatriculation: '5122 TBB', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-002' },
  { id: 'veh-006', immatriculation: '6650 TBA', marque: 'Toyota Hiace', nb_places: 15, id_cooperative: 'coop-003' },
  { id: 'veh-007', immatriculation: '7788 TBC', marque: 'Mazda T3500', nb_places: 22, id_cooperative: 'coop-003' },
  { id: 'veh-008', immatriculation: '1520 TBC', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-001' },
  { id: 'veh-009', immatriculation: '8841 TBA', marque: 'Toyota Hiace', nb_places: 15, id_cooperative: 'coop-001' },
  { id: 'veh-010', immatriculation: '2290 TBB', marque: 'Mazda T3500', nb_places: 22, id_cooperative: 'coop-002' },
  { id: 'veh-011', immatriculation: '6013 TBC', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-002' },
  { id: 'veh-012', immatriculation: '3478 TBA', marque: 'Toyota Hiace', nb_places: 15, id_cooperative: 'coop-003' },
  { id: 'veh-013', immatriculation: '9105 TBB', marque: 'Mercedes Sprinter', nb_places: 18, id_cooperative: 'coop-004' },
  { id: 'veh-014', immatriculation: '4736 TBC', marque: 'Toyota Hiace', nb_places: 15, id_cooperative: 'coop-004' },
  { id: 'veh-015', immatriculation: '5588 TBA', marque: 'Mazda T3500', nb_places: 22, id_cooperative: 'coop-004' },
];

const CHAUFFEURS = [
  { id: 'chf-001', nom: 'Rakoto Jean', telephone: '034 10 000 01' },
  { id: 'chf-002', nom: 'Randria Paul', telephone: '034 10 000 02' },
  { id: 'chf-003', nom: 'Rabe Michel', telephone: '034 10 000 03' },
  { id: 'chf-004', nom: 'Rasolo Henri', telephone: '034 10 000 04' },
  { id: 'chf-005', nom: 'Ravelo Patrick', telephone: '034 10 000 05' },
  { id: 'chf-006', nom: 'Rajaona Eric', telephone: '034 10 000 06' },
  { id: 'chf-007', nom: 'Ranaivo Luc', telephone: '034 10 000 07' },
  { id: 'chf-008', nom: 'Rasoanaivo Tojo', telephone: '034 10 000 08' },
  { id: 'chf-009', nom: 'Andrianjaka Rivo', telephone: '033 10 000 09' },
  { id: 'chf-010', nom: 'Rakotondrabe Faly', telephone: '034 10 000 10' },
  { id: 'chf-011', nom: 'Ramanantsoa Andry', telephone: '032 10 000 11' },
  { id: 'chf-012', nom: 'Razafimahefa Sitraka', telephone: '034 10 000 12' },
  { id: 'chf-013', nom: 'Rajaonarison Mamy', telephone: '033 10 000 13' },
  { id: 'chf-014', nom: 'Raharimanana Zo', telephone: '034 10 000 14' },
  { id: 'chf-015', nom: 'Rakotoarisoa Hery', telephone: '032 10 000 15' },
];

// Affectations véhicule – chauffeur – coopérative – ligne.
// status_coop : valide, en_attente ou rejete (seul « valide » autorise un départ, RG02).
const AFFECTATIONS = [
  ['aff-001', 'veh-001', 'chf-001', 'lig-001', 'valide'],
  ['aff-002', 'veh-002', 'chf-002', 'lig-002', 'valide'],
  ['aff-003', 'veh-003', 'chf-003', 'lig-001', 'rejete'],
  ['aff-004', 'veh-004', 'chf-004', 'lig-003', 'valide'],
  ['aff-005', 'veh-005', 'chf-005', 'lig-004', 'valide'],
  ['aff-006', 'veh-006', 'chf-006', 'lig-005', 'valide'],
  ['aff-007', 'veh-007', 'chf-007', 'lig-005', 'en_attente'],
  ['aff-008', 'veh-008', 'chf-008', 'lig-006', 'valide'],
  ['aff-009', 'veh-009', 'chf-009', 'lig-002', 'valide'],
  ['aff-010', 'veh-010', 'chf-010', 'lig-007', 'valide'],
  ['aff-011', 'veh-011', 'chf-011', 'lig-004', 'valide'],
  ['aff-012', 'veh-012', 'chf-012', 'lig-010', 'valide'],
  ['aff-013', 'veh-013', 'chf-013', 'lig-008', 'valide'],
  ['aff-014', 'veh-014', 'chf-014', 'lig-009', 'valide'],
  ['aff-015', 'veh-015', 'chf-015', 'lig-008', 'valide'],
].map(([id, idVeh, idChf, idLigne, status]) => {
  const v = VEHICULES.find((x) => x.id === idVeh);
  const c = CHAUFFEURS.find((x) => x.id === idChf);
  const l = LIGNES.find((x) => x.id === idLigne);
  return {
    id_affectation: id,
    id_vehicule: v.id,
    immatriculation: v.immatriculation,
    nb_places: v.nb_places,
    marque: v.marque,
    id_chauffeur: c.id,
    chauffeur: c.nom,
    telephone_chauffeur: c.telephone,
    id_cooperative: v.id_cooperative,
    id_ligne: l.id,
    ligne: l.nom,
    status_coop: status,
    municipality_id: MUNICIPALITY_ID,
  };
});

// Droit de stationnement mensuel : « 5122 TBB » n'est pas à jour (RG03).
const STATIONNEMENT = Object.fromEntries(
  VEHICULES.map((v) => [v.immatriculation, { a_jour: v.immatriculation !== '5122 TBB', mois: moisCourant() }]),
);

function moisCourant() {
  return new Date().toISOString().slice(0, 7);
}

module.exports = {
  MUNICIPALITY_ID, LIEUX, UTILISATEURS, COOPERATIVES, LIGNES, VEHICULES, CHAUFFEURS, AFFECTATIONS, STATIONNEMENT,
};
