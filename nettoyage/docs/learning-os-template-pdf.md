# Learning OS — Template PDF de Module

> Structure officielle d'un sujet Learning OS
> Inspirée de l'architecture pédagogique Epitech / Coding Academy

---

## Structure du template (vue macro)

```
┌──────────────────────────────────────────────┐
│  BLOC 1 — HEADER                             │
│  BLOC 2 — INTRODUCTION & CONTEXTE            │
│  BLOC 3 — OBJECTIFS DE COMPÉTENCES           │
│  BLOC 4 — PRÉREQUIS                          │
│  BLOC 5 — PARTIE THÉORIQUE                   │
│  BLOC 6 — EXERCICES PRATIQUES                │
│  BLOC 7 — CONTRÔLE / EXAMEN                  │
│  BLOC 8 — COMPÉTENCES VALIDÉES               │
│  BLOC 9 — RESSOURCES COMPLÉMENTAIRES         │
└──────────────────────────────────────────────┘
```

---

## Paramètres d'entrée du template (variables IA)

| Paramètre | Valeurs possibles | Rôle |
|---|---|---|
| `domain` | Tech, Marketing, Design, Finance, RH… | Conditionne le vocabulaire et les exemples |
| `track` | Nom du parcours (ex: "Développeur Web") | Titre du parcours global |
| `module_code` | Ex: LOS-WEB-101 | Identifiant unique du module |
| `module_title` | Ex: "Introduction à HTML" | Titre du module |
| `level` | Débutant / Intermédiaire / Avancé | Conditionne la profondeur et le ton |
| `duration` | 1 jour / 3 jours / 1 semaine | Calibre la quantité de contenu |
| `deliverable_type` | Code / Rapport / Présentation / Quiz / Projet | Type de livrable attendu |
| `prerequisites` | Liste des modules précédents validés | Définit ce qu'on peut supposer acquis |
| `language` | FR / EN | Langue de génération |
| `gpa_weight` | 1 à 5 | Poids du module dans le GPA global |

---

## Le template détaillé — bloc par bloc

---

### BLOC 1 — HEADER

```
╔══════════════════════════════════════════════════════╗
║  LEARNING OS                                         ║
║  ─────────────────────────────────────────────────  ║
║  MODULE  : {{module_code}} — {{module_title}}        ║
║  PARCOURS: {{track}}                                 ║
║  NIVEAU  : {{level}}                                 ║
║  DURÉE   : {{duration}}                              ║
║  LIVRABLE: {{deliverable_type}}                      ║
║  POIDS   : {{gpa_weight}} points GPA                 ║
╚══════════════════════════════════════════════════════╝
```

**Règles :**
- Le code module suit le format : `LOS-[DOMAINE]-[LEVEL][NUMÉRO]`
  - Ex: `LOS-WEB-101` (Web, Level 1, Module 01)
  - Ex: `LOS-MKT-203` (Marketing, Level 2, Module 03)
- La durée est toujours affichée en jours ouvrés
- Le poids GPA va de 1 (module court/simple) à 5 (module critique/long)

---

### BLOC 2 — INTRODUCTION & CONTEXTE

**Objectif de ce bloc :** Donner envie. L'apprenant doit comprendre **pourquoi** ce module existe avant de commencer.

**Structure :**
```
2.1 — Le problème réel
      "Dans le monde professionnel, vous allez souvent rencontrer..."
      (1 situation concrète du métier visé)

2.2 — Ce que ce module apporte
      "À la fin de ce module, vous serez capable de résoudre
      ce problème par vous-même."

2.3 — Le contexte dans le parcours
      "Ce module s'inscrit dans le Level {{level_number}} de votre
      parcours {{track}}. Il pose les bases de {{next_module}}."
```

**Règles de rédaction IA :**
- Ton direct, pas académique
- Exemple concret ancré dans le domaine `{{domain}}`
- Maximum 1 page (environ 300 mots)
- Pas de jargon non expliqué

---

### BLOC 3 — OBJECTIFS DE COMPÉTENCES

**Objectif de ce bloc :** L'apprenant sait exactement ce qu'il sera capable de faire à la fin. Pas de flou.

**Format :**
```
À la fin de ce module, vous serez capable de :

✓ [Verbe d'action] + [objet précis] + [contexte/condition]
✓ [Verbe d'action] + [objet précis] + [contexte/condition]
✓ [Verbe d'action] + [objet précis] + [contexte/condition]
...
```

