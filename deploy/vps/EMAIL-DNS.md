# Délivrabilité des emails (Resend)

Dans le tableau de bord Resend → Domains, ajouter le domaine d'envoi puis créer les enregistrements DNS qu'il indique :

| Type | Nom | Valeur |
|------|-----|--------|
| TXT (SPF) | `send` (ou le sous-domaine indiqué) | `v=spf1 include:amazonses.com ~all` (valeur exacte fournie par Resend) |
| TXT (DKIM) | `resend._domainkey` | clé publique fournie par Resend |
| MX | `send` | valeur fournie par Resend (retours/bounces) |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@ton-domaine; adkim=s; aspf=s` |

Procédure DMARC : démarrer en `p=none` pendant 2 à 4 semaines, lire les rapports, puis passer à `p=quarantine`, puis `p=reject`.
Vérifier ensuite avec https://www.mail-tester.com (score ≥ 9/10). L'adresse expéditrice (`EMAIL_FROM`) doit appartenir au domaine vérifié.
