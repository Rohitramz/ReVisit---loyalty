-- AlterTable
ALTER TABLE "OfferRedemption" ADD COLUMN "expiresAt" DATETIME;

-- CreateIndex
CREATE INDEX "OfferRedemption_expiresAt_status_idx" ON "OfferRedemption"("expiresAt", "status");
