# CallFlow AI — Implementation Roadmap

**Version:** 1.0  
**Status:** Phase 0 Complete — Starting Phase 1  
**Last Updated:** 2026-12-09  

---

## Overview

This roadmap breaks down the transformation of CallFlow AI into an enterprise-grade multi-tenant SaaS platform into 9 phases. Each phase has clear deliverables, acceptance criteria, and dependencies.

---

## Phase 0: Repository Audit ✅ COMPLETE

**Duration:** 1 session  
**Deliverables:**
- [x] `docs/REPOSITORY_AUDIT.md` — Complete repository analysis
- [x] `docs/ARCHITECTURE.md` — System architecture design
- [x] `docs/IMPLEMENTATION_ROADMAP.md` — This document

**Key Findings:**
- Working Vapi + CRM with 11 tools
- Sophisticated voice provider abstraction (Vapi + LiveKit adapters)
- Admin panel for voice provider management
- SQLite database, no multi-tenancy
- Admin-only auth, no RBAC
- Missing: HCM, Finance, Automation, Knowledge RAG, Subscriptions, Background jobs, Testing

---

## Phase 1: Core Infrastructure (Weeks 1-2)

**Goal:** Establish production-ready foundation for multi-tenant development.

### 1.1 Database Migration to PostgreSQL
- [ ] Update `prisma/schema.prisma` provider to `postgresql`
- [ ] Create `.env.production` template
- [ ] Document migration steps for existing SQLite data

### 1.2 Multi-Tenant Models (Additive Migration)
**New Models to Add:**
```prisma
// Core SaaS
model Organization { ... }
model OrganizationMember { ... }
model User { ... }
model Role { ... }
model Permission { ... }
model RolePermission { ... }
model Invitation { ... }

// Subscription & Billing
model Plan { ... }
model Module { ... }
model PlanModule { ... }
model Subscription { ... }
model SubscriptionItem { ... }
model BillingCustomer { ... }
model Payment { ... }
model Invoice { ... }
model UsageRecord { ... }
model UsageLimit { ... }

// Audit
model AuditLog { ... }
```

**Existing Models to Extend (add `organizationId`):**
- Customer, Order, OrderItem, Call, SupportTicket, KnowledgeBase
- VoiceProvider, ConfigurationVersion, ConfigurationAuditLog
- ProviderConnectionLog, ProviderUsageLog
- WebhookEvent

### 1.3 Tenant Context System
- [ ] `lib/tenant.ts` — Request-scoped organizationId resolution
- [ ] Middleware to extract tenant from session/membership
- [ ] `requireTenant()` helper for API routes
- [ ] Database query wrapper enforcing `organizationId`

### 1.4 Authentication & RBAC Foundation
- [ ] Extend `lib/auth.ts` for organization-scoped sessions
- [ ] User model (separate from AdminUser)
- [ ] Password hashing: migrate to bcrypt (cost 12)
- [ ] Session management with org context
- [ ] Role/Permission seed data
- [ ] `requirePermission(permission, orgId)` helper

### 1.5 Shared Infrastructure
- [ ] `lib/validation.ts` — Zod schemas for all APIs
- [ ] `lib/errors.ts` — AppError classes, error codes, serialization
- [ ] `lib/logger.ts` — Pino structured logging
- [ ] `lib/events.ts` — Internal event bus (EventEmitter)
- [ ] `lib/queue.ts` — BullMQ setup (Redis connection)
- [ ] `lib/rate-limit.ts` — Per-tenant rate limiting

### 1.6 Testing Foundation
- [ ] Vitest configuration
- [ ] Test database setup (separate schema)
- [ ] Tenant isolation test helpers
- [ ] API test utilities
- [ ] Playwright configuration

### 1.7 Environment & Config
- [ ] `lib/config.ts` — Validated environment schema (Zod)
- [ ] `.env.example` updated with all required vars
- [ ] `docs/ENVIRONMENT_VARIABLES.md`

### 1.8 Documentation
- [ ] `docs/DATABASE_SCHEMA.md` — Complete schema documentation
- [ ] `docs/API_DOCUMENTATION.md` — API reference structure
- [ ] `docs/DEPLOYMENT.md` — Deployment guide
- [ ] `docs/SECURITY.md` — Security practices
- [ ] `docs/TESTING.md` — Testing strategy

