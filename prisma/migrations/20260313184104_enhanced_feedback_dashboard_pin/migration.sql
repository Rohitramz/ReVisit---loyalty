/*
  Warnings:

  - You are about to drop the column `favoriteDishId` on the `Transaction` table. All the data in the column will be lost.
  - You are about to drop the column `feedbackRating` on the `Transaction` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Restaurant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "pointsPerCurrencyUnit" INTEGER NOT NULL DEFAULT 10,
    "currencyUnit" INTEGER NOT NULL DEFAULT 100,
    "coverImageUrl" TEXT,
    "category" TEXT,
    "welcomeBonus" INTEGER NOT NULL DEFAULT 0,
    "bonusExpiryDays" INTEGER,
    "address" TEXT,
    "phone" TEXT,
    "tierConfig" TEXT,
    "milestoneEvery" INTEGER,
    "milestoneRewardId" TEXT,
    "dashboardPin" TEXT NOT NULL DEFAULT '1234',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Restaurant" ("address", "bonusExpiryDays", "category", "coverImageUrl", "createdAt", "currencyUnit", "id", "milestoneEvery", "milestoneRewardId", "name", "phone", "pointsPerCurrencyUnit", "tierConfig", "updatedAt", "welcomeBonus") SELECT "address", "bonusExpiryDays", "category", "coverImageUrl", "createdAt", "currencyUnit", "id", "milestoneEvery", "milestoneRewardId", "name", "phone", "pointsPerCurrencyUnit", "tierConfig", "updatedAt", "welcomeBonus" FROM "Restaurant";
DROP TABLE "Restaurant";
ALTER TABLE "new_Restaurant" RENAME TO "Restaurant";
CREATE TABLE "new_Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "membershipId" TEXT NOT NULL,
    "billAmount" REAL NOT NULL,
    "pointsAwarded" INTEGER NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'EARN',
    "expiresAt" DATETIME,
    "isExpired" BOOLEAN NOT NULL DEFAULT false,
    "visitNumber" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hasFeedback" BOOLEAN NOT NULL DEFAULT false,
    "feedbackData" TEXT,
    "favoriteDishIds" TEXT,
    CONSTRAINT "Transaction_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Transaction" ("billAmount", "createdAt", "expiresAt", "hasFeedback", "id", "isExpired", "membershipId", "pointsAwarded", "type", "visitNumber") SELECT "billAmount", "createdAt", "expiresAt", "hasFeedback", "id", "isExpired", "membershipId", "pointsAwarded", "type", "visitNumber" FROM "Transaction";
DROP TABLE "Transaction";
ALTER TABLE "new_Transaction" RENAME TO "Transaction";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
