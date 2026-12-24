ReVisit | Batch 1 | Windows
===========================
This is a portfolio version of Rohitramz/ReVisit---loyalty at 65eb0f0.
The complete updated project is in ReVisit---loyalty. Use that folder for
local testing OR use the helper below to apply the same changes to a Git clone.
Do not upload the outer ZIP folder to GitHub.

1. Prepare the branch
Extract the ZIP to a short path, for example C:\ReVisit. Install Git for
Windows from https://git-scm.com/download/win if you don't have it.
Read Prepare-ReVisit.cmd in Notepad if you like, then double-click it.
The helper clones main, verifies the base version and stages the patch on
revisit-batch-1. It does not commit, upload or change your current checkout.
If main changed, stop and rebase the patch before publishing.

Manual alternative from Terminal in the extracted folder (run one at a time,
stop on errors and check git rev-parse HEAD matches the base listed below):

git clone -c core.autocrlf=false --single-branch --branch main https://github.com/Rohitramz/ReVisit---loyalty.git review-branch
cd review-branch
git rev-parse HEAD
Expected 65eb0f035f1355ba1c8f839cf2ffa697c7a3a50c
git switch -c revisit-batch-1
git apply --check --index ../batch1.patch
git apply --index ../batch1.patch

2. Prepare Vercel before pushing
Open https://vercel.com/dashboard and choose the project connected to this
repository. Check Settings > Git. Leave the production branch set to main.
Create an empty PostgreSQL database dedicated to this demo, for example a
new project at https://console.neon.tech. Copy its direct connection string,
including sslmode=require. Keep it private. Do not use a live café database.
In Vercel project settings, open Environment Variables. Set these for Preview:
  DATABASE_URL         the new PostgreSQL connection string
  REVISIT_SAMPLE_DB    confirmed
Keep existing Production settings unchanged. If another preview needs its
own DB, create the branch on GitHub from main first and scope the variables
to revisit-batch-1. Do not overwrite variables used by other applications.
The confirmation flag acknowledges your DB choice. It cannot check whether
the database is empty. vercel.json runs npm run vercel-build, which applies
migrations. No separate seed or manual SQL is required.

3. Publish the branch
Open the new review-branch folder in Explorer, right-click empty space and
choose Open in Terminal. Run each line separately:

git status
git commit -m "Add isolated ReVisit demo, points statements and voucher campaigns"
git push -u origin revisit-batch-1

If Git asks who you are, set git config user.name "Your name" and
git config user.email "Your GitHub email" with your own details in that
folder, then retry the commit. Sign in to GitHub in the browser if prompted.
Never paste a token or a database URL into chat or commit your .env.
The branch and commit will be visible in your public repository.

4. Test the preview
In Vercel > Deployments open the preview for revisit-batch-1. If there is
no deployment, check the linked Git project or import the branch from
the Deployments screen. If variables changed, redeploy after saving.
Open the root URL and keep using the same browser.
  * Staff checkout > leave Asha's phone filled in > enter 500 and award.
    Visit five unlocks filter coffee. Redeem the code under Redeem Reward.
    The free reward costs zero. Trying the same code again should fail.
  * Sample > Switch role > Customer wallet > History shows the statement.
    Claim a points reward and try cancelling before checkout.
  * Owner dashboard > Messaging > All > attach 20% off > Save draft.
    Load the draft and send. Switch role > Inbox > View offer > Claim code.
    Choose Use at staff checkout, enter 500 and Validate & Apply Offer.
    Owner dashboard > Messaging shows a redemption and a reported bill.
    This is gross bill value, not incremental revenue or a payment.
  * Use Reset to start again. Try an incognito window for a second café.

5. Share
For a review, check the preview root URL in an incognito window signed out
of Vercel. If protected, use a Vercel shareable link if available and test it.
Share the root only. A particular wallet or dashboard URL needs its session.
For your existing public domain, first decide whether to replace the current
sign-in experience. This branch is demo-only and turns off normal phone login.
If you want it on that domain, save old settings, set the same two variables
for Production using a separate empty demo database, then merge a pull request
from revisit-batch-1 to main and check the production deployment. For rollback,
restore previous variables and redeploy the previous version. Never migrate the
original database for this demo. Leave the PR unmerged to retain the original.

Optional local run (Node 22 or 24, npm and a separate test PostgreSQL DB)
Open Terminal in ReVisit---loyalty. Put DATABASE_URL="your direct connection
string" in a file named .env at the project root. Use your actual URL.
Run one command at a time:
  npm ci
  npm run vercel-build
  npm run start -- -p 3033
Open http://localhost:3033. In another terminal in the same folder you can
run node scripts/test-sample.mjs to exercise the APIs against localhost.
Use Ctrl+C to stop the server. Do not run the original prisma/seed.ts.

Scope
Sessions last 24 hours, with stale sample data cleaned on later starts.
This is a demo with all three roles available to every visitor. Use aliases.
No real restaurant data, payment processor, SMS or WhatsApp is required.
Original planning files may refer to earlier features or deployment steps.
For this version follow these instructions. Monitor hosting and DB usage.