**Acceptance Criteria:**
- [ ] Prisma migration runs without data loss
- [ ] All existing CRM tools work with `organizationId` filter
- [ ] Tenant context correctly resolves orgId from session
- [ ] Unit tests pass for validation, errors, events
- [ ] TypeScript compiles without errors
- [ ] Linting passes

---

## Phase 2: SaaS Foundation (Weeks 2-3)

**Goal:** Multi-tenant organization management, onboarding, and dashboards.

### 2.1 Organization Management
- [ ] Organization CRUD API (`/api/core/organizations`)
- [ ] Organization onboarding flow (create + owner membership + trial subscription)
- [ ] Organization settings (name, logo, timezone, locale)
- [ ] Organization deletion (soft delete with grace period)

### 2.2 Membership & Invitations
- [ ] Invitation API (create, accept, revoke, resend)
- [ ] Email invitation template
- [ ] Membership management (role change, remove, suspend)
- [ ] Bulk invite support

### 2.3 User Management
- [ ] User profile (name, avatar, timezone, preferences)
- [ ] Password change (with current password verification)
- [ ] Email verification flow
- [ ] Password reset flow (secure tokens, expiry)
- [ ] Session management (view, revoke, revoke all)

### 2.4 RBAC Implementation
- [ ] Role CRUD (org-scoped custom roles)
- [ ] Permission registry (resource:action format)
- [ ] Role-Permission assignment
- [ ] Default roles: Owner, Admin, Manager, Agent, Employee
- [ ] Permission checks on all API routes

### 2.5 Super Admin Dashboard
- [ ] Organization list (search, filter, paginate)
- [ ] Organization detail (members, subscription, usage, health)
- [ ] Plan/Module management
- [ ] Platform analytics (MRR, churn, active orgs)
- [ ] Audit log viewer
- [ ] System health monitoring

### 2.6 Organization Dashboard
- [ ] Overview (KPIs, recent activity, usage)
- [ ] Team management (members, roles, invitations)
- [ ] Module activation (entitlement-aware UI)
- [ ] Subscription management (current plan, usage, upgrade)
- [ ] Settings (profile, branding, integrations)

### 2.7 Tenant Isolation Testing
- [ ] Automated tests: cross-tenant data access attempts
- [ ] API route permission tests
- [ ] Database query isolation tests
- [ ] Middleware tenant resolution tests

**Acceptance Criteria:**
- [ ] Multiple organizations can sign up and operate independently
- [ ] No cross-tenant data leakage (verified by tests)
- [ ] Invitations work end-to-end
- [ ] RBAC enforced on all protected routes
- [ ] Super Admin can manage all organizations
- [ ] Org Dashboard shows only entitled modules
- [ ] TypeScript + Lint + Build + Tests all pass

---

## Phase 3: Voice Infrastructure (Weeks 3-4)

**Goal:** Production-ready multi-tenant voice provider management.

### 3.1 Multi-Tenant Provider Configuration
- [ ] Add `organizationId` to `VoiceProvider` model
- [ ] Org-scoped provider CRUD API
- [ ] Provider listing filtered by organization
- [ ] Credential encryption per organization

### 3.2 Vapi Integration (Multi-Tenant)
- [ ] Organization-specific Vapi credentials
- [ ] Webhook routing by organization (subdomain or header)
- [ ] Assistant configuration per organization
- [ ] Tool registration per organization (same 11 tools)
- [ ] Call history per organization

### 3.3 LiveKit Integration (Production)
- [ ] **Deploy LiveKit Agent Worker** (separate repository/service)
  - [ ] `@livekit/agents` with OpenAI/Deepgram/Silero plugins
  - [ ] Register 11 CRM tools in agent
  - [ ] Health check endpoint
  - [ ] Deploy to Railway/Render/Fly.io
- [ ] Organization-specific LiveKit credentials
- [ ] Agent worker URL configuration per organization
- [ ] SIP trunk / phone number configuration
- [ ] Browser call token generation per organization

### 3.4 Provider Management Features
- [ ] Provider testing (connection, credentials, assistant, tools)
- [ ] Provider activation with validation
- [ ] Provider switching with rollback
- [ ] Configuration versioning (save, list, restore)
- [ ] Audit logging for all provider changes
- [ ] Connection logs and usage analytics per organization

