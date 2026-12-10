# CallFlow AI — Security Documentation

**Last Updated:** 2026-12-10  
**Version:** Phase 1 Complete

---

## Security Architecture Overview

CallFlow AI implements defense-in-depth security across multiple layers:

```
┌─────────────────────────────────────────────────────────────┐
│                    SECURITY LAYERS                          │
├─────────────────────────────────────────────────────────────┤
│  Network: Docker network isolation, no public DB exposure   │
│  Transport: TLS 1.2+ for all external connections           │
│  Application: Next.js security headers, CSP, CORS           │
│  Session: HttpOnly, Secure, SameSite=Lax cookies            │
│  Authorization: RBAC with tenant isolation                  │
│  Data: bcrypt passwords, AES-256-GCM credential encryption  │
│  Database: Row-level tenant isolation, SCRAM-SHA-256 auth   │
│  Audit: Comprehensive audit logging                         │
└─────────────────────────────────────────────────────────────┘
```

---

## Authentication

### Session Management
- **Mechanism**: Server-side sessions with HttpOnly cookies
- **Cookie Settings**:
  - `HttpOnly: true` — Prevents XSS token theft
  - `Secure: true` (production) — HTTPS only
  - `SameSite: 'lax'` — CSRF protection
  - `Max-Age: 30 days` — Configurable via `SESSION_DURATION_DAYS`
  - `Path: '/'` — Entire application
- **Storage**: PostgreSQL `AdminSession` table with TTL index
- **Revocation**: Immediate on logout, password change, or admin action

### Password Security
- **Algorithm**: bcrypt with cost factor 12
- **Legacy Support**: SHA-256 fallback for pre-existing dev records only
- **Minimum Length**: 8 characters (enforced at registration)
- **Rotation**: No forced rotation; recommend quarterly for admins

### Admin Users
- **Roles**: `super_admin` (platform), `admin` (organization)
- **Setup**: First admin created via `/api/auth/check-setup` → `/api/auth/signup`
- **Default Credentials**: None in production; dev seeds use bcrypt hashes
- **Session Limit**: Unlimited concurrent sessions (configurable)

---

## Authorization (RBAC)

### Permission Model
```
Module:Permission:Action
Examples:
  crm:customers:read
  crm:customers:create
  crm:customers:update
  crm:customers:delete
  voice:providers:manage
  voice:calls:read
  knowledge:articles:read
  settings:organization:update
```

### Roles (Seeded)
| Role | Permissions | Scope |
|------|-------------|-------|
| `super_admin` | All permissions | Platform |
| `admin` | Most org permissions | Organization |
| `owner` | All org permissions | Organization |
| `manager` | Read/write CRM, voice | Organization |
| `agent` | Read/write CRM, read voice | Organization |
| `employee` | Read-only CRM | Organization |

### Tenant Isolation
- **Enforcement**: `TenantAwarePrisma` wrapper auto-filters by `organizationId`
- **Super Admin**: Bypasses tenant filter (sees all orgs)
- **Regular Users**: Strictly limited to their `organizationId`
- **Cross-org Prevention**: Unique constraints on `(organizationId, phone)`, `(organizationId, orderNumber)`, etc.

---

## Data Protection

### Encryption at Rest
| Data | Algorithm | Key Management |
|------|-----------|----------------|
| Voice provider credentials | AES-256-GCM | `VOICE_PROVIDER_ENCRYPTION_KEY` (env) |
| Passwords | bcrypt (cost 12) | N/A (one-way) |
| Database | PostgreSQL TDE (if enabled) | Infrastructure-level |

### Encryption in Transit
- **External APIs**: TLS 1.2+ enforced
- **Database**: SCRAM-SHA-256 authentication (not plaintext)
- **Redis**: AUTH + TLS in production
- **Webhooks**: HTTPS with signature verification

### Secrets Management
- **Environment Variables**: All secrets via env vars
- **No Hardcoded Secrets**: Verified in codebase
- **Key Rotation**: Manual via env var update + restart
- **Audit**: `VOICE_PROVIDER_ENCRYPTION_KEY` changes logged

---

## API Security

### Input Validation
- **Framework**: Zod schemas for all API routes
- **Validation Location**: Route handlers (server-side only)
- **Error Responses**: Standardized via `lib/errors.ts`
- **Rate Limiting**: Not yet implemented (Phase 2)

### Webhook Security

