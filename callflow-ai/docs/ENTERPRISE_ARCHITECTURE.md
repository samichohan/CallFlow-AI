# CallFlow AI — Enterprise Architecture

## Overview
CallFlow AI is a modular, API-first, multi-tenant Enterprise SaaS monolith built on Next.js 14 (App Router), TypeScript, Prisma ORM, PostgreSQL, and Redis.

## Module Boundaries
1. **Core & Auth (`lib/auth.ts`, `lib/tenant.ts`, `lib/crypto.ts`)**: Dual-session authentication (`AdminSession` for platform admins and `UserSession` for SaaS company users), AES-256-GCM credential encryption, and RBAC.
2. **SaaS Subscriptions & Entitlements (`lib/entitlements.ts`, `app/api/core/modules`, `app/api/core/subscriptions`)**: Plan & per-module subscription enforcement on every backend API route.
3. **CRM (`app/api/customers`, `leads`, `deals`, `pipelines`, `orders`, `tickets`)**: Full customer, lead, pipeline, deal, order, and ticket lifecycle.
4. **HCM (`app/api/hcm/*`, `lib/hcm.ts`)**: Employees, departments, designations, branches, ATS recruitment, attendance, leaves, payroll, and performance.
5. **Finance & Accounting (`lib/finance.ts`, `lib/finance-auth.ts`, `app/api/finance/*`)**: Double-entry General Ledger, AR, AP, Banking, Expenses, Tax/Currency, and Financial Statements.
6. **Voice AI, Knowledge & Automation (`lib/tools.ts`, `lib/workflow-engine.ts`, `lib/document-processor.ts`, `lib/embeddings.ts`)**: Multi-module Voice AI tools (33 tools), RAG document processing, and workflow orchestration.
