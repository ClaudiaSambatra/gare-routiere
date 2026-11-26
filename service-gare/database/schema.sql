-- Base « gare_db » du Service Gare (mémoire, section 7.1)
-- Les colonnes marquées « réf. Service Flotte » ne sont pas stockées en double :
-- ce sont des références vers des objets gérés par le Service Flotte.

-- Gares routières de la Commune (I-Dia gère plusieurs gares)
CREATE TABLE gare (
  id_gare         SERIAL PRIMARY KEY,
  code_gare       VARCHAR(10)   NOT NULL UNIQUE,
  nom             VARCHAR(80)   NOT NULL,
  adresse         VARCHAR(150),
  latitude        NUMERIC(9,6),
  longitude       NUMERIC(9,6),
  statut_gare     VARCHAR(10)   NOT NULL DEFAULT 'active'
                  CHECK (statut_gare IN ('active', 'inactive')),
  municipality_id VARCHAR(36)   NOT NULL
);

CREATE TABLE quai (
  id_quai         SERIAL PRIMARY KEY,
  id_gare         INTEGER      NOT NULL REFERENCES gare(id_gare),
  code_quai       VARCHAR(10)  NOT NULL,
  libelle         VARCHAR(50)  NOT NULL,
  capacite        INTEGER      NOT NULL CHECK (capacite > 0),
  statut_quai     VARCHAR(10)  NOT NULL DEFAULT 'actif'
                  CHECK (statut_quai IN ('actif', 'inactif')),
  municipality_id VARCHAR(36)  NOT NULL,
  UNIQUE (id_gare, code_quai)               -- le code d'un quai est unique dans sa gare
);

