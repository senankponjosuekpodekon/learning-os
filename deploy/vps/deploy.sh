#!/usr/bin/env bash
# Déploiement learning-os-api sur le VPS stiamond.
# Usage : /root/apps/learning-os/deploy.sh
# - pull du repo (branche dev), rebuild de l'image si le code a changé
# - prisma migrate deploy (baseline incluse)
# - recreate du conteneur
# Prérequis auth git : un token dans /root/.learning-os-git-token (PAT read-only)
# ou laisser le remote anonyme si le repo devient public.
set -euo pipefail

APP_DIR=/root/apps/learning-os
REPO_DIR=$APP_DIR/repo
COMPOSE_FILE=$APP_DIR/docker-compose.yml

cd "$REPO_DIR"
BEFORE=$(git rev-parse HEAD)
git fetch origin dev -q
git reset --hard origin/dev -q
AFTER=$(git rev-parse HEAD)

# Auto-resynchronisation AVANT le déploiement : si le script a changé dans cette
# révision, on installe la nouvelle version et on la ré-exécute immédiatement —
# sinon les nouvelles étapes de déploiement ne tourneraient jamais (le run suivant
# verrait BEFORE == AFTER et skipperait). Le guard évite la boucle infinie.
# mv plutôt qu'une copie en place : bash lit le script au fil de l'eau, l'inode ouvert reste valide.
if [ -z "${DEPLOY_SELF_UPDATED:-}" ] && ! cmp -s "$REPO_DIR/deploy/vps/deploy.sh" "$APP_DIR/deploy.sh" 2>/dev/null; then
  cp "$REPO_DIR/deploy/vps/deploy.sh" "$APP_DIR/deploy.sh.new" && mv "$APP_DIR/deploy.sh.new" "$APP_DIR/deploy.sh" && chmod +x "$APP_DIR/deploy.sh"
  DEPLOY_SELF_UPDATED=1 exec "$APP_DIR/deploy.sh" "$@"
fi

if [ "$BEFORE" != "$AFTER" ] || [ "${1:-}" = "--force" ]; then
  # Le conteneur API tourne en non-root (uid 1000) : le répertoire des workspaces sandbox doit lui appartenir.
  mkdir -p /var/lib/learning-os-sandboxes && chown 1000:1000 /var/lib/learning-os-sandboxes
  docker build -f backend/Dockerfile ${DOCKER_CLI_SHA256:+--build-arg DOCKER_CLI_SHA256=$DOCKER_CLI_SHA256} -t learning-os-api:latest .
  # Migrations : baseline idempotente puis deploy.
  docker run --rm --network postgres_default --env-file $APP_DIR/.env \
    -e DIRECT_URL="$(grep '^DATABASE_URL' $APP_DIR/.env | cut -d= -f2-)" \
    learning-os-api:latest sh -c "
      npx prisma migrate resolve --applied 20260719000000_add_review_module_submission_enum_values --schema=./prisma/schema.prisma 2>/dev/null || true
      npx prisma migrate deploy --schema=./prisma/schema.prisma
    "
  # Le compose de production EST versionné dans le repo — on le resynchronise
  # à chaque déploiement, sinon les changements d'infra (volumes, env) ne
  # arrivent jamais sur le VPS.
  cp "$REPO_DIR/deploy/vps/docker-compose.yml" "$COMPOSE_FILE"
  cd "$APP_DIR" && docker compose up -d --force-recreate api
  echo "deployed $AFTER"
else
  echo "no change ($AFTER)"
fi

