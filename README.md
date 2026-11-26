# I-Dia – gare routière d'Ankazondrano (architecture intégrée)

**I-Dia** (« dia » : voyage, trajet en malgache) est le nom de l'application, sur le modèle d'I-zotra.
Le nom, le slogan et le lieu se changent dans `gare-web/src/utils/marque.js`.
Couleurs : bleu et ambre doré par défaut, vert I-zotra en option (sélecteur dans le pied de page) ; palettes dans `gare-web/src/styles.css`.

Mise en place d'une architecture intégrée adressant les métiers au sein d'une gare routière :
cas de la gare routière d'Ankazondrano, Fianarantsoa (stage ILAFITANY FABLAB, Université de Fianarantsoa).

Le projet réutilise le **Service Flotte** et le **Service Paiement** de la plateforme communale
et ajoute un microservice **« Gare »** (React, Express, PostgreSQL) pour les métiers qui manquaient :
départs par quai, billetterie, manifeste, colis, caisse et tableau de bord.

## Contenu

| Dossier | Rôle | Port |
|---|---|---|
| `service-gare/` | Microservice Gare (Express) : routes → contrôleurs → services → dépôts | 5030 |
| `gare-web/` | Application web React (Vite), une page par acteur | 5173 |
| `plateforme-simulee/` | Simulation de la plateforme communale : API Gateway, Service Flotte, Service Paiement | 5000 |
| `docker-compose.yml` | Base PostgreSQL `gare_db` (schéma + données de démonstration) | 5442 |

La plateforme simulée remplace les vrais services du FabLab en développement.
En production, il suffit de changer `SERVICE_FLOTTE_URL`, `SERVICE_FLOTTE_TOKEN`,
`SERVICE_PAIEMENT_URL` et `MUNICIPALITY_ID` dans `service-gare/.env` et de placer le Service Gare
derrière la vraie API Gateway, qui injecte les en-têtes `user-id`, `user-role`, `municipality-id`
et `citizen-id` (et `cooperative-id` pour les guichetiers et les coopératives).

## Démarrage

Prérequis : Node.js 20 ou plus, Docker.

```bash
./demarrer.sh
```

Puis ouvrir http://localhost:5173. Mot de passe de tous les comptes : `demo123`.

| Compte | Rôle | Gare | Écran d'accueil |
|---|---|---|---|
| `gestionnaire` | Gestionnaire de gare | Ankazondrano | Tableau de bord, départs, quais, tarifs, recettes de sa gare |
| `gestionnaire2` | Gestionnaire de gare | Gare de démonstration | idem, pour la gare de démonstration |
| `guichet1` / `guichet2` | Guichetier (coopérative 1 / 2) | Ankazondrano | Billetterie, colis, caisse |
| `guichet3` | Guichetier (coopérative 3) | Gare de démonstration | Billetterie, colis, caisse |
| `quai` / `quai2` | Agent de quai (smartphone) | Ankazondrano / démonstration | Entrées / sorties, contrôle QR, infractions |
| `cooperative` | Responsable de coopérative | toutes | Départs, tarifs, recettes de sa coopérative |
| `voyageur` | Voyageur | toutes | Réservation et paiement mobile money, mes billets |
| `guichet4` | Guichetier (coopérative 4) | Gare de démonstration | Billetterie, colis, caisse |
| `commune` | Service transport de la Commune | toutes | Activité et comparaison des gares, gestion des gares, recettes |

Pages publiques : accueil (`/`), tableau des départs (`/departs`), affichage plein écran (`/affichage`),
suivi de colis (`/suivi`), carte des bus (`/carte`).

### Démarrage manuel

```bash
docker compose up -d
cd plateforme-simulee && npm install && npm start      # terminal 1
cd service-gare && npm install && cp .env.example .env && npm start   # terminal 2
cd gare-web && npm install && npm run dev              # terminal 3
```

Au premier démarrage, `./demarrer.sh` remplit la base avec **une semaine d'activité de démonstration**
(≈ 65 départs, 900 billets, 100 colis, 28 sessions de caisse dont quelques écarts justifiés, départs du jour en cours).
Pour régénérer ces données à tout moment (elles sont recalées sur la date du jour) :

