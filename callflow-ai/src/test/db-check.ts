// src/test/db-check.ts
// Explicit PostgreSQL readiness check for integration tests

import { PrismaClient } from "@prisma/client";

export async function assertDatabaseReady(prisma: PrismaClient): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err: any) {
    const msg = err?.message || String(err);
    throw new Error(
      `PostgreSQL integration test database is not reachable (${msg}). ` +
        `Start Docker services with "docker compose up -d" before running integration tests.`
    );
  }
}
