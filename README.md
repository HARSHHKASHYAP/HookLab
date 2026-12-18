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
| Client / creator / admin workspace | Front-end preview with illustrative sample data |
| API authentication scaffold | Source code added; not deployed or audited |
| PostgreSQL schema | Prisma schema added; database not provisioned |\n| Private file storage | Not implemented |
| Payments and social publishing | Not implemented |

**Important:** The workspace preview is not a production application. It has no real accounts, database, uploads, payments, messaging or publishing. Do not enter private customer information. Do not treat sample projects, counts or campaign items as real client results.

## Planned next engineering stage

Build the secure backend (API, PostgreSQL, authentication, server-side role and tenant authorization, private asset storage, audit logs, backups and monitoring), then connect the portal UI to it. Deploying a production backend requires choosing and configuring hosting, database and storage services. Secrets must stay server-side and must never be committed to this repository.

## Repository structure

- `index.html` — public marketing site
- `app/index.html` — workspace UI preview
- `docs/COMPANY-AND-TECH-ROADMAP.md` — business and technical plan
