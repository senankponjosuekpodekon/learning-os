# Learning OS — Vision & Spécifications Produit

> Document de synthèse — Conception initiale
> Dernière mise à jour : Juin 2026

---

## 1. Contexte & Problème adressé

Le monde du travail est en mutation accélérée :
- Des métiers disparaissent (automatisation, IA)
- De nouveaux métiers naissent (Prompt Engineer, AI Trainer, Data Steward…)
- Les compétences ont une durée de vie de 3-5 ans
- Les systèmes de formation traditionnels sont trop lents à s'adapter

**Le problème central :** Beaucoup de personnes veulent faire une reconversion professionnelle mais n'ont pas accès à un système efficace, autonome, et crédible.

**L'inspiration :** La Coding Academy by Epitech — un système qui a prouvé qu'on peut former des professionnels compétents en autonomie guidée, sans dépendance à un tuteur permanent.

---

## 2. La Vision — Learning OS

> *"L'Epitech accessible à tous, pour tous les métiers, sans tuteur, avec un certificat qui vaut quelque chose."*

**Learning OS** est une plateforme de reconversion professionnelle autonome, pilotée par l'IA, qui reproduit et améliore le modèle pédagogique d'Epitech pour le rendre accessible à n'importe qui, dans n'importe quel domaine.

### Ce que ce n'est PAS
- Pas un simple catalogue de cours (≠ Udemy, Coursera)
- Pas une école en ligne classique avec profs en live obligatoires
- Pas une attestation de présence déguisée en certificat

### Ce que c'est
Un **système de parcours autonome mais structuré**, avec une logique de progression claire, des preuves de compétences concrètes, et une validation objective par GPA.

---

## 3. Les deux modes de la plateforme

| | **Mode Classique** | **Mode IA Génératif** |
|---|---|---|
| Contenu | Admin uploade PDFs/cours manuellement | IA génère le contenu à la demande |
| Parcours | Défini manuellement par l'admin | Généré automatiquement selon le profil |
| Examens | Créés manuellement | Générés par l'IA |
| Mise à jour | Manuelle | Continue/automatique |
| Cas d'usage | Domaines très cadrés | Nouveaux domaines, reconversions atypiques |

Les deux modes partagent le **même moteur de progression** — modules, GPA, certificats.

---

## 4. Les 3 types de parcours

| Type | Description | Durée | Exemple |
|---|---|---|---|
| **A — Reconversion complète** | Débutant total → nouveau métier | 9-12 mois | Vendeur → Dev Web |
| **B — Spécialisation** | Pro expérimenté → branche connexe | 3-6 mois | Électricien → Automaticien PLC |
| **C — Montée en compétences** | Pro qui ajoute une corde à son arc | 1-3 mois | Dev Web → Dev Web + IA |

> Le test d'entrée détecte automatiquement le type et positionne l'apprenant au bon point de départ — un électricien qui veut faire les automates ne refait pas les bases électriques.

---

## 5. Le parcours complet de l'apprenant

### Étape 0 — Test d'entrée (comme Epitech)
- Évaluation du niveau réel (pas déclaratif, testé)
- Positionnement automatique au bon point de départ
- Filtre de sérieux — quelqu'un qui ne finit pas le test ne commence pas

```
Apprenant arrive
      ↓
Test d'entrée (logique, aptitudes, bases du domaine)
      ↓
    ┌─────────────────┐
Débutant    Intermédiaire    Avancé
    ↓              ↓            ↓
Module 1      Module 3      Module 5
```

### Structure temporelle du parcours

```
PHASE 1              PHASE 2           PHASE 3
Formation            Projet Final      Stage
(3-6 mois)           (1 mois)          (3-6 mois)

Modules              Production        Entreprise
+ Contrôles          d'un vrai         partenaire
+ GPA                livrable          ou freelance
```

### Les 5 Levels