```bash
cd service-gare && npm run db:demo
```

Pour repartir d'une base vide : `docker compose down -v` puis `./demarrer.sh`.

## Plusieurs gares

I-Dia gère toutes les gares routières de la Commune. Chaque quai, départ, colis et session de caisse
appartient à une gare. Le gestionnaire, les guichetiers et les agents de quai n'agissent que dans leur gare
(en-tête `gare-id` transmis par l'API Gateway) ; la Commune, les coopératives et le public choisissent une gare
ou voient toutes les gares. La Commune crée, renomme et ferme les gares depuis l'écran **Gares**.
L'écran d'affichage d'une gare s'ouvre avec `/affichage?gare=<id>`.

Seule la gare d'Ankazondrano est réelle dans les données de démonstration ; la seconde gare est à renommer
ou à remplacer par les vraies gares de la Commune.

## Données de démonstration (Service Flotte simulé)

- Affectation `aff-003` (0981 TBB) : **rejetée** → refus RG02.
- Véhicule `5122 TBB` (aff-005) : droit de stationnement **non payé** → refus RG03.
- Affectation `aff-007` : **en attente**.
- Quai `Q04` : **inactif** → refus RG05.
- Paiement mobile money : confirmé après 5 secondes ; un numéro qui se termine par `0000` est refusé.
- Deux bus roulent déjà sur la carte ; un bus démarre dès que sa sortie est enregistrée.

## Tests

```bash
cd service-gare && npm test
```

42 tests reprennent les règles de gestion RG01 à RG20 et le tableau des résultats de tests du mémoire
(base `gare_test`, Service Flotte simulé en mémoire), dont 11 tests du fonctionnement multi-gares.

## Correspondance avec le mémoire

| User story | Où |
|---|---|
| US01 Authentification par l'API Gateway | `middlewares/contexteGateway.js`, `autoriser.js`, page Connexion |
| US02 Quais | `quaiService.js`, page Quais |
| US03 Planifier un départ (RG02–RG06) | `departService.planifier`, page Planification |
| US04 Entrée / sortie (RG20) | `departService.enregistrerEntree/Sortie`, page Agent de quai |
| US05 Tableau des départs temps réel | Socket.IO `sockets/index.js`, page TableauDeparts |
| US06 Tarifs | `tarifService.js`, page Tarifs |
| US07 Vente au guichet (RG07–RG12) | `billetService.vendreAuGuichet`, page Guichet, `PlanSieges.jsx` |
| US08 Réservation en ligne, mobile money (RG10) | `billetService.reserverEnLigne/traiterPaiement`, page Reservation |
| US09 Annulation | `billetService.annuler` |
| US10 Manifeste PDF (RG19) | `manifesteService.js` (pdfkit) |
| US11 Contrôle QR | `utils/qr.js` (HMAC), `billetService.verifierQr`, `ScannerQr.jsx` |
| US12–US15 Colis (RG15–RG18), avis par e-mail | `colisService.js`, `notificationService.js`, pages Colis et SuiviColis |
| US16 Caisse (RG12–RG14) | `caisseService.js`, page Caisse |
| US17–US18 Recettes | `recetteService.js`, page Recettes |
| US19 Tableau de bord | `tableauDeBordService.js`, page TableauDeBord (Recharts) |
| US20 Carte des bus | `CarteBus.jsx` : WebSocket bus-traffic, Leaflet/OpenStreetMap, Nominatim, OSRM |
| US21 Annonces | page Annonces (`/annonces` du Service Flotte) |
| US22 Infractions | page Agent de quai (`/infractions` du Service Flotte) |
| US23 Commune en lecture seule | rôle `commune` |

## E-mails

Sans `SMTP_HOST`, les avis d'arrivée de colis sont seulement affichés dans la console du Service Gare.
Pour de vrais envois, renseigner `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` dans `service-gare/.env`
(par exemple un compte SMTP gratuit Brevo ou Gmail avec mot de passe d'application).
