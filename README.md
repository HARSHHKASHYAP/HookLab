# HookLab

**CREATE. CONNECT. GROW.**

HookLab is being built as a creative operations platform for businesses and creators.

## Live projects

- Public website: https://harshhkashyap.github.io/HookLab/
- Workspace preview: https://harshhkashyap.github.io/HookLab/app/
- Company and technology roadmap: [docs/COMPANY-AND-TECH-ROADMAP.md](docs/COMPANY-AND-TECH-ROADMAP.md)

## Current status

| Component | Status |
|---|---|
| Public marketing website | Published as a static GitHub Pages site |
| WhatsApp enquiry handoff | Front-end handoff; user confirms and sends in WhatsApp |
| Client / creator / admin workspace | Dashboard UI with API sign-in integration; sample preview remains available |
| API authentication scaffold | Source code added; not deployed or audited |
| PostgreSQL schema | Prisma schema added; database not provisioned |\n| Private file storage | Not implemented |
| Payments and social publishing | Not implemented |

**Important:** The workspace now includes an API client (`app/api.js`) for `/api/health`, `/api/auth/login`, `/api/auth/me`, `/api/projects` and `/api/creators/me`. It keeps the access token in memory only. Until the API and database are deployed and security-reviewed, this is still a preview; live sign-in will not work against a production service yet. Uploads, payments, messaging and social publishing are not connected. Do not enter private customer information. Do not treat sample projects, counts or campaign items as real client results.

## Docker deployment foundation

A root `Dockerfile`, PostgreSQL initial migration, Prisma migration command and database readiness endpoint are now included. See [docs/API-FOUNDATION.md](docs/API-FOUNDATION.md) for required environment variables and deployment steps. The API and database are not hosted yet; provisioning a provider and database is a separate step.

## Planned next engineering stage

Build the secure backend (API, PostgreSQL, authentication, server-side role and tenant authorization, private asset storage, audit logs, backups and monitoring), then connect the portal UI to it. Deploying a production backend requires choosing and configuring hosting, database and storage services. Secrets must stay server-side and must never be committed to this repository.

## Repository structure

- `index.html` — public marketing site
- `app/index.html` — workspace UI preview
- `docs/COMPANY-AND-TECH-ROADMAP.md` — business and technical plan
