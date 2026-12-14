-- CreateTable
CREATE TABLE "MarketRequest" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "zip" TEXT NOT NULL,
    "cityLabel" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketRequest_zip_idx" ON "MarketRequest"("zip");

-- CreateIndex
CREATE INDEX "MarketRequest_createdAt_idx" ON "MarketRequest"("createdAt");