```
LEVEL 1 — Fondations        (1-2 mois)
LEVEL 2 — Pratique          (2-3 mois)
LEVEL 3 — Spécialisation    (2-3 mois)
LEVEL 4 — Projet Final      (1 mois)
LEVEL 5 — Stage             (3-6 mois)
─────────────────────────────────────
Total : ~9-12 mois selon le domaine
```

Chaque level débloqué = badge visible sur le profil public.

---

## 5. La journée type d'un apprenant

```
09h00 — Notification "Brief du jour" reçue
         Objectif : finir l'exercice 3 du module 2

09h15 — Check-in plateforme (présence enregistrée)
         Lecture du PDF du jour

10h00 — Début du travail pratique

13h00 — Pause

15h00 — Reprise + premier push/soumission
         → Moteur IA vérifie en temps réel
         → Feedback : "Script 1 OK, Script 2 KO ligne 34"

17h00 — Correction + nouveau push
         → Feedback : "Tout OK, score estimé : 14/20"

22h42 — DEADLINE — soumission finale gelée
         → Note définitive attribuée
         → Si oubli : 0 ou malus selon règles du module
```

---

## 6. Le moteur de correction — la Moulinette

Inspiré du système Epitech, adapté et amélioré.

```
Apprenant travaille sur son exercice/projet
        ↓
Push / Soumission (GitHub intégré ou upload)
        ↓
┌─────────────────────────────────────────────────────┐
│              MOTEUR DE CORRECTION IA                │
│                                                     │
│  Vérification en temps réel (pas qu'à 22h42)        │
│  → Script 1 OK ? → Continue la correction           │
│  → Script 1 KO ? → Bloque + feedback immédiat       │
│                    "Corrige ça d'abord"              │
│                                                     │
│  Deadline : 22h42 heure locale de l'apprenant       │
└─────────────────────────────────────────────────────┘
        ↓
Note attribuée automatiquement
        ↓
Feedback détaillé — ce qui est OK, ce qui est KO, pourquoi
```

### Logique séquentielle
- Les exercices sont dépendants et ordonnés
- Si le premier script est KO, le reste n'est pas corrigé
- Mode révision : l'apprenant peut demander une re-correction après correction, avant la deadline

### Système de pénalités et bonus

| Situation | Conséquence |
|---|---|
| Push avant deadline, tout OK | Note normale |
| Oubli de push | 0 sur le module |
| Push tardif (grâce accordée) | Malus -20% |
| Review réussie du premier coup | +2 points GPA |
| 7 jours sans connexion | Alerte + gel du parcours |
| Tentative de triche détectée | Module réinitialisé |

---

## 7. Le système de validation — GPA & Certificat

### Le GPA
- Chaque module contribue au GPA global
- Mise à jour en temps réel
- Visible sur le dashboard et le profil public

### Le score de sérieux

| Indicateur | Poids |
|---|---|
| Régularité des connexions | 20% |
| Délais de rendu respectés | 25% |
| Qualité des livrables | 35% |
| Participation aux révisions | 20% |

Ce score est visible par les entreprises partenaires au moment du stage.

### Le certificat
- Généré automatiquement quand le GPA cible est atteint
- Contient les compétences précises acquises
- Traçable et vérifiable
- Porte le tampon de l'entreprise partenaire si stage effectué

### Le stage — conditionné par le GPA
- Accessible uniquement si GPA ≥ seuil minimum
- Protège les entreprises partenaires
- Valorise le certificat

---

## 8. Les Code Reviews — validation humaine

```
Module terminé + Note IA ≥ seuil
        ↓
CODE REVIEW (ou KNOWLEDGE REVIEW pour domaines non-tech)
        ↓
┌─────────────────────────────────────────┐
│  Option A — IA Review                   │
│  L'IA pose 5-10 questions sur le        │
│  travail soumis, l'apprenant répond     │
│  à l'écrit ou en vocal                  │
│                                         │
│  Option B — Human Review                │
│  Un pédagogue/reviewer valide           │
│  (pour les modules clés/certification)  │
└─────────────────────────────────────────┘
        ↓
Review OK → Module validé, GPA mis à jour
Review KO → Module à reprendre (partiel ou total)
```

