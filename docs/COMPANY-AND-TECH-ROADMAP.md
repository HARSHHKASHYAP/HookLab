# HOOKLAB — Company & Technology Blueprint
Version 1.1 · Updated 24 December 2026
Repository: HARSHHKASHYAP/HookLab

## North star
Build a global creative-technology company from India: one connected platform where businesses plan and buy creative services, creators find collaborations, teams deliver work, and customers use practical marketing software.

**Positioning:** Creative operations for businesses and creators.  
**Tagline:** CREATE. CONNECT. GROW.  
**Operating principle:** Earn trust through excellent services first; productize repeated workflows; scale only after retention, delivery quality and unit economics are proven.

## Current product reality
HookLab is no longer a static-only prototype. The repository contains a deployed static public website, a Node.js/TypeScript/Express API, PostgreSQL persistence through Prisma, a role-aware workspace, and the workflows listed below. The public website/workspace use GitHub Pages; the API is hosted separately on Render. Hosting and database readiness must still be checked in their provider dashboards.

### Implemented product areas
1. **Agency / Client Portal:** enquiries and briefs, organization-scoped projects, milestones, assigned tasks, project conversations, delivery review and client final approval.
2. **Creator Marketplace:** creator profiles, opt-in public directory, brief assignment, creator enquiry workflow, collaboration requests and creator inbox.
3. **Creator operations:** creator task progress, delivery submissions/review and an internal earnings ledger/status tracking. The ledger does not transfer money.
4. **Social Media Studio:** organization-scoped content planning and DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED workflow, including future-date validation and editable scheduled dates. Publishing remains manual; there is no connected social OAuth/publisher.
5. **AI Studio:** local creative starter for hooks, short scripts, captions, CTAs and hashtag ideas, with caption handoff to Social Studio. It uses local templates; no external AI model/API is connected.
6. **Academy:** six courses, 40 lessons, practical tasks, learning outcomes, final projects and saved learner progress.
7. **Business Network:** organization-owned brand/agency profiles, opt-in public discovery and creator collaboration requests.
8. **Admin HQ:** organization-scoped administration plus platform-owner-only global enquiry/moderation and operational/security views. Owner access depends on the exact configured PLATFORM_ADMIN_USER_ID and must be verified in the live environment.

### Engineering and security baseline
- TypeScript + Node.js + Express API; PostgreSQL + Prisma migrations.
- Email/password authentication, bcrypt password hashes, signed JWTs and role-aware authorization.
- Organization/record ownership checks on private API routes.
- Security middleware, CORS allowlist, request-size limits and endpoint-specific rate limiting.
- Password changes revoke previous sessions through a session version.
- Authentication security events are recorded without raw passwords, tokens or source IP addresses.
- Automated GitHub Actions quality workflow provisions isolated PostgreSQL, applies migrations, runs unit/API integration tests, type-checks, builds the API, checks workspace JavaScript syntax and builds the production Docker image.
- The consolidated development batch is merged to main. A green CI run validates code and test behavior; it does not prove live provider configuration, backup restoration or all role journeys in production.

## Eight company pillars
These are connected business lines, not eight separate apps. Shared identity, billing, support, permissions and project records should prevent fragmentation.

1. Agency Services — social strategy/management, campaign creative, SEO/content, brand identity and growth consulting.
2. Video & Creative Studio — UGC, reels/shorts, product demos, editing, motion graphics and post-production.
3. Creator Network — onboarding, portfolios, briefs, matching, agreements, deliverables and payout tracking.
4. Web & Product Studio — websites, landing pages, e-commerce and custom software.
5. HookLab Social — content planning, approvals, official-channel publishing and analytics.
6. HookLab AI — assisted ideation, hooks, captions, briefs, repurposing and reporting with human review.
7. HookLab Academy — courses, workshops, learning paths, assignments and creator portfolio development.
8. Business Growth Network — partner discovery, referrals, commerce enablement and startup support.

## Customer journeys — target state
- Business client: discover service → submit brief → consultation → scoped proposal/quote → agreement and deposit → project workspace → review/revisions → final delivery → invoice/feedback.
- Creator: apply → profile/portfolio → manual review → campaign invitation → accept brief/terms → submit draft → revisions/approval → payout status.
- Social manager: connect an eligible professional account through official OAuth → plan content → obtain client approval → publish where permitted → monitor metrics and failures.
- Student: browse course → enroll under clearly disclosed terms → lessons/assignments → completion criteria and certificate.
- Admin: triage leads → verify clients/creators → assign work → monitor deadlines, quality, invoices, refunds and audit trail.

Some target-journey steps are not implemented yet. In particular, proposal/contract workflows, private media storage, verified payment collection, email verification/reset, automated notifications, social OAuth/publishing and certificates must not be marketed as live features until delivered and tested.

## Product architecture and delivery stages

