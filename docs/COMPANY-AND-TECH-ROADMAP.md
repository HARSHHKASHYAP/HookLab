# HOOKLAB — Company & Technology Blueprint
Version 1.0 · 18 December 2026
Repository: HARSHHKASHYAP/HookLab

## North star
Build a global creative technology company from India: one trusted platform where businesses plan and buy creative services, creators find paid collaborations, teams deliver work, and customers use practical marketing software.

**Positioning:** Creative operations for businesses and creators.
**Tagline:** CREATE. CONNECT. GROW.
**Operating principle:** Earn trust with excellent services first; productize repeated workflows; scale only after retention and unit economics are proven.

## Important reality
The current GitHub Pages site is a static marketing site. WhatsApp enquiry links are a handoff, not a database, CRM, authenticated account system, scheduler, payment system, or admin dashboard. Do not describe features as automated until implemented and tested. No sales, customer count, revenue, client work, partnerships, or platform integrations are guaranteed by this plan.

## One platform, eight divisions
1. Agency Services: social media strategy/management, paid campaign creative, SEO/content, brand identity and growth consulting.
2. Video Studio: UGC, reels/shorts, product demos, editing, motion graphics and post-production.
3. Creator Network: creator onboarding, portfolios, briefs, matching, contracts, deliverables and payouts.
4. Web & Product Studio: websites, landing pages, e-commerce and custom software.
5. HookLab Social: content calendar, asset library, approvals, scheduling and analytics through official APIs.
6. HookLab AI: assisted ideation, hooks, captions, briefs, repurposing and reporting with human review.
7. HookLab Academy: courses, workshops, learning paths, assignments and creator portfolio development.
8. Business Growth Network: later-stage partner directory, referrals, commerce enablement and startup support.

These are business lines, not eight separate apps at launch. Shared identity, billing, support, permissions and project records prevent fragmentation.

## Customer journeys
- Business client: discover service → submit brief → consultation → scoped proposal/quote → agreement and deposit → project workspace → review/revisions → final delivery → invoice/feedback.
- Creator: apply → profile/portfolio → manual review → campaign invitation → accept brief/terms → submit draft → revisions/approval → payout status.
- Social manager: connect eligible professional account through official OAuth → plan content → obtain client approval → publish where permitted → monitor metrics and failures.
- Student: browse course → enroll after checkout is enabled → lessons/assignments → certificate only when completion criteria are met.
- Admin: triage leads → verify clients/creators → assign work → monitor deadlines, quality, invoices, refunds and audit trail.

## Product architecture
### Stage 0: Static foundation (current)
- GitHub Pages serves HTML/CSS/JS from the repository.
- WhatsApp deep links hand off customer/creator enquiries to the supplied business number.
- No secrets or private customer records belong in the repository.
- Public site must contain accurate claims, contact channels, terms, privacy and refund details.

### Stage 1: Operational MVP (next)
- Frontend: keep responsive website; introduce a customer portal when backend exists.
- Backend: TypeScript + Node.js API (or one other chosen runtime), REST endpoints, validation and server-side authorization.
- Database: PostgreSQL for users, organizations, leads, projects, tasks, deliverables, creator profiles, campaign briefs, invoices and audit events.
- Authentication: managed auth or secure email login; verify email; role-based access; MFA for admins.
- File storage: private object storage with signed, expiring URLs; never commit client videos or identity documents to Git.
- Email: verified transactional sender for receipts and notifications.
- Background jobs: reminders and media processing; scheduled publishing only after durable queue/retry logic exists.
- Admin: private dashboard, not a hidden URL; every API checks role and ownership on the server.
- Monitoring: error tracking, uptime checks, backups, audit logs and incident contact.

### Stage 2: Platform integrations
- Instagram/Meta: official APIs and OAuth for eligible professional accounts, permissions, App Review and business verification where required. Personal Instagram accounts are not a substitute for professional-account access. Respect rate limits and consent.
- YouTube, TikTok, LinkedIn and other channels: implement separately against each provider's official APIs, scopes, review/audit requirements and rate limits. Never scrape passwords or bypass official controls.
- Scheduler: store approved content and timezone; show previews; require explicit approval; maintain idempotency keys, retries and publish audit log.
- AI providers: server-side calls only; disclose AI use; minimize personal data; human review of claims and creative.
- Payments: enable Razorpay only after account/site approval and server-side order creation, signature verification and webhook verification. Never put API secrets in frontend, GitHub Pages or chat. Maintain invoice, refund and reconciliation records.

### Stage 3: Marketplace and SaaS
- Creator search and matching with transparent criteria.
- Campaign budgets, milestones, deliverables, approval states and dispute handling.
- Subscription entitlements, usage limits, cancellation and refunds.
- Multi-tenant organizations with strict tenant isolation.
- Internationalization, currency/tax handling and regional privacy requirements before global transactions.