### 3.5 Voice Admin UI (Organization-scoped)
- [ ] Provider list/create/edit
- [ ] Provider detail (config, credentials, status)
- [ ] AI Models configuration (STT, LLM, TTS, VAD)
- [ ] Assistant configuration (prompt, voice, tools, call settings)
- [ ] Webhook management
- [ ] Usage dashboard (calls, minutes, cost)
- [ ] Logs viewer (connection, errors, audit)

### 3.6 Integration Testing
- [ ] Vapi webhook end-to-end test
- [ ] LiveKit agent worker health check
- [ ] Tool execution via both providers
- [ ] Provider switching test
- [ ] Configuration rollback test

**Acceptance Criteria:**
- [ ] Each organization manages own Vapi/LiveKit config
- [ ] Vapi webhooks route to correct organization
- [ ] LiveKit agent worker deployed and healthy
- [ ] 11 CRM tools work via both providers
- [ ] Provider switching validated and audited
- [ ] Configuration versioning + rollback works
- [ ] Usage tracked per organization per provider

---

## Phase 4: CRM Extensions (Weeks 4-5)

**Goal:** Extend CRM with sales pipeline, leads, and analytics without breaking existing tools.

### 4.1 Lead Management
- [ ] Lead model (source, status, score, assignedTo, organizationId)
- [ ] Lead CRUD API
- [ ] Lead conversion to Customer/Deal
- [ ] Lead qualification workflow

### 4.2 Sales Pipeline
- [ ] Pipeline model (stages, organizationId)
- [ ] Deal model (pipeline, stage, value, probability, expectedCloseDate)
- [ ] Pipeline CRUD + Stage management
- [ ] Deal CRUD + Stage transitions
- [ ] Kanban board UI

### 4.3 Customer Extensions
- [ ] Customer assignment (owner, team)
- [ ] Follow-up tasks/reminders
- [ ] Customer activity timeline (calls, tickets, orders, emails, notes)
- [ ] Customer health score

### 4.4 Reporting & Analytics
- [ ] CRM dashboard (pipeline value, conversion rates, activity)
- [ ] Sales reports (by rep, stage, source, time period)
- [ ] Customer reports (LTV, churn risk, activity)
- [ ] Export (CSV, PDF)

### 4.5 Import/Export
- [ ] CSV import (customers, leads, orders) with validation
- [ ] CSV/Excel export with filters
- [ ] Import preview and error reporting
- [ ] Duplicate detection

### 4.6 Search & Filtering
- [ ] Full-text search across CRM entities
- [ ] Advanced filters (saved views)
- [ ] Pagination and sorting

**Acceptance Criteria:**
- [ ] All 11 existing tools work unchanged
- [ ] New Lead/Pipeline/Deal APIs functional
- [ ] Activity timeline shows all interactions
- [ ] Reports generate correctly
- [ ] Import/export handles 10k+ records
- [ ] Search returns results in <200ms

---

## Phase 5: Knowledge Base & AI Automation (Weeks 5-7)

**Goal:** Document processing, RAG, and workflow automation foundation.

### 5.1 Document Management
- [ ] Document model (title, type, status, organizationId, S3 key)
- [ ] Upload API (PDF, DOCX, TXT) with presigned URLs
- [ ] Document list, view, delete
- [ ] Permissions (public, internal, restricted)

### 5.2 Processing Pipeline
- [ ] Text extraction (pdf-parse, mammoth for DOCX)
- [ ] Chunking strategy (semantic, size-based)
- [ ] Embedding generation (OpenAI text-embedding-3-small or local)
- [ ] Vector storage (pgvector in PostgreSQL)
- [ ] Processing queue (BullMQ) with status tracking

### 5.3 RAG Retrieval
- [ ] Vector similarity search
- [ ] Hybrid search (vector + keyword)
- [ ] Retrieval API (query → top-k chunks)
- [ ] Tenant-isolated collections
- [ ] Re-ranking (optional)

### 5.4 Knowledge Base Integration
- [ ] Enhanced KnowledgeBase model (link to Document/Chunks)
- [ ] RAG-powered answers for voice agents
- [ ] Citation/source tracking
- [ ] Knowledge permissions per role

