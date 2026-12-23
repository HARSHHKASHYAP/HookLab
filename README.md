# HookLab Global

**CREATE. CONNECT. GROW.**

HookLab is a creative-services and creator-operations platform being built in practical stages.

## Links

- Public website: https://harshhkashyap.github.io/HookLab/
- Workspace: https://harshhkashyap.github.io/HookLab/app/
- API health: https://hooklab-api.onrender.com/api/health
- API database readiness: https://hooklab-api.onrender.com/api/health/ready

## Current implementation

| Area | Current state |
|---|---|
| Marketing website | Static preview published on GitHub Pages |
| API and database | Node.js, Express, TypeScript, Prisma and PostgreSQL; deployment must be checked in Render |
| Authentication | Email/password, bcrypt password hashes, signed JWTs and role-aware access |
| Workspace | Client, Creator, Staff and Admin role-aware views; preconfigured live API URL |
| Agency and Client Portal | Enquiries, briefs, projects, milestones, assigned tasks and project conversations; authenticated message sends and client brief submissions are rate-limited per account |
| Creator Marketplace | Creator profiles, opt-in public directory, brief assignment and creator enquiry workflow |
| Creator finance | Internal earnings ledger and status tracking; no money transfer |
| Billing | Invoice creation and manual payment records; no payment gateway or card collection |
| Social Media Studio | Organization-scoped content planner and DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED workflow; publishing is manual |
| AI Studio | Local creative toolkit with multiple hooks, short-form scripts, captions, CTAs and hashtag starters; admins/staff can transfer a generated caption into a Social Studio draft; no external AI model/API connected |
| Academy | Six courses, 40 lessons, practical tasks, learning outcomes, final projects and saved learner progress |
| Business Network | Public creator discovery, organization-owned brand/agency profiles, city/industry discovery and creator collaboration requests with a private creator inbox |
| Admin HQ | User, enquiry, project, billing, finance and activity views |
| AI course videos | Six planned intro videos; generation is waiting for Canva AI limit reset |
| Privacy and Terms | Published at `/privacy.html` and `/terms.html`, linked in the public footer |
| Automated social publishing, payment collection, private file uploads and external AI generation | Not implemented |

## Development checks

Run these checks before merging API or workspace changes:

```bash
npm install
npx prisma validate
npx prisma generate
npx prisma migrate deploy
RUN_API_INTEGRATION=true npm test
npm run typecheck
npm run build
node --check app/api.js
docker build -t hooklab-api:local .
```

The Business Network includes organization-scoped brand/agency profiles, public opt-in directory listings, HTTP(S)-only website links, creator collaboration requests, organization-scoped request history and creator accept/decline inbox actions, and accepted collaborations can be converted into tracked projects with an initial creator-assigned task. The built-in Node test suite covers organization profile isolation and public directory privacy, as well as project access, invoice settlement, delivery review, client final approval, creator earning calculations and payout-state transitions, plus Social Studio approval, publishing and future-date scheduling rules. Set `DATABASE_URL`, `JWT_SECRET` and `RUN_API_INTEGRATION=true` to run the API integration test against a migrated test database. GitHub Actions provisions a temporary PostgreSQL database, applies migrations, and runs the integration checks on relevant changes. The integration test creates disposable test records; use only a test database.

## Deployment and launch checks

1. Confirm the Render service is Live and its environment has `DATABASE_URL`, a strong `JWT_SECRET` (32+ characters), `CORS_ORIGIN=https://harshhkashyap.github.io`, and `NODE_ENV=production`.
2. Confirm `/api/health` responds and `/api/health/ready` reports database readiness.
3. Open the workspace, configure the public API URL and verify sign-in.
4. Verify the owner's Admin membership using the controlled process in [Admin setup](docs/ADMIN-SETUP.md). Set the exact owner User.id as PLATFORM_ADMIN_USER_ID in Render so only the platform owner can review unassigned public website enquiries. Public signups must never be able to choose Admin.
5. Complete the applicable role-based smoke tests in [Launch checklist](docs/LAUNCH-CHECKLIST.md).
6. Back up and plan migration of the Render Free PostgreSQL database before its expiry. Do not treat a free database as permanent.

## Free-tier and hosting limitations

- Render Free web services can sleep after inactivity and may take time to wake.
- Render Free PostgreSQL is temporary and expires after its provider-defined free period. Back up and migrate before expiry; verify the current date and terms in the provider dashboard.
- GitHub Pages is a static hosting service and is only a preview host here, not the long-term host for a commercial SaaS.
- Keep the monthly budget at ₹0 while validating the MVP. Do not add paid services without explicit approval.
- Never put database URLs, JWT secrets or customer data in GitHub, browser code, screenshots or chat.

## Production scope and safety

The current platform is an MVP foundation, not a completed security audit or a fully automated agency. Social publishing is manual, invoice payments are recorded manually, and creator earnings are an internal ledger. Before accepting substantial real-customer data, verify durable backups, monitoring and alerts, email verification, password reset/session revocation, public-form abuse protection, incident-response process.

## Repository layout

- `index.html` — public marketing website
- `app/index.html` and `app/api.js` — workspace UI and API client
- `src/` — Express API
- `prisma/` — PostgreSQL schema and migrations
- `docs/` — setup and launch documentation
