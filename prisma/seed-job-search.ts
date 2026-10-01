// Seed du parcours "Réussir sa recherche d'emploi avec l'IA".
// Contenu original Learning OS — inspiré de la pédagogie job-search (skills
// transférables, statement, STAR, tracker, networking) sans reprendre de texte.
// Usage : npx tsx prisma/seed-job-search.ts
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

type Prompt = { title: string; prompt: string }
type Section = { heading?: string; body?: string; bullets?: string[] }
type ModuleDef = {
  code: string
  title: string
  desc: string
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
  order: number
  days: number
  weight: number
  deliverable: "REPORT" | "PRESENTATION" | "PROJECT"
  lesson: Section[]
  prompts: Prompt[]
  exercises: { title: string; desc: string; difficulty: number; defi?: boolean }[]
  skills: string[]
}

async function main() {
  console.log("🌱 Seeding parcours Job Search IA…")

  const career = await db.domain.upsert({
    where: { slug: "carriere-emploi" },
    update: {},
    create: {
      name: "Carrière & Emploi",
      slug: "carriere-emploi",
      description: "Recherche d'emploi, personal branding, entretiens, reconversion",
      sector: "OTHER",
      trend: "STABLE",
    },
  })

  const track = await db.track.upsert({
    where: { slug: "recherche-emploi-ia" },
    update: {},
    create: {
      domainId: career.id,
      name: "Réussir sa recherche d'emploi avec l'IA",
      slug: "recherche-emploi-ia",
      description:
        "Construis une candidature complète et percutante : compétences transférables, positionnement, CV et lettre optimisés, présence en ligne, candidatures trackées, entretiens préparés avec la méthode STAR.",
      targetJob: "Candidat·e prêt·e à décrocher un poste",
      estimatedMonths: 2,
      trackType: "UPSKILLING",
      mode: "AI_GENERATED",
      isPublished: false, // review admin avant publication
    },
  })

  const levelDefs = [
    { name: "Fondations", order: 1, description: "Comprendre et articuler ta valeur" },
    { name: "Personal branding", order: 2, description: "CV, lettre et présence en ligne" },
    { name: "Exécution", order: 3, description: "Candidatures organisées et réseau" },
    { name: "Entretiens & closing", order: 4, description: "Convaincre en entretien et négocier" },
  ]

  const levels: Record<number, string> = {}
  for (const l of levelDefs) {
    const level = await db.level.upsert({
      where: { trackId_order: { trackId: track.id, order: l.order } },
      update: {},
      create: { trackId: track.id, name: l.name, order: l.order, description: l.description },
    })
    levels[l.order] = level.id
  }

  const modules: (ModuleDef & { levelOrder: number })[] = [
    // ── Niveau 1 : Fondations ────────────────────────────────────────────────
    {
      levelOrder: 1,
      code: "JOB-01",
      title: "Cartographier tes compétences transférables",
      desc: "Identifie les compétences développées dans toutes tes expériences — pas seulement professionnelles — et relie-les aux exigences des postes visés.",
      level: "BEGINNER",
      order: 1,
      days: 2,
      weight: 1,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Pourquoi tes compétences transférables comptent",
          body: "De plus en plus d'employeurs recrutent sur les compétences plutôt que sur les diplômes ou les intitulés de poste. Une compétence transférable est une capacité acquise dans un contexte — job, bénévolat, sport, vie associative — et réutilisable dans un autre.",
          bullets: [
            "Compétences techniques : programmation, analyse de données, outils métier",
            "Compétences transverses : communication, résolution de problèmes, gestion de l'ambiguïté, régulation émotionnelle, travail en équipe",
          ],
        },
        {
          heading: "La méthode en 3 étapes",
          body: "Identifier ses compétences transférables demande une approche structurée :",
          bullets: [
            "1. Réfléchis à TOUTES tes expériences — jobs, bénévolat, mentorat, projets perso, responsabilités familiales",
            "2. Pour chaque expérience, liste les compétences développées (ex: gérer un stand → vente, organisation, gestion du stress)",
            "3. Relie chaque compétence à un poste ou secteur cible",
          ],
        },
        {
          heading: "Utilise le Career Studio",
          body: "Le Career Studio de la plateforme automatise ce travail : saisis un rôle passé, sélectionne les tâches que tu réalisais, et l'outil extrait les compétences transférables avec leur justification.",
        },
      ],
      prompts: [
        {
          title: "Extraire mes compétences transférables",
          prompt:
            "Tu es un coach carrière. Voici les tâches que je réalisais dans mon rôle de [ROLE] : [LISTE DES TÂCHES]. Identifie les compétences transférables qu'elles démontrent et explique pour chacune en quoi elles sont valorisables pour un poste de [POSTE CIBLE].",
        },
        {
          title: "Relier expérience et poste visé",
          prompt:
            "Mon expérience : [DÉCRIRE UNE EXPÉRIENCE PRO OU PERSO]. Le poste que je vise : [POSTE]. Quelles compétences de mon expérience sont directement transférables ? Reformule-les avec le vocabulaire du secteur cible.",
        },
      ],
      exercises: [
        {
          title: "Inventaire des expériences",
          desc: "Liste au moins 5 expériences (pro, bénévolat, perso, formation) et pour chacune 2-3 tâches concrètes réalisées.",
          difficulty: 1,
        },
        {
          title: "Extraction via Career Studio",
          desc: "Utilise le Career Studio (/dashboard/career-studio) : entre un rôle, sélectionne tes tâches, génère tes skills. Note les 5 compétences les plus pertinentes.",
          difficulty: 1,
        },
        {
          title: "Défi — Matrice compétences ↔ poste",
          desc: "Pour un poste précis que tu vises, croise tes compétences avec les exigences de l'annonce : quelles compétences matchent, lesquelles manquent ?",
          difficulty: 2,
          defi: true,
        },
      ],
      skills: ["Identifier des compétences transférables", "Analyser une offre d'emploi", "Utiliser l'IA pour la cartographie de compétences"],
    },
    {
      levelOrder: 1,
      code: "JOB-02",
      title: "Rédiger ton career identity statement",
      desc: "Synthétise en 3-4 phrases qui tu es professionnellement : compétences clés, objectifs, ce qui te motive. Ta boussole pour toute la recherche.",
      level: "BEGINNER",
      order: 2,
      days: 2,
      weight: 1,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Qu'est-ce qu'un career identity statement ?",
          body: "C'est quelques phrases qui vont au-delà d'une liste de qualifications : elles donnent en un coup d'œil ce que tu apportes — compétences clés, centres d'intérêt, objectifs, et même tes passions.",
          bullets: [
            "Sois spécifique : exemples et compétences précises plutôt que généralités",
            "Reste focalisé : mets en avant l'essentiel plutôt que de vouloir tout couvrir",
            "Ton positif et authentique, jamais arrogant ni négatif",
            "Clair et concis : une déclaration courte a plus d'impact",
          ],
        },
        {
          heading: "Où l'utiliser",
          body: "Ton statement sert de base à ton pitch réseau, à l'intro de tes lettres de motivation, à ta bio LinkedIn et à ta réponse au « parlez-moi de vous » en entretien.",
        },
      ],
      prompts: [
        {
          title: "Générer mon statement",
          prompt:
            "Tu es un coach carrière. Voici mon profil : compétences [LISTE], expériences [LISTE], formation [LISTE], centres d'intérêt [LISTE]. Rédige un career identity statement de 3-4 phrases à la première personne, spécifique et authentique.",
        },
        {
          title: "Affiner mon statement",
          prompt:
            "Voici mon career identity statement : [STATEMENT]. Rends-le plus percutant : supprime les clichés, ajoute de la spécificité, garde 3-4 phrases maximum.",
        },
      ],
      exercises: [
        {
          title: "Statement via Career Studio",
          desc: "Complète le pipeline du Career Studio jusqu'à l'étape statement, régénère jusqu'à obtenir une version qui te ressemble, puis sauvegarde-la dans ton portfolio.",
          difficulty: 1,
        },
        {
          title: "Variante réseau",
          desc: "Adapte ton statement en version orale de 20 secondes — celle que tu utiliseras en networking ou en début d'entretien.",
          difficulty: 2,
        },
      ],
      skills: ["Synthétiser son positionnement", "Personal branding", "Rédaction concise à impact"],
    },
    {
      levelOrder: 1,
      code: "JOB-03",
      title: "Explorer tes pistes de carrière",
      desc: "À partir de tes compétences, identifie les rôles réalistes, évalue l'écart de compétences pour chacun et priorise tes cibles.",
      level: "BEGINNER",
      order: 3,
      days: 2,
      weight: 1,
      deliverable: "PROJECT",
      lesson: [
        {
          heading: "Des compétences aux rôles",
          body: "Chaque piste de carrière s'évalue sur deux axes : quelles compétences tu possèdes déjà (skillsOverlap) et lesquelles il te manque (gapSkills). Le Career Studio génère ces pistes automatiquement à partir de tes skills.",
        },
        {
          heading: "Prioriser intelligemment",
          body: "Toutes les pistes ne se valent pas : privilégie celles où ton overlap est fort ET où les gaps sont comblables par la formation. Les gaps identifiés te pointent directement vers les parcours du catalogue à suivre ensuite.",
        },
      ],
      prompts: [
        {
          title: "Générer des pistes de carrière",
          prompt:
            "Tu es conseiller en orientation. Mes compétences transférables : [LISTE]. Mes intérêts : [LISTE]. Propose 5-8 pistes de carrière réalistes avec pour chacune : pourquoi ça matche, mes skills qui s'appliquent, et les skills à acquérir.",
        },
      ],
      exercises: [
        {
          title: "Pistes via Career Studio",
          desc: "Génère tes pistes dans le Career Studio, puis sauvegarde-les dans ton portfolio (artifact Job Plan).",
          difficulty: 1,
        },
        {
          title: "Choix priorisé",
          desc: "Choisis tes 2 pistes prioritaires et justifie : overlap, gaps comblables, alignement avec tes objectifs. Pour chaque gap critique, identifie un parcours du catalogue qui le comble.",
          difficulty: 2,
        },
      ],
      skills: ["Orientation et veille marché", "Analyse d'écart de compétences", "Priorisation stratégique"],
    },

    // ── Niveau 2 : Personal branding ─────────────────────────────────────────
    {
      levelOrder: 2,
      code: "JOB-04",
      title: "Construire ton job search plan",
      desc: "Un plan structuré rend la recherche efficace : objectifs, actions hebdomadaires, canaux, jalons. Sans plan, la recherche s'éparpille.",
      level: "INTERMEDIATE",
      order: 1,
      days: 3,
      weight: 1,
      deliverable: "PROJECT",
      lesson: [
        {
          heading: "Pourquoi un plan change tout",
          body: "Un job search plan est un document ou une checklist qui structure les étapes de ta recherche et la personnalise à ta situation : temps disponible, cible, canaux. Les candidats avec un plan obtiennent des résultats nettement plus rapides.",
          bullets: [
            "Commence par la réflexion : skills, statement, cibles (déjà fait au niveau 1 !)",
            "Définis un rythme réaliste : heures par semaine, quota de candidatures",
            "Inclus les canaux : job boards généralistes, niche, associations pro, sites d'entreprises",
          ],
        },
        {
          heading: "Génère ton plan avec l'IA",
          body: "Un bon prompt inclut : le poste visé, ton statement, ton temps disponible hebdomadaire, et le format souhaité (checklist, tableau). Itère ensuite par follow-ups pour creuser chaque étape.",
        },
      ],
      prompts: [
        {
          title: "Plan de recherche complet",
          prompt:
            "Tu es une ressource carrière. Établis un plan de recherche d'emploi pas-à-pas pour trouver un poste de [POSTE]. Je dispose de [X] heures par semaine. Référence — mon career identity statement : [STATEMENT]. Format : checklist hebdomadaire.",
        },
        {
          title: "Approfondir une étape",
          prompt:
            "Détaille l'étape [ÉTAPE] de mon plan de recherche d'emploi pour le poste de [POSTE] : actions concrètes, outils, pièges à éviter.",
        },
      ],
      exercises: [
        {
          title: "Plan hebdomadaire",
          desc: "Génère ton plan avec l'IA : rythme hebdo réaliste (aligné sur ton temps dispo), canaux de recherche, jalons. Sauvegarde-le dans ton portfolio.",
          difficulty: 1,
        },
        {
          title: "Canaux ciblés",
          desc: "Liste 5 canaux de recherche adaptés à ta cible : 2 job boards généralistes, 2 niche/sectoriels, 1 association ou réseau pro. Justifie chaque choix.",
          difficulty: 2,
        },
      ],
      skills: ["Planification de recherche", "Gestion du temps", "Sélection de canaux"],
    },
    {
      levelOrder: 2,
      code: "JOB-05",
      title: "Optimiser ton CV avec l'IA",
      desc: "Contenu, structure, personnalisation : les 3 leviers d'un CV qui survit aux 7 secondes de lecture d'un recruteur.",
      level: "INTERMEDIATE",
      order: 2,
      days: 4,
      weight: 2,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Le contenu : résultats mesurables",
          body: "Ne liste pas tes responsabilités — démontre ton impact. « Augmentation des ventes » ne dit rien ; « +30% de ventes sur le nouveau produit en 3 mois via 8 nouveaux comptes » montre que tu es orienté résultats.",
          bullets: [
            "Quantifie chaque réalisation (%, €, volume, délai)",
            "Traduis tes expériences en compétences transférables",
            "Verbes d'action forts : conçu, lancé, réduit, piloté…",
            "Contexte précis : mentoré 3 juniors, géré un budget de X€",
          ],
        },
        {
          heading: "La structure : lisible en 7 secondes",
          body: "Un recruteur passe en moyenne quelques secondes par CV. Idéalement 1 page (2 max), sections claires, bullets avec les mots-clés de l'annonce, ordre logique.",
        },
        {
          heading: "La personnalisation : un CV par offre",
          body: "Deux postes au même intitulé peuvent exiger des skills différentes. Reprends le vocabulaire de chaque annonce, mets en avant les expériences pertinentes pour CE poste, écarte le reste. Versionne tes CV par entreprise.",
        },
      ],
      prompts: [
        {
          title: "Audit de mon CV",
          prompt:
            "Tu es recruteur senior. Donne un feedback complet et actionnable sur le CV ci-joint pour maximiser mes chances sur des postes de [DOMAINE]. Contexte — mon statement : [STATEMENT].",
        },
        {
          title: "Tailoring pour une offre",
          prompt:
            "Voici une offre d'emploi : [OFFRE]. Voici mon CV : [CV]. Suggère les modifications précises pour faire de moi un top candidat pour cette offre : mots-clés à intégrer, expériences à mettre en avant, reformulations.",
        },
        {
          title: "Reformulation orientée résultats",
          prompt:
            "Reformule ces lignes de CV avec des verbes d'action et des résultats mesurables : [LIGNES DU CV]. Propose des chiffres plausibles que je corrigerai avec mes vraies données.",
        },
      ],
      exercises: [
        {
          title: "CV version 2.0",
          desc: "Fais auditer ton CV par le review IA (/api/reviews/document ou la page review), applique les suggestions : résultats quantifiés, skills transférables, structure 1 page.",
          difficulty: 2,
        },
        {
          title: "CV taillé pour une annonce",
          desc: "Choisis une vraie annonce dans ta cible, taille ton CV dessus (keywords, ordre des sections), sauvegarde les 2 versions dans ton portfolio.",
          difficulty: 2,
        },
        {
          title: "Défi — A/B tes accroches",
          desc: "Écris 2 versions de ton profil/résumé en haut du CV. Fais-les évaluer par l'IA et justifie ton choix final.",
          difficulty: 3,
          defi: true,
        },
      ],
      skills: ["Rédaction de CV orientée résultats", "Tailoring par offre", "Mots-clés ATS"],
    },
    {
      levelOrder: 2,
      code: "JOB-06",
      title: "Lettre de motivation qui convertit",
      desc: "La lettre montre ce que le CV ne peut pas : motivation, personnalité, contexte (reconversion, trou). Personnalisée et concise — 1 page max.",
      level: "INTERMEDIATE",
      order: 3,
      days: 3,
      weight: 1,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Personnaliser pour l'impact",
          body: "Une lettre générique se repère instantanément. Comme le CV, elle doit être adaptée à chaque entreprise et chaque poste. Utilise-la aussi pour contextualiser : reconversion, interruption de carrière, recommandation interne.",
          bullets: [
            "Connexion à l'entreprise : recommandation, produit que tu utilises, valeur partagée",
            "Motivation et enthousiasme : pourquoi CE poste chez EUX",
            "Réponds à leurs besoins : reprends le vocabulaire et les exigences de l'annonce",
            "Montre ce qui te rend unique : 2-3 skills clés reliées au rôle",
            "Relis : une faute de frappe décrédibilise",
          ],
        },
      ],
      prompts: [
        {
          title: "Rédaction guidée",
          prompt:
            "Tu es coach carrière. Aide-moi à rédiger une lettre de motivation pour le poste de [POSTE] chez [ENTREPRISE]. Mon parcours : [RÉSUMÉ]. Ce qui m'attire chez eux : [POINT]. L'annonce : [OFFRE]. Une page max, ton professionnel mais authentique.",
        },
        {
          title: "Améliorer un brouillon",
          prompt:
            "Améliore cette lettre de motivation : [LETTRE]. Renforce la personnalisation pour l'entreprise, la connexion skills↔besoins, et la concision. Ne change pas ma voix.",
        },
      ],
      exercises: [
        {
          title: "Lettre ciblée",
          desc: "Rédige une lettre pour une vraie annonce de ta cible, avec le workflow : draft IA → review IA document → ta touche perso. Sauvegarde-la au portfolio.",
          difficulty: 2,
        },
        {
          title: "Contextualiser ton parcours",
          desc: "Ta lettre doit expliquer positivement un point sensible : reconversion, trou, changement de secteur. Rédige ce paragraphe de contexte.",
          difficulty: 2,
        },
      ],
      skills: ["Lettre de motivation personnalisée", "Storytelling de reconversion", "Relecture et qualité"],
    },
    {
      levelOrder: 2,
      code: "JOB-07",
      title: "Présence en ligne professionnelle",
      desc: "Ton empreinte en ligne travaille pour toi — ou contre toi. Audite, sécurise et construis une présence qui renforce ta candidature.",
      level: "INTERMEDIATE",
      order: 4,
      days: 3,
      weight: 1,
      deliverable: "PROJECT",
      lesson: [
        {
          heading: "Audit de ton image",
          body: "Cherche ton nom en ligne : que voit un recruteur ? Mets en privé ce qui n'est pas professionnel. Ensuite, construis les signaux positifs : profil complet avec photo, projets visibles, contributions pertinentes.",
        },
        {
          heading: "Les plateformes utiles",
          body: "LinkedIn est incontournable. Selon ton domaine : GitHub (dev), Behance (design), associations pro. Choisis 1-2 plateformes et contribue régulièrement : partages commentés, retours d'expérience, conseils — mieux que de simples likes.",
        },
        {
          heading: "Ta présence réseaute pendant que tu dors",
          body: "Un profil actif et soigné peut attirer des opportunités sans effort continu. Montre ta passion pour le domaine et ta capacité à apprendre — les recruteurs valorisent le growth mindset.",
        },
      ],
      prompts: [
        {
          title: "Stratégie de présence",
          prompt:
            "Je cherche un poste de [POSTE] dans [SECTEUR]. Quelles plateformes en ligne sont les plus impactantes pour moi, et quelle stratégie de contenu me ferait remarquer positivement par les recruteurs ?",
        },
        {
          title: "Optimiser mon profil LinkedIn",
          prompt:
            "Voici mon profil LinkedIn actuel : [TEXTE DU PROFIL]. Optimise-le pour des postes de [POSTE] : headline, résumé, mots-clés, mise en avant de projets. Mon statement : [STATEMENT].",
        },
      ],
      exercises: [
        {
          title: "Audit e-réputation",
          desc: "Google ton nom, liste ce qui ressort, classe : à garder / à privatiser / à créer. Documente ton plan d'action.",
          difficulty: 1,
        },
        {
          title: "Profil optimisé",
          desc: "Réécris ton profil principal (LinkedIn ou équivalent) : photo, headline avec mots-clés, résumé basé sur ton statement, 1 projet épinglé.",
          difficulty: 2,
        },
      ],
      skills: ["E-réputation", "LinkedIn / réseaux pro", "Stratégie de contenu"],
    },

    // ── Niveau 3 : Exécution ─────────────────────────────────────────────────
    {
      levelOrder: 3,
      code: "JOB-08",
      title: "Tracker tes candidatures",
      desc: "La phase candidature est la plus longue. Un tracker organisé évite les oublis, suit les relances et révèle les patterns.",
      level: "INTERMEDIATE",
      order: 1,
      days: 2,
      weight: 1,
      deliverable: "PROJECT",
      lesson: [
        {
          heading: "Que tracker ?",
          body: "Un bon tracker de candidatures centralise :",
          bullets: [
            "Bases : poste, entreprise, lien de l'annonce, date de candidature",
            "Versions : quel CV et quelle lettre ont été envoyés",
            "Contexte : site, secteur, résumé de l'offre en 2-3 lignes",
            "Progression : dates d'appels, d'entretiens, offres ou refus",
          ],
        },
        {
          heading: "Utilise l'IA pour alimenter le tracker",
          body: "Colle une annonce et demande un résumé en 2-3 phrases — indispensable quand tu postules à 10 postes au même intitulé. Fais aussi une recherche entreprise rapide avant chaque candidature.",
        },
      ],
      prompts: [
        {
          title: "Résumé d'annonce",
          prompt: "Résume cette offre d'emploi en 2-3 phrases pour mon tracker de candidatures : [ANNONCE]. Inclus : rôle, exigence clé, particularité de l'entreprise.",
        },
        {
          title: "Recherche entreprise express",
          prompt:
            "J'ai un entretien chez [ENTREPRISE] pour un poste de [POSTE]. Recherche leurs besoins et priorités actuels, leur mission, leurs produits, et synthétise en 5 points.",
        },
      ],
      exercises: [
        {
          title: "Tracker opérationnel",
          desc: "Crée ton tracker (outil de ton choix ou /dashboard/applications) avec les colonnes vues en leçon. Renseigne-le avec au moins 3 vraies candidatures.",
          difficulty: 1,
        },
        {
          title: "Rituel hebdomadaire",
          desc: "Documente ta routine : quand tu consultes tes canaux, combien de candidatures par semaine, quand tu relances. Intègre-la à ton job plan.",
          difficulty: 1,
        },
      ],
      skills: ["Organisation de candidatures", "Suivi et relances", "Utilisation d'outils de tracking"],
    },
    {
      levelOrder: 3,
      code: "JOB-09",
      title: "Networking efficace et durable",
      desc: "Le marché caché de l'emploi existe : beaucoup de postes ne sont jamais publiés. Le réseau y donne accès via recommandations et bouche-à-oreille.",
      level: "INTERMEDIATE",
      order: 2,
      days: 3,
      weight: 1,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Networking = vraie connexion",
          body: "Le networking efficace n'est pas un pitch au CEO dans une salle bondée — c'est construire des relations mutuellement bénéfiques. Un referral de confiance pèse lourd auprès des recruteurs.",
        },
        {
          heading: "Organise ton réseau",
          body: "Classe tes contacts dans le tracker :",
          bullets: [
            "Alliés : connexions fortes et fréquentes",
            "Connaissances : relations amicales moins fréquentes",
            "Réseau élargi : personnes à rencontrer",
            "Insiders : personnes dans ton rôle cible",
          ],
        },
        {
          heading: "3 formes de networking",
          body: "One-on-one (café, call — prépare tes talking points et ce que TU apportes), social networking (groupes LinkedIn, commentaires), événements (conférences, meetups — vas-y accompagné si ça t'aide).",
        },
        {
          heading: "Entretenir sans harceler",
          body: "Recontacte à intervalle raisonnable en faisant référence à vos échanges. Partage un article pertinent, félicite un changement de poste — pas seulement quand tu as besoin de quelque chose.",
        },
      ],
      prompts: [
        {
          title: "Message d'introduction",
          prompt:
            "Rédige un message LinkedIn court et spécifique pour [PERSONNE/TYPE DE PROFIL] que je veux rencontrer. Contexte : [POURQUOI EUX / OBJECTIF]. Respecte leur temps, propose un échange de valeur.",
        },
        {
          title: "Préparer un coffee chat",
          prompt:
            "J'ai un coffee chat avec [PROFIL] qui travaille comme [RÔLE] chez [ENTREPRISE]. Prépare-moi 5 talking points : ce que je veux apprendre, ce que je peux apporter, et comment formuler ma demande.",
        },
      ],
      exercises: [
        {
          title: "Cartographie du réseau",
          desc: "Liste 10 personnes réelles classées en alliés/connaissances/élargi/insiders, avec pour chacune la prochaine action de contact.",
          difficulty: 2,
        },
        {
          title: "2 prises de contact",
          desc: "Envoie 2 messages d'introduction réels (insiders ou élargi). Documente les messages envoyés et les réponses.",
          difficulty: 2,
        },
      ],
      skills: ["Networking stratégique", "Messages d'introduction", "Entretien de relations pro"],
    },

    // ── Niveau 4 : Entretiens & closing ──────────────────────────────────────
    {
      levelOrder: 4,
      code: "JOB-10",
      title: "Maîtriser la méthode STAR",
      desc: "Situation, Task, Action, Result : le framework qui transforme tes anecdotes en réponses d'entretien convaincantes.",
      level: "ADVANCED",
      order: 1,
      days: 3,
      weight: 2,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Le framework STAR",
          body: "Les questions comportementales (« parlez-moi d'une fois où… ») évaluent comment tu as agi pour prédire tes performances futures. STAR structure ta réponse :",
          bullets: [
            "Situation : le contexte — assez de détails pour comprendre, sans noyer",
            "Task : ton rôle et responsabilité dans la situation",
            "Action : les étapes précises que TU as prises (dis « je », pas « nous ») — le cœur de la réponse",
            "Result : résultat mesurable + ce que tu as appris",
          ],
        },
        {
          heading: "Construis ta réserve d'histoires",
          body: "Prépare au moins 5 histoires STAR couvrant : un défi surmonté, un échec et son apprentissage, un succès au-delà des attentes, un conflit géré, une innovation. Le framework garde tes réponses courtes même sous stress.",
        },
      ],
      prompts: [
        {
          title: "Transformer une anecdote en STAR",
          prompt:
            "Aide-moi à structurer cette anecdote en format STAR pour un entretien : [ANECDOTE]. Clarifie la situation, ma tâche, mes actions précises, et un résultat quantifié.",
        },
        {
          title: "Anticiper les questions",
          prompt:
            "Je passe un entretien pour un poste de [POSTE]. Liste les 10 questions comportementales les plus probables et suggère quelle histoire de mon expérience utiliser pour chacune : [RÉSUMÉ EXPÉRIENCES].",
        },
      ],
      exercises: [
        {
          title: "5 histoires STAR",
          desc: "Rédige 5 réponses STAR complètes (échec, succès, conflit, défi, innovation) et sauvegarde-les dans ton portfolio (artifacts STAR_STORY).",
          difficulty: 2,
        },
        {
          title: "Défi — STAR à l'oral",
          desc: "Enregistre-toi (ou écris) une réponse STAR en moins de 2 minutes — le format concis est le vrai test.",
          difficulty: 3,
          defi: true,
        },
      ],
      skills: ["Méthode STAR", "Storytelling d'entretien", "Réponses comportementales"],
    },
    {
      levelOrder: 4,
      code: "JOB-11",
      title: "Préparer et simuler l'entretien",
      desc: "Recherche approfondie, réponses préparées, simulation réelle, questions intelligentes — les 3 piliers : préparation, pratique, communication.",
      level: "ADVANCED",
      order: 2,
      days: 4,
      weight: 2,
      deliverable: "PROJECT",
      lesson: [
        {
          heading: "La préparation",
          body: "Recherche l'entreprise (mission, priorité, position marché), le rôle, et si possible ton intervieweur. Mappe ensuite tes skills sur leurs besoins : l'entretien est une démonstration, pas un interrogatoire.",
        },
        {
          heading: "La pratique",
          body: "Répète à voix haute — plusieurs fois — jusqu'à être naturellement conversationnel. Utilise la page interview de la plateforme pour générer des questions spécifiques au rôle et t'entraîner.",
        },
        {
          heading: "La communication en entretien",
          body: "Naturel et authentique, montre ta personnalité. Pose des questions qui montrent ta recherche : comment le succès est mesuré, dynamique d'équipe, opportunités de développement. L'entretien est aussi TA chance d'évaluer l'entreprise.",
        },
        {
          heading: "Le tell-me-about-you",
          body: "Réponse courte : 3 minutes max — où tu viens, où tu vas, pourquoi cette opportunité est idéale. Ton career identity statement est la base parfaite.",
        },
      ],
      prompts: [
        {
          title: "Recherche pré-entretien",
          prompt:
            "J'ai un entretien pour [POSTE] chez [ENTREPRISE]. Recherche : mission, valeurs, produits, priorités actuelles. Puis propose 5 questions intelligentes que je peux poser pour montrer ma préparation.",
        },
        {
          title: "Simulation d'entretien",
          prompt:
            "Tu es le recruteur pour un poste de [POSTE]. Pose-moi 8 questions d'entretien réalistes (mix classiques + comportementales). Après chacune de mes réponses, donne-moi un feedback STAR : structure, concision, impact.",
        },
      ],
      exercises: [
        {
          title: "Dossier de préparation",
          desc: "Pour une entreprise réelle de ta cible : recherche complète + mapping de tes skills sur leurs besoins + 5 questions à poser.",
          difficulty: 2,
        },
        {
          title: "Simulation complète",
          desc: "Fais une simulation via /dashboard/interview ou un partenaire : pitch de 3 min + 5 questions. Note 2 points à améliorer.",
          difficulty: 2,
        },
      ],
      skills: ["Préparation d'entretien", "Recherche entreprise", "Simulation et feedback"],
    },
    {
      levelOrder: 4,
      code: "JOB-12",
      title: "Follow-up, offre et gestion du refus",
      desc: "95% des candidats ne relancent pas. Le thank-you note, la négociation éclairée et le rebond professionnel font la différence.",
      level: "ADVANCED",
      order: 3,
      days: 2,
      weight: 1,
      deliverable: "REPORT",
      lesson: [
        {
          heading: "Le suivi post-entretien",
          body: "Un email de remerciement sous 24h au hiring manager et au recruteur — la majorité des managers l'apprécient. Sans nouvelles au délai indiqué, relance polie après 1-2 semaines en réaffirmant ton intérêt.",
        },
        {
          heading: "Évaluer une offre",
          body: "Réponds vite et professionnellement, mais prends le temps d'évaluer : salaire, avantages, remote/hybride, missions, date de début. Recherche la valeur marché du poste avant de négocier.",
        },
        {
          heading: "Rebondir après un refus",
          body: "Un refus n'est pas personnel — des centaines de candidats pour un poste. Réponds poliment, demande à rester en contact, analyse ce qui peut s'améliorer. Chaque entretien est de l'expérience engrangée.",
        },
      ],
      prompts: [
        {
          title: "Thank-you note",
          prompt:
            "Rédige un email de remerciement post-entretien pour le poste de [POSTE] chez [ENTREPRISE]. J'ai échangé avec [PERSONNE] sur [SUJETS]. Court, chaleureux, professionnel — rappelle un point fort de l'échange.",
        },
        {
          title: "Réponse à un refus",
          prompt:
            "Rédige une réponse professionnelle à un refus pour le poste de [POSTE] chez [ENTREPRISE] : gratitude, demande de rester en contact pour de futures opportunités.",
        },
        {
          title: "Évaluer une offre",
          prompt:
            "J'ai reçu une offre de [POSTE] chez [ENTREPRISE] : [DÉTAILS]. Aide-moi à l'évaluer : points à clarifier, benchmarks salariaux à rechercher, critères de décision.",
        },
      ],
      exercises: [
        {
          title: "Kit de suivi",
          desc: "Rédige tes templates : thank-you note, relance J+10, réponse à un refus, email d'acceptation. Sauvegarde-les dans ton portfolio.",
          difficulty: 1,
        },
        {
          title: "Bilan du parcours",
          desc: "Rédige la synthèse de ton portfolio de recherche : statement, plan, CV/lettre, tracker, histoires STAR, pitch, templates. C'est ton kit de candidature complet.",
          difficulty: 2,
        },
      ],
      skills: ["Follow-up professionnel", "Évaluation d'offre", "Résilience et rebond"],
    },
  ]

  for (const m of modules) {
    const existing = await db.module.findUnique({ where: { code: m.code } })
    const mod =
      existing ??
      (await db.module.create({
        data: {
          levelId: levels[m.levelOrder],
          code: m.code,
          title: m.title,
          description: m.desc,
          level: m.level,
          order: m.order,
          durationDays: m.days,
          gpaWeight: m.weight,
          deliverableType: m.deliverable,
          pdfContent: { sections: m.lesson },
          promptLibrary: m.prompts,
          isPublished: false,
        },
      }))

    if (existing) continue

    await db.exercise.createMany({
      data: m.exercises.map((e, i) => ({
        moduleId: mod.id,
        title: e.title,
        description: e.desc,
        order: i + 1,
        difficulty: e.difficulty,
        isDefi: e.defi ?? false,
      })),
    })

    await db.moduleSkill.createMany({
      data: m.skills.map((s) => ({ moduleId: mod.id, name: s })),
    })

    // Examen de module : livrable évalué par review IA (pas de scripts — non-code).
    await db.exam.create({
      data: {
        moduleId: mod.id,
        title: `Évaluation — ${m.title}`,
        description: "Soumets ton livrable : il sera évalué par la review IA sur le contenu réel.",
        maxScore: 20,
        passingScore: 10,
      },
    })
  }

  // Skills marché du domaine Carrière
  await db.marketSkill.createMany({
    data: [
      { domainId: career.id, name: "Personal branding", horizon: "NOW", demandScore: 80 },
      { domainId: career.id, name: "Optimisation CV/ATS", horizon: "NOW", demandScore: 85 },
      { domainId: career.id, name: "Networking LinkedIn", horizon: "NOW", demandScore: 78 },
      { domainId: career.id, name: "Préparation entretien (STAR)", horizon: "NOW", demandScore: 82 },
      { domainId: career.id, name: "Utilisation IA pour la recherche", horizon: "MONTHS_3_6", demandScore: 88 },
    ],
    skipDuplicates: true,
  })

  console.log("✅ Seed Job Search terminé.")
  console.log(`   Track : ${track.name} (${track.slug}) — isPublished: false, à publier depuis /admin/tracks`)
  console.log(`   Modules : ${modules.length} en 4 niveaux`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => db.$disconnect())