### 5.5 AI Agent Management
- [ ] Agent model (name, type, config, organizationId)
- [ ] Agent types: Support, Sales, HR, Finance, Custom
- [ ] Agent configuration (prompt, tools, knowledge bases, model)
- [ ] Agent testing playground

### 5.6 Workflow Automation Foundation
- [ ] Workflow model (trigger, steps, organizationId)
- [ ] Trigger types: Webhook, Schedule, Event, Manual
- [ ] Action types: Tool call, HTTP request, Condition, Delay, Notification
- [ ] Execution engine (BullMQ worker)
- [ ] Execution logs (input, output, status, duration)
- [ ] Retry mechanism with backoff
- [ ] Approval steps (human-in-the-loop)

**Acceptance Criteria:**
- [ ] Documents upload → process → embed → searchable
- [ ] RAG retrieval returns relevant chunks with scores
- [ ] Voice agent can answer from knowledge base
- [ ] Workflow executes actions in sequence
- [ ] Execution logs show full trace
- [ ] Retry handles transient failures
- [ ] Approval workflow pauses for human input

---

## Phase 6: HCM Module (Weeks 7-8)

**Goal:** Human Capital Management with tenant isolation.

### 6.1 Core HCM Models
- [ ] Employee (profile, personal info, employment details, organizationId)
- [ ] Department (hierarchy, manager, organizationId)
- [ ] Designation (title, level, department, organizationId)
- [ ] Employment (employee, department, designation, startDate, endDate, status)

### 6.2 Attendance
- [ ] Attendance record (employee, date, checkIn, checkOut, status, notes)
- [ ] Bulk attendance import
- [ ] Attendance policies (shifts, holidays, overtime rules)
- [ ] Attendance reports

### 6.3 Leave Management
- [ ] Leave type (annual, sick, casual, maternity, etc.)
- [ ] Leave balance (employee, leave type, accrued, used, carried)
- [ ] Leave request (employee, type, dates, reason, status, approver)
- [ ] Leave approval workflow
- [ ] Leave calendar/team view

### 6.4 Recruitment
- [ ] Job posting (title, department, description, requirements, status)
- [ ] Candidate (profile, source, stage, assignedRecruiter)
- [ ] Application (candidate, job, stage, notes)
- [ ] Interview scheduling
- [ ] Offer management

### 6.5 Performance Management
- [ ] Review cycle (period, status, organizationId)
- [ ] Review template (sections, questions, ratings)
- [ ] Performance review (employee, cycle, reviewer, ratings, feedback)
- [ ] Goal/OKR tracking
- [ ] 360-degree feedback

### 6.6 Payroll Integration Ready
- [ ] Payroll period (monthly, bi-weekly)
- [ ] Salary component (basic, allowance, deduction, tax)
- [ ] Employee compensation (components, effective date)
- [ ] Payslip generation (PDF)
- [ ] Export for payroll providers

### 6.7 HCM Analytics
- [ ] Headcount reports
- [ ] Turnover analysis
- [ ] Leave utilization
- [ ] Attendance trends
- [ ] Performance distribution

**Acceptance Criteria:**
- [ ] All HCM data scoped to organization
- [ ] Leave workflow: request → approve → balance update
- [ ] Attendance tracks correctly
- [ ] Recruitment pipeline functional
- [ ] Performance reviews complete cycle
- [ ] Payroll export generates valid format

---

## Phase 7: Finance Module (Weeks 8-9)

**Goal:** Practical finance foundation extensible for full accounting.

### 7.1 Core Finance Models
- [ ] Invoice (customer, organizationId, line items, status, dueDate, total)
- [ ] Expense (employee, category, amount, date, status, receipt)
- [ ] Payment (invoice, amount, method, date, reference, status)
- [ ] Vendor (name, contact, payment terms, organizationId)
- [ ] Bill (vendor, line items, dueDate, status)
- [ ] Chart of Accounts (account code, name, type, organizationId)
- [ ] Journal Entry (double-entry, lines, organizationId)

### 7.2 Invoicing
- [ ] Invoice creation from CRM orders
- [ ] Recurring invoices
- [ ] Invoice templates
- [ ] PDF generation
- [ ] Email delivery with tracking
- [ ] Payment recording (manual + auto from webhooks)

