-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "reviewRequestSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ProProfile" ADD COLUMN     "quoteCreditCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "referralRewardGrantedAt" TIMESTAMP(3),
ADD COLUMN     "referredByProProfileId" TEXT;

-- AddForeignKey
ALTER TABLE "ProProfile" ADD CONSTRAINT "ProProfile_referredByProProfileId_fkey" FOREIGN KEY ("referredByProProfileId") REFERENCES "ProProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
