-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "demoGroup" TEXT,
ADD COLUMN     "stampRule" TEXT;

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "stampCycles" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "stamps" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "receipt" TEXT;

-- CreateIndex
CREATE INDEX "Restaurant_demoGroup_idx" ON "Restaurant"("demoGroup");