### 7.3 Expense Management
- [ ] Expense submission (employee, receipt upload)
- [ ] Approval workflow (manager → finance)
- [ ] Reimbursement processing
- [ ] Expense categories and policies
- [ ] Corporate card integration (future)

### 7.4 Vendor & Bills
- [ ] Vendor management
- [ ] Bill entry and approval
- [ ] Payment scheduling
- [ ] 1099 tracking (US)

### 7.5 Financial Reports
- [ ] Revenue overview (MRR, ARR, by product/customer)
- [ ] Expense overview (by category, department, employee)
- [ ] Payment status (AR aging, AP aging)
- [ ] Cash flow projection
- [ ] P&L, Balance Sheet (basic)

### 7.6 Extensibility
- [ ] Account mapping for external accounting (QuickBooks, Xero)
- [ ] Webhook for invoice/payment events
- [ ] Audit trail for all financial records

**Acceptance Criteria:**
- [ ] Invoices create from orders automatically
- [ ] Expense approval workflow works
- [ ] Reports generate with correct numbers
- [ ] Double-entry journal entries balance
- [ ] Data scoped to organization
- [ ] PDF generation for invoices/payslips

---

## Phase 8: Subscriptions & Billing (Weeks 9-10)

**Goal:** Complete subscription management with Stripe integration.

### 8.1 Plan & Module System
- [ ] Plan model (name, tier: starter/professional/enterprise, prices)
- [ ] Module model (key, name, description, defaultEnabled)
- [ ] PlanModule (plan, module, included, limits)
- [ ] Default plans seeded (Starter, Professional, Enterprise)

### 8.2 Subscription Management
- [ ] Subscription (organization, plan, status, currentPeriodEnd, trialEnd)
- [ ] SubscriptionItem (subscription, module, quantity)
- [ ] Upgrade/Downgrade (proration, immediate vs scheduled)
- [ ] Cancellation (immediate, end of period, grace period)
- [ ] Reactivation

### 8.3 Stripe Integration
- [ ] Stripe Customer sync (BillingCustomer)
- [ ] PaymentMethod management
- [ ] Subscription creation via Stripe
- [ ] Webhook handling (invoice.paid, invoice.payment_failed, customer.subscription.updated, etc.)
- [ ] Idempotency on webhook processing
- [ ] Test mode + Live mode configuration

### 8.4 Usage Tracking & Limits
- [ ] UsageRecord (organization, metric, quantity, period)
- [ ] UsageLimit (subscriptionItem, metric, limit, action: block/notify/overage)
- [ ] Metrics: voice_minutes, api_calls, storage_gb, employees, agents
- [ ] Real-time usage API
- [ ] Limit enforcement middleware

### 8.5 Billing & Invoicing
- [ ] Invoice generation (subscription + usage overages)
- [ ] Payment collection (Stripe)
- [ ] Failed payment retry (dunning)
- [ ] Invoice PDF + email
- [ ] Billing history portal

### 8.6 Admin Billing Management
- [ ] Super Admin: view all subscriptions, override, manual invoices
- [ ] Org Admin: view subscription, update payment method, download invoices
- [ ] Revenue analytics (MRR, ARR, churn, expansion)

**Acceptance Criteria:**
- [ ] Organizations can subscribe to plans
- [ ] Module entitlements enforced (UI + API)
- [ ] Stripe webhooks process correctly
- [ ] Usage tracked and limited
- [ ] Upgrade/downgrade/cancel work
- [ ] Invoices generated and paid
- [ ] Dunning handles failed payments

---

## Phase 9: Production Hardening (Weeks 10-12)

**Goal:** Enterprise-ready security, reliability, and operability.

### 9.1 Security Testing
- [ ] Dependency audit (`npm audit`, `snyk`)
- [ ] SAST/DAST scanning
- [ ] Penetration testing (auth, tenant isolation, injection)
- [ ] Secrets scanning (git history, code)
- [ ] OWASP Top 10 review

### 9.2 Tenant Isolation Verification
- [ ] Automated cross-tenant test suite (100+ scenarios)
- [ ] Database RLS policy testing (if enabled)
- [ ] API fuzzing with multi-tenant contexts

