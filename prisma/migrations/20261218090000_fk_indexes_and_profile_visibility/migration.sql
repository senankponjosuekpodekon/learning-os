-- Index sur des clés étrangères fréquemment filtrées (PostgreSQL n'indexe pas automatiquement les FK).
CREATE INDEX IF NOT EXISTS "exercises_moduleId_idx" ON "exercises"("moduleId");
CREATE INDEX IF NOT EXISTS "promos_trackId_idx" ON "promos"("trackId");
CREATE INDEX IF NOT EXISTS "promo_events_promoId_idx" ON "promo_events"("promoId");
CREATE INDEX IF NOT EXISTS "support_tickets_userId_idx" ON "support_tickets"("userId");
CREATE INDEX IF NOT EXISTS "support_tickets_moduleId_idx" ON "support_tickets"("moduleId");
CREATE INDEX IF NOT EXISTS "support_tickets_responderId_idx" ON "support_tickets"("responderId");
CREATE INDEX IF NOT EXISTS "email_events_userId_idx" ON "email_events"("userId");
CREATE INDEX IF NOT EXISTS "market_skills_domainId_idx" ON "market_skills"("domainId");
CREATE INDEX IF NOT EXISTS "module_skills_moduleId_idx" ON "module_skills"("moduleId");
CREATE INDEX IF NOT EXISTS "module_prereqs_moduleId_idx" ON "module_prereqs"("moduleId");
CREATE INDEX IF NOT EXISTS "module_prereqs_prerequisiteId_idx" ON "module_prereqs"("prerequisiteId");
CREATE INDEX IF NOT EXISTS "job_offers_companyId_idx" ON "job_offers"("companyId");
CREATE INDEX IF NOT EXISTS "job_applications_userId_idx" ON "job_applications"("userId");
CREATE INDEX IF NOT EXISTS "job_applications_jobOfferId_idx" ON "job_applications"("jobOfferId");

-- Consentement : un profil n'est public / visible des recruteurs que si l'apprenant l'a accepté.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isPublicProfile" BOOLEAN NOT NULL DEFAULT false;
-- Les apprenants existants conservent la visibilité dont ils disposaient jusqu'ici (liens de partage existants).
UPDATE "users" SET "isPublicProfile" = true WHERE "role" = 'LEARNER';
