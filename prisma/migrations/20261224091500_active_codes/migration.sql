CREATE UNIQUE INDEX "active_paid_reward" ON "Redemption" ("membershipId","rewardId") WHERE "status"='PENDING' AND "source"='POINTS';
CREATE UNIQUE INDEX "active_voucher" ON "OfferRedemption" ("membershipId","offerId") WHERE "status"='PENDING';