**Exemples de verbes d'action acceptés :**
- Créer, Configurer, Analyser, Déployer, Rédiger, Concevoir
- Utiliser, Corriger, Identifier, Structurer, Optimiser

**Exemples concrets :**
```
✓ Créer une page HTML complète avec structure sémantique correcte
✓ Utiliser les balises de base (h1-h6, p, a, img, div, span)
✓ Valider son code avec le validateur W3C sans erreur
```

**Règles :**
- Entre 3 et 7 objectifs par module
- Chaque objectif est **mesurable** — on peut vérifier si c'est atteint ou non
- Les objectifs sont repris mot pour mot dans le BLOC 8 (Compétences validées)

---

### BLOC 4 — PRÉREQUIS

**Objectif de ce bloc :** Éviter qu'un apprenant se lance sans les bases nécessaires.

**Format :**
```
Avant de commencer ce module, vous devez avoir validé :

MODULE PRÉCÉDENT            CODE        STATUT
─────────────────────────────────────────────
{{prerequisite_1}}          LOS-XXX-X   ✓ Validé automatiquement
{{prerequisite_2}}          LOS-XXX-X   ✓ Validé automatiquement

Connaissances supposées acquises :
- {{knowledge_1}}
- {{knowledge_2}}
```

**Règles :**
- Si prérequis non validés → accès au module bloqué automatiquement
- "Connaissances supposées" = ce que l'apprenant est censé savoir sans avoir fait le parcours (ex: savoir utiliser un ordinateur, savoir lire en français)
- Si aucun prérequis → indiquer explicitement "Aucun prérequis — module accessible à tous"

---

### BLOC 5 — PARTIE THÉORIQUE

**Objectif de ce bloc :** Donner la théorie nécessaire et suffisante pour réussir les exercices. Pas plus, pas moins.

**Structure interne :**
```
5.1 — Concept A
      Définition simple (1-2 phrases)
      Pourquoi c'est important dans {{domain}}
      Exemple concret illustré

5.2 — Concept B
      ...

5.3 — Concept C
      ...

⚠️  POINT D'ATTENTION
      Ce qui piège le plus souvent les débutants sur ce sujet.
      Comment l'éviter.
```

**Règles de rédaction IA :**
- Progression du simple au complexe (jamais l'inverse)
- Chaque concept = 1 exemple minimum ancré dans `{{domain}}`
- Les exemples de code (si tech) sont toujours complets et fonctionnels
- Maximum 1 point d'attention par module (ce qui piège vraiment)
- Pas de référence externe obligatoire pour comprendre — le PDF est auto-suffisant
- Longueur : calibrée selon `{{duration}}`
  - 1 jour → 1 à 2 concepts
  - 3 jours → 3 à 4 concepts
  - 1 semaine → 5 à 7 concepts

---

### BLOC 6 — EXERCICES PRATIQUES

**Objectif de ce bloc :** Faire produire l'apprenant. C'est ici qu'il gagne vraiment la compétence.

**Structure :**
```
EXERCICE 1 — [Titre] (Niveau : Découverte)
─────────────────────────────────────────
Contexte :
  "Vous travaillez pour une entreprise de {{domain_example}}.
   On vous demande de..."

Tâche :
  Instruction claire et précise de ce qui est attendu.

Critères de réussite :
  □ Critère 1 (vérifiable par l'IA ou l'apprenant lui-même)
  □ Critère 2
  □ Critère 3

Rendu attendu :
  {{deliverable_type}} — format, nom de fichier, lieu de dépôt


EXERCICE 2 — [Titre] (Niveau : Application)
─────────────────────────────────────────
...


EXERCICE 3 — [Titre] (Niveau : Défi)
─────────────────────────────────────────
...
```

**Les 3 niveaux d'exercices (obligatoires) :**

| Niveau | Description | Apprenant visé |
|---|---|---|
| **Découverte** | Reproduction guidée d'un exemple | Tous les niveaux |
| **Application** | Adaptation à un nouveau contexte | Valide la compréhension |
| **Défi** | Problème ouvert, moins guidé | Discrimine les excellents |

**Règles :**
- Les contextes d'exercices sont toujours ancrés dans `{{domain}}` (pas d'exercices abstraits)
- Les critères de réussite sont les critères exacts utilisés par la Moulinette IA
- L'exercice "Défi" ne bloque pas la validation si les deux premiers sont réussis
- Chaque exercice précise le rendu attendu : fichier, format, dépôt GitHub ou upload

