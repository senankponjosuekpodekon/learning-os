-- Les valeurs d'enum doivent être commitées avant usage : séparées de la migration
-- qui utilise 'PENDING' comme DEFAULT (échec "unsafe use of new value" sur fresh deploy).
ALTER TYPE "ReviewStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "ReviewStatus" ADD VALUE IF NOT EXISTS 'PASSED';
ALTER TYPE "ReviewStatus" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE "ReviewStatus" ADD VALUE IF NOT EXISTS 'NOT_REQUIRED';

ALTER TYPE "SubmissionStatus" ADD VALUE IF NOT EXISTS 'LATE';
ALTER TYPE "SubmissionStatus" ADD VALUE IF NOT EXISTS 'MISSING';
