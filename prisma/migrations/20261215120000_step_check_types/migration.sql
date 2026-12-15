-- Types de vérification des étapes : FILE_ASSERT (artefacts déclaratifs) et AI_REVIEW (rubric LLM)
-- pour les métiers augmentés où l'artefact n'est pas du code exécutable.
CREATE TYPE "StepCheckType" AS ENUM ('COMMAND', 'FILE_ASSERT', 'AI_REVIEW');

ALTER TABLE "project_steps"
  ADD COLUMN "checkType" "StepCheckType" NOT NULL DEFAULT 'COMMAND',
  ADD COLUMN "checkConfig" JSONB;
