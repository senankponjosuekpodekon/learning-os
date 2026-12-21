-- Snapshots de workspace de guided projects : preuve de travail attachée au certificat.
-- Le type ArtifactType n'est créé par aucune migration antérieure (drift historique :
-- la table artifacts a été introduite hors migrations) — on le crée au besoin pour
-- qu'une base montée uniquement par migrations puisse appliquer celle-ci.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ArtifactType') THEN
    CREATE TYPE "ArtifactType" AS ENUM ('RESUME', 'COVER_LETTER', 'IDENTITY_STATEMENT', 'PITCH', 'STAR_STORY', 'JOB_PLAN', 'OTHER');
  END IF;
END $$;

ALTER TYPE "ArtifactType" ADD VALUE IF NOT EXISTS 'PROJECT_WORKSPACE';

-- La table artifacts elle-même est absente des migrations (même drift) — sans elle,
-- une base montée par migrations ne peut ni sauvegarder ni vérifier les preuves.
CREATE TABLE IF NOT EXISTS "artifacts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "ArtifactType" NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "parentId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "artifacts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "artifacts_userId_type_idx" ON "artifacts"("userId", "type");
