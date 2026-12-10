# CallFlow AI — Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased] - Phase 1: Core Infrastructure

### Added
- **Multi-tenant Architecture**: Complete redesign from single-tenant to multi-tenant SaaS
- **Organization Model**: Core entity for tenant isolation with slug, settings, status
- **User & Membership System**: Users belong to organizations via OrganizationMember with roles
- **RBAC System**: Role, Permission, RolePermission models with granular permissions
- **Invitation Flow**: Email-based organization invitations with token-based acceptance
- **Subscription & Billing**: Plan, Module, Subscription, SubscriptionItem, UsageRecord, UsageLimit
- **Payment & Invoicing**: BillingCustomer, Payment, Invoice, InvoiceItem with Stripe integration ready
- **Audit Logging**: Comprehensive AuditLog with organizationId, userId, action, resource tracking
- **Extended CRM Models**: All existing models (Customer, Order, Call, Ticket, KnowledgeBase) now have organizationId
- **New CRM Models**: Lead, Pipeline, PipelineStage, Deal, Activity for sales pipeline management
- **Voice Provider Multi-tenancy**: VoiceProvider, ConfigurationVersion, ConfigurationAuditLog now org-scoped
- **Document Management**: Document model for Knowledge Base file uploads (Phase 1 basic)
- **Default Data Seeding**: Permissions, Roles, Modules, Plans, Super Admin user
- **Docker Compose**: PostgreSQL 16 + Redis 7 for local development
- **Documentation**: ARCHITECTURE.md, IMPLEMENTATION_ROADMAP.md, REPOSITORY_AUDIT.md, IMPLEMENTATION_STATUS.md

### Changed
- **Database Provider**: Switched from SQLite to PostgreSQL (required for multi-tenancy)
- **Prisma Schema**: Complete rewrite with 30+ models, all relations validated
- **Authentication**: Extended for organization-scoped sessions (in progress)
- **Environment Variables**: Updated .env.example with all required variables

### Fixed
- **Relation Integrity**: All 100+ Prisma relations validated and working
- **Type Safety**: Full TypeScript support via generated Prisma Client

### Security
- **Password Hashing**: Migration to bcrypt (cost 12) planned
- **Credential Encryption**: AES-256-GCM for voice provider credentials
- **Tenant Isolation**: organizationId enforced on all tenant models
- **RBAC**: Permission-based authorization on all endpoints (in progress)

---

## [0.1.0] - 2026-12-08 (Previous Release)

### Added
- **Vapi Voice Integration**: Browser-based voice calling with @vapi-ai/web
- **11 CRM Tools**: create_customer, lookup_customer, update_customer, create_support_ticket, lookup_support_ticket, update_support_ticket, get_latest_order, lookup_order, get_customer_orders, create_order, update_order
- **CRM Dashboard**: Customers, Orders, Calls, Tickets, Analytics, Knowledge Base
- **Voice Provider Abstraction**: VapiAdapter, LiveKitAdapter with unified interface
- **Admin Voice Management**: Provider config, AI models, credentials, assistant, webhooks, usage, logs
- **Configuration Versioning**: Snapshots, audit logs, rollback capability
- **LiveKit Adapter**: With agent worker requirements documentation
- **Webhook Endpoints**: Vapi and LiveKit webhook handlers
- **Real-time Transcript**: Live conversation display with tool execution visibility

### Technical Stack
- Next.js 14 (App Router), React 18, TypeScript
- Prisma ORM with SQLite
- Tailwind CSS + shadcn/ui
- Groq LLM via Vapi (llama-3.1-70b-versatile)

---

## Migration Guide: 0.1.0 → 1.0.0 (Phase 1)

### Breaking Changes
1. **Database**: SQLite → PostgreSQL required
2. **Multi-tenancy**: All queries must include organizationId
3. **Auth**: Session now includes organization context
4. **API**: All endpoints require organization-scoped permissions

### Migration Steps
1. Provision PostgreSQL database
2. Update DATABASE_URL in .env
3. Run `npx prisma migrate dev --name add_multi_tenant_core`
3. Run `npm run db:seed` for default plans, roles, permissions
4. Backfill organizationId on existing data (customers, orders, tickets, voice providers)
5. Update all API routes to use tenant context
6. Update frontend to handle organization switching

### Data Backfill Required
- Existing Customer records → assign to default organization
- Existing Order records → assign to default organization  
- Existing Call records → assign to default organization
- Existing SupportTicket records → assign to default organization
- Existing VoiceProvider records → assign to default organization
- Existing KnowledgeBase records → assign to default organization

---

## Upcoming Releases

### [1.1.0] - Phase 2: SaaS Foundation (Week 2-3)
- Organization onboarding flow
- Team management & invitations
- Super Admin & Organization dashboards
- Tenant isolation testing

### [1.2.0] - Phase 3: Voice Infrastructure (Week 3-4)
- Multi-tenant Vapi/LiveKit configuration
- LiveKit agent worker deployment
- Provider switching & rollback

### [1.3.0] - Phase 4: CRM Extensions (Week 4-5)
- Lead management & sales pipeline
- Activity timeline
- Reports & import/export

### [1.4.0] - Phase 5: Knowledge + Automation (Week 5-7)
- Document processing pipeline
- RAG retrieval with pgvector
- AI Agent management & workflow builder

---

## Support

For questions about migrations or breaking changes, please refer to:
- `docs/ARCHITECTURE.md` - System architecture
- `docs/IMPLEMENTATION_ROADMAP.md` - Phase-by-phase plan
- `docs/REPOSITORY_AUDIT.md` - Current state analysis
- `docs/IMPLEMENTATION_STATUS.md` - Current progress tracking