---

## 9. L'intervention humaine — les 4 niveaux

### Ratio global : ~80% IA / ~20% humain

```
PARCOURS APPRENANT
│
├── Modules 1-2 ──────────────── 100% IA
│
├── Fin Level 2 ──────────────── REVIEWER HUMAIN (20-30 min)
│
├── Modules 3-4 ──────────────── 100% IA
│   (+ tickets pédagogue si besoin)
│
├── Fin Level 3 ──────────────── REVIEWER HUMAIN (20-30 min)
│
├── Projet Final ─────────────── REVIEWER HUMAIN (45-60 min)
│                                + IA (correction technique)
│
└── Stage ────────────────────── ENTREPRISE PARTENAIRE
```

### Niveau 1 — Admin Contenu
- Valide les parcours générés par l'IA avant publication
- Une seule fois par parcours, 30min à 1h
- Ne recrée pas le contenu — valide uniquement

### Niveau 2 — Reviewer
- Professionnels du domaine (freelance ou partenaires)
- Sessions de 20-30 min en visio ou écrit asynchrone
- Grille d'évaluation standardisée
- Intervient aux jalons : fin Level 2, fin Level 3, Projet Final

### Niveau 3 — Pédagogue Référent
- Expert disponible sur la plateforme
- Système de tickets — limité à 3 par module
- Ne donne jamais la solution directement
- Réponse sous 24h

### Niveau 4 — Entreprise Partenaire
- Évalue l'apprenant en situation réelle (stage)
- Remplit une grille de compétences standardisée
- Sa note entre dans le GPA global

---

## 10. La Communauté — le lien entre apprenants

### La Promo Virtuelle
- Chaque mois → une nouvelle promo par domaine
- Taille idéale : 20 à 40 apprenants
- Tout le monde au même niveau au même moment

### Le Forum de Promo
```
Forum Promo Dev Web Juillet 2025
├── 📌 Annonces (admin only)
├── 💬 Discussion générale
├── 🆘 Module 1 — Aide
├── 🆘 Module 2 — Aide
├── 🆘 Module 3 — Aide
├── 🎉 Victoires & Célébrations
└── 🌍 Hors-sujet & Vie de promo
```

**Règles :**
- Entraide permise, solutions directes interdites
- IA détecte et supprime tout partage de code/solution
- Récidive → exclusion temporaire du forum

### Le Classement de Promo
- Visible uniquement au sein de la promo
- Mise à jour hebdomadaire
- Indicateur "momentum" — qui progresse le plus cette semaine
- Option mode discret disponible

### Le Chef de Promo
- Élu par vote à la fin du 1er mois
- Peut épingler des messages, organise les événements virtuels
- Reçoit un rapport hebdomadaire de la promo
- Badge spécial sur son profil public

### Les Événements

**Hebdomadaire — Friday Wrap**
- Session live 30 min, chaque vendredi 17h
- Chaque apprenant partage ce qu'il a produit (2 min)
- Animé par le Chef de promo
- Optionnel mais encouragé (score de sérieux +1)

**Mensuel — Demo Day**
- Présentation des projets du niveau
- Votes pour le meilleur projet
- Gagnant = badge "Best of Promo" sur profil public
- Entreprises partenaires invitées (recrutement indirect)

**Trimestriel — Learning OS Meetup**
- Toutes les promos confondues
- Conférence d'un professionnel du domaine
- Témoignages d'anciens apprenants certifiés
- Networking inter-promos

**Ponctuel — Hackathon**
- Un week-end, défi collectif sur un projet commun
- Équipes de 3-4 personnes
- Bonus GPA pour les participants (+0.5)
- Évalué par un reviewer humain

