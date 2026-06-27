import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import bcrypt from "bcryptjs"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

async function main() {
  console.log("🌱 Seeding Learning OS...")

  // ── Domaines ──────────────────────────────────────────────────────────────
  const digital = await db.domain.upsert({
    where: { slug: "digital-tech" },
    update: {},
    create: {
      name: "Digital & Tech",
      slug: "digital-tech",
      description: "Développement web, data, cloud, cybersécurité",
      sector: "DIGITAL",
      trend: "GROWING",
    },
  })

  const industry = await db.domain.upsert({
    where: { slug: "industrie-automates" },
    update: {},
    create: {
      name: "Industrie & Automates",
      slug: "industrie-automates",
      description: "Automatisation industrielle, SCADA, API, robotique",
      sector: "INDUSTRY",
      trend: "GROWING",
    },
  })

  // ── Tracks ────────────────────────────────────────────────────────────────
  const webTrack = await db.track.upsert({
    where: { slug: "developpeur-web-fullstack" },
    update: {},
    create: {
      domainId: digital.id,
      name: "Développeur Web Full Stack",
      slug: "developpeur-web-fullstack",
      description: "Maîtrise HTML, CSS, JS, React, Node.js, bases de données",
      targetJob: "Développeur Full Stack",
      estimatedMonths: 9,
      averageSalary: "38 000 – 52 000 €/an",
      trackType: "FULL_RECONVERSION",
      mode: "CLASSIC",
      isPublished: true,
    },
  })

  const autoTrack = await db.track.upsert({
    where: { slug: "specialisation-automate-industriel" },
    update: {},
    create: {
      domainId: industry.id,
      name: "Spécialisation Automate Industriel",
      slug: "specialisation-automate-industriel",
      description: "Programmation API Siemens, Schneider, SCADA, réseaux terrain",
      targetJob: "Technicien Automaticien",
      estimatedMonths: 5,
      averageSalary: "34 000 – 48 000 €/an",
      trackType: "SPECIALIZATION",
      mode: "CLASSIC",
      isPublished: true,
    },
  })

  // ── Niveaux ───────────────────────────────────────────────────────────────
  const level1 = await db.level.upsert({
    where: { trackId_order: { trackId: webTrack.id, order: 1 } },
    update: {},
    create: { trackId: webTrack.id, name: "Socle", order: 1, description: "Les fondamentaux du web" },
  })
  const level2 = await db.level.upsert({
    where: { trackId_order: { trackId: webTrack.id, order: 2 } },
    update: {},
    create: { trackId: webTrack.id, name: "Frontend", order: 2, description: "React et écosystème JS" },
  })

  // ── Modules ───────────────────────────────────────────────────────────────
  const modules = [
    { code: "WEB-01", title: "Introduction au HTML", desc: "Structure d'une page web, balises sémantiques, formulaires", level: "BEGINNER" as const, order: 1, days: 2, weight: 1 },
    { code: "WEB-02", title: "CSS & Mise en forme", desc: "Sélecteurs, box model, flexbox, responsive design", level: "BEGINNER" as const, order: 2, days: 3, weight: 1 },
    { code: "WEB-03", title: "JavaScript Fondamentaux", desc: "Variables, fonctions, DOM, événements, fetch", level: "BEGINNER" as const, order: 3, days: 4, weight: 2 },
    { code: "WEB-04", title: "Git & Collaboration", desc: "Versioning, branches, PR, workflow professionnel", level: "BEGINNER" as const, order: 4, days: 2, weight: 1 },
    { code: "WEB-05", title: "React — Introduction", desc: "Composants, props, state, hooks useEffect et useState", level: "INTERMEDIATE" as const, order: 1, days: 4, weight: 2 },
    { code: "WEB-06", title: "React — Routing & API", desc: "React Router, appels API REST, gestion d'états globaux", level: "INTERMEDIATE" as const, order: 2, days: 4, weight: 2 },
  ]

  const createdModules: Record<string, string> = {}

  for (const m of modules) {
    const levelRef = m.order <= 4 ? level1 : level2
    const existing = await db.module.findUnique({ where: { code: m.code } })
    const mod = existing ?? await db.module.create({
      data: {
        levelId: levelRef.id,
        code: m.code,
        title: m.title,
        description: m.desc,
        level: m.level,
        order: m.order,
        durationDays: m.days,
        gpaWeight: m.weight,
        isPublished: true,
      },
    })
    createdModules[m.code] = mod.id

    // Exercices
    if (!existing) {
      await db.exercise.createMany({
        data: [
          { moduleId: mod.id, title: `Exercice 1 — ${m.title}`, description: `Mise en pratique des concepts de base de ${m.title.toLowerCase()}.`, order: 1, difficulty: 1 },
          { moduleId: mod.id, title: `Exercice 2 — Application`, description: "Construis un mini-projet en appliquant ce que tu viens d'apprendre.", order: 2, difficulty: 2 },
          { moduleId: mod.id, title: `Défi — Projet libre`, description: "Va plus loin : ajoute une fonctionnalité non demandée dans le sujet.", order: 3, difficulty: 3, isDefi: true },
        ],
      })
      await db.moduleSkill.createMany({
        data: [
          { moduleId: mod.id, name: `Maîtriser les bases de ${m.title}` },
          { moduleId: mod.id, name: "Produire un livrable professionnel" },
        ],
      })
    }
  }

  // ── Promo ─────────────────────────────────────────────────────────────────
  const promo = await db.promo.upsert({
    where: { id: "promo-sept-2026" },
    update: {},
    create: {
      id: "promo-sept-2026",
      trackId: webTrack.id,
      name: "Promo Septembre 2026",
      startDate: new Date("2026-09-01"),
      status: "ACTIVE",
      maxSize: 30,
    },
  })

  // ── Utilisateur démo ──────────────────────────────────────────────────────
  const hashedPwd = await bcrypt.hash("Demo1234!", 12)
  const demoUser = await db.user.upsert({
    where: { email: "demo@learning-os.io" },
    update: {},
    create: {
      email: "demo@learning-os.io",
      name: "Thomas Dupont",
      firstName: "Thomas",
      lastName: "Dupont",
      currentJob: "Électricien",
      weeklyHours: 15,
      language: "FR",
      role: "LEARNER",
      accounts: {
        create: {
          type: "credentials",
          provider: "credentials",
          providerAccountId: "demo@learning-os.io",
          access_token: hashedPwd,
        },
      },
    },
  })

  // Enrollment
  const enrollment = await db.enrollment.upsert({
    where: { userId_trackId: { userId: demoUser.id, trackId: webTrack.id } },
    update: {},
    create: {
      userId: demoUser.id,
      trackId: webTrack.id,
      isActive: true,
    },
  })

  // Membre de promo
  await db.promoMember.upsert({
    where: { promoId_userId: { promoId: promo.id, userId: demoUser.id } },
    update: {},
    create: { promoId: promo.id, userId: demoUser.id },
  })

  // Progression modules
  const statuses = ["COMPLETED", "COMPLETED", "IN_PROGRESS", "LOCKED", "LOCKED", "LOCKED"] as const
  const scores = [16, 14, null, null, null, null]
  const moduleCodes = Object.keys(createdModules)

  for (let i = 0; i < moduleCodes.length; i++) {
    const code = moduleCodes[i]
    const moduleId = createdModules[code]
    await db.moduleProgress.upsert({
      where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
      update: {},
      create: {
        enrollmentId: enrollment.id,
        moduleId,
        status: statuses[i],
        score: scores[i],
        attempts: statuses[i] === "COMPLETED" ? 1 : 0,
        unlockedAt: statuses[i] !== "LOCKED" ? new Date() : null,
        completedAt: statuses[i] === "COMPLETED" ? new Date() : null,
        deadline: statuses[i] === "IN_PROGRESS" ? new Date(Date.now() + 2 * 24 * 60 * 60 * 1000) : null,
      },
    })
  }

  // GPA
  await db.gPA.upsert({
    where: { enrollmentId: enrollment.id },
    update: { value: 15.0, passedModules: 2, totalModules: 2 },
    create: { enrollmentId: enrollment.id, value: 15.0, passedModules: 2, totalModules: 2 },
  })

  // Score de sérieux
  await db.seriousnessScore.upsert({
    where: { enrollmentId: enrollment.id },
    update: {},
    create: {
      enrollmentId: enrollment.id,
      presenceScore: 95,
      deadlineScore: 90,
      consistencyScore: 85,
      engagementScore: 80,
      total: 88,
    },
  })

  // Posts forum
  await db.forumPost.createMany({
    data: [
      { promoId: promo.id, userId: demoUser.id, content: "Salut à tous ! Quelqu'un a réussi l'exercice défi de WEB-02 ? Je bloque sur le responsive mobile 🤔" },
      { promoId: promo.id, userId: demoUser.id, content: "J'ai trouvé une ressource super utile pour flexbox : https://flexboxfroggy.com — ça m'a beaucoup aidé !" },
    ],
    skipDuplicates: true,
  })

  // Compétences marché
  await db.marketSkill.createMany({
    data: [
      { domainId: digital.id, name: "React / Next.js", horizon: "NOW", demandScore: 92, avgSalary: "45 000 €" },
      { domainId: digital.id, name: "TypeScript", horizon: "NOW", demandScore: 88 },
      { domainId: digital.id, name: "Rust", horizon: "MONTHS_3_6", demandScore: 65 },
      { domainId: industry.id, name: "Siemens TIA Portal", horizon: "NOW", demandScore: 85, avgSalary: "42 000 €" },
      { domainId: industry.id, name: "SCADA / Supervision", horizon: "NOW", demandScore: 78 },
    ],
    skipDuplicates: true,
  })

  // ── Compte Admin ──────────────────────────────────────────────────────────
  const adminPwd = await bcrypt.hash("Admin1234!", 12)
  await db.user.upsert({
    where: { email: "admin@learning-os.io" },
    update: {},
    create: {
      email: "admin@learning-os.io",
      name: "Admin Learning OS",
      firstName: "Admin",
      lastName: "LOS",
      role: "SUPER_ADMIN",
      accounts: {
        create: {
          type: "credentials",
          provider: "credentials",
          providerAccountId: "admin@learning-os.io",
          access_token: adminPwd,
        },
      },
    },
  })

  console.log("✅ Seed terminé.")
  console.log("   Compte démo  : demo@learning-os.io / Demo1234!")
  console.log("   Compte admin : admin@learning-os.io / Admin1234!")
  console.log(`   Parcours     : ${webTrack.name}`)
  console.log(`   Promo        : ${promo.name}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => db.$disconnect())
