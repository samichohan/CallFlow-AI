# CallFlow AI — System Architecture

**Version:** 1.0  
**Status:** Phase 0 Complete — Moving to Phase 1 Implementation  
**Last Updated:** 2026-12-09  

---

## 1. Architectural Vision

Transform CallFlow AI from a **single-tenant Vapi + CRM demo** into a **production-grade, modular, multi-tenant AI Business Operations SaaS Platform** serving SMBs to Enterprise.

### Core Principles
| Principle | Implementation |
|-----------|----------------|
| **Modular Monolith** | Domain-driven modules with clear boundaries, shared infrastructure |
| **Multi-Tenant First** | Every tenant-owned record has `organizationId`; derived from auth, never trusted from client |
| **API-First** | All functionality exposed via REST APIs; UI consumes same APIs |
| **Provider Abstraction** | Voice providers (Vapi, LiveKit, Retell) behind unified interface; CRM tools provider-agnostic |
| **Security by Default** | Encryption at rest for secrets, RBAC on every endpoint, audit logging, tenant isolation |
| **Extensible** | Module system with entitlements; new modules add without core changes |

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CALLFLOW AI PLATFORM                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │   PUBLIC     │  │  ORG DASH    │  │  SUPER ADMIN │  │   AGENT      │    │
│  │   MARKETING  │  │  (Next.js)   │  │  (Next.js)   │  │  WORKERS     │    │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘    │
│         │                 │                 │                 │            │
│         └─────────────────┼─────────────────┼─────────────────┘            │
│                           ▼                 ▼                              │
│              ┌─────────────────────────────────────────┐                   │
│              │           NEXT.JS API LAYER             │                   │
│              │  (Route Handlers + Middleware + Auth)   │                   │
│              └────────────────────┬────────────────────┘                   │
│                                   │                                        │
│         ┌─────────────────────────┼─────────────────────────┐             │
│         ▼                         ▼                         ▼             │
│  ┌─────────────┐         ┌─────────────┐         ┌─────────────┐        │
│  │   CORE      │         │   MODULES   │         │ INFRASTRUCTURE│       │
│  │  • Auth     │         │  • CRM      │         │  • Prisma    │        │
│  │  • Tenant   │         │  • Voice    │         │  • Redis     │        │
│  │  • Perms    │         │  • HCM      │         │  • BullMQ    │        │
│  │  • Billing  │         │  • Finance  │         │  • Crypto    │        │
│  │  • Audit    │         │  • Auto     │         │  • Logging   │        │
│  │  • Events   │         │  • Knowledge│         │  • Validation│        │
│  └──────┬──────┘         └──────┬──────┘         └──────┬──────┘        │
│         │                       │                       │               │
│         └───────────────────────┼───────────────────────┘               │
│                                 ▼                                       │
│              ┌─────────────────────────────────────────┐               │
│              │           POSTGRESQL DATABASE           │               │
│              │  (Shared Schema + orgId + RLS Ready)    │               │
│              └─────────────────────────────────────────┘               │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Module Architecture

### Domain Modules (Business Capabilities)

| Module | Domain | Key Entities | API Prefix |
|--------|--------|--------------|------------|
| **core** | Platform foundation | Organization, User, Membership, Invitation | `/api/core/*` |
| **auth** | Authentication | Session, MFA, EmailVerification, PasswordReset | `/api/auth/*` |
| **permissions** | RBAC | Role, Permission, RolePermission, Policy | `/api/permissions/*` |
| **subscriptions** | Plan/Module entitlements | Plan, Module, Subscription, SubscriptionItem | `/api/subscriptions/*` |
| **billing** | Payments/Invoicing | BillingCustomer, Payment, Invoice, UsageRecord | `/api/billing/*` |
| **crm** | Customer Operations | Customer, Lead, Deal, Pipeline, Activity, Ticket, Order | `/api/crm/*` |
| **voice** | AI Voice Infrastructure | VoiceProvider, Assistant, Call, Recording, Transcript | `/api/voice/*` |
| **hcm** | Human Capital | Employee, Department, Attendance, Leave, Performance | `/api/hcm/*` |
| **finance** | Accounting | Invoice, Expense, Payment, Vendor, Report | `/api/finance/*` |
| **automation** | AI Agents/Workflows | Agent, Workflow, Trigger, Action, ExecutionLog | `/api/automation/*` |
| **knowledge** | RAG/Knowledge Base | Document, Chunk, Embedding, Collection, Retrieval | `/api/knowledge/*` |
| **integrations** | External APIs | Integration, Webhook, SyncLog, Credential | `/api/integrations/*` |
| **notifications** | Comm channels | Notification, Template, Channel, Preference | `/api/notifications/*` |
| **analytics** | Reporting | Metric, Dashboard, Report, Export | `/api/analytics/*` |
| **audit** | Compliance | AuditLog, AccessLog, ChangeLog | `/api/audit/*` |