### 9.3 API Testing
- [ ] Contract tests for all public APIs
- [ ] Load testing (k6): 1000 req/s baseline
- [ ] Voice webhook throughput test (100 concurrent calls)
- [ ] Chaos testing (DB failure, Redis failure, provider failure)

### 9.4 Performance Testing
- [ ] Database query optimization (indexes, EXPLAIN ANALYZE)
- [ ] API response times < 200ms (p95)
- [ ] Background job throughput
- [ ] Memory/CPU profiling

### 9.5 Error Monitoring & Observability
- [ ] Sentry integration (errors, performance)
- [ ] Structured logging to centralized system
- [ ] Custom dashboards (Grafana/Datadog)
- [ ] Alerting rules (error rate, latency, queue depth, isolation violations)

### 9.6 Backup & Recovery
- [ ] Automated daily PostgreSQL backups
- [ ] Point-in-time recovery tested
- [ ] Backup encryption verified
- [ ] RTO/RPO documented
- [ ] Data export/deletion workflows (GDPR)

### 9.7 CI/CD Pipeline
- [ ] GitHub Actions workflow
  - [ ] Lint + TypeCheck + Test
  - [ ] Build Docker image
  - [ ] Deploy to staging (auto on main)
  - [ ] Deploy to production (manual approval)
  - [ ] Database migration step
  - [ ] Smoke tests post-deploy

### 9.8 Documentation Completion
- [ ] Runbooks (incident response, scaling, rollback)
- [ ] API documentation (OpenAPI/Swagger)
- [ ] Developer onboarding guide
- [ ] Architecture decision records (ADRs)
- [ ] CHANGELOG.md

### 9.9 Production Configuration
- [ ] Environment validation at startup
- [ ] Feature flags system
- [ ] Health check endpoints (/health, /ready)
- [ ] Graceful shutdown handling
- [ ] Rate limiting configured
- [ ] CSP headers, security headers

**Acceptance Criteria:**
- [ ] Zero critical/high security findings
- [ ] All tenant isolation tests pass
- [ ] API load test passes at 10x expected load
- [ ] Backup restore completes in < RTO
- [ ] CI/CD deploys successfully
- [ ] Monitoring alerts fire correctly
- [ ] Documentation complete and accurate

---

## Milestone Summary

| Milestone | Target Week | Key Deliverable |
|-----------|-------------|-----------------|
| M1: Core Infrastructure | Week 2 | Multi-tenant DB, Auth, RBAC, Testing |
| M2: SaaS Foundation | Week 3 | Org onboarding, Dashboards, Isolation |
| M3: Voice Platform | Week 4 | Multi-tenant Vapi/LiveKit, Agent Worker |
| M4: CRM Complete | Week 5 | Leads, Pipeline, Reports, Import/Export |
| M5: Knowledge + Automation | Week 7 | RAG, Agents, Workflows |
| M6: HCM | Week 8 | Employee, Attendance, Leave, Performance |
| M7: Finance | Week 9 | Invoices, Expenses, Reports |
| M8: Billing | Week 10 | Stripe, Subscriptions, Usage Limits |
| M9: Production Ready | Week 12 | Security, CI/CD, Monitoring, Docs |

---

## Risk Register

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| LiveKit agent worker deployment complexity | High | Medium | Start Phase 3 early; document thoroughly |
| pgvector performance at scale | Medium | Medium | Benchmark early; consider dedicated vector DB |
| Stripe webhook reliability | High | Low | Idempotency keys, dead letter queue, monitoring |
| Tenant isolation bugs | Critical | Low | Comprehensive automated tests, code review |
| Migration data loss | Critical | Low | Additive migrations only, backup before each |
| Scope creep | High | High | Strict phase gates, change control |

---

## Success Metrics (Post-Launch)

| Metric | Target |
|--------|--------|
| Organizations onboarded (Month 1) | 10+ |
| API uptime | 99.9% |
| Voice call success rate | > 95% |
| Tenant isolation incidents | 0 |
| Mean time to detect (MTTD) | < 5 min |
| Mean time to recover (MTTR) | < 30 min |
| Customer satisfaction (NPS) | > 50 |

---

*Roadmap is living — update after each phase completion.*