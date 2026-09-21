/*
  Warnings:

  - You are about to drop the column `scripts` on the `exams` table. All the data in the column will be lost.
  - You are about to drop the column `eventDate` on the `promo_events` table. All the data in the column will be lost.
  - You are about to drop the column `completedAt` on the `reviews` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[enrollmentId]` on the table `certificates` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[publicCode]` on the table `certificates` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[moduleId]` on the table `exams` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `scheduledAt` to the `promo_events` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "PromoMemberRole" AS ENUM ('MEMBER', 'LEADER', 'MENTOR');

-- CreateEnum
CREATE TYPE "ForumCategory" AS ENUM ('ANNOUNCEMENT', 'GENERAL', 'HELP', 'CELEBRATION', 'OFFTOPIC');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('FRIDAY_WRAP', 'DEMO_DAY', 'HACKATHON', 'MEETUP', 'COMPANY_VISIT');

-- CreateEnum
CREATE TYPE "ReviewType" AS ENUM ('AI_REVIEW', 'HUMAN_REVIEW');

-- CreateEnum
CREATE TYPE "DeliverableType" AS ENUM ('CODE', 'REPORT', 'PRESENTATION', 'QUIZ', 'PROJECT');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'PAUSED', 'STAGE', 'COMPLETED', 'ABANDONED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('SENT', 'FAILED', 'SKIPPED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ModuleStatus" ADD VALUE 'UNLOCKED';
ALTER TYPE "ModuleStatus" ADD VALUE 'SUBMITTED';
ALTER TYPE "ModuleStatus" ADD VALUE 'VALIDATED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReviewStatus" ADD VALUE 'PENDING';
ALTER TYPE "ReviewStatus" ADD VALUE 'PASSED';
ALTER TYPE "ReviewStatus" ADD VALUE 'FAILED';
ALTER TYPE "ReviewStatus" ADD VALUE 'NOT_REQUIRED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SubmissionStatus" ADD VALUE 'LATE';
ALTER TYPE "SubmissionStatus" ADD VALUE 'MISSING';

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "enrollmentId" TEXT,
ADD COLUMN     "partnerCompany" TEXT,
ADD COLUMN     "publicCode" TEXT,
ADD COLUMN     "score" DOUBLE PRECISION,
ADD COLUMN     "skills" JSONB,
ALTER COLUMN "seriousnessTotal" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "enrollments" ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "promoId" TEXT,
ADD COLUMN     "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "exams" DROP COLUMN "scripts",
ADD COLUMN     "deadline" TEXT NOT NULL DEFAULT '22:42',
ADD COLUMN     "gradingCriteria" JSONB,
ADD COLUMN     "maxAttempts" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "subject" TEXT;

-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "criteria" JSONB,
ADD COLUMN     "deliverable" TEXT,
ADD COLUMN     "isBlocking" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "forum_posts" ADD COLUMN     "category" "ForumCategory" NOT NULL DEFAULT 'GENERAL',
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "moduleId" TEXT,
ADD COLUMN     "title" TEXT;

-- AlterTable
ALTER TABLE "gpas" ADD COLUMN     "failedModules" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "module_progresses" ADD COLUMN     "bestScore" DOUBLE PRECISION,
ADD COLUMN     "reviewStatus" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "startedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "modules" ADD COLUMN     "deliverableType" "DeliverableType" NOT NULL DEFAULT 'CODE',
ADD COLUMN     "pdfContent" JSONB;

-- AlterTable
ALTER TABLE "promo_events" DROP COLUMN "eventDate",
ADD COLUMN     "durationMin" INTEGER,
ADD COLUMN     "isRecurring" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "meetingUrl" TEXT,
ADD COLUMN     "scheduledAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "type" "EventType" NOT NULL DEFAULT 'MEETUP';

-- AlterTable
ALTER TABLE "promo_members" ADD COLUMN     "role" "PromoMemberRole" NOT NULL DEFAULT 'MEMBER';

-- AlterTable
ALTER TABLE "reviews" DROP COLUMN "completedAt",
ADD COLUMN     "answers" JSONB,
ADD COLUMN     "conductedAt" TIMESTAMP(3),
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "duration" INTEGER,
ADD COLUMN     "questions" JSONB,
ADD COLUMN     "type" "ReviewType" NOT NULL DEFAULT 'HUMAN_REVIEW',
ALTER COLUMN "scheduledAt" DROP NOT NULL;

-- AlterTable
ALTER TABLE "seriousness_scores" ADD COLUMN     "lastCalculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "participationScore" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
ADD COLUMN     "punctualityScore" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
ADD COLUMN     "qualityScore" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
ADD COLUMN     "regularityScore" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
ADD COLUMN     "score" DOUBLE PRECISION NOT NULL DEFAULT 100.0;

-- AlterTable
ALTER TABLE "submissions" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "content" TEXT,
ADD COLUMN     "isLate" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "support_tickets" ADD COLUMN     "alreadyTried" TEXT,
ADD COLUMN     "moduleId" TEXT,
ADD COLUMN     "question" TEXT,
ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "responderId" TEXT;

-- CreateTable
CREATE TABLE "email_events" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "email" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "status" "EmailStatus" NOT NULL DEFAULT 'SENT',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_prereqs" (
    "moduleId" TEXT NOT NULL,
    "prerequisiteId" TEXT NOT NULL,

    CONSTRAINT "module_prereqs_pkey" PRIMARY KEY ("moduleId","prerequisiteId")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "website" TEXT,
    "logoUrl" TEXT,
    "isPartner" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_offers" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "requirements" TEXT,
    "location" TEXT,
    "contractType" TEXT,
    "durationMonths" INTEGER,
    "minGpa" DOUBLE PRECISION,
    "minSeriousness" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_applications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobOfferId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "internships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "jobOfferId" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "internships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT,
    "link" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "certificates_enrollmentId_key" ON "certificates"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_publicCode_key" ON "certificates"("publicCode");

-- CreateIndex
CREATE UNIQUE INDEX "exams_moduleId_key" ON "exams"("moduleId");

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_promoId_fkey" FOREIGN KEY ("promoId") REFERENCES "promos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_responderId_fkey" FOREIGN KEY ("responderId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_events" ADD CONSTRAINT "email_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_prereqs" ADD CONSTRAINT "module_prereqs_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_prereqs" ADD CONSTRAINT "module_prereqs_prerequisiteId_fkey" FOREIGN KEY ("prerequisiteId") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications" ADD CONSTRAINT "job_applications_jobOfferId_fkey" FOREIGN KEY ("jobOfferId") REFERENCES "job_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internships" ADD CONSTRAINT "internships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internships" ADD CONSTRAINT "internships_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internships" ADD CONSTRAINT "internships_jobOfferId_fkey" FOREIGN KEY ("jobOfferId") REFERENCES "job_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
