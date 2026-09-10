import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local" });

const directUrl = process.env["DIRECT_URL"]?.trim();
const databaseUrl = process.env["DATABASE_URL"]?.trim();

let url = directUrl || databaseUrl;

const isGenerate = process.argv.some((arg) => arg.includes("generate"));

if (!url && !isGenerate) {
  throw new Error(
    "DATABASE_URL or DIRECT_URL must be set in the environment. " +
      "Add them in your Render service dashboard and redeploy."
  );
}

if (!url) {
  // Prisma generate does not need a real DB URL, but the config requires a non-empty string.
  url = "postgresql://placeholder:placeholder@localhost:5432/placeholder";
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url,
  },
});