---

### BLOC 7 — CONTRÔLE / EXAMEN

**Objectif de ce bloc :** Valider que l'apprenant a compris, pas juste exécuté.

**Format selon `{{deliverable_type}}` :**

#### Type CODE
```
EXAMEN TECHNIQUE — {{module_code}}
───────────────────────────────────
Deadline : 22h42 (heure locale)
Dépôt    : GitHub — branche "exam/{{module_code}}"

SUJET :
  "Vous devez créer {{description_précise}}.
   Les contraintes sont :
   - Contrainte 1
   - Contrainte 2
   - Contrainte 3"

BARÈME DE CORRECTION AUTOMATIQUE :
  Script 1 — [Ce qui est testé]              /5 pts
  Script 2 — [Ce qui est testé]              /5 pts
  Script 3 — [Ce qui est testé]              /5 pts
  Script 4 — [Ce qui est testé]              /5 pts
  ─────────────────────────────────────────────────
  TOTAL                                      /20 pts

  Seuil de validation : 12/20 minimum

NOTE : Si le Script 1 est KO, les scripts suivants
ne sont pas évalués. Corrigez dans l'ordre.
```

#### Type RAPPORT / PRÉSENTATION
```
EXAMEN — {{module_code}}
───────────────────────────────────
Deadline : 22h42 (heure locale)
Format   : PDF, max {{pages}} pages

SUJET :
  "Rédigez un {{type_document}} sur {{sujet}}.
   Il doit couvrir :
   - Point 1
   - Point 2
   - Point 3"

BARÈME :
  Structure et clarté                        /5 pts
  Maîtrise du contenu                        /8 pts
  Exemples et cas concrets                   /4 pts
  Originalité / Analyse personnelle          /3 pts
  ─────────────────────────────────────────────────
  TOTAL                                      /20 pts
```

#### Type QUIZ
```
QUIZ — {{module_code}}
───────────────────────────────────
Durée    : {{duration_quiz}} minutes
Questions: {{nb_questions}} questions

  [Questions générées dynamiquement par l'IA à chaque tentative]
  [Pas deux fois le même quiz — anti-mémorisation]

Score de validation : {{passing_score}}%
Tentatives maximum  : 3
```

---

### BLOC 8 — COMPÉTENCES VALIDÉES

**Objectif de ce bloc :** Clôturer le module en rappelant ce qui a été acquis. Valoriser le travail accompli.

**Format :**
```
╔══════════════════════════════════════════════════════╗
║  COMPÉTENCES ACQUISES — {{module_code}}              ║
║                                                      ║
║  En validant ce module, vous avez prouvé que vous    ║
║  êtes capable de :                                   ║
║                                                      ║
║  ✓ [Objectif 1 — repris du BLOC 3]                  ║
║  ✓ [Objectif 2 — repris du BLOC 3]                  ║
║  ✓ [Objectif 3 — repris du BLOC 3]                  ║
║                                                      ║
║  Ces compétences sont désormais visibles sur         ║
║  votre profil public Learning OS.                    ║
║                                                      ║
║  GPA mis à jour : +{{gpa_weight}} points             ║
║  Prochain module : {{next_module_title}}              ║
╚══════════════════════════════════════════════════════╝
```

---

### BLOC 9 — RESSOURCES COMPLÉMENTAIRES

**Objectif de ce bloc :** Aller plus loin si l'apprenant le souhaite. Jamais obligatoire pour valider.

**Format :**
```
Pour aller plus loin (optionnel) :

📖 Documentation officielle : {{doc_link}}
📚 Lecture recommandée      : {{book_title}}
🎥 Vidéo de référence       : {{video_link}}
🛠️  Outil utile              : {{tool_name}} — {{tool_description}}

⚠️  Ces ressources sont complémentaires.
    Le PDF est suffisant pour réussir le module.
```

---

## Exemple concret — Module généré pour le parcours "Développeur Web"

---

```
╔══════════════════════════════════════════════════════╗
║  LEARNING OS                                         ║
║  ─────────────────────────────────────────────────  ║
║  MODULE  : LOS-WEB-101 — Introduction à HTML         ║
║  PARCOURS: Développeur Web Full Stack                ║
║  NIVEAU  : Débutant                                  ║
║  DURÉE   : 3 jours                                   ║
║  LIVRABLE: Code (fichiers HTML)                      ║
║  POIDS   : 2 points GPA                              ║
╚══════════════════════════════════════════════════════╝
```

