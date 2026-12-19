# HookLab Global

**CREATE. CONNECT. GROW.**

HookLab is a creative-services and creator-operations platform being launched in practical stages.

## Live links

- Public website: https://harshhkashyap.github.io/HookLab/
- Workspace: https://harshhkashyap.github.io/HookLab/app/
- API health: https://hooklab-api.onrender.com/api/health
- API database readiness: https://hooklab-api.onrender.com/api/health/ready

## Current implementation

| Area | Current state |
|---|---|
| Marketing website | Published on GitHub Pages |
| API | Node.js, Express, TypeScript on Render |
| Database | PostgreSQL via Prisma |
| Authentication | Email/password, bcrypt password hashes, signed 2-hour JWTs |
| Workspace | Client, Creator, Staff and Admin role-aware UI |
| Projects | Organization-scoped projects, milestones, assigned tasks and project conversations |
| Creator profiles | Creator self-service profile, completeness guidance, and opt-in public directory with live website directory |
| Enquiries | Public website forms and signed-in client briefs write consented leads to the API; clients can track their own briefs |
| Admin enquiries | Admin/Staff manage enquiries, update status and assign published creators; creators see only their assigned briefs and can update progress |
| Social Media Studio | Organization-scoped content calendar and DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED workflow; publishing is manual until official platform OAuth integrations are added |\n| AI Studio | Local creative-starter generator for short-form scripts and captions; no external AI model/API connected |\n| Academy | Six structured learning paths; lesson hosting, learner progress and certificates are future work |\n| Business Network | Public creator directory and creator discovery; brand/agency company profiles and direct collaboration marketplace are future work |\n| Agency & Client Portal | Service enquiry intake, client briefs, project delivery, messaging, invoices and manual payment ledger |\n| Admin HQ | Analytics, users, enquiries, finance and operations views |\n| File uploads, automated social publishing, payment collection and AI video/image generation | Not implemented yet |

## Launch-critical setup

1. Set Render environment variables: `DATABASE_URL`, `JWT_SECRET` (at least 32 characters), `CORS_ORIGIN=https://harshhkashyap.github.io`, and `NODE_ENV=production`.
2. Verify `/api/health/ready` returns `{"status":"ready","service":"hooklab-api"}`.
3. Open the workspace, save the API URL `https://hooklab-api.onrender.com`, and sign in.
4. Promote the verified owner membership to `ADMIN` using the controlled SQL procedure in [Admin setup](docs/ADMIN-SETUP.md). Public signups must never be able to choose Admin.
5. Creator assignment uses the additive migration `20261219200000_creator_assignments`; Render applies it during deploy through `prisma migrate deploy`. Verify the API deployment and `/api/health/ready` before testing client briefs or creator assignments.
5. Complete the smoke tests in [Launch checklist](docs/LAUNCH-CHECKLIST.md).

## Free-tier limitations and important warnings

- Render Free web services can sleep after inactivity and may take time to wake.
- Render Free PostgreSQL is temporary and expires after its provider-defined free period. Do not rely on it for permanent customer records. Back up and migrate to a durable database before the expiry date; verify the provider's current terms in its dashboard.
- GitHub Pages is a static hosting service and is not intended for a commercial SaaS backend. Keep it as a temporary preview if needed; choose suitable hosting before scaling commercial operations.
- Do not put database URLs, JWT secrets, or customer data in GitHub, browser code, screenshots, or chat.

## Security and production scope

The API includes password hashing, role checks, organization-scoped project queries, authentication rate limiting, request validation, CORS and security headers. This is an MVP foundation, not a completed independent security audit. Before handling sensitive or high-volume customer data, add and verify durable backups, monitoring/alerts, email verification, password reset, session revocation/refresh, abuse protection/CAPTCHA for public forms, privacy/terms pages, and an incident-response process.

## Repository layout

- `index.html` — public marketing website
- `app/index.html` and `app/api.js` — workspace UI and API client
- `src/` — Express API
- `prisma/` — PostgreSQL schema and migrations
- `docs/` — setup and launch documentation