## Suggested data model
- users: email, phone, status, created_at
- organizations: name, legal_name, country, status
- memberships: user_id, organization_id, role
- leads: organization_id, contact_name, channel, service, status, consent_at
- projects: organization_id, owner_id, service_line, scope, status, due_at
- tasks: project_id, assignee_id, status, due_at
- assets: project_id, storage_key, visibility, checksum
- reviews: asset_id, reviewer_id, decision, notes, created_at
- creator_profiles: user_id, categories, portfolio_url, review_status
- campaigns: organization_id, brief, budget, status
- campaign_applications: campaign_id, creator_id, status
- invoices: organization_id, amount, currency, status, provider_reference
- social_accounts: organization_id, provider, provider_account_id, encrypted_token_reference, scopes, expires_at
- scheduled_posts: social_account_id, asset_id, caption, scheduled_at, status, provider_post_id
- audit_events: actor_id, organization_id, action, entity_type, entity_id, created_at

Never store raw card data, UPI PINs, OTPs, passwords in logs, or provider secrets in the browser. Encrypt tokens at rest and restrict access.

## Delivery roadmap and gates
### First 7 days — validate the business
- Interview 10 small businesses and 10 creators; record real pain points.
- Choose one initial paid offer, such as a scoped short-form video package or monthly social content service.
- Create 3 sample portfolio pieces labelled as concepts, not client results.
- Publish transparent scope, turnaround, revision limits, quote process and cancellation terms.
- Manually deliver pilot projects; get permission before publishing testimonials/work.
**Gate:** aim for 3 serious qualified prospects and 1 paid pilot before investing in complex SaaS.

### Days 8–30 — reliable agency operations
- Lead intake with consent and a tracking sheet/CRM.
- Proposal, agreement, invoice and project checklist templates.
- Creator onboarding and manual vetting.
- Delivery/revision process, backup and support SLA.
- Measure lead-to-call, call-to-paid, on-time delivery, revision count, gross margin and repeat purchase.

### Days 31–60 — first secure product
- Build backend, database, authentication, client/project portal and admin roles.
- Upload and review assets privately.
- Add notifications, invoice records and audit history.
- Test access control, backups, deletion/export and failure recovery.

### Days 61–90 — integrations and repeatable growth
- Apply for platform developer access only for a proven customer workflow.
- Launch one social network integration first, after approval.
- Add creator campaign workflow and basic AI-assisted creative tools.
- Add paid plans only after billing, cancellation, refund and support processes work.
**Gate:** paying repeat customers, acceptable margins, low support burden and reliable operations.

### 6–12 months — expand carefully
- Academy and creator marketplace beta.
- More social channels, languages and currencies.
- Mobile app only when mobile web usage and user feedback justify it.
- Expand geography after legal, tax, support and data-protection readiness.

## Revenue hypotheses
- Project-based video/editing and website work.
- Monthly agency retainers with published deliverables.
- Creator campaign management fee/commission with transparent disclosure.
- SaaS subscriptions with published limits and cancellation.
- Academy courses/workshops with accurate outcomes and refund terms.
Do not forecast guaranteed revenue. Track contribution margin per service, creator payouts, acquisition cost, churn and cash runway. Do not take customer money for work that cannot be delivered.

## Initial go-to-market
1. Pick one niche for the first 30 days after interviews.
2. Publish 3 strong sample concepts and a transparent service page.
3. Reach out personally to relevant businesses; no spam or misleading performance promises.
4. Offer a paid, limited pilot with written scope and delivery date.
5. Request feedback and permission for a case study; label sample/spec work honestly.
6. Build referrals from satisfied customers and creators.
7. Publish useful educational short videos consistently; measure qualified enquiries, not vanity views.

## Security, privacy and trust
- HTTPS everywhere; secrets only in server-side environment variables/secret manager.
- Least-privilege roles; tenant-level authorization on every private record.
- Explicit consent for contact, social account connection and marketing messages.
- Data minimization, retention schedule, deletion/export workflow and privacy contact.
- Accurate privacy notice, terms, service scope, refund/cancellation policy and support process.
- Check DPDP Act/rules applicability and commencement dates with qualified Indian counsel before processing personal data at scale; international expansion adds other laws.
- Backups tested by restoration; audit log for admin actions; incident response plan.
- No fake testimonials, fake customer counts, fabricated case studies or guaranteed sales claims.

## Budget discipline
Free static hosting is suitable for a brochure site and early validation, not a production multi-tenant SaaS handling private customer data or payments. Backend, database, storage, email, AI, domains, app-store accounts and compliance may incur costs. Start with manual operations and a minimal backend; forecast recurring costs before enabling paid features.

## Current repository status
- index.html: static public marketing site with sample sections and WhatsApp handoff.
- Verify all links and policy wording before public commercial launch.
- No verified production backend, login, database, payment checkout, social publishing integration, admin panel or native mobile app is present yet.
- Next implementation priority: accurate service catalogue + lead tracking workflow, then secure backend and client portal. Do not represent the static page as a full app.

## Definition of done for first real platform release
- A real lead is saved securely and visible only to authorized staff.
- Client can sign in and see only their own projects.
- Staff can assign tasks and upload private deliverables.
- Client can approve/reject with a recorded review trail.
- Notifications and support route work.
- Admin actions are audited; backup restore is tested.
- Payment status is reconciled from verified provider webhooks only.
- Privacy, terms, cancellation/refund and support details are accurate.
- Critical flows tested on Android mobile and desktop.
