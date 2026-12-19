#!/usr/bin/env bash
# Sauvegarde quotidienne de la base Postgres (à lancer par cron : 0 3 * * * /opt/learning-os/backup.sh).
# Variables : PG_CONTAINER (défaut postgres), PG_USER, PG_DB, BACKUP_DIR, RETENTION_DAYS, GPG_RECIPIENT (optionnel, chiffre l'archive),
#             REMOTE_SYNC (optionnel, ex. "rclone copy" destination ou "rsync user@host:/path"), ALERT_WEBHOOK (optionnel).
set -euo pipefail

PG_CONTAINER="${PG_CONTAINER:-postgres}"
PG_USER="${PG_USER:?PG_USER requis}"
PG_DB="${PG_DB:?PG_DB requis}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/learning-os}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/${PG_DB}-$STAMP.sql.gz"

alert() { [ -n "${ALERT_WEBHOOK:-}" ] && curl -fsS -m 10 -X POST -H 'Content-Type: application/json' -d "{\"text\":\"[learning-os backup] $1\"}" "$ALERT_WEBHOOK" >/dev/null || true; }
trap 'alert "ÉCHEC de la sauvegarde ($STAMP)"' ERR

umask 077
mkdir -p "$BACKUP_DIR"
docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --format=plain | gzip -9 > "$FILE"

# Garde-fou : une sauvegarde vide ou minuscule est une erreur.
[ "$(stat -c%s "$FILE")" -gt 10240 ] || { echo "sauvegarde suspecte (trop petite)" >&2; exit 1; }
gzip -t "$FILE"

if [ -n "${GPG_RECIPIENT:-}" ]; then
  gpg --batch --yes --trust-model always -r "$GPG_RECIPIENT" -e "$FILE" && rm -f "$FILE"
  FILE="$FILE.gpg"
fi

# Copie hors serveur : une sauvegarde sur le même disque ne protège pas d'une perte du VPS.
if [ -n "${REMOTE_SYNC:-}" ]; then $REMOTE_SYNC "$FILE"; else echo "WARN: REMOTE_SYNC non défini, sauvegarde uniquement locale" >&2; fi

find "$BACKUP_DIR" -type f -name "${PG_DB}-*" -mtime +"$RETENTION_DAYS" -delete
echo "OK $FILE"
