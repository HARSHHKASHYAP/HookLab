# HookLab MVP launch checklist

Use this checklist before announcing the MVP publicly. A successful build or login alone does not prove every feature works.

## 1. Hosting and database

- [ ] Render service is Live.
- [ ] Render environment has `DATABASE_URL`, `JWT_SECRET` (32+ characters), `CORS_ORIGIN=https://harshhkashyap.github.io`, and `NODE_ENV=production`.
- [ ] `https://hooklab-api.onrender.com/api/health/ready` returns `status: ready`.
- [ ] Confirm database backups/export are possible.
- [ ] Record the Render Free PostgreSQL expiry date in the provider dashboard and migrate before expiry. Do not assume the free database is permanent.

## 2. Owner/Admin access

Public signup deliberately allows only Client or Creator roles. Never change this to allow users to self-select Admin.

After the owner has registered with the intended email, a trusted database owner must run the SQL in [ADMIN-SETUP.md](ADMIN-SETUP.md), replacing the placeholder with the exact owner email. Verify one membership row was updated, then sign out and sign back in. Keep database credentials private.

## 3. Smoke tests

- [ ] Client can sign in and see their workspace.
- [ ] Client can create a project and see it after refresh/re-login.
- [ ] Client can submit a project brief from My enquiries and see only their own submitted briefs.
- [ ] Client brief requires consent and a valid contact phone.
- [ ] Client cannot access Admin/Staff enquiries.
- [ ] Creator account can save its profile.
- [ ] Creator can opt in to the public directory; verify it appears publicly.
- [ ] Creator can opt out; verify it no longer appears publicly.
- [ ] Admin can assign a client brief to a published creator.
- [ ] Assigned creator sees the brief in Assigned enquiries, but other creators do not.
- [ ] Creator can update their assigned enquiry status; Admin can see the change.
- [ ] Public website Creator Network shows published creator profiles and portfolio links.
- [ ] Public contact form stores a test enquiry with consent.
- [ ] Public creator application stores a test enquiry with consent.
- [ ] Admin can see unassigned public enquiries; Client cannot.
- [ ] Admin can assign and unassign creators without changing lead ownership or exposing another organization’s records.
- [ ] Admin can convert an enquiry into a project; the project appears in Projects and the enquiry is marked WON.
- [ ] Admin/Staff can add milestones with deadlines and update milestone status.
- [ ] Project progress percentage updates from completed milestones; clients can view progress.
- [ ] Converting the same enquiry again does not create a duplicate project.
- [ ] Invalid login, missing fields and unauthorised requests fail safely.
- [ ] Test records are clearly identified and removed where appropriate before public promotion.

## 4. Public launch boundaries

The current MVP does not include payments, automated social publishing, private file uploads, full social-media management, AI production tools, email verification, password reset, or a completed security audit. Do not advertise these as available.

Use GitHub Pages only as a temporary static preview if needed. GitHub Pages is not intended for a commercial SaaS service. Before scaling, move the public site to hosting appropriate for a commercial product and add durable database hosting, backups, monitoring, privacy/terms pages, and abuse protection.

## 5. Launch decision

Only announce the MVP as accepting real customers after all applicable smoke tests pass, the owner Admin account is verified, data backup/retention is understood, and the team can respond to enquiries. Until then, label it an early-access preview.
