# CallFlow AI — Deployment Guide

**Last Updated:** 2026-12-10  
**Version:** Phase 1 Complete

---

## Overview

CallFlow AI is a Next.js 15 application with PostgreSQL 16 and Redis 7, deployed via Docker Compose for local development and containerized for production.

---

## Prerequisites

- Docker Engine 24+
- Docker Compose v2+
- Node.js 20+ (for local development)
- PostgreSQL 16+ (production)
- Redis 7+ (production)

---

## Environment Variables

See [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) for complete list.

Required for production:
```bash
DATABASE_URL=postgresql://user:pass@host:5432/db?schema=public
NEXTAUTH_SECRET=<64-char-random-string>
VOICE_PROVIDER_ENCRYPTION_KEY=<64-hex-chars>
VAPI_PRIVATE_API_KEY=<from Vapi dashboard>
VAPI_WEBHOOK_URL=https://yourdomain.com/api/webhooks/vapi
```

---

## Local Development

### 1. Start Infrastructure
```bash
docker-compose up -d
```

This starts:
- PostgreSQL 16 on port 5432
- Redis 7 on port 6379

### 2. Verify Database Connection
```bash
docker-compose exec -T postgres psql -U callflow -d callflow -c "SELECT 1;"
```

### 3. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 4. Generate Prisma Client
```bash
npx prisma generate
```

### 5. Run Development Server
```bash
npm run dev
```

Application available at `http://localhost:3000`

---

## Production Deployment

### 1. Build Docker Image
```bash
docker build -t callflow-ai:latest .
```

### 2. Environment Configuration
Create `.env.production` with all required variables:
```bash
cp .env.example .env.production
# Edit with production values
```

### 3. Run Database Migrations
```bash
# Applied manually via migration SQL (see Migration section)
```

### 4. Start Application
```bash
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### 5. Health Checks
- Application: `GET /api/health` (returns 200)
- Database: `pg_isready -U callflow -d callflow`
- Redis: `redis-cli ping`

---

## Database Management

### Backup
```bash
# Full backup
docker exec callflow-postgres pg_dump -U callflow -d callflow > backup_$(date +%Y%m%d_%H%M%S).sql

# Schema only
docker exec callflow-postgres pg_dump -U callflow -d callflow --schema-only > schema_backup.sql

# Data only
docker exec callflow-postgres pg_dump -U callflow -d callflow --data-only > data_backup.sql
```

### Restore
```bash
# From full backup
docker exec -i callflow-postgres psql -U callflow -d callflow < backup_file.sql
```

### Migration History
| Date | Migration | Method |
|------|-----------|--------|
| 2026-12-09 | add_multi_tenant_core | Raw SQL via `docker exec` |
| 2026-12-09 | data_migration_sqlite_to_pg | Raw SQL via `docker exec` |

**Note:** Migrations were applied directly in PostgreSQL due to host networking issues. The `migrate_sqlite_to_pg.sql` file contains the complete migration.

### Verify Data Integrity
```bash
docker-compose exec -T postgres psql -U callflow -d callflow -c "
SELECT 'Customers' as entity, COUNT(*) FROM \"Customer\"
UNION ALL SELECT 'Orders', COUNT(*) FROM \"Order\"
UNION ALL SELECT 'SupportTickets', COUNT(*) FROM \"SupportTicket\"
UNION ALL SELECT 'Calls', COUNT(*) FROM \"Call\";
"
```

Expected (Phase 1 baseline):
- Customers: 10
- Orders: 10
- SupportTickets: 9
- Calls: 17

---

## Security Configuration

### PostgreSQL Authentication
The `pg_hba.conf` is configured with `scram-sha-256` (not `trust`):
```
local   all             all                                     scram-sha-256
host    all             all             127.0.0.1/32            scram-sha-256
host    all             all             ::1/128                 scram-sha-256
host    all             all             172.16.0.0/12           scram-sha-256
host    all             all             192.168.0.0/16          scram-sha-256
host    all             all             10.0.0.0/8              scram-sha-256
```

### Session Security
- HttpOnly cookies: ✅
- Secure cookies (production): ✅
- SameSite=Lax: ✅
- 30-day expiration: ✅
- Server-side revocation: ✅

### Password Hashing
- Algorithm: bcrypt (cost factor 12)
- Legacy SHA-256 fallback for pre-existing dev records only

---

## Monitoring & Observability

### Logs
```bash
# Application logs
docker-compose logs -f app

# Database logs
docker-compose logs -f postgres

# Redis logs
docker-compose logs -f redis
```

### Key Metrics to Monitor
- API response times (p50, p95, p99)
- Database connection pool usage
- Redis memory usage
- Active sessions count
- Webhook delivery success rate

---

## Rollback Procedure

1. **Application rollback**: Deploy previous Docker image tag
2. **Database rollback**: Restore from most recent backup
3. **Configuration rollback**: Revert `.env` to previous version

---

## Troubleshooting

### Database Connection Issues
```bash
# Check pg_hba.conf
docker-compose exec postgres cat /var/lib/postgresql/data/pg_hba.conf

# Reload config
docker-compose exec postgres psql -U callflow -d callflow -c "SELECT pg_reload_conf();"

# Test connection
docker exec -e PGPASSWORD=callflow_dev_password callflow-postgres psql -U callflow -d callflow -c "SELECT 1;"
```

### Prisma Client Issues
```bash
# Regenerate client
npx prisma generate

# Clear cache
rm -rf node_modules/.prisma
npx prisma generate
```

### Build Failures
```bash
# Clean build
rm -rf .next node_modules/.cache
npm run build
```

---

## Scaling Considerations

### Horizontal Scaling
- Next.js app: Stateless, can run multiple replicas
- PostgreSQL: Single writer, read replicas for scaling reads
- Redis: Cluster mode for high availability

### Connection Pooling
- Use PgBouncer for PostgreSQL connection pooling in production
- Configure `DATABASE_URL` with `?connection_limit=20&pool_timeout=10`

---

## Disaster Recovery

### RPO/RTO Targets
- RPO (Recovery Point Objective): 1 hour (automated hourly backups)
- RTO (Recovery Time Objective): 30 minutes

### Backup Schedule
- Hourly: Incremental WAL archiving
- Daily: Full pg_dump
- Weekly: Off-site backup replication

---

## Contact & Escalation

- Platform Team: platform@callflow.ai
- On-call: See PagerDuty rotation
- Security Issues: security@callflow.ai