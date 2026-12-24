# HookLab MVP launch checklist

Use this checklist before announcing the MVP publicly. A successful build or login alone does not prove every live feature works.

## 1. Automated checks

- [x] Consolidated development batch merged to `main` (PR #19).
- [x] PR quality workflow passed Prisma validation, Prisma Client generation, isolated PostgreSQL migrations, unit/API integration tests, TypeScript type-check, production build, workspace JavaScript syntax and production Docker build.
- [ ] Confirm the post-merge `main` push workflow is green after PR #19.
- [x] Automated integration coverage includes registration/login, duplicate signup, Admin self-promotion rejection, role permissions, client brief routing to platform owner, client project/invoice privacy, creator task/message access, inactive creator publication guards, sequential Academy progress and final-delivery approval guards.
- [x] Latest recorded GitHub Pages deployment completed successfully; confirm the live site after any new frontend deployment.
- [ ] Complete live Client, Creator, Staff and platform-owner Admin role-based smoke tests.

## 2. Hosting and database

- [ ] Confirm the Render service is Live and review production environment/deployment settings in the provider dashboard.
- [ ] Confirm `DATABASE_URL`, a strong `JWT_SECRET` (32+ characters), `CORS_ORIGIN=https://harshhkashyap.github.io` and `NODE_ENV=production` are set server-side. Never paste secret values into chat or GitHub.
- [ ] Verify `https://hooklab-api.onrender.com/api/health` responds with status ok.
- [ ] Verify `https://hooklab-api.onrender.com/api/health/ready` reports database readiness.
- [x] Owner-operated PostgreSQL backup and restore instructions are documented in [DATABASE-BACKUP-RESTORE.md](DATABASE-BACKUP-RESTORE.md).
- [ ] Owner creates a real production backup, stores it securely off-provider and verifies a restore in a separate database.
- [ ] Record the Render Free PostgreSQL expiry date in the provider dashboard and migrate before expiry.

## 3. Owner/Admin access

- [x] Public signup does not allow users to self-select Admin.
- [ ] Follow [ADMIN-SETUP.md](ADMIN-SETUP.md) to promote the intended owner account through a trusted database session.
- [ ] Verify exactly one intended owner membership is ADMIN and the exact owner `User.id` is configured as `PLATFORM_ADMIN_USER_ID` in Render.
- [ ] Restart/redeploy after environment changes; sign out/in and verify Admin HQ plus platform-wide unassigned enquiry access.
- [ ] Confirm an unrelated organization Admin cannot access platform-wide enquiries or moderation.

## 4. Live role-based smoke tests

- [ ] Client can sign in and sees only their organization.
- [ ] Client can create a project and see it after refresh/re-login.
- [ ] Client can submit a brief and see only their own briefs.
- [ ] Client cannot access Admin/Staff enquiries or another organization's records.
- [ ] Creator can save a profile and opt into/out of the public directory.
- [ ] Public Creator Network shows only published creator profiles.
- [ ] Admin can assign a brief to a published creator; only that creator sees the assignment.
- [ ] Creator can update assigned enquiry/task progress; Admin can see the update.
- [ ] Admin/Staff can convert an enquiry into a project without creating duplicates.
- [ ] Admin/Staff can manage project milestones, tasks and project messages.
- [ ] Client can view project progress and participate in permitted project conversations.
- [ ] Admin/Staff can create Social Studio content and send it for review.
- [ ] Client can approve or reject only content awaiting review in their organization.
- [ ] Admin/Staff can schedule approved content and mark it published only after workflow checks pass; actual social publishing remains manual.
- [ ] Learner can enroll in each Academy course, open lessons, save progress and complete the course.
- [ ] Creator can use the local AI creative starter and review generated draft copy.
- [ ] Admin can create invoices and record manual payment entries; no actual payment collection is implied.
- [ ] Admin can view analytics, activity and finance records.
- [ ] Invalid login, missing fields and unauthorized requests fail safely.
- [ ] Test records are clearly identified and removed where appropriate before public promotion.

## 5. External integrations and launch boundaries

- [ ] Payment gateway: requires an owner-controlled merchant account, provider approval and explicit authorization; not connected.
- [ ] Social platform OAuth/publishing: requires official app registrations, user authorization and platform review where applicable; not connected.
- [ ] Email verification and password reset: not implemented.
- [ ] Private media/file uploads and durable asset storage: not implemented.
- [ ] External AI generation: not connected; AI Studio currently uses local templates.
- [ ] Six Academy intro videos: waiting for Canva AI limit reset; do not purchase an upgrade without approval.
- [x] Privacy policy and terms pages are published in the repository and linked from the public site footer.
- [ ] Confirm customer-support response ownership, monitoring/alerts, backup restore and security review before full commercial launch.

## 6. Launch decision

Only announce the MVP as accepting real customers after all applicable smoke tests pass, owner Admin access is verified, data backup/retention is understood, and the team can respond to enquiries. Until then, label it an early-access preview. Keep GitHub Pages as a temporary static preview, not the long-term host for a commercial SaaS.
