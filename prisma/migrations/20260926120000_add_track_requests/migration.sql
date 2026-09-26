-- CreateEnum
CREATE TYPE "TrackRequestStatus" AS ENUM ('PENDING', 'REVIEWING', 'GENERATED', 'PUBLISHED', 'REJECTED');

-- CreateTable
CREATE TABLE "track_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "currentLevel" TEXT,
    "background" TEXT,
    "weeklyHours" INTEGER,
    "deadline" TEXT,
    "context" TEXT,
    "domainId" TEXT,
    "status" "TrackRequestStatus" NOT NULL DEFAULT 'PENDING',
    "trackId" TEXT,
    "adminNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "track_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "track_requests_status_createdAt_idx" ON "track_requests"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "track_requests" ADD CONSTRAINT "track_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "track_requests" ADD CONSTRAINT "track_requests_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "domains"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "track_requests" ADD CONSTRAINT "track_requests_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