**Sorties physiques (promos locales)**
- Si plusieurs apprenants dans la même ville
- Afterwork mensuel, visite d'entreprise, co-working day

### Mentorat Pair à Pair
- Apprenant Level 3+ peut devenir "Mentor Junior"
- Répond aux questions sans donner les solutions
- Gagne : badge Mentor + bonus GPA + réduction abonnement

---

## 11. Le template PDF — structure Epitech adaptée

```
1. HEADER
   - Nom du module / code
   - Durée estimée
   - Niveau requis

2. INTRODUCTION / CONTEXTE
   - Pourquoi ce sujet ? À quoi ça sert ?

3. OBJECTIFS DE COMPÉTENCES
   - Liste claire de ce que l'apprenant saura faire

4. PARTIE THÉORIQUE
   - Concepts expliqués simplement
   - Exemples progressifs

5. EXERCICES PRATIQUES
   - Tâches concrètes (du simple au complexe)
   - Critères de rendu clairs

6. CONTRÔLE / EXAMEN
   - Questions ou tâche de validation
   - Barème transparent

7. COMPÉTENCES VALIDÉES
   - Ce qui est acquis si le module est réussi
```

### Paramètres du template
- **Niveau d'entrée** — Débutant / Intermédiaire / Avancé
- **Domaine** — Tech, Marketing, Design, Finance…
- **Durée cible** — 1 jour, 1 semaine, 1 mois
- **Type de livrable** — Code, Rapport, Présentation, Quiz
- **Prérequis** — Modules précédents déjà validés
- **Langue** — FR / EN

---

## 12. Le moteur IA — fonctionnement

```
INPUT de l'apprenant
├── Métier cible
├── Niveau d'entrée (issu du test)
├── Disponibilité (heures/semaine)
└── Langue (FR/EN)

        ↓ MOTEUR IA ↓

OUTPUT généré
├── Parcours structuré (modules + durées)
├── PDFs de cours (template Epitech)
├── Exercices pratiques
├── Critères de correction
├── Questions de review
└── Seuil GPA pour certification
```

### Contrôle qualité du contenu généré
```
Génération IA
     ↓
Template Epitech (structure fixe, qualité garantie)
     ↓
Paramètres métier (niveau, durée, livrable, langue)
     ↓
Review légère admin (validation avant publication)
     ↓
Feedback apprenant après chaque module
     ↓
Amélioration continue du contenu
```

---

## 13. Le profil public de l'apprenant

Chaque apprenant a une page publique (CV vivant) qui montre :
- Modules validés avec dates
- Livrables produits (projets, codes, documents)
- Score de sérieux
- Reviews passées
- GPA en temps réel
- Badges et levels débloqués

Consultable par les entreprises partenaires avant le stage.

---

## 14. La carte des métiers

```
TECH              BUSINESS           CRÉATIF
├── Dev Web        ├── Marketing       ├── Design UI/UX
├── Data Science   ├── RH              ├── Motion Design
├── Cybersec       ├── Comptabilité    ├── Rédaction
├── DevOps         ├── Vente           └── Photo/Vidéo
└── IA/ML          └── Management

SANTÉ             DROIT              ARTISANAT
├── Aide-soignant  ├── Paralegal       ├── ...
└── ...            └── ...
```

Chaque métier indique :
- Tendance (en croissance, stable, en déclin)
- Durée estimée du parcours
- Entreprises qui recrutent
- Salaire moyen à la sortie

---

## 15. Le modèle économique

| Modèle | Description |
|---|---|
| **Freemium** | Accès gratuit aux 2 premiers modules de tout parcours |
| **Abonnement mensuel** | Accès illimité à tous les parcours |
| **Par parcours** | Paiement unique pour un parcours complet |
| **B2B Entreprises** | Les entreprises paient pour former leurs équipes |
| **Commission stage** | Learning OS prend une commission sur le placement en stage |
| **CPF/OPCO** | Éligibilité aux financements de formation professionnelle |

---

## 16. Avantage concurrentiel