#### Vapi Webhooks
- **Verification**: Dynamic provider registry lookup
- **Authentication**: Provider credentials stored encrypted
- **Replay Protection**: Timestamp validation (5-min window)
- **Idempotency**: Webhook event logging with deduplication

#### LiveKit Webhooks
- **Verification**: HMAC-SHA256 signature verification
- **Header**: `X-LiveKit-Signature` + `X-LiveKit-Timestamp`
- **Secret**: `LIVEKIT_API_SECRET` environment variable
- **Fallback**: Graceful degradation if secret not configured

---

## Database Security

### PostgreSQL Configuration
```
# pg_hba.conf (production)
local   all             all                                     scram-sha-256
host    all             all             127.0.0.1/32            scram-sha-256
host    all             all             ::1/128                 scram-sha-256
host    all             all             172.16.0.0/12           scram-sha-256
host    all             all             192.168.0.0/16          scram-sha-256
host    all             all             10.0.0.0/8              scram-sha-256
```

### Connection Security
- **Pool Size**: Default (configurable via `DATABASE_URL` params)
- **SSL Mode**: `require` in production
- **Credentials**: Rotated via environment variables

### Data Integrity
- **Foreign Keys**: All tenant-owned tables have `organizationId` FK
- **Unique Constraints**: Compound keys prevent cross-org collisions
- **Cascading**: Careful `ON DELETE CASCADE` only where appropriate
- **Audit Trail**: `AuditLog` table captures all mutations

---

## Application Security Headers

```javascript
// next.config.js security headers
headers: [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]
```

### Content Security Policy
Not yet implemented (Phase 2). Current: Next.js default.

---

## Vulnerability Management

### Dependencies
- **Audit**: `npm audit` run pre-deployment
- **Updates**: Monthly dependency review
- **Critical**: Patched within 48 hours of disclosure

### Code Scanning
- **Static Analysis**: TypeScript strict mode
- **SAST**: Not yet configured (Phase 2)
- **Secrets Scanning**: Pre-commit hooks recommended

---

## Incident Response

### Security Events to Monitor
1. Failed login attempts > 5/min per IP
2. Cross-org access attempts
3. Webhook signature verification failures
4. Session hijacking indicators
5. Privilege escalation attempts

### Response Procedures
1. **Contain**: Revoke affected sessions, block IPs
2. **Investigate**: Query `AuditLog` for affected records
3. **Remediate**: Rotate compromised credentials
4. **Notify**: Stakeholders per severity
5. **Document**: Post-incident review within 72 hours

---

## Compliance Considerations

### Data Retention
- **Audit Logs**: 7 years (configurable)
- **Session Data**: 30 days + grace period
- **Voice Recordings**: Per provider policy (Vapi/LiveKit)
- **Customer Data**: Per organization policy

### Access Control Review
- **Quarterly**: Role permissions audit
- **On Offboarding**: Immediate session revocation
- **Annual**: Penetration testing (Phase 2)

---

## Security Checklist (Phase 1)

| Control | Status | Notes |
|---------|--------|-------|
| bcrypt password hashing | ✅ | Cost 12 |
| HttpOnly cookies | ✅ | |
| Secure cookies (prod) | ✅ | |
| SameSite=Lax | ✅ | |
| Session expiration | ✅ | 30 days |
| Session revocation | ✅ | |
| Tenant isolation (DB) | ✅ | Compound unique keys |
| Tenant isolation (API) | ✅ | `TenantAwarePrisma` |
| Credential encryption | ✅ | AES-256-GCM |
| Webhook verification (Vapi) | ✅ | Provider registry |
| Webhook verification (LiveKit) | ✅ | HMAC-SHA256 |
| PostgreSQL auth | ✅ | SCRAM-SHA-256 |
| Input validation | ✅ | Zod schemas |
| Error handling | ✅ | No stack traces in prod |
| Audit logging | ✅ | `AuditLog` table |
| No hardcoded secrets | ✅ | Verified |
| Default creds disabled | ✅ | Bcrypt hashes only |

---

## Known Limitations (Phase 1)

| Limitation | Risk | Mitigation | Planned Fix |
|------------|------|------------|-------------|
| No rate limiting | Medium | API gateway / WAF | Phase 2 |
| No CSP | Low | Next.js defaults | Phase 2 |
| No SAST | Low | Manual review | Phase 2 |
| Single DB user | Low | Read replicas | Phase 2 |
| No secrets rotation automation | Low | Manual process | Phase 2 |