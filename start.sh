#!/usr/bin/env sh
# Start the whole app with Docker: ./start.sh
# First run creates .env with random secrets (kept for later runs).
set -e
cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker est nécessaire : https://www.docker.com/products/docker-desktop/" >&2
  exit 1
fi

rand() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }

if [ ! -f .env ]; then
  cat > .env <<EOF
POSTGRES_USER=fleet_admin
POSTGRES_PASSWORD=$(rand)
POSTGRES_DB=fleet_db
REDIS_PASSWORD=$(rand)
JWT_SECRET=$(rand)
JWT_EXPIRES_IN=7d
EOF
  echo "Fichier .env créé avec des secrets aléatoires."
fi

docker compose --profile full up -d --build

printf "Démarrage"
i=0
until curl -s -o /dev/null http://localhost:3000/login; do
  i=$((i + 1))
  if [ "$i" -gt 120 ]; then
    echo; echo "L'application ne répond pas. Journaux : docker compose logs backend frontend" >&2
    exit 1
  fi
  printf "."; sleep 2
done
echo; echo "Prêt : http://localhost:3000"

if command -v open >/dev/null 2>&1; then open http://localhost:3000
elif command -v xdg-open >/dev/null 2>&1; then xdg-open http://localhost:3000 >/dev/null 2>&1 || true
elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe http://localhost:3000 || true
fi