### Introduction & Contexte

Imaginez : un client vous contacte. Il veut une page web pour présenter son restaurant. Il n'a rien — pas de site, pas de contenu en ligne. Vous, vous avez un ordinateur et ce module.

HTML est le langage qui structure tout ce qu'on voit sur internet. Sans HTML, pas de page web. C'est la fondation sur laquelle tout le reste s'appuie — le CSS pour le style, le JavaScript pour l'interactivité.

Ce module pose cette fondation. À la fin, vous serez capable de créer cette page pour le restaurant — et pour n'importe quel client.

### Objectifs de compétences

```
À la fin de ce module, vous serez capable de :

✓ Créer un fichier HTML valide avec la structure DOCTYPE complète
✓ Utiliser les balises sémantiques essentielles (h1-h6, p, a, img, ul, li, div)
✓ Créer des liens entre plusieurs pages HTML
✓ Intégrer des images locales et distantes
✓ Valider son code HTML sans erreur sur le validateur W3C
```

### Prérequis

```
Aucun prérequis — module accessible à tous.

Connaissances supposées acquises :
- Savoir créer et nommer un fichier sur son ordinateur
- Savoir ouvrir un fichier dans un navigateur web
- Avoir installé un éditeur de code (voir module LOS-ENV-001)
```

### Partie Théorique

**5.1 — Qu'est-ce que le HTML ?**

HTML signifie *HyperText Markup Language*. Ce n'est pas un langage de programmation — c'est un langage de **structure**. Il dit au navigateur : "Voici un titre", "Voici un paragraphe", "Voici une image".

Exemple pour un site de restaurant :
```html
<h1>Restaurant Le Soleil</h1>
<p>Cuisine méditerranéenne depuis 1998.</p>
```

**5.2 — La structure obligatoire d'une page HTML**

Chaque page HTML valide a cette structure minimale :
```html
<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="UTF-8">
    <title>Titre de la page</title>
  </head>
  <body>
    <!-- Le contenu visible va ici -->
  </body>
</html>
```

Sans cette structure → votre page peut s'afficher, mais elle n'est pas valide.

**5.3 — Les balises essentielles**

| Balise | Rôle | Exemple |
|---|---|---|
| `<h1>` à `<h6>` | Titres (h1 = plus important) | `<h1>Menu</h1>` |
| `<p>` | Paragraphe de texte | `<p>Ouvert le midi.</p>` |
| `<a>` | Lien hypertexte | `<a href="menu.html">Voir le menu</a>` |
| `<img>` | Image | `<img src="photo.jpg" alt="Salle du restaurant">` |
| `<ul>` + `<li>` | Liste | Menu du jour en liste |
| `<div>` | Conteneur générique | Grouper des éléments |

**⚠️ POINT D'ATTENTION**
L'attribut `alt` sur les images n'est pas optionnel. Il décrit l'image pour les personnes malvoyantes et pour les moteurs de recherche. Un `alt` vide ou absent = faute dans votre code.

### Exercices Pratiques

**EXERCICE 1 — Ma première page (Niveau : Découverte)**

Contexte : Vous créez la page d'accueil du restaurant "Le Soleil".

Tâche : Créez un fichier `index.html` qui contient :
- Le nom du restaurant en titre principal
- Une courte description (2-3 phrases)
- L'adresse et les horaires en liste
- Une image (vous pouvez utiliser une image locale ou une URL)

Critères de réussite :
```
□ Structure DOCTYPE complète et valide
□ Balise <h1> présente avec le nom du restaurant
□ Au moins un <p> avec du contenu
□ Une <ul> avec au moins 3 <li>
□ Une <img> avec un attribut alt non vide
□ Aucune erreur sur le validateur W3C
```

Rendu attendu : Fichier `index.html` — dépôt GitHub branche `ex1/LOS-WEB-101`

---

**EXERCICE 2 — Site multi-pages (Niveau : Application)**

Contexte : Le restaurant veut maintenant 3 pages : Accueil, Menu, Contact.

Tâche : Créez les 3 pages HTML avec navigation entre elles (liens fonctionnels).

Critères de réussite :
```
□ 3 fichiers HTML : index.html, menu.html, contact.html
□ Chaque page contient une navigation avec liens vers les 2 autres
□ La page menu.html liste au moins 5 plats avec prix
□ La page contact.html contient adresse, téléphone, email
□ Tous les liens fonctionnent (pas de page 404)
□ Validation W3C sans erreur sur les 3 pages
```

