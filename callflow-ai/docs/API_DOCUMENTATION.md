# CallFlow AI — API Documentation

## Authentication & Multi-Tenancy
- `POST /api/auth/register` — Public company & owner registration with plan & module selection.
- `POST /api/admin/auth/login` — Sign in (supports both `User` and `AdminUser`).
- `POST /api/auth/verify-email` — Verify email with token.
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` — Password reset lifecycle.
- `GET/POST /api/auth/switch-org` — List accessible organizations and switch active session organization.

## Finance & Accounting (Phase 5, Module: `finance`)
- `GET /api/finance/stats` — Live financial KPIs & trial balance status.
- `GET/POST /api/finance/accounts` — Chart of Accounts.
- `GET/POST/PATCH /api/finance/journal-entries` — Post balanced entries & reverse posted entries.
- `GET/POST/PATCH /api/finance/periods` — Accounting periods & open/close locking.
- `GET/POST/PATCH /api/finance/invoices` — AR invoices, payments, and 5-bucket aging.
- `GET/POST /api/finance/vendors` — Vendor directory.
- `GET/POST/PATCH /api/finance/bills` — AP bills, payments, and aging.
- `GET/POST/PATCH /api/finance/banking` — Bank accounts, transactions, and reconciliation.
- `GET/POST/PATCH /api/finance/expenses` — Expense claims, approvals, and GL reimbursement.
- `GET/POST /api/finance/tax-currency` — Configurable tax rates & currency exchange rates.
- `GET /api/finance/reports` — Trial Balance, P&L, Balance Sheet, and Cash Flow.

## Enterprise Platform
- `GET /api/enterprise/search?q=...` — Global tenant-scoped search.
- `GET/PATCH /api/enterprise/notifications` — Notifications center.
- `GET/POST/DELETE /api/enterprise/api-keys` — Organization API keys.
- `GET/POST/DELETE /api/enterprise/webhooks` — Outbound webhook endpoints.
- `GET/POST /api/enterprise/roles` — Custom organization RBAC roles.
- `GET /api/enterprise/export?entity=customers|leads|employees|invoices` — CSV export.
