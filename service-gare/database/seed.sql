-- Données de démonstration (Commune de Fianarantsoa : municipality_id = 'mun-fianar')
-- Les identifiants de coopératives et de lignes correspondent à la plateforme simulée.

-- Gares : Ankazondrano est la gare routière réelle ; la seconde est une gare de démonstration
-- à renommer depuis l'écran « Gares » de la Commune.
INSERT INTO gare (code_gare, nom, adresse, latitude, longitude, municipality_id) VALUES
  ('ANK', 'Gare routière d''Ankazondrano', 'Ankazondrano, Fianarantsoa', -21.440500, 47.085500, 'mun-fianar'),
  ('DEMO', 'Gare de démonstration (à renommer)', 'À préciser', NULL, NULL, 'mun-fianar');

INSERT INTO quai (id_gare, code_quai, libelle, capacite, municipality_id) VALUES
  (1, 'Q01', 'Axe RN7 Nord (Antananarivo)', 3, 'mun-fianar'),
  (1, 'Q02', 'Axe RN7 Sud (Ambalavao, Ihosy, Toliara)', 3, 'mun-fianar'),
  (1, 'Q03', 'Axe RN25 Est (Manakara)', 2, 'mun-fianar'),
  (1, 'Q04', 'Quai de réserve', 1, 'mun-fianar'),
  (2, 'Q01', 'Quai principal', 2, 'mun-fianar'),
  (2, 'Q02', 'Quai secondaire', 2, 'mun-fianar');

UPDATE quai SET statut_quai = 'inactif' WHERE id_gare = 1 AND code_quai = 'Q04';

INSERT INTO tarif_trajet (id_cooperative, id_ligne, destination, prix_place, prix_colis_kg) VALUES
  ('coop-001', 'lig-001', 'Antananarivo', 45000, 1500),
  ('coop-001', 'lig-002', 'Ambalavao',     8000,  500),
  ('coop-002', 'lig-003', 'Toliara',      60000, 2000),
  ('coop-002', 'lig-004', 'Ihosy',        25000, 1000),
  ('coop-003', 'lig-005', 'Manakara',     35000, 1200);
