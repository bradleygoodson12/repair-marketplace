/*
  Warnings:

  - You are about to drop the column `lastBiddingAlertAt` on the `ProProfile` table. All the data in the column will be lost.
  - You are about to drop the column `lastDeclineRateAlertAt` on the `ProProfile` table. All the data in the column will be lost.
  - You are about to drop the column `lastReviewQualityAlertAt` on the `ProProfile` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ProProfile" DROP COLUMN "lastBiddingAlertAt",
DROP COLUMN "lastDeclineRateAlertAt",
DROP COLUMN "lastReviewQualityAlertAt";

-- CreateTable
CREATE TABLE "AdminMonthlyReport" (
    "id" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "requestsPosted" INTEGER NOT NULL,
    "quotesSent" INTEGER NOT NULL,
    "bookingsCreated" INTEGER NOT NULL,
    "jobsCompleted" INTEGER NOT NULL,
    "newProSignups" INTEGER NOT NULL,
    "newCustomerSignups" INTEGER NOT NULL,
    "totalVerifiedProCount" INTEGER NOT NULL,
    "activeSubscriberCount" INTEGER NOT NULL,
    "quoteFeeRevenueCents" INTEGER NOT NULL,
    "unresolvedErrorCount" INTEGER NOT NULL,
    "openUserReportCount" INTEGER NOT NULL,
    "nonRespondingPros" JSONB NOT NULL,
    "lowRatingPros" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminMonthlyReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminMonthlyReport_periodStart_key" ON "AdminMonthlyReport"("periodStart");
