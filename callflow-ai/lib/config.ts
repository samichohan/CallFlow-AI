// lib/config.ts
// Environment variable validation for CallFlow AI
// Validates required environment variables at startup

import { z } from "zod";

// Environment variable schema
export const configSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Authentication
  NEXTAUTH_SECRET: z.string().min(32, "NEXTAUTH_SECRET must be at least 32 characters"),

  // Encryption
  VOICE_PROVIDER_ENCRYPTION_KEY: z.string().min(64, "VOICE_PROVIDER_ENCRYPTION_KEY must be at least 64 hex characters"),

  // Redis
  REDIS_URL: z.string().optional(), // Optional - defaults to localhost

  // Application
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),

  // Vapi AI (optional - can be configured per-organization)
  VAPI_PRIVATE_API_KEY: z.string().optional(),
  NEXT_PUBLIC_VAPI_PUBLIC_KEY: z.string().optional(),
  VAPI_ASSISTANT_ID: z.string().optional(),
  VAPI_PHONE_NUMBER_ID: z.string().optional(),
  VAPI_WEBHOOK_URL: z.string().url().optional(),

  // Groq
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().optional(),

  // LiveKit
  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  LIVEKIT_AGENT_WORKER_URL: z.string().url().optional(),

  // OpenAI (optional - for embeddings/TTS)
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_EMBEDDING_MODEL: z.string().optional().default("text-embedding-3-small"),

  // ElevenLabs (optional - TTS)
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_ID: z.string().optional(),

  // Deepgram (optional - STT)
  DEEPGRAM_API_KEY: z.string().optional(),

  // Stripe (optional - billing)
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Email (optional - transactional emails)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  FROM_EMAIL: z.string().email().optional(),
  FROM_NAME: z.string().optional(),

  // Object Storage (optional - document uploads)
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_PUBLIC_URL: z.string().optional(),

  // Monitoring (optional)
  SENTRY_DSN: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),

  // Feature flags
  ENABLE_RLS: z.enum(["true", "false"]).optional().default("false"),
  ENABLE_MFA: z.enum(["true", "false"]).optional().default("false"),
  ENABLE_DEBUG_ENDPOINTS: z.enum(["true", "false"]).optional().default("false"),

  // Rate limiting
  RATE_LIMIT_GLOBAL: z.string().optional().default("100"),
  RATE_LIMIT_AUTH: z.string().optional().default("10"),
  RATE_LIMIT_API: z.string().optional().default("60"),
  RATE_LIMIT_WEBHOOK: z.string().optional().default("200"),
});

export type Config = z.infer<typeof configSchema>;

/**
 * Validate environment variables at startup
 * Throws if required variables are missing or invalid
 */
export function validateConfig(): Config {
  try {
    const config = configSchema.parse(process.env);
    return config;
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues.map((e) => e.path.join("."));
      console.error("\n❌ Missing or invalid environment variables:");
      missingVars.forEach((v) => console.error(`   - ${v}`));
      console.error("\nPlease check your .env file and .env.example for required variables.\n");
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Get validated config (caches after first call)
 */
let cachedConfig: Config | null = null;

export function getConfig(): Config {
  if (!cachedConfig) {
    cachedConfig = validateConfig();
  }
  return cachedConfig;
}

/**
 * Check if a feature flag is enabled
 */
export function isFeatureEnabled(flag: keyof Pick<Config, "ENABLE_RLS" | "ENABLE_MFA" | "ENABLE_DEBUG_ENDPOINTS">): boolean {
  return getConfig()[flag] === "true";
}