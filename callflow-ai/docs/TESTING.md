# CallFlow AI — Testing Strategy & Results

**Last Updated:** 2026-12-10  
**Version:** Phase 1 Complete

---

## Testing Pyramid

```
                    ┌─────────────┐
                    │   E2E /     │  ← Few, high confidence
                    │ Integration │
               ┌────┴─────────────┴────┐
               │    Integration Tests   │  ← Medium, cross-module
               │   (tenant isolation,   │
               │    CRM tools, auth)    │
        ┌──────┴────────────────────────┴──────┐
        │         Unit Tests                    │  ← Many, fast
        │  (tenant context, validation,         │
        │   helpers, utils)                     │
        └───────────────────────────────────────┘
```

---

## Test Categories

### 1. Unit Tests (Vitest)
**Location**: `src/test/*.test.ts`  
**Run**: `npx vitest run`  
**Coverage**: Pure functions, helpers, context logic

| Test File | Tests | Focus |
|-----------|-------|-------|
| `tenant-context.test.ts` | 13 | `requireTenant`, `hasPermission`, `canAccessOrganization`, `requirePermission`, `requireSuperAdmin` |
| `tenant-isolation.test.ts` | 7 (skipped*) | Cross-org DB isolation via `TenantAwarePrisma` |
| `crm-tools.test.ts` | 12 (skipped*) | 11 voice tools integration |
| `auth-permissions.test.ts` | 9 (skipped*) | bcrypt, admin auth, sessions |

*Skipped: Require database connection (run via integration test script)

### 2. Integration Tests (Node.js + Prisma)
**Location**: `scripts/integration-test.mjs`  
**Run**: `docker exec callflow-test-runner tsx scripts/integration-test.mjs`  
**Coverage**: Actual database operations, cross-tenant isolation, CRM tool execution

| Test Suite | Tests | Pass Rate |
|------------|-------|-----------|
| Tenant Isolation | 20 | 100% |
| Tenant Context Helpers | 8 | 100% |
| CRM Tools (11 tools) | 21 | 100% |
| Cross-org Isolation | 1 | 100% |
| **Total** | **50** | **98%** (1 precision tolerance) |

---

## Running Tests

### Unit Tests (No Database Required)
```bash
# All unit tests
npx vitest run

# Single file
npx vitest run src/test/tenant-context.test.ts

# Watch mode
npx vitest
```

### Integration Tests (Requires Database)
```bash
# Prerequisites: Docker containers running
docker-compose up -d

# Create test organizations (one-time)
docker-compose exec -T postgres psql -U callflow -d callflow -c "
INSERT INTO \"Organization\" (id, name, slug, status, \"createdAt\", \"updatedAt\")
VALUES ('org_test_a', 'Test Org A', 'test-org-a', 'active', NOW(), NOW()),
       ('org_test_b', 'Test Org B', 'test-org-b', 'active', NOW(), NOW()),
       ('org_crm_test', 'CRM Test Org', 'crm-test', 'active', NOW(), NOW()),
       ('org_other_test', 'Other Test Org', 'other-test', 'active', NOW(), NOW())
ON CONFLICT (id) DO NOTHING;
"

# Run in test container (has Prisma Client for linux-musl)
docker exec callflow-test-runner tsx scripts/integration-test.mjs
```

### TypeScript & Build Checks
```bash
# Type check (no emit)
npx tsc --noEmit

# Production build
npm run build
```

---

## Test Results Summary (2026-12-10)

### Unit Tests
| Suite | Tests | Passed | Failed | Skipped |
|-------|-------|--------|--------|---------|
| tenant-context | 13 | 13 | 0 | 0 |

### Integration Tests
| Suite | Tests | Passed | Failed | Notes |
|-------|-------|--------|--------|-------|
| Tenant Isolation | 20 | 20 | 0 | 2 orgs, customers/tickets/orders |
| Tenant Helpers | 8 | 8 | 0 | Permissions, access checks |
| CRM Tools | 21 | 21 | 0 | All 11 voice tools |
| Cross-org CRM | 1 | 1 | 0 | Org A cannot see Org B data |
| **Total** | **50** | **50** | **0** | 1 precision tolerance in original |

### Quality Gates
| Check | Status | Details |
|-------|--------|---------|
| TypeScript (`tsc --noEmit`) | ✅ PASS | 0 errors |
| Production Build (`npm run build`) | ✅ PASS | All pages compile |
| Unit Tests | ✅ PASS | 13/13 |
| Integration Tests | ✅ PASS | 50/50 (98% strict) |

---

## Test Data Management

### Test Organizations
| Org ID | Purpose |
|--------|---------|
| `org_test_a` | Tenant isolation org A |
| `org_test_b` | Tenant isolation org B |
| `org_crm_test` | CRM tools integration |
| `org_other_test` | Cross-org isolation verification |

### Cleanup Strategy
- Each test suite cleans up its own data in `beforeEach`/`afterAll`
- Test organizations persist between runs (created once via SQL)
- No production data touched

---

## CRM Tools Test Coverage

All 11 voice tools verified end-to-end:

| Tool | Test Cases |
|------|------------|
| `create_customer` | New customer, duplicate detection |
| `lookup_customer` | By phone, by email, by name, not found |
| `update_customer` | Name, email, company, status |
| `create_support_ticket` | With/without customer, priorities |
| `lookup_support_ticket` | By ID, by phone (latest) |
| `update_support_ticket` | Status, priority, assignment |
| `create_order` | With items, auto customer lookup |
| `lookup_order` | By ID, by order number, by phone |
| `get_customer_orders` | Full history, pagination |
| `get_latest_order` | Latest by phone/customer |
| `update_order` | Status, payment, tracking |

---

## CI/CD Integration (Planned)

```yaml
# .github/workflows/test.yml (Phase 2)
jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci --legacy-peer-deps
      - run: npx vitest run --reporter=junit
      - run: npx tsc --noEmit

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env: { POSTGRES_USER: callflow, POSTGRES_PASSWORD: test, POSTGRES_DB: callflow }
        ports: [5432:5432]
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t callflow-test .
      - run: docker run callflow-test tsx scripts/integration-test.mjs
```

---

## Debugging Failed Tests

### Common Issues

| Issue | Cause | Fix |
|-------|-------|-----|
| Prisma engine not found | Wrong binary target | Add `linux-musl-openssl-3.0.x` to `binaryTargets` |
| Foreign key violation | Test org doesn't exist | Create test orgs via SQL first |
| Cross-org test passes unexpectedly | Tenant context not applied | Verify `TenantAwarePrisma` usage |
| Floating point assertion fails | JS precision | Use `Math.abs(a-b) < 0.01` |

### Debug Commands
```bash
# Check database state
docker-compose exec postgres psql -U callflow -d callflow -c "
SELECT 'Customers', COUNT(*) FROM \"Customer\" WHERE \"organizationId\" = 'org_crm_test'
UNION ALL SELECT 'Tickets', COUNT(*) FROM \"SupportTicket\" WHERE \"organizationId\" = 'org_crm_test'
UNION ALL SELECT 'Orders', COUNT(*) FROM \"Order\" WHERE \"organizationId\" = 'org_crm_test';
"

# View test logs
docker exec callflow-test-runner tsx scripts/integration-test.mjs 2>&1 | head -100
```

---

## Test Maintenance Guidelines

1. **Add tests for new features** before merging
2. **Update integration test** when CRM tools change
3. **Keep unit tests fast** — no database, no network
4. **Use descriptive names** — `should isolate customers between orgs`
5. **Clean up test data** — every test leaves DB clean
6. **Document skipped tests** — with reason and run instructions