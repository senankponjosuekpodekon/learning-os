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
