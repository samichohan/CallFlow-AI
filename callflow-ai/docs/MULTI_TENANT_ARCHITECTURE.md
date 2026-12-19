# CallFlow AI — Multi-Tenant Architecture

## Tenant Isolation Model
Every business entity (`Customer`, `Lead`, `Deal`, `Order`, `SupportTicket`, `Employee`, `ChartOfAccount`, `JournalEntry`, `ArInvoice`, `ApBill`, `Document`, `Workflow`, `ApiKey`, `WebhookEndpoint`, etc.) carries a required `organizationId` foreign key with database indexes.

## Session-Derived Organization Context
- `getCurrentAdmin(req)` resolves the authenticated `User` or `AdminUser` from the HttpOnly `callflow_admin_session` cookie.
- `resolveTenantContext(userId, preferredOrgId?)` checks the session's `activeOrganizationId` (set via `/api/auth/switch-org` only after verifying an active `OrganizationMember` record) and loads the user's organization-specific `Role` and `Permission`s.
- **Zero-Trust Rule**: Backend APIs never trust an `organizationId` supplied in request bodies or query parameters; all writes and queries use `tenantContext.organizationId`.
