# Durcissement du VPS et exploitation

À faire une fois sur le serveur (je n'ai pas d'accès au VPS : ces étapes sont à exécuter et à cocher par toi).

## Accès et réseau
- [ ] SSH : `PasswordAuthentication no`, `PermitRootLogin no`, clés uniquement (`/etc/ssh/sshd_config.d/hardening.conf`), puis `systemctl reload ssh`.
- [ ] Pare-feu : `ufw default deny incoming && ufw allow OpenSSH && ufw allow 80,443/tcp && ufw enable`. Ne jamais ouvrir 5432 (Postgres), 6379 (Redis), 2375 (proxy Docker), 3300 (API).
- [ ] Docker contourne ufw pour les ports publiés : vérifier avec `ss -tlnp` et `docker ps` que seuls 127.0.0.1 sont exposés (voir `docker-compose.yml`).
- [ ] `fail2ban` actif sur sshd ; `unattended-upgrades` activé pour les correctifs de sécurité.
- [ ] Reverse proxy : partir de `nginx.example.conf` ; certificats via `certbot --nginx` (renouvellement automatique).

## Secrets
- [ ] `.env` du VPS en `chmod 600`, propriétaire dédié ; jamais dans git.
- [ ] Rotation immédiate de tout secret ayant déjà été commité (anciens comptes de test, `JWT_SECRET`, clés Stripe/Resend/IA) ; clés différentes entre dev et prod.
- [ ] `JWT_SECRET` ≥ 32 octets aléatoires (`openssl rand -hex 32`). Le changer déconnecte tout le monde (utile en cas de fuite).
- [ ] Redis : mot de passe obligatoire (`requirepass`), réseau interne uniquement.

## Sauvegardes (`backup.sh`, `restore-test.sh`)
- [ ] Cron : `0 3 * * * PG_USER=… PG_DB=… REMOTE_SYNC="rclone copy --no-traverse … remote:learning-os" GPG_RECIPIENT=… ALERT_WEBHOOK=… /opt/learning-os/backup.sh`
- [ ] Copie hors serveur obligatoire (`REMOTE_SYNC`) et chiffrée (`GPG_RECIPIENT`).
- [ ] Test de restauration mensuel : `restore-test.sh <dernier fichier>`. Une sauvegarde jamais restaurée n'est pas une sauvegarde.
- [ ] Les fichiers uploadés (`uploads/` ou S3) sont à sauvegarder aussi ; activer le versioning du bucket S3.

## Surveillance (`healthcheck.sh`)
- [ ] Cron `*/5 * * * *` avec `HEALTH_URL` et `ALERT_WEBHOOK`, ou un service externe (UptimeRobot, Better Stack) sur `/health`.
- [ ] Sentry : `SENTRY_DSN` renseigné en prod (backend et frontend) ; alertes sur les nouvelles erreurs.
- [ ] Budget IA : plafond de dépense configuré chez le fournisseur (les quotas applicatifs sont par utilisateur, pas globaux).
- [ ] Journal d'audit : consulter `GET /api/admin/audit-logs` ; purger ou archiver au-delà de 12 mois.

## Déploiement
- [ ] Retour arrière : garder l'image précédente (`docker tag learning-os-api:latest learning-os-api:prev` avant le build) ; `docker compose up -d` avec le tag `prev` en cas de problème.
- [ ] Migrations : écrire des migrations rétro-compatibles (ajouter avant de supprimer) ; sauvegarde juste avant `migrate deploy`.
- [ ] Environnement de préproduction : un second compose avec une base séparée, déployé depuis une branche avant `dev`.
