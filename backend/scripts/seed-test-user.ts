import { config } from "dotenv"
config({ path: "../.env" })

import { db } from "../src/lib/db"
import bcrypt from "bcryptjs"

const email = process.argv[2] || "test-separation@example.com"
const password = process.argv[3] || "Test1234!"

async function main() {
  const hash = await bcrypt.hash(password, 10)

  const user = await db.user.upsert({
    where: { email },
    update: {
      isActive: true,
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
      name: "Test Separation",
      role: "LEARNER",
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

  console.log(JSON.stringify({ ok: true, userId: user.id, email }))
  await db.$disconnect()
}

main().catch(async (err) => {
  console.error(err)
  await db.$disconnect()
  process.exit(1)
})
