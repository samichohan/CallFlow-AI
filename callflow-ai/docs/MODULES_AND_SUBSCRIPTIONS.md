# CallFlow AI — Modules & Subscriptions

## Supported Modules
- `crm` — Customers, Leads, Pipelines, Deals, Orders, Support Tickets
- `hcm` — Employees, ATS, Attendance, Leaves, Payroll, Performance
- `finance` — Double-Entry GL, AR/AP, Banking, Expenses, Tax & Financial Reports
- `voice` — Vapi, LiveKit & Built-in Groq Voice AI Calling Agent
- `knowledge` — Document Upload, Chunking, Embeddings & RAG Search
- `automation` — Workflows, Approvals & AI Agents

## Backend Enforcement
- `enforceModuleAccess(tenantContext, moduleKey)` in `lib/entitlements.ts` verifies an active/trialing subscription and enabled `SubscriptionItem`.
- Disabled modules return `HTTP 403 FORBIDDEN` on direct API requests even if bypassed in the UI.
- Note: Live Stripe webhook/checkout billing requires valid `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `.env`.