### Shared Infrastructure (Cross-Cutting Concerns)

| Component | Location | Purpose |
|-----------|----------|---------|
| **Prisma Client** | `lib/prisma.ts` | Database access singleton |
| **Tenant Context** | `lib/tenant.ts` | Request-scoped organizationId |
| **Auth Helpers** | `lib/auth.ts` | Session, roles, permissions |
| **Crypto** | `lib/crypto.ts` | AES-256-GCM, password hashing |
| **Validation** | `lib/validation.ts` | Zod schemas, request validation |
| **Error Handling** | `lib/errors.ts` | AppError, error codes, serialization |
| **Logging** | `lib/logger.ts` | Structured logging (Pino) |
| **Events** | `lib/events.ts` | Internal event bus (customer.created, call.completed) |
| **Background Jobs** | `lib/queue.ts` | BullMQ queues, workers |
| **Rate Limiting** | `lib/rate-limit.ts` | Per-tenant, per-endpoint limits |

---

## 4. Multi-Tenant Data Model

### Tenant Isolation Strategy

**Approach:** Shared PostgreSQL database, shared schema, `organizationId` on every tenant-owned table.

```
┌────────────────────────────────────────────────────────────────┐
│                    POSTGRESQL DATABASE                          │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  GLOBAL TABLES (no orgId)           TENANT TABLES (orgId)      │
│  ─────────────────────────          ─────────────────────────   │
│  • Organization                     • Customer                  │
│  • OrganizationMember               • Lead                      │
│  • User                             • Deal                      │
│  • Role                             • SupportTicket             │
│  • Permission                       • Order                     │
│  • RolePermission                   • Employee                  │
│  • Plan                             • Invoice                   │
│  • Module                           • VoiceProvider             │
│  • Subscription                     • Call                      │
│  • SubscriptionItem                 • Document                  │
│  • BillingCustomer                  • Agent                     │
│  • Payment                          • Workflow                  │
│  • Invoice (platform)               • ...                       │
│  • AuditLog (platform)              │                           │
│  • SystemConfig                     │                           │
│                                                                 │
│  ROW LEVEL SECURITY (Future)        │                           │
│  ─────────────────────────          │                           │
│  CREATE POLICY ON customer          │                           │
│  USING (organization_id =           │                           │
│    current_setting('app.current_org')::uuid)                    │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

### Organization Hierarchy

```
Platform (Super Admin)
    │
    ├── Organization A (Owner: user@company-a.com)
    │   ├── Members: admin@a.com (Admin), agent@a.com (Agent), emp@a.com (Employee)
    │   ├── Modules: CRM ✓, Voice ✓, HCM ✗, Finance ✓, Knowledge ✓
    │   ├── Subscription: Professional (Monthly)
    │   ├── Voice Providers: Vapi (active), LiveKit (configured)
    │   └── Data: Customers, Tickets, Orders, Calls, Employees...
    │
    ├── Organization B (Owner: user@company-b.com)
    │   ├── Members: ...
    │   ├── Modules: CRM ✓, Voice ✗, HCM ✓, Finance ✗
    │   └── Data: (completely isolated from Org A)
    │
    └── Organization N...
