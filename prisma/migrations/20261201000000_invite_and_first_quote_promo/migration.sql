-- AlterTable
ALTER TABLE "ProProfile" ADD COLUMN     "firstQuoteFreeUsedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "feeWaivedAsPromo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PublicInvite" (
    "id" TEXT NOT NULL,
    "inviteeName" TEXT NOT NULL,
    "inviteeEmail" TEXT NOT NULL,
    "inviteePhone" TEXT,
    "role" "Role" NOT NULL,
    "inviterName" TEXT,
    "inviterEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PublicInvite_inviteeEmail_idx" ON "PublicInvite"("inviteeEmail");

