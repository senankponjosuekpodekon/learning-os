import { execSync } from "node:child_process"

export default function setup() {
  execSync("npx prisma db push --schema=./prisma/schema.prisma --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL, DIRECT_URL: process.env.DIRECT_URL },
  })
}