```

---

## 5. Authentication & Authorization Flow

### Authentication (NextAuth.js Alternative - Custom Session)

```
┌─────────────┐     ┌──────────────┐     ┌────────────────┐     ┌──────────────┐
│   Browser   │────▶│  Middleware  │────▶│  getSession()  │────▶│  Prisma      │
│  (Cookie)   │     │  (Check)     │     │  (Validate)    │     │  (Session)   │
└─────────────┘     └──────────────┘     └────────────────┘     └──────────────┘
                           │                      │
                           ▼                      ▼
                    ┌──────────────┐     ┌────────────────┐
                    │  Redirect to │     │  Set Request   │
                    │  /login if   │     │  Context:      │
                    │  no session  │     │  user, orgId,  │
                    │              │     │  roles, perms  │
                    └──────────────┘     └────────────────┘
```

### Authorization (RBAC + ABAC)

```typescript
// Permission check pattern
async function requirePermission(permission: string, orgId: string) {
  const membership = await getMembership(userId, orgId);
  const role = await getRole(membership.roleId);
  const permissions = await getRolePermissions(role.id);
  
  if (!permissions.includes(permission)) {
    throw new ForbiddenError(`Requires ${permission}`);
  }
}

// Usage in API routes
export async function POST(req: Request) {
  const { user, orgId } = await getRequestContext(req);
  await requirePermission("crm:customers:create", orgId);
  // ... proceed
}
```

### Roles Matrix

| Role | Scope | Permissions |
|------|-------|-------------|
| **Super Admin** | Platform | All permissions, manage orgs, plans, modules |
| **Owner** | Organization | All org permissions, manage subscription, members |
| **Admin** | Organization | Most org permissions, manage members, config |
| **Manager** | Organization | Module permissions, team management, reports |
| **Agent** | Organization | CRM read/write, voice calls, tickets, knowledge |
| **Employee** | Organization | Limited CRM read, HCM self-service, knowledge read |

---

## 6. Voice Provider Architecture

### Provider Abstraction Layer

```
┌─────────────────────────────────────────────────────────────────┐
│                    VOICE PROVIDER REGISTRY                       │
│  (lib/voice-providers/registry.ts)                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   registerProvider(config)      getActiveProvider()             │
│   unregisterProvider(id)        switchActiveProvider(id)        │
│   initializeProvider(id)        testProvider(id)                │
│   shutdownProvider(id)          rollbackToPrevious()            │
│                                                                  │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│   │ VapiAdapter │  │LiveKitAdapter│  │ RetellAdapter│ (Future)  │
│   │ implements  │  │ implements  │  │ implements  │             │
│   │ VoiceProviderRuntime         │  │ VoiceProviderRuntime      │
│   └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
│          │                │                │                     │
│          └────────────────┼────────────────┘                     │
│                           ▼                                      │
│              ┌─────────────────────────┐                         │
│              │   SHARED CRM TOOL ROUTER │                        │
│              │   (lib/tools.ts)         │                        │
│              │   executeTool(name, args)│                        │
│              └─────────────────────────┘                         │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Vapi Integration (Production)

- **Browser Calls:** `@vapi-ai/web` Web SDK → WebRTC → Vapi Cloud
- **Tool Execution:** Local via `/api/tools/execute` (bypasses Vapi server for reliability)
- **Webhooks:** `/api/webhooks/vapi` → tool-calls, transcript, end-of-call-report, status-update
- **Assistant Sync:** Push 11 CRM tools to Vapi Assistant via REST API
- **Credentials:** AES-256-GCM encrypted in DB

### LiveKit Integration (Requires Agent Worker)

- **Architecture:** Next.js API + Deployed Agent Worker (separate process)
- **Agent Worker:** Runs `@livekit/agents` with STT/LLM/TTS/VAD plugins
- **Tool Execution:** Agent Worker calls `/api/webhooks/livekit` (tool_call event)
- **Browser Calls:** LiveKit Client SDK → Access Token → LiveKit Cloud
- **Phone/SIP:** LiveKit SIP Trunk → Agent Dispatch
- **Credentials:** AES-256-GCM encrypted in DB

### Configuration Versioning & Rollback

```
ConfigurationVersion (DB)
├── version: 1 (initial)
├── version: 2 (updated LLM model)
├── version: 3 (added new tool)
└── version: 4 (rollback to v2)

Audit Log captures: who, what, when, old/new values, IP, user agent
```

---

## 7. CRM Tool Router (Provider-Agnostic)

### 11 Core Tools (Preserved from Current Implementation)

