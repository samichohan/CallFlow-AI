# CallFlow AI — Deployment & Startup Readiness

## Production Environment Variables Required
- `DATABASE_URL` — PostgreSQL connection string
- `NEXTAUTH_SECRET` — Session signing secret
- `VOICE_PROVIDER_ENCRYPTION_KEY` — 64-char hex key for AES-256-GCM
- `GROQ_API_KEY` — For built-in Voice AI (`openai/gpt-oss-120b`)
- Optional External Integrations (unverified without live keys):
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (SaaS billing)
  - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (transactional email)
  - `VAPI_PRIVATE_API_KEY`, `NEXT_PUBLIC_VAPI_PUBLIC_KEY`, `VAPI_ASSISTANT_ID` (Vapi voice)
  - `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (LiveKit voice)
  - `SONIOX_API_KEY` (Soniox `stt-rt-v6` / `tts-rt-v2`)
  - `STORAGE_PROVIDER=s3`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (S3 storage)

## Database Safety & Rollback
- All Phase 5 and Enterprise tables are additive (`UserSession`, `EmailVerificationToken`, `PasswordResetToken`, `ApiKey`, `WebhookEndpoint`, `Notification`, `AccountingPeriod`, `Vendor`, `BankAccount`, `BankTransaction`, `TaxRate`, `CurrencyRate`, `CreditDebitNote`).
- Always take a `pg_dump` snapshot before applying schema changes in production.
