-- AlterTable
ALTER TABLE "ProProfile" ADD COLUMN     "googleRating" DOUBLE PRECISION,
ADD COLUMN     "googleReviewCount" INTEGER,
ADD COLUMN     "googleReviewUrl" TEXT,
ADD COLUMN     "googleReviewsUpdatedAt" TIMESTAMP(3);
