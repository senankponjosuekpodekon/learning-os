-- Indexes sur les chemins chauds : requêtes fréquentes par userId/moduleId
-- qui faisaient des sequential scans (submissions, notifications, reviews…).
CREATE INDEX IF NOT EXISTS "enrollments_userId_isActive_idx" ON "enrollments"("userId", "isActive");
CREATE INDEX IF NOT EXISTS "submissions_userId_submittedAt_idx" ON "submissions"("userId", "submittedAt");
CREATE INDEX IF NOT EXISTS "submissions_moduleId_idx" ON "submissions"("moduleId");
CREATE INDEX IF NOT EXISTS "submissions_status_submittedAt_idx" ON "submissions"("status", "submittedAt");
CREATE INDEX IF NOT EXISTS "reviews_reviewerId_scheduledAt_idx" ON "reviews"("reviewerId", "scheduledAt");
CREATE INDEX IF NOT EXISTS "reviews_learnerId_idx" ON "reviews"("learnerId");
CREATE INDEX IF NOT EXISTS "promo_members_userId_idx" ON "promo_members"("userId");
CREATE INDEX IF NOT EXISTS "forum_posts_promoId_createdAt_idx" ON "forum_posts"("promoId", "createdAt");
CREATE INDEX IF NOT EXISTS "forum_posts_parentId_idx" ON "forum_posts"("parentId");
CREATE INDEX IF NOT EXISTS "notifications_userId_createdAt_idx" ON "notifications"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");
CREATE INDEX IF NOT EXISTS "entry_tests_userId_idx" ON "entry_tests"("userId");
CREATE INDEX IF NOT EXISTS "certificates_userId_idx" ON "certificates"("userId");
CREATE INDEX IF NOT EXISTS "internships_userId_idx" ON "internships"("userId");
