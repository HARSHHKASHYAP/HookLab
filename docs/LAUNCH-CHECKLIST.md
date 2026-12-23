# HookLab MVP launch checklist

Use this checklist before announcing the MVP publicly. A successful build or login alone does not prove every feature works.

## 1. Automated checks

- [x] Previous verified API quality baseline passed Prisma validation, Prisma Client generation, unit/integration tests, TypeScript type-check, production build and workspace JavaScript syntax. The current consolidated sprint branch still requires its own final verification.
- [x] Latest production Docker image build passed in the API quality workflow (commit 4099d35).
- [x] Unit tests cover project access, invoice settlement, delivery review, client final approval, creator earning calculations and payout-state transitions, plus Social Studio review/publishing rules and future-date scheduling validation.
- [x] API integration tests run against an isolated PostgreSQL service: registration/login, duplicate signup, Admin self-promotion rejection, role permissions, client brief routing to the platform owner, client project/invoice privacy, creator task/message access, inactive creator publication guards, sequential Academy progress and final-delivery approval guards.
- [x] Latest static site deployment completed successfully on GitHub Pages.
- [x] Owner confirmed the live workspace Check API action reports API and database ready.
- [ ] Complete live Client, Creator and Admin role-based smoke tests.

## 2. Hosting and database

- [x] Render service is responding; owner confirmed `/api/health/ready` returns `status: ready`.
- [ ] Confirm the Render environment variables and deployment settings in the provider dashboard.
- [ ] Render environment has `DATABASE_URL`, `JWT_SECRET` (32+ characters), `CORS_ORIGIN=https://harshhkashyap.github.io`, and `NODE_ENV=production`.
- [ ] `https://hooklab-api.onrender.com/api/health` responds with status ok.
- [x] `https://hooklab-api.onrender.com/api/health/ready` returns status ready (owner-confirmed).
- [x] Added owner-operated PostgreSQL backup and restore instructions in [DATABASE-BACKUP-RESTORE.md](DATABASE-BACKUP-RESTORE.md).
- [ ] Owner must create a real production backup, store it securely off-provider, and verify a restore in a separate database.
- [ ] Record the Render Free PostgreSQL expiry date in the provider dashboard and migrate before expiry.

## 3. Owner/Admin access

Public signup deliberately allows only Client or Creator roles. Never change this to allow users to self-select Admin.

After the owner has registered with the intended email, a trusted database owner must run the SQL in [ADMIN-SETUP.md](ADMIN-SETUP.md), replacing the placeholder with the exact owner email. Verify exactly one membership row was updated, then sign out and sign back in. Keep database credentials private.

## 4. Role-based smoke tests

- [ ] Client can sign in and sees only their organization.
- [ ] Client can create a project and see it after refresh/re-login.
- [ ] Client can submit a brief and see only their own briefs.
- [ ] Client cannot access Admin/Staff enquiries or another organization's records.
- [ ] Creator can save a profile and opt into/out of the public directory.
- [ ] Public Creator Network shows only published creator profiles.
- [ ] Admin can assign a brief to a published creator; only that creator sees the assigned brief.
- [ ] Creator can update assigned enquiry/task progress; Admin can see the update.
- [ ] Admin/Staff can convert an enquiry into a project without creating duplicates.
- [ ] Admin/Staff can manage project milestones, tasks and project messages.
- [ ] Client can view project progress and participate in permitted project conversations.
- [ ] Admin/Staff can create content in Social Media Studio and send it for review.
- [ ] Client can approve or reject only content awaiting review in their organization.
- [ ] Admin/Staff can schedule approved content and mark it published only after the workflow checks pass; actual social publishing remains manual.
- [ ] Learner can enroll in each Academy course, open lessons, save progress and complete the course.
- [ ] Creator can use the local AI creative starter and review generated draft copy.
- [ ] Admin can create invoices and record manual payment entries; no actual payment collection is implied.
- [ ] Admin can view analytics, activity and finance records.
- [ ] Invalid login, missing fields and unauthorized requests fail safely.
- [ ] Test records are clearly identified and removed where appropriate before public promotion.

## 5. External integrations and launch boundaries

- [ ] Payment gateway: requires an owner-controlled merchant account, provider verification and explicit authorization; currently not connected.
- [ ] Social platform OAuth/publishing: requires official app registrations, user authorization and platform review where applicable; currently not connected.
- [ ] Email verification and password reset: not implemented.
- [ ] Private media/file uploads and durable asset storage: not implemented.
- [ ] Six Academy intro videos: waiting for Canva AI limit reset; do not purchase an upgrade without approval.
- [x] Privacy policy and terms pages are published in the repository and linked from the public site footer.
- [ ] Confirm customer-support response ownership, monitoring/alerts, backup restore and security review before full commercial launch.

## 6. Launch decision

Only announce the MVP as accepting real customers after all applicable smoke tests pass, owner Admin access is verified, data backup/retention is understood, and the team can respond to enquiries. Until then, label it an early-access preview. Keep GitHub Pages as a temporary static preview, not the long-term commercial SaaS host.