| Tool | Category | Description |
|------|----------|-------------|
| `create_customer` | Customer | Register new customer (dedupe by phone) |
| `lookup_customer` | Customer | Search by phone/email/name |
| `update_customer` | Customer | Update customer profile |
| `create_support_ticket` | Support | Create ticket with priority/category |
| `lookup_support_ticket` | Support | Find ticket by ID or phone |
| `update_support_ticket` | Support | Update status/priority |
| `get_latest_order` | Order | Latest order by phone (no order ID needed) |
| `lookup_order` | Order | Specific order by number/ID/phone |
| `get_customer_orders` | Order | Full order history by phone |
| `create_order` | Order | New order with items |
| `update_order` | Order | Update status/payment/tracking |

### Tool Execution Flow

```
Voice Provider (Vapi/LiveKit)
        │
        ▼
┌───────────────────┐
│  Tool Call Event  │  (webhook or direct)
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│ executeTool()     │  ← Shared router (lib/tools.ts)
│  - Validate args  │
│  - Prisma query   │
│  - Return result  │
└─────────┬─────────┘
          │
          ▼
┌───────────────────┐
│ Voice Provider    │  ← Returns result to LLM
│  Response         │
└───────────────────┘
```

---

## 8. Background Job Architecture

### BullMQ Queues

| Queue | Purpose | Workers |
|-------|---------|---------|
| `voice-webhooks` | Process Vapi/LiveKit webhooks async | 2 |
| `tool-execution` | Execute CRM tools with retries | 4 |
| `email` | Send transactional emails | 2 |
| `document-processing` | PDF/DOCX/TXT → chunks → embeddings | 2 |
| `billing` | Stripe webhooks, invoice generation, retries | 2 |
| `analytics` | Aggregate metrics, generate reports | 1 |
| `audit` | Write audit logs (high volume) | 2 |
| `notifications` | Push, SMS, in-app notifications | 2 |

### Job Reliability

- **Idempotency keys** on all mutating operations
- **Exponential backoff** retry (max 3 attempts)
- **Dead letter queue** for failed jobs
- **Job timeouts** (30s default, configurable)
- **Concurrency limits** per queue

---

## 9. Security Architecture

### Defense in Depth

```
┌─────────────────────────────────────────────────────────────────┐
│                        SECURITY LAYERS                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  NETWORK          │  Cloudflare WAF, Rate Limiting, DDoS       │
│  ─────────────────────────────────────────────────────────────  │
│  TRANSPORT        │  TLS 1.3, HSTS, Secure Headers             │
│  ─────────────────────────────────────────────────────────────  │
│  APPLICATION      │  Input Validation (Zod), CSRF, XSS Protection│
│  ─────────────────────────────────────────────────────────────  │
│  AUTHENTICATION   │  HttpOnly Cookies, Secure Sessions, MFA    │
│  ─────────────────────────────────────────────────────────────  │
│  AUTHORIZATION    │  RBAC + ABAC, Tenant Isolation, Permissions│
│  ─────────────────────────────────────────────────────────────  │
│  DATA             │  AES-256-GCM (secrets), bcrypt (passwords) │
│  ─────────────────────────────────────────────────────────────  │
│  DATABASE         │  Parameterized Queries, RLS (Future),      │
│                   │  Audit Logs, Backup Encryption              │
│  ─────────────────────────────────────────────────────────────  │
│  INFRASTRUCTURE   │  Secrets in Vault/Env, No Keys in Code,    │
│                   │  Dependency Scanning, Container Hardening   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Credential Management

| Credential Type | Storage | Encryption | Access |
|-----------------|---------|------------|--------|
| Vapi Private Key | Database | AES-256-GCM | Server-only (never to frontend) |
| LiveKit API Secret | Database | AES-256-GCM | Server-only |
| Groq/OpenAI Keys | Database | AES-256-GCM | Server-only |
| Stripe Secret | Database | AES-256-GCM | Server-only |
| Admin Passwords | Database | bcrypt (cost 12) | Hash only |
| Webhook Secrets | Database | AES-256-GCM | Server-only |

---

## 10. Deployment Architecture

### Production Environment

```
┌─────────────────────────────────────────────────────────────────┐
│                     PRODUCTION DEPLOYMENT                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐  │
│  │  CDN/    │    │  Next.js │    │  Next.js │    │  Worker  │  │
│  │  Edge    │───▶│  App     │    │  API     │    │  Processes│  │
│  │  (Vercel)│    │  (Vercel)│    │  (Vercel)│    │  (Railway/│  │
│  └──────────┘    └────┬─────┘    └────┬─────┘    │  Render) │  │
│                       │               │           └────┬─────┘  │
│                       │               │                │        │
│              ┌────────┴───────────────┴────────────────┴──┐    │
│              │           POSTGRESQL (Managed)              │    │
│              │  (Supabase/Neon/RDS + Read Replicas)        │    │
│              └─────────────────────────────────────────────┘    │
│                       │               │                │        │
│              ┌────────┴───────────────┴────────────────┴──┐    │
│              │              REDIS (Managed)                │    │
│              │         (Upstash/Redis Cloud)               │    │
│              └─────────────────────────────────────────────┘    │
│                       │                                        │
│              ┌────────┴───────────────┐                        │
│              │     OBJECT STORAGE     │                        │
│              │     (S3/R2/Blob)       │                        │
│              └────────────────────────┘                        │
│                                                                  │
│  MONITORING:  Sentry (errors), Vercel Analytics, Custom Dashboards│
│  LOGGING:     Structured JSON → Datadog/Logtail/Axiom           │
│  CI/CD:       GitHub Actions → Vercel + Railway                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Docker Support (Future)