CREATE TABLE tarif_trajet (
  id_tarif       SERIAL PRIMARY KEY,
  id_cooperative VARCHAR(36)   NOT NULL,           -- réf. Service Flotte
  id_ligne       VARCHAR(36)   NOT NULL,           -- réf. Service Flotte
  destination    VARCHAR(60)   NOT NULL,
  prix_place     NUMERIC(10,2) NOT NULL CHECK (prix_place > 0),
  prix_colis_kg  NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (prix_colis_kg >= 0),
  date_effet     DATE          NOT NULL DEFAULT CURRENT_DATE,
  actif          BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE depart (
  id_depart             SERIAL PRIMARY KEY,
  id_affectation        VARCHAR(36) NOT NULL,      -- réf. Service Flotte
  immatriculation       VARCHAR(15) NOT NULL,      -- réf. Service Flotte
  id_cooperative        VARCHAR(36) NOT NULL,      -- réf. Service Flotte
  id_ligne              VARCHAR(36) NOT NULL,      -- réf. Service Flotte
  id_gare               INTEGER     NOT NULL REFERENCES gare(id_gare),
  id_quai               INTEGER     NOT NULL REFERENCES quai(id_quai),
  id_tarif              INTEGER     NOT NULL REFERENCES tarif_trajet(id_tarif),
  destination           VARCHAR(60) NOT NULL,
  date_heure_prevue     TIMESTAMP   NOT NULL,
  date_heure_reelle     TIMESTAMP,
  nb_places             INTEGER     NOT NULL CHECK (nb_places > 0),
  statut_depart         VARCHAR(15) NOT NULL DEFAULT 'programme'
    CHECK (statut_depart IN ('programme','en_chargement','complet','parti','annule')),
  id_historique_parking VARCHAR(36),               -- réf. Service Flotte
  municipality_id       VARCHAR(36) NOT NULL,
  cree_le               TIMESTAMP   NOT NULL DEFAULT NOW()
);

-- RG04 : un seul départ actif par véhicule
CREATE UNIQUE INDEX ux_depart_actif_vehicule ON depart (immatriculation)
  WHERE statut_depart IN ('programme','en_chargement','complet');

CREATE TABLE voyageur (
  id_voyageur SERIAL PRIMARY KEY,
  nom         VARCHAR(100) NOT NULL,
  prenom      VARCHAR(100),
  telephone   VARCHAR(15)  NOT NULL,
  num_cin     VARCHAR(12),
  id_citizen  VARCHAR(36)                          -- réf. plateforme
);

CREATE TABLE session_caisse (
  id_session        SERIAL PRIMARY KEY,
  user_id           VARCHAR(36)   NOT NULL,        -- en-tête user-id du Gateway
  id_gare           INTEGER       NOT NULL REFERENCES gare(id_gare),
  id_cooperative    VARCHAR(36)   NOT NULL,
  date_ouverture    TIMESTAMP     NOT NULL DEFAULT NOW(),
  fond_initial      NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (fond_initial >= 0),
  date_cloture      TIMESTAMP,
  montant_theorique NUMERIC(12,2),
  montant_declare   NUMERIC(12,2),
  ecart             NUMERIC(12,2),
  justification     TEXT,
  statut_session    VARCHAR(10)   NOT NULL DEFAULT 'ouverte'
    CHECK (statut_session IN ('ouverte','cloturee'))
);

-- RG13 : une seule session ouverte par guichetier
CREATE UNIQUE INDEX ux_session_ouverte ON session_caisse (user_id)
  WHERE statut_session = 'ouverte';

CREATE TABLE billet (
  id_billet          SERIAL PRIMARY KEY,
  num_billet         VARCHAR(20)   NOT NULL UNIQUE,
  id_depart          INTEGER       NOT NULL REFERENCES depart(id_depart),
  id_voyageur        INTEGER       NOT NULL REFERENCES voyageur(id_voyageur),
  id_session         INTEGER       REFERENCES session_caisse(id_session),
  num_place          INTEGER       NOT NULL CHECK (num_place > 0),
  prix               NUMERIC(10,2) NOT NULL,
  mode_paiement      VARCHAR(15)   NOT NULL CHECK (mode_paiement IN ('especes','mobile_money')),
  reference_paiement VARCHAR(50),                  -- réf. Service Paiement
  canal              VARCHAR(10)   NOT NULL CHECK (canal IN ('guichet','en_ligne')),
  statut_billet      VARCHAR(15)   NOT NULL DEFAULT 'reserve'
    CHECK (statut_billet IN ('reserve','paye','embarque','annule')),
  qr_code            VARCHAR(255),
  date_emission      TIMESTAMP     NOT NULL DEFAULT NOW()
);

-- RG07 : une place n'appartient qu'à un seul billet non annulé
CREATE UNIQUE INDEX ux_place_occupee ON billet (id_depart, num_place)
  WHERE statut_billet <> 'annule';

CREATE TABLE colis (
  id_colis           SERIAL PRIMARY KEY,
  code_suivi         VARCHAR(12)   NOT NULL UNIQUE,
  id_gare            INTEGER       NOT NULL REFERENCES gare(id_gare),   -- gare de dépôt
  id_cooperative     VARCHAR(36)   NOT NULL,
  id_tarif           INTEGER       NOT NULL REFERENCES tarif_trajet(id_tarif),
  id_depart          INTEGER       REFERENCES depart(id_depart),
  id_session         INTEGER       REFERENCES session_caisse(id_session),
  expediteur_nom     VARCHAR(100)  NOT NULL,
  expediteur_tel     VARCHAR(15)   NOT NULL,
  destinataire_nom   VARCHAR(100)  NOT NULL,
  destinataire_tel   VARCHAR(15)   NOT NULL,
  destinataire_email VARCHAR(100),
  destination        VARCHAR(60)   NOT NULL,
  description        TEXT,
  poids_kg           NUMERIC(6,2)  NOT NULL CHECK (poids_kg > 0),
  valeur_declaree    NUMERIC(12,2),
  prix               NUMERIC(10,2) NOT NULL,
  statut_colis       VARCHAR(15)   NOT NULL DEFAULT 'enregistre'
    CHECK (statut_colis IN ('enregistre','charge','en_route','arrive','livre')),
  date_depot         TIMESTAMP     NOT NULL DEFAULT NOW(),
  -- RG17 : un colis chargé est rattaché à un départ
  CONSTRAINT ck_colis_charge_depart
    CHECK (statut_colis = 'enregistre' OR id_depart IS NOT NULL)
);

CREATE TABLE suivi_colis (
  id_suivi    SERIAL PRIMARY KEY,
  id_colis    INTEGER     NOT NULL REFERENCES colis(id_colis) ON DELETE CASCADE,
  statut      VARCHAR(15) NOT NULL,
  date_statut TIMESTAMP   NOT NULL DEFAULT NOW(),
  commentaire TEXT,
  user_id     VARCHAR(36)
);

CREATE TABLE operation_caisse (
  id_operation   SERIAL PRIMARY KEY,
  id_session     INTEGER       NOT NULL REFERENCES session_caisse(id_session),
  type_operation VARCHAR(15)   NOT NULL CHECK (type_operation IN ('vente_billet','annulation','colis')),
  sens           VARCHAR(7)    NOT NULL CHECK (sens IN ('entree','sortie')),
  montant        NUMERIC(12,2) NOT NULL CHECK (montant > 0),
  id_billet      INTEGER       REFERENCES billet(id_billet),
  id_colis       INTEGER       REFERENCES colis(id_colis),
  reference      VARCHAR(50),
  date_operation TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_depart_date   ON depart (date_heure_prevue);
CREATE INDEX ix_depart_gare   ON depart (id_gare);
CREATE INDEX ix_billet_depart ON billet (id_depart);
CREATE INDEX ix_colis_depart  ON colis (id_depart);
