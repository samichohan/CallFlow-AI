# 📞 CallFlow AI — Enterprise AI Business Operations Platform

**CallFlow AI** is a production-grade, **multi-tenant**, **modular** AI Business Operations SaaS Platform. Built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, **Prisma ORM (PostgreSQL)**, **Redis**, **BullMQ**, and **Vapi AI** / **LiveKit** powered by **Groq** / **OpenAI** LLMs.

> **Current Status**: Phase 1 (Core Infrastructure) — Multi-tenant schema complete, PostgreSQL migration ready. See [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for progress.

---

## 🌟 Platform Modules

| Module | Status | Description |
|--------|--------|-------------|
| **CRM** | ✅ Core | Customer, Lead, Deal, Pipeline, Order, Ticket, Activity management |
| **Voice AI** | ✅ Core | Vapi + LiveKit providers, multi-tenant config, agent workers |
| **Knowledge Base** | 🔄 Phase 1 Basic | Document upload, processing pipeline, RAG (pgvector) |
| **Automation** | 📋 Phase 5 | AI Agents, Workflow builder, Trigger-based execution |
| **HCM** | 📋 Phase 6 | Employee, Department, Attendance, Leave, Performance |
| **Finance** | 📋 Phase 7 | Invoices, Expenses, Payments, Vendors, Accounting |
| **Subscriptions** | 📋 Phase 8 | Plans, Modules, Stripe billing, Usage limits |

---

## 🏗️ Architecture Highlights

- **Modular Monolith**: Domain-driven modules with clear boundaries
- **Multi-Tenant First**: Every record has `organizationId`; derived from auth, never trusted from client
- **Provider Abstraction**: Vapi, LiveKit, Retell behind unified `VoiceProviderRuntime` interface
- **Shared CRM Tool Router**: 11 tools work identically across all voice providers
- **Configuration Versioning**: Snapshots, audit logs, rollback for voice providers
- **Background Jobs**: BullMQ on Redis for webhooks, document processing, billing
- **Security by Default**: AES-256-GCM for secrets, bcrypt for passwords, RBAC on every endpoint

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons, Recharts |
| **Backend** | Next.js Route Handlers (`app/api/*`), Zod validation |
| **Database** | PostgreSQL 16 via Prisma ORM (multi-tenant schema) |
| **Cache/Queue** | Redis 7 + BullMQ (background jobs, rate limiting) |
| **Voice AI** | Vapi AI Web SDK, LiveKit Server SDK, Agent Workers |
| **LLM** | Groq (llama-3.1-70b), OpenAI (GPT-4o, embeddings) |
| **STT/TTS** | Deepgram, ElevenLabs, OpenAI |
| **Auth** | Custom session-based (HttpOnly cookies), bcrypt, RBAC |
| **Monitoring** | Structured logging (Pino), Sentry-ready |

---

## 📁 Project Structure

```
callflow-ai/
├── app/
│   ├── (dashboard)/           # Organization dashboard (CRM, Voice, etc.)
│   ├── (admin)/               # Super Admin platform management
│   ├── api/
│   │   ├── admin/             # Super Admin APIs
│   │   ├── auth/              # Authentication endpoints
│   │   ├── core/              # Organization, membership, user APIs
│   │   ├── crm/               # CRM endpoints (customers, leads, deals, etc.)
│   │   ├── voice/             # Voice provider management
│   │   ├── webhooks/          # Vapi, LiveKit webhooks
│   │   └── tools/             # CRM tool execution
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                    # Reusable UI primitives (Button, Card, Dialog, etc.)
│   ├── layout/                # Sidebar, Header, Navigation
│   └── dashboard/             # Stats cards, charts, tables
├── hooks/
│   └── useVapi.ts             # React Hook for Vapi browser voice
├── lib/
│   ├── prisma.ts              # Prisma client singleton
│   ├── crypto.ts              # AES-256-GCM, bcrypt, token generation
│   ├── auth.ts                # Session management, RBAC helpers
│   ├── tenant.ts              # Request-scoped organizationId (planned)
│   ├── validation.ts          # Zod schemas (planned)
│   ├── errors.ts              # AppError classes (planned)
│   ├── logger.ts              # Pino structured logging (planned)
│   ├── events.ts              # Internal event bus (planned)
│   ├── queue.ts               # BullMQ setup (planned)
│   ├── rate-limit.ts          # Per-tenant rate limiting (planned)
│   ├── voice-providers/       # Provider abstraction layer
│   │   ├── types.ts           # Unified interfaces
│   │   ├── registry.ts        # Dynamic provider management
│   │   ├── vapi-adapter.ts    # Vapi implementation
│   │   ├── livekit-adapter.ts # LiveKit implementation
│   │   └── db.ts              # Provider database operations
│   └── tools.ts               # 11 CRM tool implementations
├── prisma/
│   ├── schema.prisma          # Complete multi-tenant schema (30+ models)
│   └── seed.ts                # Default data: permissions, roles, plans, modules
├── docs/
│   ├── ARCHITECTURE.md        # System architecture design
│   ├── IMPLEMENTATION_ROADMAP.md # Phase-by-phase plan
│   ├── REPOSITORY_AUDIT.md    # Current state analysis
│   ├── IMPLEMENTATION_STATUS.md # Progress tracking
│   └── CHANGELOG.md           # Version history
├── docker-compose.yml         # PostgreSQL + Redis for local dev
├── .env.example               # All required environment variables
├── package.json
└── tsconfig.json
```

---

## 🚀 Installation & Local Setup

### Prerequisites
- **Node.js 20+**
- **PostgreSQL 16** (via Docker Compose or local install)
- **Redis 7** (via Docker Compose or local install)

### 1. Start Infrastructure
```bash
cd callflow-ai
docker-compose up -d
```
This starts PostgreSQL on port 5432 and Redis on port 6379.

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

**Required variables:**
```env
# Database (PostgreSQL from docker-compose)
DATABASE_URL="postgresql://callflow:callflow_dev_password@localhost:5432/callflow?schema=public"

# Redis (from docker-compose)
REDIS_URL="redis://localhost:6379"

# Auth & Encryption
NEXTAUTH_SECRET="your_32_byte_hex_secret"           # Generate: openssl rand -hex 32
VOICE_PROVIDER_ENCRYPTION_KEY="your_32_byte_hex"    # Generate: openssl rand -hex 32

# Vapi AI (get from https://dashboard.vapi.ai)
VAPI_PRIVATE_API_KEY="your_vapi_private_key"
NEXT_PUBLIC_VAPI_PUBLIC_KEY="your_vapi_public_key"
VAPI_ASSISTANT_ID="your_vapi_assistant_id"

# Groq LLM (get from https://console.groq.com)
GROQ_API_KEY="your_groq_api_key"

# Optional: OpenAI for embeddings/TTS
OPENAI_API_KEY="your_openai_key"

# Optional: Stripe for billing
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```

### 4. Setup Database & Seed
```bash
# Generate Prisma Client
npx prisma generate

# Run migration (creates all tables)
npx prisma migrate dev --name add_multi_tenant_core

# Seed default data (plans, roles, permissions, super admin)
npm run db:seed
```

### 5. Launch Development Server
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

---

## 🎙️ How to Test a Demo Call

1. Go to the **AI Calling Agent** tab (`/agent`).
2. Ensure you have your microphone enabled in your browser.
3. Click **"Start Demo Call"**.
4. Speak naturally to Alex:
   - *"Hello, can you look up my account? My phone is +12025550101."*
   - *"Can you check the shipping status of order 1234?"*
   - *"I'd like to open a ticket regarding delayed delivery."*
5. Watch the transcript appear in real-time.
6. Click **"End Call"** — the duration, transcript, and AI summary will be automatically recorded to the CRM.

---

## 🔗 Connecting Vapi Webhook (Production / Inbound Calls)

1. Expose your local port using ngrok:
   ```bash
   ngrok http 3000
   ```
2. Copy your forwarding URL (e.g., `https://abc-123.ngrok-free.app`).
3. In your **[Vapi Dashboard](https://dashboard.vapi.ai)**:
   - Navigate to **Assistants** → your assistant → **Server URL**.
   - Set the URL to: `https://abc-123.ngrok-free.app/api/webhooks/vapi`.
4. All tool calls, call reports, and live transcripts will securely synchronize to your CallFlow database!

---

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, data models, security, deployment |
| [IMPLEMENTATION_ROADMAP.md](docs/IMPLEMENTATION_ROADMAP.md) | 9-phase plan with milestones |
| [REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md) | Current codebase analysis |
| [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | Live progress tracking |
| [CHANGELOG.md](CHANGELOG.md) | Version history |

---

## 🛡️ Production Readiness Checklist

- [x] Multi-tenant database schema (PostgreSQL)
- [x] Provider abstraction (Vapi + LiveKit)
- [x] Configuration versioning & rollback
- [x] Encrypted credential storage (AES-256-GCM)
- [x] RBAC foundation (Role, Permission models)
- [x] Subscription & module entitlement system
- [x] Audit logging infrastructure
- [ ] PostgreSQL Row Level Security (RLS)
- [ ] bcrypt password hashing (cost 12)
- [ ] Rate limiting & DDoS protection
- [ ] Automated tenant isolation tests
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Monitoring & alerting (Sentry, Pino)
- [ ] Backup & disaster recovery
- [ ] GDPR data export/deletion workflows

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Vapi AI](https://vapi.ai) for the voice platform
- [LiveKit](https://livekit.io) for real-time audio infrastructure
- [Groq](https://groq.com) for ultra-fast LLM inference
- [Prisma](https://prisma.io) for type-safe database access
- [shadcn/ui](https://ui.shadcn.com) for beautiful UI components