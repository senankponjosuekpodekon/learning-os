import { config } from "dotenv"
config({ path: "../.env" })

import { db } from "../src/lib/db"

async function main() {
  // Domaine
  const domain = await db.domain.upsert({
    where: { slug: "dev-web-demo" },
    update: {},
    create: {
      name: "Développement Web",
      slug: "dev-web-demo",
      description: "Reconversion vers les métiers du développement web et web mobile.",
      sector: "DIGITAL",
      trend: "GROWING",
      isActive: true,
    },
  })

  // Parcours
  const track = await db.track.upsert({
    where: { slug: "product-engineer-demo" },
    update: {},
    create: {
      domainId: domain.id,
      name: "Product Engineer",
      slug: "product-engineer-demo",
      description: "Parcours complet pour devenir Product Engineer, de l'algo au déploiement.",
      targetJob: "Product Engineer",
      estimatedMonths: 12,
      averageSalary: "45k-65k€",
      language: "FR",
      mode: "CLASSIC",
      trackType: "FULL_RECONVERSION",
      minGpaForStage: 12,
      minGpaForCert: 14,
      isPublished: true,
    },
  })

  // Niveau
  const level = await db.level.upsert({
    where: { trackId_order: { trackId: track.id, order: 1 } },
    update: {},
    create: {
      trackId: track.id,
      name: "Fondamentaux",
      order: 1,
      description: "Les bases de la programmation.",
    },
  })

  // Modules
  const modules = [
    { code: "DEMO-001", title: "Shell & Unix", description: "Ligne de commande et navigation système.", level: "BEGINNER", order: 1, durationDays: 2 },
    { code: "DEMO-002", title: "Git & GitHub", description: "Versioning, branches et collaboration.", level: "BEGINNER", order: 2, durationDays: 2 },
    { code: "DEMO-003", title: "JavaScript Fondamentaux", description: "Variables, fonctions, boucles, DOM.", level: "BEGINNER", order: 3, durationDays: 5 },
  ]

  for (const m of modules) {
    await db.module.upsert({
      where: { code: m.code },
      update: {},
      create: {
        levelId: level.id,
        code: m.code,
        title: m.title,
        description: m.description,
        level: m.level as any,
        order: m.order,
        durationDays: m.durationDays,
        isPublished: true,
      },
    })
  }

  // Entreprise partenaire
  const company = await db.company.upsert({
    where: { id: "demo-company" },
    update: {},
    create: {
      id: "demo-company",
      name: "TechCorp Demo",
      description: "Entreprise tech partenaire fictive.",
      website: "https://techcorp-demo.example.com",
      isPartner: true,
    },
  })

  // Offre d'emploi
  const offer = await db.jobOffer.upsert({
    where: { id: "demo-job-offer" },
    update: {},
    create: {
      id: "demo-job-offer",
      companyId: company.id,
      title: "Stage Product Engineer",
      description: "Premier stage en reconversion chez TechCorp Demo.",
      requirements: "GPA >= 12, sérieux >= 70",
      location: "Paris / Remote",
      contractType: "Stage",
      durationMonths: 6,
      minGpa: 12,
      minSeriousness: 70,
      status: "OPEN",
    },
  })

  console.log(JSON.stringify({
    domain: domain.id,
    track: track.id,
    level: level.id,
    modules: modules.length,
    company: company.id,
    offer: offer.id,
  }, null, 2))

  await db.$disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await db.$disconnect()
  process.exit(1)
})