```dockerfile
# Multi-stage build
FROM node:20-alpine AS base
FROM base AS builder
FROM base AS runner
# Non-root user, minimal attack surface
```

---

## 11. Data Flow Examples

### Inbound Voice Call (Vapi)

```
1. Caller dials Vapi phone number
2. Vapi Cloud answers → STT → LLM (Groq)
3. LLM decides to call CRM tool
4. Vapi POSTs tool-call to /api/webhooks/vapi
5. Webhook → executeTool() → Prisma → Result
6. Result returned to Vapi → LLM continues
7. Call ends → end-of-call-report webhook
8. Call saved to DB with transcript, summary, recording
9. Usage logged to ProviderUsageLog
10. Event emitted: call.completed → analytics queue
```

### Organization Onboarding

```
1. Super Admin creates Organization via API
2. Default Owner membership created
3. Starter Plan subscription created (trial)
4. Default modules activated: CRM, Voice
5. Invitation sent to Owner email
6. Owner accepts → creates User + Session
7. Owner configures Voice Provider (Vapi/LiveKit)
8. Provider tested → activated
9. CRM seeded with demo data (optional)
10. Event: organization.created → welcome email
```

---

## 12. Configuration Management

### Environment Variables (Production)

```env
# Database
DATABASE_URL="postgresql://user:pass@host:5432/callflow?schema=public"

# Auth
NEXTAUTH_SECRET="64-char-hex"
SESSION_DURATION_DAYS=30

# Encryption
VOICE_PROVIDER_ENCRYPTION_KEY="64-char-hex"  # AES-256-GCM

# Redis
REDIS_URL="redis://user:pass@host:6379"

# Voice Providers (Platform defaults, orgs override in DB)
VAPI_DEFAULT_WEBHOOK_URL="https://api.callflow.ai/api/webhooks/vapi"
LIVEKIT_DEFAULT_URL="wss://callflow.livekit.cloud"

# Email
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT=587
SMTP_USER="apikey"
SMTP_PASS="..."
FROM_EMAIL="noreply@callflow.ai"

# Storage
S3_ENDPOINT="https://s3.region.amazonaws.com"
S3_ACCESS_KEY_ID="..."
S3_SECRET_ACCESS_KEY="..."
S3_BUCKET="callflow-uploads"

# Monitoring
SENTRY_DSN="..."
LOG_LEVEL="info"

# Feature Flags
ENABLE_RLS=false
ENABLE_MFA=false
```

---

## 13. Testing Strategy

| Layer | Tool | Coverage Target |
|-------|------|-----------------|
| Unit | Vitest | 80%+ (tools, utils, validation) |
| Integration | Vitest + Test DB | 70%+ (API routes, services) |
| E2E | Playwright | Critical paths (auth, CRM, voice) |
| Tenant Isolation | Vitest | 100% (cross-tenant access tests) |
| Contract | Pact | Provider webhooks |
| Load | k6 | Voice webhook throughput |

