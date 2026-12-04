-- AlterTable
ALTER TABLE "ActionLog" ADD COLUMN "attendanceCount" INTEGER;
ALTER TABLE "ActionLog" ADD COLUMN "baselineWaveLabel" TEXT;
ALTER TABLE "ActionLog" ADD COLUMN "ownerRole" TEXT;
ALTER TABLE "ActionLog" ADD COLUMN "sessionsHeld" INTEGER;
ALTER TABLE "ActionLog" ADD COLUMN "targetIndicator" TEXT;

