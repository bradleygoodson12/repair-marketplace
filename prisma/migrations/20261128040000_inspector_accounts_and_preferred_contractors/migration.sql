-- CreateEnum
CREATE TYPE "PreferredContractorStatus" AS ENUM ('INVITED', 'JOINED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'INSPECTOR';

-- AlterTable
ALTER TABLE "InspectorPartner" ADD COLUMN     "userId" TEXT;

-- CreateTable
CREATE TABLE "PreferredContractor" (
    "id" TEXT NOT NULL,
    "submittedByUserId" TEXT,
    "submittedByInspectorId" TEXT,
    "contractorName" TEXT NOT NULL,
    "contractorEmail" TEXT NOT NULL,
    "contractorPhone" TEXT,
    "categoryId" TEXT,
    "status" "PreferredContractorStatus" NOT NULL DEFAULT 'INVITED',
    "joinedProProfileId" TEXT,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinedAt" TIMESTAMP(3),

    CONSTRAINT "PreferredContractor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PreferredContractor_submittedByUserId_idx" ON "PreferredContractor"("submittedByUserId");

-- CreateIndex
CREATE INDEX "PreferredContractor_submittedByInspectorId_idx" ON "PreferredContractor"("submittedByInspectorId");

-- CreateIndex
CREATE INDEX "PreferredContractor_contractorEmail_idx" ON "PreferredContractor"("contractorEmail");

-- CreateIndex
CREATE UNIQUE INDEX "InspectorPartner_userId_key" ON "InspectorPartner"("userId");

-- AddForeignKey
ALTER TABLE "InspectorPartner" ADD CONSTRAINT "InspectorPartner_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferredContractor" ADD CONSTRAINT "PreferredContractor_submittedByUserId_fkey" FOREIGN KEY ("submittedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferredContractor" ADD CONSTRAINT "PreferredContractor_submittedByInspectorId_fkey" FOREIGN KEY ("submittedByInspectorId") REFERENCES "InspectorPartner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferredContractor" ADD CONSTRAINT "PreferredContractor_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferredContractor" ADD CONSTRAINT "PreferredContractor_joinedProProfileId_fkey" FOREIGN KEY ("joinedProProfileId") REFERENCES "ProProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

