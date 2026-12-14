-- Guided projects (format IBM Skills Network) + jobs de génération IA asynchrones

-- CreateEnum
CREATE TYPE "GuidedProjectStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProjectRuntime" AS ENUM ('WEBCONTAINER', 'JUPYTERLITE', 'CONTAINER', 'NONE');

-- CreateEnum
CREATE TYPE "GuidedProjectProgressStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "GenerationJobStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "guided_projects" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "promise" TEXT NOT NULL,
    "previewDescription" TEXT,
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 45,
    "status" "GuidedProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "runtime" "ProjectRuntime" NOT NULL DEFAULT 'WEBCONTAINER',
    "starterFiles" JSONB,
    "environmentNotes" TEXT,
    "nextProjectId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guided_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_steps" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "expectedResult" TEXT NOT NULL,
    "hint" TEXT,
    "solution" TEXT,
    "checkCommand" TEXT,
    "checkFiles" JSONB,
    "checkTimeoutMs" INTEGER NOT NULL DEFAULT 30000,
    "isExercise" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guided_project_progresses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" "GuidedProjectProgressStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "currentStepOrder" INTEGER NOT NULL DEFAULT 1,
    "artifactId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "guided_project_progresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_step_progresses" (
    "id" TEXT NOT NULL,
    "progressId" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastOutput" TEXT,
    "passedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_step_progresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generation_jobs" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" "GenerationJobStatus" NOT NULL DEFAULT 'PENDING',
    "input" JSONB NOT NULL,
    "result" JSONB,
    "error" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "generation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guided_projects_code_key" ON "guided_projects"("code");

-- CreateIndex
CREATE INDEX "guided_projects_moduleId_idx" ON "guided_projects"("moduleId");

-- CreateIndex
CREATE INDEX "guided_projects_status_idx" ON "guided_projects"("status");

-- CreateIndex
CREATE UNIQUE INDEX "project_steps_projectId_order_key" ON "project_steps"("projectId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "guided_project_progresses_userId_projectId_key" ON "guided_project_progresses"("userId", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "project_step_progresses_progressId_stepId_key" ON "project_step_progresses"("progressId", "stepId");

-- CreateIndex
CREATE INDEX "generation_jobs_createdById_createdAt_idx" ON "generation_jobs"("createdById", "createdAt");

-- CreateIndex
CREATE INDEX "generation_jobs_status_idx" ON "generation_jobs"("status");

-- AddForeignKey
ALTER TABLE "guided_projects" ADD CONSTRAINT "guided_projects_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "modules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guided_projects" ADD CONSTRAINT "guided_projects_nextProjectId_fkey" FOREIGN KEY ("nextProjectId") REFERENCES "guided_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_steps" ADD CONSTRAINT "project_steps_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "guided_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guided_project_progresses" ADD CONSTRAINT "guided_project_progresses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guided_project_progresses" ADD CONSTRAINT "guided_project_progresses_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "guided_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_step_progresses" ADD CONSTRAINT "project_step_progresses_progressId_fkey" FOREIGN KEY ("progressId") REFERENCES "guided_project_progresses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_step_progresses" ADD CONSTRAINT "project_step_progresses_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "project_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