Rendu attendu : Dossier complet — dépôt GitHub branche `ex2/LOS-WEB-101`

---

**EXERCICE 3 — Portfolio personnel (Niveau : Défi)**

Contexte : Vous devez créer votre propre page de présentation professionnelle.

Tâche : Concevez une page HTML de présentation personnelle qui convaincrait un recruteur de vous contacter.

Contraintes :
- Uniquement HTML (pas de CSS, pas de JS pour cet exercice)
- Structure sémantique irréprochable
- Contenu réel (votre vraie présentation)

Critères de réussite :
```
□ Structure sémantique logique (h1, h2, sections cohérentes)
□ Section compétences, expériences, contact
□ Au moins une image (photo ou avatar)
□ Validation W3C parfaite
□ Lisible et compréhensible sans CSS
```

Rendu attendu : Fichier `portfolio.html` — dépôt GitHub branche `ex3/LOS-WEB-101`

### Contrôle / Examen

```
EXAMEN TECHNIQUE — LOS-WEB-101
───────────────────────────────────────────────────
Deadline : 22h42 (heure locale)
Dépôt    : GitHub — branche "exam/LOS-WEB-101"

SUJET :
  "Créez le site HTML d'une agence immobilière fictive.
   Le site doit contenir 3 pages (Accueil, Biens, Contact)
   avec navigation fonctionnelle, au moins 4 biens listés
   avec image et description, et un formulaire de contact
   en HTML natif."

BARÈME DE CORRECTION AUTOMATIQUE :
  Script 1 — Structure DOCTYPE valide (3 fichiers)       /5 pts
  Script 2 — Navigation fonctionnelle entre les 3 pages  /5 pts
  Script 3 — Contenu conforme (biens, images, alt)       /5 pts
  Script 4 — Validation W3C sans erreur (3 pages)        /5 pts
  ────────────────────────────────────────────────────────────
  TOTAL                                                  /20 pts

  Seuil de validation : 12/20 minimum

NOTE : Si le Script 1 est KO (structure invalide),
les scripts suivants ne sont pas évalués.
```

### Compétences Validées

```
╔══════════════════════════════════════════════════════╗
║  COMPÉTENCES ACQUISES — LOS-WEB-101                  ║
║                                                      ║
║  En validant ce module, vous avez prouvé que vous    ║
║  êtes capable de :                                   ║
║                                                      ║
║  ✓ Créer un fichier HTML valide (DOCTYPE complet)    ║
║  ✓ Utiliser les balises sémantiques essentielles     ║
║  ✓ Créer des liens entre plusieurs pages HTML        ║
║  ✓ Intégrer des images avec attribut alt             ║
║  ✓ Valider son code sans erreur sur W3C              ║
║                                                      ║
║  Ces compétences sont visibles sur votre profil.     ║
║                                                      ║
║  GPA mis à jour : +2 points                          ║
║  Prochain module : LOS-WEB-102 — CSS Fondamentaux    ║
╚══════════════════════════════════════════════════════╝
```

### Ressources Complémentaires

```
Pour aller plus loin (optionnel) :

📖 Documentation officielle : developer.mozilla.org/fr/docs/Web/HTML
📚 Lecture recommandée      : "HTML & CSS" — Jon Duckett
🛠️  Outil utile              : validator.w3.org — Validateur W3C officiel
🛠️  Outil utile              : VSCode + extension Live Server

⚠️  Ces ressources sont complémentaires.
    Le PDF est suffisant pour réussir le module.
```

---

## Règles globales de génération IA

1. **Le PDF est auto-suffisant** — l'apprenant ne doit jamais avoir besoin d'une ressource externe pour comprendre et réussir
2. **Ton direct et professionnel** — pas académique, pas infantilisant
3. **Exemples toujours ancrés dans le domaine** — pas d'exemples génériques
4. **Les critères de réussite sont les critères de la Moulinette** — ce que le PDF dit = ce que le système vérifie
5. **Progression du simple au complexe** — dans la théorie ET dans les exercices
6. **Pas de superflu** — chaque mot a une raison d'être
7. **L'exercice Défi ne bloque jamais** — valider les niveaux 1 et 2 suffit pour avancer

---

*Template vivant — à affiner selon les retours des premières promos.*
