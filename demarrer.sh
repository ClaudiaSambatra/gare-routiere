#!/usr/bin/env bash
# Démarre tout le projet en local : base PostgreSQL, plateforme simulée,
# Service Gare et application web. Ctrl+C arrête les trois serveurs Node.
set -e
cd "$(dirname "$0")"

for dossier in plateforme-simulee service-gare gare-web; do
  [ -d "$dossier/node_modules" ] || (echo "Installation des dépendances de $dossier…" && cd "$dossier" && npm install --silent)
done
[ -f service-gare/.env ] || cp service-gare/.env.example service-gare/.env

echo "Démarrage de PostgreSQL (Docker)…"
docker compose up -d
until docker exec gare_db pg_isready -U gare_user -d gare_db >/dev/null 2>&1; do sleep 1; done

# Base vide (premier démarrage) : on la remplit avec une semaine de données de démonstration
sleep 2
if [ "$(docker exec gare_db psql -U gare_user -d gare_db -tAc 'SELECT COUNT(*) FROM depart' 2>/dev/null)" = "0" ]; then
  echo "Création des données de démonstration…"
  (cd service-gare && npm run --silent db:demo)
fi

trap 'kill 0' EXIT
(cd plateforme-simulee && node src/server.js) &
sleep 1
(cd service-gare && node src/server.js) &
(cd gare-web && npx vite) &

sleep 3
echo
echo "  Application : http://localhost:5173"
echo "  Comptes de démonstration : gestionnaire, guichet1, guichet2, quai, cooperative, voyageur, commune"
echo "  Mot de passe : demo123"
echo
wait
