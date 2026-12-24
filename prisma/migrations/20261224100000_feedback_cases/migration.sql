-- CreateTable
CREATE TABLE "FeedbackCase" (
    "visitId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'New',
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    "replies" TEXT NOT NULL DEFAULT '[]',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeedbackCase_pkey" PRIMARY KEY ("visitId")
);

-- AddForeignKey
ALTER TABLE "FeedbackCase" ADD CONSTRAINT "FeedbackCase_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

