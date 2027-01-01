-- AlterTable
ALTER TABLE "RepairDocument" ADD COLUMN     "engagementReportSentAt" TIMESTAMP(3),
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- Backfill: documents already SUBMITTED before this column existed have no
-- way to record the real submit time, so approximate with createdAt (upload
-- time) rather than leaving them stuck at NULL forever -- which would mean
-- they can never become eligible for the 24h engagement check-in this
-- migration is for. Only touches already-SUBMITTED rows; PROCESSING/FAILED
-- ones correctly stay NULL since they were never submitted at all.
UPDATE "RepairDocument" SET "submittedAt" = "createdAt" WHERE "status" = 'SUBMITTED' AND "submittedAt" IS NULL;
