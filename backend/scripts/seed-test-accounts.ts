import { config } from "dotenv"
config({ path: "../.env" })

import { db } from "../src/lib/db"
import bcrypt from "bcryptjs"

const password = process.argv[2] || "Test1234!"

const accounts = [
  { email: "learner@learning-os.test", name: "Learner Test", role: "LEARNER" as const },
  { email: "admin@learning-os.test", name: "Admin Test", role: "ADMIN" as const },
  { email: "reviewer@learning-os.test", name: "Reviewer Test", role: "REVIEWER" as const },
  { email: "pedagogue@learning-os.test", name: "Pedagogue Test", role: "PEDAGOGUE" as const },
  { email: "superadmin@learning-os.test", name: "Super Admin Test", role: "SUPER_ADMIN" as const },
  { email: "recruiter@learning-os.test", name: "Recruiter Test", role: "RECRUITER" as const },
]

async function main() {
  const hash = await bcrypt.hash(password, 10)

  for (const { email, name, role } of accounts) {
    await db.user.upsert({
      where: { email },
      update: {
        isActive: true,
        role,
        accounts: {
          upsert: {
            where: { provider_providerAccountId: { provider: "credentials", providerAccountId: email } },
            update: { access_token: hash },
            create: {
              type: "credentials",
              provider: "credentials",
              providerAccountId: email,
              access_token: hash,
            },
          },
        },
      },
      create: {
        email,
        name,
        role,
        isActive: true,
        accounts: {
          create: {
            type: "credentials",
            provider: "credentials",
            providerAccountId: email,
            access_token: hash,
          },
        },
      },
    })
    console.log(`[seed] ${role.padEnd(11)} | ${email} | ${password}`)
  }

  await db.$disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await db.$disconnect()
  process.exit(1)
})
