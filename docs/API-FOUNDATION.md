# HookLab API Foundation

This folder is the first backend scaffold. It is source code, not a deployed API.

## Included
- Express + TypeScript API
- PostgreSQL data model using Prisma
- Password hashing with bcrypt
- Short-lived JWT access tokens
- Registration creates a client or creator user and a workspace
- Creator profiles with explicit public-directory opt-in
- Login and current-user endpoint
- Public lead intake with explicit consent validation
- Organization-scoped project listing, creation and updates
- Organization-scoped admin/staff lead listing
- Helmet, CORS allowlist, JSON body limit and basic rate limiting

## Local setup
1. Install Node.js 20 or newer and PostgreSQL.
2. Copy `.env.example` to `.env`.
3. Set a real PostgreSQL `DATABASE_URL`, and generate a random `JWT_SECRET` with at least 32 characters.
4. Run `npm install`.
5. Run `npm run db:generate` then `npm run db:push`.
6. Run `npm run dev`.
7. Check `GET http://localhost:4000/api/health`.

## API routes
- `GET /api/health`
- `POST /api/auth/register` — name, email, phone?, organizationName, password (minimum 12 chars), accountType? (`CLIENT` or `CREATOR`; defaults to `CLIENT`)
- `POST /api/auth/login` — email, password
- `GET /api/auth/me` — Bearer access token
- `POST /api/leads` — name, phone, email?, brand?, service?, message?, consent:true
- `GET /api/leads` — ADMIN or STAFF token only; results are restricted to the token organization (public enquiries are currently unassigned)
- `GET /api/projects` — authenticated members; returns projects in their organization only
- `POST /api/projects` — ADMIN, STAFF or CLIENT; creates a project in the authenticated organization
- `PATCH /api/projects/:projectId` — ADMIN or STAFF; updates only a project in the authenticated organization
- `GET /api/creators/public` — public directory; returns only profiles with `isPublic=true` (optional `?city=` filter)
- `GET /api/creators/me` — CREATOR token; returns the current creator profile
- `PUT /api/creators/me` — CREATOR token; creates or updates the current creator profile

## Important security work before production
This is a starter scaffold and has not been security-audited or deployed. Before real customers:
- Add email verification, password reset, refresh-token rotation/revocation and MFA for privileged accounts. Creator profiles are private by default; creators must explicitly enable `isPublic` before directory listing.
- Implement organization membership selection for users in multiple workspaces and re-check active membership/role server-side on every request. Project and lead reads/updates are organization-scoped in this foundation; public enquiries still need a deliberate assignment/triage workflow. Never trust a role or organization ID supplied by the browser.
- Add CAPTCHA/bot protection and abuse monitoring to public lead intake.
- Add audit events, structured logging with PII redaction, monitoring, tested backups and restore drills.
- Add secure private object storage and signed download/upload URLs.
- Add CSRF-safe session strategy if browser cookies are introduced; keep access tokens out of persistent browser storage where possible.
- Add automated unit, integration, authorization and dependency/security tests.
- Set production CORS origins, HTTPS, secret manager and database network restrictions.
- Add privacy notice, data retention/deletion/export and support process.

## Deployment note
GitHub Pages only hosts static files. It cannot run this Node API or PostgreSQL. Deploy the API and database to a separate trusted hosting provider, configure environment secrets there, then point the frontend API base URL to that deployment. Do not commit real credentials or paste them into chat.


## Workspace frontend integration

The static workspace at `app/` includes `api.js`, which can connect to a separately deployed API:
- API health check: `GET /api/health`
- Sign in: `POST /api/auth/login`
- Current account: `GET /api/auth/me`
- Workspace projects: `GET /api/projects`
- Creator's own profile: `GET /api/creators/me`

Enter the API origin in the workspace connection panel. The access token is held in JavaScript memory only and is cleared on page refresh or sign-out; it is not written to browser storage. The API origin is kept in sessionStorage for convenience. Configure `CORS_ORIGIN` on the API to include the exact deployed workspace origin. A live connection requires the API and PostgreSQL to be deployed and configured first.


## Container deployment

A production Dockerfile is included at the repository root. It builds the TypeScript API, installs production dependencies, and runs `prisma migrate deploy` before starting the server. The first migration is checked into `prisma/migrations/`.

Required runtime environment variables:
- `DATABASE_URL`: PostgreSQL connection URL from the hosting provider.
- `JWT_SECRET`: random secret of at least 32 characters; keep it in the host's secret manager.
- `CORS_ORIGIN`: exact comma-separated browser origins, e.g. `https://harshhkashyap.github.io`.
- `NODE_ENV=production`.
- `PORT`: supplied by the container platform (defaults to 4000).

Configure the host's health check to `/api/health/ready` (HTTP 200 only when PostgreSQL is reachable). `/api/health` is a liveness endpoint and does not prove database connectivity.

Deployment sequence:
1. Provision a managed PostgreSQL database and a container/web service in the same region/network where possible.
2. Set the environment variables in the host dashboard; never add real secrets to GitHub.
3. Deploy the repository using its root Dockerfile.
4. Confirm `/api/health/ready` returns `{"status":"ready","service":"hooklab-api"}`.
5. Set the workspace API base URL to the deployed HTTPS API origin and ensure `CORS_ORIGIN` matches the GitHub Pages origin exactly.
6. Test registration, login, project isolation and creator privacy before inviting real users.

The repository is deployment-ready but not deployed: no hosting provider, database instance, credentials, or domain have been provisioned by this change. Backups, restore drills, monitoring, email verification, password reset, MFA and a security review remain required before real customer data.
