# CallFlow AI — Security Audit

## Implemented Security Controls
1. **Authentication & Sessions**: HttpOnly, SameSite=Lax session cookies (`callflow_admin_session`) backed by PostgreSQL `AdminSession` and `UserSession` with expiration checks and revocation on password reset/logout.
2. **Multi-Tenant Isolation**: All CRM, HCM, Finance, Knowledge, Workflow, and Enterprise routes derive `organizationId` from the authenticated session via `resolveTenantContext()`. Cross-tenant IDs return `404` or `403`.
3. **Backend Module Entitlements**: `enforceModuleAccess()` prevents disabled modules from being accessed via direct API calls (`403 FORBIDDEN`).
4. **Credential Encryption**: Voice provider keys are encrypted with AES-256-GCM (`lib/crypto.ts`). API keys (`ApiKey`) are stored as SHA-256 hashes and only shown once on creation.
5. **CSV Formula Injection Protection**: `/api/enterprise/export` prefixes cells starting with `=`, `+`, `-`, `@` with `'`.
6. **File Download & Upload Guards**: `/api/documents/download` enforces organization prefix and path-traversal checks; `/api/documents` strips `\u0000` null bytes before PostgreSQL persistence.
7. **Webhook Fail-Closed Verification**: Vapi webhooks verify HMAC-SHA256 signatures before persisting events.

## Security Items Requiring External/Production Verification
- Production TLS/HTTPS termination and `NODE_ENV=production` secure cookie enforcement.
- Live Stripe webhook signature verification with production `STRIPE_WEBHOOK_SECRET`.
- Live SMTP email delivery for verification and password reset tokens.
