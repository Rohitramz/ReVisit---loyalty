-- AlterTable
ALTER TABLE "Reward" ADD COLUMN     "retail" DOUBLE PRECISION,
ADD COLUMN     "unitCost" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Redemption" ADD COLUMN     "fulfilledCost" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "triggerKey" TEXT;

-- AlterTable
ALTER TABLE "OfferRedemption" ADD COLUMN     "discount" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "control" TEXT NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "Journey" (
    "restaurantId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "threshold" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "offerId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Journey_pkey" PRIMARY KEY ("restaurantId","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "Message_triggerKey_key" ON "Message"("triggerKey");

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
