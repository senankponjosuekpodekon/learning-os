#!/usr/bin/env bash
# Test de restauration : charge une sauvegarde dans une base jetable et vérifie qu'elle contient des données.
# Usage : ./restore-test.sh /var/backups/learning-os/<fichier>.sql.gz   (à planifier chaque mois)
set -euo pipefail
FILE="${1:?fichier de sauvegarde requis}"
NAME="restore-test-$$"
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT

docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test -e POSTGRES_DB=restore postgres:16 >/dev/null
for _ in $(seq 1 30); do docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
gunzip -c "$FILE" | docker exec -i "$NAME" psql -q -U postgres -d restore -v ON_ERROR_STOP=1 >/dev/null
USERS=$(docker exec "$NAME" psql -U postgres -d restore -tAc 'SELECT count(*) FROM users')
echo "Restauration OK — users: $USERS"
[ "$USERS" -gt 0 ]
