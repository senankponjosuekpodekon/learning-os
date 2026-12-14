-- Les valeurs d'enum doivent être commitées avant usage : séparées de la migration
-- qui utilise 'PENDING' comme DEFAULT (échec "unsafe use of new value" sur fresh deploy).
ALTER TYPE "ReviewStatus" ADD VALUE 'PENDING';
ALTER TYPE "ReviewStatus" ADD VALUE 'PASSED';
ALTER TYPE "ReviewStatus" ADD VALUE 'FAILED';
ALTER TYPE "ReviewStatus" ADD VALUE 'NOT_REQUIRED';

ALTER TYPE "SubmissionStatus" ADD VALUE 'LATE';
ALTER TYPE "SubmissionStatus" ADD VALUE 'MISSING';
