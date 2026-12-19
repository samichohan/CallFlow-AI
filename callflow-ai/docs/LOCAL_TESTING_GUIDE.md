# CallFlow AI — Local Testing Guide

## 1. Start Infrastructure & Sync Additive Schema
```powershell
cd C:\Users\DELL\Desktop\CallFlow-AI\callflow-ai
docker compose up -d
npx prisma validate
npx prisma db push
npx prisma generate
```
*(Do NOT run `prisma migrate reset` or `docker compose down -v` — `db push` applies additive tables safely without deleting existing data.)*

## 2. Verify TypeScript, Production Build & Automated Tests
```powershell
npx tsc --noEmit
npm run build
npx vitest run
```

## 3. Start Dev Server for Manual Browser Testing
```powershell
npm run dev
```

## 4. Browser Verification Checklist
1. **Public Site & Company Onboarding**: Visit `http://localhost:3000/`, `/pricing`, `/features`, `/signup`. Register a new company with selected modules (e.g., `crm` + `finance`), verify landing on `/overview`, and check that unsubscribed modules return `403`.
2. **Demo Workspace**: Sign in at `/admin/login` with `superadmin@callflow.ai` / `ChangeMe123!`.
3. **Finance (`/finance`)**: Create a Chart of Account, post a balanced Journal Entry, issue an AR Invoice, record payment, create an AP Bill, reconcile a Bank Transaction, and verify Trial Balance / P&L / Balance Sheet.
4. **CRM, Voice AI (`/agent`), RAG (`/documents`, `/knowledge`), Workflows (`/workflows`), HCM (`/hcm`), and Integrations (`/integrations`)**: Verify end-to-end CRUD and Voice AI tool calls.