### Stage A — Operational MVP hardening (current priority)
- Complete live Client, Creator, Staff and platform-owner Admin smoke tests on mobile and desktop.
- Verify Render environment/configuration, migrations and deployment behavior from the provider dashboard.
- Create an owner-controlled production database backup, store it securely off-provider and verify restoration into a separate database.
- Confirm monitoring, alert ownership, support response process and incident contacts.
- Fix any issues found by these checks before inviting real customers to store sensitive data.

### Stage B — Trust and customer operations
- Implement email verification and secure password reset with expiring, single-use tokens and abuse limits.
- Add private object storage for client/creator assets, signed expiring access URLs, size/type limits, malware scanning strategy, retention and deletion.
- Add durable transactional email/notification delivery with retry and audit behavior.
- Add proposal/agreement and revision history workflows with explicit client approvals.
- Add data export/deletion and retention controls appropriate to applicable privacy obligations.

### Stage C — Official integrations
- Meta/Instagram: official APIs and OAuth for eligible professional accounts, required permissions, App Review and business verification where applicable. Personal accounts are not a substitute.
- YouTube, TikTok, LinkedIn and other channels: implement separately against official APIs, consent, scopes, reviews and rate limits. Never scrape passwords or bypass platform controls.
- Scheduler: only after approved content, timezone handling, durable queues, retries, idempotency keys and publish audit logs are in place.
- AI providers: server-side calls only; disclose AI use, minimize personal data, enforce budgets and require human review of factual claims and creative.

### Stage D — Verified billing and marketplace
- Add payment checkout only after an owner-controlled merchant account is approved. Use server-side order creation, signature/webhook verification, idempotency, refunds and reconciliation. Never expose provider secrets in browser code.
- Add transparent campaign budgets, milestones, creator terms, dispute handling and payout reconciliation.
- Add subscriptions only with clear entitlements, usage limits, cancellation and refunds.
- Maintain strict tenant isolation and auditability as organizations and transaction volume grow.

### Stage E — Scale deliberately
- Improve creator search/matching using transparent criteria.
- Add internationalization, currencies and tax handling only after legal, tax and support readiness.
- Consider a native mobile app only when mobile-web usage and customer feedback justify it.
- Expand geography after regional privacy, consumer, tax and payment requirements are reviewed.

## Suggested data domains
Users, organizations, memberships, leads, projects, milestones, tasks, project messages, creator profiles, creator collaborations, content items, course enrollments/progress, business profiles, invoices, internal creator earnings, authentication events and audit/activity records.

Future asset records should reference private storage keys, visibility, checksums and retention state. Future social-account records must reference encrypted token storage and granted scopes; never store provider tokens in frontend code or logs.

## Security, privacy and trust
- HTTPS everywhere; secrets only in server-side environment variables/secret management.
- Least-privilege roles; tenant and record ownership checks on every private operation.
- Explicit consent for contact, social account connection and marketing messages.
- Data minimization, retention schedule, deletion/export workflow and a privacy contact.
- Accurate privacy notice, terms, service scope, refund/cancellation policy and support details.
- Review DPDP Act/rules applicability and commencement with qualified Indian counsel before processing personal data at scale; international expansion adds other laws.
- Backups tested by restoration; admin activity auditable; incident response documented.
- No fake testimonials, customer counts, fabricated case studies or guaranteed sales claims.

## Free-first budget discipline
Keep the validation-stage operating budget at ₹0/month where practical. Do not add paid services, upgrade plans or create paid provider accounts without explicit owner approval. Free hosting and databases have limits and may be temporary; record provider expiry dates, export data and migrate before expiry. A free static host is suitable for a preview, not a guarantee of production SaaS reliability.

## Launch gates
Do not announce HookLab as fully commercially ready merely because a build, login or CI run succeeds.

Before accepting real customer data/payments at scale:
- [ ] Live role-based smoke tests pass for Client, Creator, Staff and platform owner.
- [ ] Owner Admin HQ and global enquiry access are verified.
- [ ] Render production settings and health/readiness endpoints are verified.
- [ ] A production backup is stored off-provider and a restore is tested separately.
- [ ] Support ownership, monitoring/alerts and incident response are active.
- [ ] Applicable privacy, terms, cancellation/refund and customer-support details are reviewed.
- [ ] Private uploads, email recovery and payment/social integrations are not advertised until implemented and tested.

Until these gates are satisfied, describe the platform accurately as an early-access MVP/preview and keep manual workflows explicit.

## Revenue hypotheses
- Project-based video/editing and website work.
- Monthly agency retainers with published deliverables.
- Creator campaign management fee/commission with transparent disclosure.
- SaaS subscriptions with published limits and cancellation.
- Academy courses/workshops with accurate outcomes and refund terms.

Do not forecast guaranteed revenue. Track qualified leads, lead-to-call, call-to-paid, on-time delivery, revision count, contribution margin, creator payouts, repeat purchase, acquisition cost and churn. Do not take customer money for work that cannot be delivered.
