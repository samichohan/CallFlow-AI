# CallFlow AI — Environment Variables Reference

**Last Updated:** 2026-12-10  
**Version:** Phase 1 Complete

---

## Required Variables (All Environments)

### Database
| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db?schema=public` |

### Authentication & Security
| Variable | Description | Example |
|----------|-------------|---------|
| `NEXTAUTH_SECRET` | 64-char random string for JWT/session signing | `UBH8of2p1AmiXqSHOYsjnzKrE3x90eaysGKfKCQkST8=` |
| `VOICE_PROVIDER_ENCRYPTION_KEY` | 32 bytes (64 hex chars) for AES-256-GCM | `a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456` |

### Application
| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_APP_URL` | Public URL of the application | `https://app.callflow.ai` |

---

## Voice Provider Configuration (Vapi)

### Required
| Variable | Description | Example |
|----------|-------------|---------|
| `VAPI_PRIVATE_API_KEY` | Private API key from Vapi dashboard | `f34ef06b-5235-4e0d-968a-a1a6ae88c53f` |
| `NEXT_PUBLIC_VAPI_PUBLIC_KEY` | Public key for client-side SDK | `eec01e07-b88b-4099-94c6-da5a64613907` |
| `VAPI_ASSISTANT_ID` | Assistant ID to use for calls | `f5e80396-ba5b-45ba-9af4-894c733f210c` |
| `VAPI_PHONE_NUMBER_ID` | Phone number ID for outbound calls | `f5e80396-ba5b-45ba-9af4-894c733f210c` |
| `VAPI_WEBHOOK_URL` | HTTPS URL for Vapi webhooks | `https://app.callflow.ai/api/webhooks/vapi` |

### Optional (LLM Provider)
| Variable | Description | Example |
|----------|-------------|---------|
| `GROQ_API_KEY` | Groq API key (used via Vapi) | `gsk_...` |

---

## LiveKit Configuration (Optional)

| Variable | Description | Example |
|----------|-------------|---------|
| `LIVEKIT_API_KEY` | LiveKit API key | `API...` |
| `LIVEKIT_API_SECRET` | LiveKit API secret (enables webhook verification) | `secret...` |
| `LIVEKIT_WS_URL` | LiveKit WebSocket URL | `wss://your-project.livekit.cloud` |

---

## Feature Flags

| Variable | Description | Default |
|----------|-------------|---------|
| `ENABLE_LIVEKIT` | Enable LiveKit integration | `false` |
| `ENABLE_VAPI` | Enable Vapi integration | `true` |
| `ENABLE_HCM` | Enable HCM module (Phase 2+) | `false` |
| `ENABLE_FINANCE` | Enable Finance module (Phase 2+) | `false` |

---

## Development Overrides

| Variable | Description | Development Value |
|----------|-------------|-------------------|
| `NODE_ENV` | Environment | `development` |
| `DATABASE_URL` | Local PostgreSQL via Docker | `postgresql://callflow:callflow_dev_password@127.0.0.1:5432/callflow?schema=public` |
| `NEXTAUTH_SECRET` | Dev secret (not for production) | `dev-secret-change-in-production` |
| `VAPI_WEBHOOK_URL` | ngrok tunnel for local testing | `https://xxxx.ngrok.io/api/webhooks/vapi` |

---

## Production Checklist

- [ ] `NEXTAUTH_SECRET` is 64+ random characters (generate: `openssl rand -base64 48`)
- [ ] `VOICE_PROVIDER_ENCRYPTION_KEY` is 64 hex chars (generate: `openssl rand -hex 32`)
- [ ] `DATABASE_URL` uses production PostgreSQL with SSL
- [ ] `VAPI_WEBHOOK_URL` is HTTPS with valid certificate
- [ ] `NEXT_PUBLIC_APP_URL` matches production domain
- [ ] `NODE_ENV=production`
- [ ] All secrets stored in secret manager (not in code/repo)
- [ ] No development keys in production

---

## Generating Secrets

```bash
# NEXTAUTH_SECRET (64 chars base64)
openssl rand -base64 48

# VOICE_PROVIDER_ENCRYPTION_KEY (64 hex chars = 32 bytes)
openssl rand -hex 32

# Verify encryption key length
echo -n "your-key-here" | wc -c  # Should output 64
```

---

## Variable Resolution Order

1. System environment variables
2. `.env.local` (local overrides, gitignored)
3. `.env` (committed defaults)
3. `.env.example` (documentation only)
4. Next.js defaults

---

## Security Notes

- **Never commit `.env.local` or production `.env` files**
- **Rotate secrets quarterly**: `NEXTAUTH_SECRET`, `VOICE_PROVIDER_ENCRYPTION_KEY`, `VAPI_PRIVATE_API_KEY`
- **Use secret managers** in production (AWS Secrets Manager, GCP Secret Manager, HashiCorp Vault)
- **Audit webhook URLs** regularly to ensure they point to correct endpoints
- **Monitor for exposed secrets** in logs, CI/CD outputs, and error messages