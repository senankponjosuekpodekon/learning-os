# Learning OS — Parcours Utilisateur & Écrans Clés

> UX flows pour chaque profil : Apprenant, Admin, Reviewer
> Base pour la conception des maquettes et du développement

---

## Les 3 profils utilisateur

```
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│    APPRENANT    │  │      ADMIN      │  │    REVIEWER     │
│                 │  │                 │  │                 │
│ Suit un parcours│  │ Gère le contenu │  │ Valide les      │
│ produit des     │  │ Publie les      │  │ apprenants aux  │
│ livrables       │  │ modules/promos  │  │ jalons clés     │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

---

## PROFIL 1 — APPRENANT

### Flow 1.1 — Inscription & Onboarding

```
[Page d'accueil]
      │
      ▼
[Catalogue des domaines]
  Grille de cartes par SECTEUR :
  💻 Digital (Dev Web, Marketing, Design, Data...)
  🏭 Industrie (Automates PLC, Robotique, Maintenance 4.0...)
  ✈️ Aéronautique (PART 66, Qualité, Supply Chain...)
  ⚡ Énergie (Solaire, Éolien, Hydrogène...)
  Chaque carte : nom, tendance, durée estimée, salaire moyen
      │
      ▼ (clic sur un domaine)
[Choix du type de parcours]
  ┌──────────────────────────────────────────────┐
  │  Quel est votre profil ?                              │
  │                                                      │
  │  🔄 TYPE A — Je change de domaine                      │
  │     "Je suis vendeur, je veux devenir dev"            │
  │     Durée : 9-12 mois                                 │
  │                                                      │
  │  🎯 TYPE B — Je me spécialise dans mon secteur          │
  │     "Je suis électricien, je veux les automates"      │
  │     Durée : 3-6 mois                                 │
  │                                                      │
  │  🚀 TYPE C — J'ajoute une compétence                   │
  │     "Je suis dev web, je veux intégrer l'IA"         │
  │     Durée : 1-3 mois                                 │
  └──────────────────────────────────────────────┘
      │
      ▼
[Page du parcours]
  Description, objectifs, niveau, durée
  "Ce que vous serez capable de faire"
  Témoignages d'anciens apprenants
  Bouton → "Je commence ce parcours"
      │
      ▼
[Inscription / Connexion]
  Email + Mot de passe
  OU Google OAuth
      │
      ▼
[Profil de départ]
  Prénom, Nom, Ville, Fuseau horaire
  Métier actuel (champ libre + secteur)
  Disponibilité hebdomadaire (heures/semaine)
  Langue préférée (FR / EN)
  Type de financement envisagé (CPF / OPCO / Perso / Employeur)
      │
      ▼
[Test d'entrée]
  ┌─────────────────────────────────────────┐
  │  "Avant de commencer, évaluons votre   │
  │   niveau actuel. Ce test dure environ  │
  │   20 minutes. Pas de triche — votre    │
  │   positionnement en dépend."           │
  │                                        │
  │  [Commencer le test]                   │
  └─────────────────────────────────────────┘
  Questions adaptatives (logique + bases du domaine)
      │
      ▼
[Résultat du test & Positionnement]
  ┌─────────────────────────────────────────┐
  │  Votre niveau : DÉBUTANT                │
  │  Vous démarrez au Module 1 / Level 1   │
  │                                        │
  │  Durée estimée de votre parcours :     │
  │  9 mois (formation + stage)            │
  │                                        │
  │  Vous rejoignez la Promo Dev Web       │
  │  Juillet 2025 (23 apprenants)          │
  │                                        │
  │  [Accéder à mon parcours →]            │
  └─────────────────────────────────────────┘
```

---

### Flow 1.2 — Dashboard Apprenant (page principale)

```
┌─────────────────────────────────────────────────────────┐
│  LEARNING OS                    [Profil] [Notifications]│
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Bonjour Josué 👋  —  Promo Dev Web Juillet 2025        │
│                                                         │
│  ┌─────────────────────┐  ┌─────────────────────────┐  │
│  │   MON GPA            │  │   SCORE DE SÉRIEUX      │  │
│  │                      │  │                         │  │
│  │      14.2 / 20       │  │        87 / 100         │  │
│  │   ████████░░         │  │   ████████▓░            │  │
│  │   Modules validés:   │  │   Régularité: 90        │  │
│  │   8 / 14             │  │   Ponctualité: 85       │  │
│  └─────────────────────┘  └─────────────────────────┘  │
│                                                         │
│  MODULE EN COURS                                        │
│  ┌─────────────────────────────────────────────────┐   │
│  │  LOS-WEB-103 — CSS Fondamentaux                 │   │
│  │  Level 1 · Durée : 3 jours · Poids : 2 pts GPA │   │
│  │                                                 │   │
│  │  ████████████░░░░░░░  60% complété              │   │
│  │                                                 │   │
│  │  ⏰ Deadline aujourd'hui : 22h42               │   │
│  │  📤 Dernier push : il y a 2h — Script 1 ✓      │   │
│  │                                                 │   │
│  │  [Continuer le module →]                        │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  MON PARCOURS — Level 1 : Fondations                    │
│  ┌─────────────────────────────────────────────────┐   │
│  │  ✅ LOS-WEB-101 — Introduction à HTML   16/20  │   │
│  │  ✅ LOS-WEB-102 — HTML Avancé           14/20  │   │
│  │  🔄 LOS-WEB-103 — CSS Fondamentaux      en cours│   │
│  │  🔒 LOS-WEB-104 — CSS Avancé            bloqué │   │
│  │  🔒 LOS-WEB-105 — Flexbox & Grid        bloqué │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  MA PROMO  —  Promo Dev Web Juillet 2025  (23 membres) │
│  ┌─────────────────────────────────────────────────┐   │
│  │  🥇 Sarah M.    GPA 17.8   🥈 Josué K.  14.2   │   │
│  │  📅 Friday Wrap — Vendredi 18h00                │   │
│  │  [Aller au forum →]                             │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  NOTIFICATIONS                                          │
│  • Script 2 de LOS-WEB-103 est KO — corrigez avant 22h42│
│  • Friday Wrap dans 2 jours                             │
│  • Sarah M. a validé le Level 1 🎉                     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 1.3 — Page d'un Module

```
┌─────────────────────────────────────────────────────────┐
│  ← Mon parcours    LOS-WEB-103 — CSS Fondamentaux       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [📄 Cours PDF]  [📝 Exercices]  [📋 Examen]  [✅ Résultat]│
│                                                         │
│  ── ONGLET : COURS PDF ──────────────────────────────── │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  📄 CSS Fondamentaux — PDF du module            │   │
│  │  Télécharger  |  Lire en ligne                  │   │
│  │                                                 │   │
│  │  [Visionneuse PDF intégrée]                     │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ── ONGLET : EXERCICES ──────────────────────────────── │
│                                                         │
│  EX 1 — Découverte          ✅ Validé       16/20      │
│  EX 2 — Application         🔄 En cours                │
│  EX 3 — Défi                🔒 Bloqué (EX2 requis)     │
│                                                         │
│  [Voir les critères de l'exercice 2 →]                  │
│                                                         │
│  ── ONGLET : EXAMEN ─────────────────────────────────── │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  ⏰ Deadline : Aujourd'hui 22h42               │   │
│  │                                                 │   │
│  │  Dépôt GitHub : branche exam/LOS-WEB-103        │   │
│  │                                                 │   │
│  │  DERNIER PUSH — il y a 2h                       │   │
│  │  Script 1 ✅  14/20 pts                         │   │
│  │  Script 2 ❌  KO — Ligne 34 : propriété         │   │
│  │              inconnue "colours"                 │   │
│  │  Script 3 ⏸  Non évalué (Script 2 KO)          │   │
│  │  Script 4 ⏸  Non évalué (Script 2 KO)          │   │
│  │                                                 │   │
│  │  Score actuel : 7/20                            │   │
│  │  Seuil de validation : 12/20                    │   │
│  │                                                 │   │
│  │  💡 Conseil : Corrigez le Script 2, re-pushez  │   │
│  │     et la correction reprendra automatiquement. │   │
│  │                                                 │   │
│  │  [Voir le sujet complet]  [Historique des pushs]│   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  ── TICKET PÉDAGOGUE ────────────────────────────────── │
│  Bloqué ? (2 tickets restants sur ce module)            │
│  [Soumettre une question →]                             │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 1.4 — Résultat & Passage au module suivant

```
[Soumission finale à 22h42]
          │
          ▼
[Page de résultat du module]
┌─────────────────────────────────────────────────────────┐
│                                                         │
│              ✅ MODULE VALIDÉ                           │
│          LOS-WEB-103 — CSS Fondamentaux                 │
│                                                         │
│              Score final : 15 / 20                      │
│                                                         │
│  Script 1  ✅  5/5    Structure CSS valide              │
│  Script 2  ✅  4/5    Sélecteurs corrects               │
│  Script 3  ✅  3/5    Propriétés appliquées             │
│  Script 4  ✅  3/5    Responsive basique                │
│                                                         │
│  GPA mis à jour : 14.2 → 14.6 (+0.4)                  │
│                                                         │
│  Compétences acquises :                                 │
│  ✓ Appliquer des styles CSS à une page HTML             │
│  ✓ Utiliser les sélecteurs CSS (class, id, élément)     │
│  ✓ Gérer les couleurs, polices et espacements           │
│                                                         │
│  ─────────────────────────────────────────────────────  │
│                                                         │
│  PROCHAIN MODULE DÉBLOQUÉ 🎉                           │
│  LOS-WEB-104 — CSS Avancé                              │
│                                                         │
│  [Commencer LOS-WEB-104 →]       [Retour au dashboard]  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 1.5 — Forum de Promo

```
┌─────────────────────────────────────────────────────────┐
│  Forum — Promo Dev Web Juillet 2025                     │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [📌 Annonces] [💬 Général] [🆘 Aide] [🎉 Victoires]  │
│                [🌍 Hors-sujet]                          │
│                                                         │
│  ── AIDE — Module LOS-WEB-103 ──────────────────────── │
│                                                         │
│  📌 [ADMIN] Rappel : deadline 22h42, pushez régulièrement│
│                                                         │
│  Marc D.  — il y a 1h                                  │
│  "Quelqu'un a compris la différence entre margin        │
│   et padding ? Je mélange tout"                         │
│   → 3 réponses                                          │
│                                                         │
│  Amara T. — il y a 3h                                  │
│  "Mon script 1 passe mais pas le 2, vous avez           │
│   rencontré ça ?"                                       │
│   → 5 réponses                                          │
│                                                         │
│  [+ Nouvelle discussion]                                │
│                                                         │
│  ── CLASSEMENT DE LA SEMAINE ───────────────────────── │
│  🥇 Sarah M.   +1.2 GPA cette semaine  🔥             │
│  🥈 Josué K.   +0.8 GPA cette semaine                  │
│  🥉 Amara T.   +0.7 GPA cette semaine                  │
│                                                         │
│  ── PROCHAIN ÉVÉNEMENT ─────────────────────────────── │
│  📅 Friday Wrap — Vendredi 18h00                        │
│  Animé par : Josué K. (Chef de promo)                   │
│  [Rejoindre →]                                          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 1.6 — Profil Public de l'Apprenant

```
┌─────────────────────────────────────────────────────────┐
│  learning-os.io/profile/josue-k                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [Avatar]  Josué K.                                     │
│            Développeur Web — Promo Juillet 2025         │
│            📍 Paris, France                             │
│                                                         │
│  GPA : 14.6 / 20        Score de sérieux : 87 / 100    │
│                                                         │
│  BADGES                                                 │
│  🏅 Level 1 complété    🏆 Best of Promo (Demo Day 1)  │
│  👥 Chef de promo                                       │
│                                                         │
│  COMPÉTENCES ACQUISES                                   │
│  ✓ HTML sémantique (LOS-WEB-101 — 16/20)               │
│  ✓ HTML avancé (LOS-WEB-102 — 14/20)                   │
│  ✓ CSS fondamentaux (LOS-WEB-103 — 15/20)              │
│                                                         │
│  LIVRABLES PUBLICS                                      │
│  📁 Site restaurant — HTML (ex1/LOS-WEB-101)           │
│  📁 Portfolio personnel HTML (ex3/LOS-WEB-101)         │
│                                                         │
│  PROGRESSION                                            │
│  Level 1 ████████████████████ 100%                     │
│  Level 2 ████░░░░░░░░░░░░░░░░  20%                     │
│                                                         │
│  [Vérifier ce profil] — Code : LOS-2025-JK-4821        │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## PROFIL 2 — ADMIN

### Flow 2.1 — Dashboard Admin

```
┌─────────────────────────────────────────────────────────┐
│  LEARNING OS — ADMIN                                    │
├──────────────┬──────────────────────────────────────────┤
│  NAVIGATION  │                                          │
│              │  VUE GLOBALE                             │
│  📊 Dashboard│  ┌──────────┐ ┌──────────┐ ┌─────────┐ │
│  🎓 Domaines │  │ Apprenants│ │  Promos  │ │ Parcours│ │
│  📚 Parcours │  │   1 248   │ │    14    │ │   8    │ │
│  👥 Promos   │  │  actifs   │ │ actives  │ │ publiés│ │
│  📋 Modules  │  └──────────┘ └──────────┘ └─────────┘ │
│  👤 Users    │                                          │
│  🔍 Reviews  │  ALERTES                                 │
│  📈 Stats    │  ⚠️  3 apprenants inactifs > 7 jours    │
│              │  ⚠️  2 posts forum flaggés par l'IA     │
│              │  ✅  Module LOS-MKT-201 prêt à valider  │
│              │                                          │
│              │  PROMOS ACTIVES                          │
│              │  Dev Web Juillet 2025      23/40 membres│
│              │  Marketing Digital Juillet  18/40       │
│              │  Design UI/UX Juin         31/40        │
│              │                                          │
└──────────────┴──────────────────────────────────────────┘
```

---

### Flow 2.2 — Créer un Module (Mode Classique)

```
[Admin → Parcours → Level → + Nouveau Module]
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│  CRÉER UN MODULE                                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Code module *        [LOS-WEB-___]                     │
│  Titre *              [___________________________]     │
│  Niveau               [Débutant ▼]                      │
│  Durée (jours) *      [___]                             │
│  Type de livrable *   [Code ▼]                          │
│  Poids GPA *          [2 ▼]  (1 à 5)                   │
│  Ordre dans le level  [___]                             │
│                                                         │
│  UPLOAD DU PDF *                                        │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Glissez votre PDF ici ou [Parcourir]           │   │
│  │  Format requis : template Learning OS           │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  PRÉREQUIS                                              │
│  [+ Ajouter un module prérequis]                        │
│  └── LOS-WEB-102 ✕                                      │
│                                                         │
│  CRITÈRES D'EXAMEN (barème Moulinette)                  │
│  Script 1 : [___________________]  [5] pts              │
│  Script 2 : [___________________]  [5] pts              │
│  Script 3 : [___________________]  [5] pts              │
│  Script 4 : [___________________]  [5] pts              │
│  Score de validation : [12] / 20                        │
│                                                         │
│  [Enregistrer en brouillon]    [Publier le module]      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 2.3 — Générer un Module (Mode IA)

```
[Admin → Parcours → Level → ✨ Générer avec l'IA]
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│  GÉNÉRER UN MODULE AVEC L'IA                            │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Domaine          Dev Web                               │
│  Parcours         Développeur Web Full Stack            │
│  Level            Level 2 — Pratique                    │
│                                                         │
│  Titre du module *    [CSS Grid & Flexbox avancé]       │
│  Niveau               [Intermédiaire ▼]                 │
│  Durée cible          [3 jours ▼]                       │
│  Type de livrable     [Code ▼]                          │
│  Langue               [Français ▼]                      │
│  Poids GPA            [3 ▼]                             │
│                                                         │
│  Contexte métier (optionnel)                            │
│  [Axer les exemples sur le secteur e-commerce...]       │
│                                                         │
│  [✨ Générer le module]                                 │
│                                                         │
│  ── APERÇU GÉNÉRÉ ─────────────────────────────────── │
│                                                         │
│  ✅ Header                      ✅ Objectifs (5)        │
│  ✅ Introduction                ✅ Exercices (3)        │
│  ✅ Théorie (4 concepts)        ✅ Examen + barème      │
│  ✅ Compétences validées        ✅ PDF généré            │
│                                                         │
│  [Prévisualiser le PDF]                                 │
│  [Modifier]    [Valider et publier]                     │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 2.4 — Gestion des Apprenants en difficulté

```
[Admin → Dashboard → Alertes → Apprenants inactifs]
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│  APPRENANTS INACTIFS (> 7 jours)                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Marc D.    Dev Web Jul.25    Inactif depuis 9 jours    │
│  GPA : 11.2  Score sérieux : 62                         │
│  Bloqué sur : LOS-WEB-103 (3 tentatives échouées)      │
│  [Envoyer une relance]  [Geler le parcours]             │
│                                                         │
│  Fatou S.   Marketing Jul.25  Inactif depuis 8 jours    │
│  GPA : 8.4   Score sérieux : 45                         │
│  Bloqué sur : LOS-MKT-102 (0 soumission)               │
│  [Envoyer une relance]  [Geler le parcours]             │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## PROFIL 3 — REVIEWER

### Flow 3.1 — Dashboard Reviewer

```
┌─────────────────────────────────────────────────────────┐
│  LEARNING OS — REVIEWER                                 │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Bonjour Marie (Reviewer — Dev Web)                     │
│                                                         │
│  MES REVIEWS PLANIFIÉES                                 │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Aujourd'hui                                    │   │
│  │  14h00 — Josué K. — Fin Level 2 — LOS-WEB-205  │   │
│  │  16h30 — Amara T. — Fin Level 2 — LOS-WEB-205  │   │
│  │                                                 │   │
│  │  Demain                                         │   │
│  │  10h00 — Sarah M. — Projet Final                │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  REVIEWS EN ATTENTE DE PLANIFICATION                    │
│  Marc D.    — Fin Level 2 — Disponible cette semaine   │
│  [Planifier →]                                          │
│                                                         │
│  MES STATS                                              │
│  Reviews conduites ce mois : 12                         │
│  Taux de validation : 75%                               │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

### Flow 3.2 — Conduire une Review

```
[Reviewer → Reviews planifiées → Josué K. 14h00]
          │
          ▼
┌─────────────────────────────────────────────────────────┐
│  REVIEW — Josué K. — Fin Level 2                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  PROFIL APPRENANT                                       │
│  GPA actuel : 14.6 / 20                                 │
│  Score sérieux : 87 / 100                               │
│  Modules Level 2 validés : 5/5 (tous passés)           │
│                                                         │
│  LIVRABLES À CONSULTER                                  │
│  📁 LOS-WEB-201 — GitHub link →                        │
│  📁 LOS-WEB-202 — GitHub link →                        │
│  📁 LOS-WEB-205 — GitHub link → (module du jalon)      │
│                                                         │
│  QUESTIONS SUGGÉRÉES PAR L'IA                           │
│  (basées sur les livrables soumis)                      │
│  1. "Expliquez pourquoi vous avez utilisé Flexbox       │
│      plutôt que Grid dans votre header."                │
│  2. "Que se passe-t-il si l'image référencée n'existe  │
│      pas ? Comment le gérez-vous ?"                     │
│  3. "Refactorisez en direct cette portion de CSS."      │
│  [+ Ajouter une question]                               │
│                                                         │
│  ÉVALUATION                                             │
│  Maîtrise technique          [___] / 10                 │
│  Compréhension des concepts  [___] / 5                  │
│  Autonomie & raisonnement    [___] / 5                  │
│  ─────────────────────────────────────                  │
│  Total                       [___] / 20                 │
│                                                         │
│  Notes qualitatives                                     │
│  [______________________________________________]       │
│                                                         │
│  [❌ Review échouée]          [✅ Review validée]       │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Récapitulatif des écrans par profil

### Apprenant (8 écrans clés)
| Écran | Description |
|---|---|
| Page d'accueil | Catalogue des domaines |
| Page parcours | Détail d'un parcours, CTA inscription |
| Test d'entrée | Questions adaptatives + positionnement |
| Dashboard | GPA, module en cours, promo, notifs |
| Page module | PDF, exercices, examen, résultats Moulinette |
| Page résultat | Score final, compétences acquises, module suivant |
| Forum promo | Discussions, classement, événements |
| Profil public | CV vivant, compétences, livrables, badges |

### Admin (6 écrans clés)
| Écran | Description |
|---|---|
| Dashboard admin | Vue globale, alertes, KPIs |
| Gestion domaines | CRUD domaines |
| Gestion parcours | CRUD parcours + levels |
| Créer module classique | Upload PDF + configuration |
| Générer module IA | Génération + preview + validation |
| Gestion apprenants | Suivi, alertes inactivité, tickets |

### Reviewer (3 écrans clés)
| Écran | Description |
|---|---|
| Dashboard reviewer | Planning des reviews |
| Conduire une review | Livrables + questions IA + grille notation |
| Historique | Reviews passées, stats personnelles |

---

*Document vivant — base pour les maquettes Figma et le développement.*