---

## 14. Observability

### Structured Logging (Pino)

```json
{
  "level": "info",
  "time": "2026-12-09T10:30:00.000Z",
  "requestId": "req-abc123",
  "organizationId": "org-xyz",
  "userId": "user-123",
  "action": "customer.created",
  "durationMs": 45,
  "metadata": { "customerId": "cust-789" }
}
```

### Key Metrics

| Metric | Source | Alert Threshold |
|--------|--------|-----------------|
| API Latency (p95) | Vercel/Next.js | > 500ms |
| Webhook Processing Time | Custom | > 2s |
| Tool Execution Error Rate | Custom | > 1% |
| Active Calls | Voice Provider | N/A |
| Tenant Isolation Violations | Audit Log | > 0 |
| Failed Background Jobs | BullMQ | > 5/min |

---

## 15. Migration Strategy (Current → Target)

### Phase 1: Core Infrastructure (Weeks 1-2)
- [ ] PostgreSQL migration
- [ ] Multi-tenant models + migration
- [ ] Tenant context middleware
- [ ] Org-scoped auth + RBAC
- [ ] Validation, errors, logging, events

### Phase 2: SaaS Foundation (Weeks 2-3)
- [ ] Organization CRUD + onboarding
- [ ] Membership + invitation flow
- [ ] Role/Permission system
- [ ] Tenant isolation tests
- [ ] Admin dashboards (Super Admin + Org)

### Phase 3: Voice Infrastructure (Weeks 3-4)
- [ ] Multi-tenant provider config
- [ ] Vapi org-scoped credentials
- [ ] LiveKit agent worker deployment
- [ ] Provider switching/rollback
- [ ] Usage analytics per org

### Phase 4: CRM Extensions (Weeks 4-5)
- [ ] Leads + Pipeline + Deals
- [ ] Activity timeline
- [ ] Assignment + Follow-ups
- [ ] Import/Export + Reports
- [ ] Search/Filtering

### Phase 5: Knowledge + Automation (Weeks 5-7)
- [ ] Document upload + processing
- [ ] Embeddings + Vector search (pgvector)
- [ ] RAG retrieval
- [ ] Agent management
- [ ] Workflow builder foundation

### Phase 6: HCM (Weeks 7-8)
- [ ] Employee + Department + Designation
- [ ] Attendance + Leave
- [ ] Recruitment + Performance
- [ ] Payroll-ready structure

### Phase 7: Finance (Weeks 8-9)
- [ ] Invoices + Expenses + Payments
- [ ] Vendors + Billing records
- [ ] Financial reports
- [ ] Revenue/Expense dashboards

### Phase 8: Subscriptions + Billing (Weeks 9-10)
- [ ] Plans + Module entitlements
- [ ] Stripe integration
- [ ] Usage tracking + limits
- [ ] Upgrade/Downgrade/Cancel
- [ ] Webhook verification

### Phase 9: Production Hardening (Weeks 10-12)
- [ ] Security audit
- [ ] Penetration testing
- [ ] Load testing
- [ ] Backup/restore verification
- [ ] CI/CD pipeline
- [ ] Documentation complete
- [ ] Runbook creation

---

## 16. Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-12-09 | Modular monolith over microservices | Team size, operational simplicity, latency |
| 2026-12-09 | Shared schema + orgId over separate DBs | Cost, simplicity, future RLS migration path |
| 2026-12-09 | Custom session auth over NextAuth | Full control, multi-tenant sessions, HttpOnly cookies |
| 2026-12-09 | BullMQ over Vercel Cron | Reliability, retries, priority, observability |
| 2026-12-09 | pgvector over Pinecone/Weaviate | Cost, simplicity, single DB, ACID |
| 2026-12-09 | AES-256-GCM for secrets | Industry standard, Web Crypto API, no deps |
| 2026-12-09 | bcrypt (cost 12) for passwords | Industry standard, timing-safe |
| 2026-12-09 | Zod for validation | TypeScript-first, schema reuse, great DX |

---

*This architecture document is living and will be updated as implementation progresses.*