// Source unique du test d'entrée : questions localisées + réponses.
// GET /api/entry-test/questions renvoie q/opts SANS le champ `answer` ;
// le scoring utilise `answer` côté serveur (jamais exposé au client).
// -1 = toutes les réponses comptent juste (question déclarative).

export type EntryTestQuestion = {
  q: { fr: string; en: string }
  opts: { fr: string[]; en: string[] }
  answer: number
}

export const ENTRY_TEST_QUESTIONS: { id: string; questions: EntryTestQuestion[] }[] = [
  {
    "id": "logic",
    "questions": [
      {
        "q": {
          "fr": "Si tous les A sont B, et tous les B sont C, alors :",
          "en": "If all A are B, and all B are C, then:"
        },
        "opts": {
          "fr": [
            "Tous les A sont C",
            "Tous les C sont A",
            "Certains C sont A",
            "Aucune de ces réponses"
          ],
          "en": [
            "All A are C",
            "All C are A",
            "Some C are A",
            "None of these"
          ]
        },
        "answer": 0
      },
      {
        "q": {
          "fr": "Quelle est la suite logique ? 2, 4, 8, 16, ___",
          "en": "What is the logical sequence? 2, 4, 8, 16, ___"
        },
        "opts": {
          "fr": [
            "24",
            "32",
            "20",
            "18"
          ],
          "en": [
            "24",
            "32",
            "20",
            "18"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Si CHIEN = 38, et CHAT = 35, alors VACHE = ?",
          "en": "If DOG = 38, and CAT = 35, then COW = ?"
        },
        "opts": {
          "fr": [
            "46",
            "50",
            "48",
            "44"
          ],
          "en": [
            "46",
            "50",
            "48",
            "44"
          ]
        },
        "answer": 0
      },
      {
        "q": {
          "fr": "Un train part à 8h et met 2h30. Il arrive à :",
          "en": "A train leaves at 8am and takes 2h30. It arrives at:"
        },
        "opts": {
          "fr": [
            "10h",
            "10h15",
            "10h30",
            "11h"
          ],
          "en": [
            "10am",
            "10:15am",
            "10:30am",
            "11am"
          ]
        },
        "answer": 2
      },
      {
        "q": {
          "fr": "3 ouvriers font 3 pièces en 3 heures. Combien en font 6 ouvriers en 6 heures ?",
          "en": "3 workers make 3 parts in 3 hours. How many do 6 workers make in 6 hours?"
        },
        "opts": {
          "fr": [
            "6",
            "9",
            "12",
            "18"
          ],
          "en": [
            "6",
            "9",
            "12",
            "18"
          ]
        },
        "answer": 2
      }
    ]
  },
  {
    "id": "problem",
    "questions": [
      {
        "q": {
          "fr": "Tu as un projet urgent et un client mécontent. Que fais-tu en premier ?",
          "en": "You have an urgent project and an unhappy client. What do you do first?"
        },
        "opts": {
          "fr": [
            "Finir le projet, le client peut attendre",
            "Contacter le client pour expliquer la situation",
            "Ignorer le client, ce n'est pas urgent",
            "Abandonner le projet"
          ],
          "en": [
            "Finish the project, the client can wait",
            "Contact the client to explain the situation",
            "Ignore the client, it's not urgent",
            "Abandon the project"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Tu dois apprendre un concept complexe en 24h. Quelle stratégie ?",
          "en": "You need to learn a complex concept in 24h. Which strategy?"
        },
        "opts": {
          "fr": [
            "Lire toute la documentation d'un coup",
            "Découper en petites parties et pratiquer chacune",
            "Regarder des vidéos en accéléré",
            "Demander à quelqu'un de tout expliquer"
          ],
          "en": [
            "Read all documentation at once",
            "Break it into small parts and practice each",
            "Watch videos on fast-forward",
            "Ask someone to explain everything"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Quelle est la meilleure façon de déboguer un programme ?",
          "en": "What is the best way to debug a program?"
        },
        "opts": {
          "fr": [
            "Tout réécrire depuis le début",
            "Tester aléatoirement jusqu'à trouver",
            "Isoler chaque partie et tester méthodiquement",
            "Chercher la solution sur internet directement"
          ],
          "en": [
            "Rewrite everything from scratch",
            "Test randomly until it works",
            "Isolate each part and test methodically",
            "Search the internet for the solution directly"
          ]
        },
        "answer": 2
      },
      {
        "q": {
          "fr": "Face à un problème inconnu, tu dois :",
          "en": "When facing an unknown problem, you should:"
        },
        "opts": {
          "fr": [
            "Paniquer et demander de l'aide immédiatement",
            "Décomposer le problème en sous-problèmes",
            "Abandonner et passer à autre chose",
            "Faire semblant de comprendre"
          ],
          "en": [
            "Panic and ask for help immediately",
            "Break the problem into sub-problems",
            "Give up and move on",
            "Pretend to understand"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Quel est le meilleur outil de gestion du temps ?",
          "en": "What is the best time management tool?"
        },
        "opts": {
          "fr": [
            "Mémoriser toutes les tâches",
            "Travailler sans pause",
            "Prioriser par urgence et importance",
            "Toujours commencer par les tâches faciles"
          ],
          "en": [
            "Memorize every task",
            "Work without breaks",
            "Prioritize by urgency and importance",
            "Always start with easy tasks"
          ]
        },
        "answer": 2
      }
    ]
  },
  {
    "id": "attention",
    "questions": [
      {
        "q": {
          "fr": "Combien de fois la lettre 'e' apparaît dans 'développement' ?",
          "en": "How many times does the letter 'e' appear in 'développement' ?"
        },
        "opts": {
          "fr": [
            "3",
            "4",
            "5",
            "2"
          ],
          "en": [
            "3",
            "4",
            "5",
            "2"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Trouve l'erreur : 'Le programme sest terminer sans erreuur'",
          "en": "Find the errors: 'Le programme sest terminer sans erreuur'"
        },
        "opts": {
          "fr": [
            "sest (manque apostrophe) + terminer (mauvaise forme) + erreuur (double u)",
            "Seulement 'sest'",
            "Seulement 'erreuur'",
            "Il n'y a pas d'erreur"
          ],
          "en": [
            "sest (missing apostrophe) + terminer (wrong form) + erreuur (double u)",
            "Only 'sest'",
            "Only 'erreuur'",
            "No error"
          ]
        },
        "answer": 0
      },
      {
        "q": {
          "fr": "Quelle différence entre ces deux codes : if(x=1) et if(x==1) ?",
          "en": "What is the difference between these two codes: if(x=1) and if(x==1)?"
        },
        "opts": {
          "fr": [
            "Aucune différence",
            "Le premier assigne x, le second compare x",
            "Le premier compare x, le second assigne x",
            "Les deux sont incorrects"
          ],
          "en": [
            "No difference",
            "The first assigns x, the second compares x",
            "The first compares x, the second assigns x",
            "Both are wrong"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Dans la liste [1, 2, 3, 4, 5], quel est le 3ème élément ?",
          "en": "In the list [1, 2, 3, 4, 5], what is the 3rd element?"
        },
        "opts": {
          "fr": [
            "2",
            "3",
            "4",
            "1"
          ],
          "en": [
            "2",
            "3",
            "4",
            "1"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Repère la différence : 'apprentissage' vs 'aprentissage'",
          "en": "Spot the difference: 'apprentissage' vs 'aprentissage'"
        },
        "opts": {
          "fr": [
            "Aucune différence",
            "Il manque un 'p' dans le second",
            "Il manque un 's' dans le second",
            "Il manque un 't' dans le second"
          ],
          "en": [
            "No difference",
            "A 'p' is missing in the second",
            "An 's' is missing in the second",
            "A 't' is missing in the second"
          ]
        },
        "answer": 1
      }
    ]
  },
  {
    "id": "motivation",
    "questions": [
      {
        "q": {
          "fr": "Pourquoi souhaites-tu te reconvertir ?",
          "en": "Why do you want to retrain?"
        },
        "opts": {
          "fr": [
            "Uniquement pour gagner plus d'argent",
            "Pour trouver un métier plus épanouissant et durable",
            "Parce que mon employeur me l'impose",
            "Par curiosité passagère"
          ],
          "en": [
            "Only to earn more money",
            "To find a more fulfilling and sustainable job",
            "Because my employer requires it",
            "Out of passing curiosity"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Combien d'heures par semaine es-tu prêt à consacrer à ta formation ?",
          "en": "How many hours per week are you willing to dedicate to your training?"
        },
        "opts": {
          "fr": [
            "Moins de 5h",
            "5 à 10h",
            "10 à 20h",
            "Plus de 20h"
          ],
          "en": [
            "Less than 5h",
            "5 to 10h",
            "10 to 20h",
            "More than 20h"
          ]
        },
        "answer": -1
      },
      {
        "q": {
          "fr": "Face à un module difficile, tu vas :",
          "en": "When facing a difficult module, you will:"
        },
        "opts": {
          "fr": [
            "Abandonner et chercher quelque chose de plus simple",
            "Persévérer, revoir les bases et demander de l'aide",
            "Faire semblant de l'avoir compris",
            "Attendre que quelqu'un le fasse pour toi"
          ],
          "en": [
            "Give up and look for something easier",
            "Persevere, review the basics and ask for help",
            "Pretend you understood",
            "Wait for someone to do it for you"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Quelle affirmation te correspond le mieux ?",
          "en": "Which statement fits you best?"
        },
        "opts": {
          "fr": [
            "Je veux des résultats rapides sans effort",
            "Je suis prêt à travailler dur sur plusieurs mois",
            "Je n'aime pas les défis",
            "Je préfère qu'on me dise exactement quoi faire"
          ],
          "en": [
            "I want quick results without effort",
            "I am ready to work hard for several months",
            "I don't like challenges",
            "I prefer being told exactly what to do"
          ]
        },
        "answer": 1
      },
      {
        "q": {
          "fr": "Comment gères-tu les critiques sur ton travail ?",
          "en": "How do you handle criticism on your work?"
        },
        "opts": {
          "fr": [
            "Je les prends mal et me décourage",
            "Je les ignore complètement",
            "Je les analyse pour m'améliorer",
            "Je me justifie systématiquement"
          ],
          "en": [
            "I take it badly and get discouraged",
            "I ignore it completely",
            "I analyze it to improve",
            "I always justify myself"
          ]
        },
        "answer": 2
      }
    ]
  }
]

export const ENTRY_TEST_SECTIONS = ENTRY_TEST_QUESTIONS.map((s) => ({
  id: s.id,
  answers: s.questions.map((q) => q.answer),
}))
