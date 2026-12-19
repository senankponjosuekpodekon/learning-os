#!/usr/bin/env bash
# Sonde externe : à lancer par cron toutes les 5 min (*/5 * * * *) ou depuis un service tiers (UptimeRobot, Better Stack).
# Variables : HEALTH_URL (ex. https://api.exemple.com/health), ALERT_WEBHOOK (Slack/Discord/…), MIN_DISK_FREE_PCT (défaut 15).
set -uo pipefail
HEALTH_URL="${HEALTH_URL:?HEALTH_URL requis}"
alert() { [ -n "${ALERT_WEBHOOK:-}" ] && curl -fsS -m 10 -X POST -H 'Content-Type: application/json' -d "{\"text\":\"[learning-os] $1\"}" "$ALERT_WEBHOOK" >/dev/null; echo "$1" >&2; }

curl -fsS -m 10 "$HEALTH_URL" | grep -q '"ok":true' || alert "API KO : $HEALTH_URL"

free_pct=$(( 100 - $(df --output=pcent / | tail -1 | tr -dc 0-9) ))
[ "$free_pct" -ge "${MIN_DISK_FREE_PCT:-15}" ] || alert "Disque presque plein (${free_pct}% libre)"

docker ps --format '{{.Names}}' | grep -q '^learning-os-api$' || alert "Conteneur learning-os-api arrêté"
