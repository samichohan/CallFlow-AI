# CallFlow AI — Finance & Accounting (Phase 5)

## Double-Entry Accounting Foundation (`lib/finance.ts`)
- **Integer Minor Currency Units**: All amounts are stored and calculated in integer cents (`debitCents`, `creditCents`, `totalCents`, `amountDueCents`) to prevent floating-point rounding errors.
- **Strict Balance Invariant**: `validateJournalLines()` rejects any entry with `< 2` lines, negative amounts, or `Total Debits !== Total Credits`.
- **Accounting Periods**: `AccountingPeriod` supports `open` and `closed` states; `assertPeriodOpen()` blocks posting into closed periods.
- **Controlled Reversals**: Posted entries are immutable and corrected via `reverseJournalEntry()`, creating an equal-and-opposite entry with an `AuditLog` record.

## Sub-Ledgers & Reports
- **Accounts Receivable (`/api/finance/invoices`)**: Customer invoices with line items, taxes, automatic GL posting (`Dr 1100 AR / Cr 4000 Revenue & 2100 Tax`), partial/full payments (`Dr 1000 Cash / Cr 1100 AR`), and 5-bucket AR aging.
- **Accounts Payable (`/api/finance/vendors`, `/api/finance/bills`)**: Vendors, bills (`Dr 6000 Expense / Cr 2000 AP`), vendor payments (`Dr 2000 AP / Cr 1000 Cash`), and AP aging.
- **Banking & Expenses (`/api/finance/banking`, `/api/finance/expenses`)**: Bank accounts, deposits/withdrawals, reconciliation flags, and expense claim approvals/reimbursements.
- **Tax & Multi-Currency (`/api/finance/tax-currency`)**: Configurable tax rates per organization and currency exchange rates.
- **Financial Reports (`/api/finance/reports`)**: Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow derived directly from posted `JournalEntryLine`s.