| | Udemy | Coursera | OpenClassrooms | **Learning OS** |
|---|---|---|---|---|
| Parcours personnalisé | ❌ | Partiel | Partiel | ✅ Généré par IA |
| Contenu auto-suffisant | ❌ | ❌ | ❌ | ✅ Template Epitech |
| Validation objective GPA | ❌ | ❌ | Partiel | ✅ |
| Nouveaux métiers en temps réel | ❌ | ❌ | ❌ | ✅ |
| Sans tuteur obligatoire | Partiel | ❌ | ❌ | ✅ |
| Communauté de promo | ❌ | ❌ | Partiel | ✅ |
| Stage intégré | ❌ | ❌ | Partiel | ✅ |

---

## 17. La Roadmap

### Phase 1 — Le moteur *(priorité immédiate)*
- Plateforme + Mode classique
- Template de PDF
- Système de progression modulaire bloquante
- GPA + Score de sérieux
- Certificat automatique
- Communauté de promo (forum, classement)

### Phase 2 — L'intelligence
- Génération IA des parcours et PDFs
- Moteur de correction automatique (Moulinette)
- IA Review des livrables

### Phase 3 — L'écosystème
- Partenariats entreprises
- Placement en stage
- Tableau de bord employeur
- Réseau des anciens certifiés

---

## 18. Rythme collectif de la promo

- Toute la promo démarre le même module le même jour
- Deadline collective : 22h42 du dernier jour du module
- Celui qui valide en avance travaille les exercices Défi
- Celui qui échoue a une fenêtre de rattrapage avant l'ouverture du suivant
- Si trop de retard → rejoindre la promo du mois suivant

---

## 19. Veille compétences — le moteur marché

Les parcours sont construits sur 3 horizons de compétences :

| Horizon | Description | Valeur |
|---|---|---|
| **Maintenant** | Compétences en forte demande aujourd'hui | Employabilité immédiate |
| **3-6 mois** | Compétences émergentes | Avantage concurrentiel |
| **1-2 ans** | Compétences futures | Positionnement long terme |

Sources analysées en continu : offres d'emploi, rapports WEF/McKinsey, Stack Overflow Survey, tendances GitHub, données salaires.

Chaque module répond à : *"Qu'est-ce que cet apprenant peut apporter dès le premier mois en entreprise ?"*

---

## 20. Langues supportées

- **Français** — langue principale
- **Anglais** — langue secondaire (parcours, PDFs, interface)
- L'apprenant choisit sa langue à l'inscription
- Les modules bilingues sont générés dans les deux langues

---

## 21. Test d'entrée — 4 parties (45 minutes)

| Partie | Durée | Ce qui est mesuré |
|---|---|---|
| Raisonnement logique | 15 min | Capacité d'apprentissage autonome |
| Résolution de problèmes | 15 min | Pensée structurée, décomposition |
| Attention & lecture | 10 min | Rigueur, concentration |
| Motivation & projet | 5 min | Sérieux, engagement réel |

**Seuils de positionnement :**
- Score < 40% → Refusé (ressources gratuites proposées)
- Score 40-60% → Débutant — Module 1
- Score 60-80% → Intermédiaire — mi-parcours
- Score > 80% → Avancé — Level 3

---

## 22. Architecture technique envisagée

**Stack recommandée :**
- **Next.js 14** — Full stack dans une seule app
- **PostgreSQL** — Base de données relationnelle
- **Prisma** — ORM moderne
- **TailwindCSS + shadcn/ui** — UI propre et rapide
- **NextAuth.js** — Authentification (apprenant / admin / reviewer)

**Architecture des entités clés :**
```
Domaine → Parcours → Level → Module → [Cours / PDF / Exercice / Examen]
Utilisateur → Inscription → Progression → GPA → Certificat
Promo → [Apprenants] → Forum → Événements
```

---

*Document vivant — à mettre à jour au fil des décisions de conception.*
