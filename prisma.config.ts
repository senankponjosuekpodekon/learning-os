import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local" });

const directUrl = process.env["DIRECT_URL"]?.trim();
const databaseUrl = process.env["DATABASE_URL"]?.trim();

const url = directUrl || databaseUrl;
if (!url) {
  throw new Error(
    "DATABASE_URL or DIRECT_URL must be set in the environment. " +
      "Add them in your Render service dashboard and redeploy."
  );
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
