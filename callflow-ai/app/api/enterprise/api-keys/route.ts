// app/api/enterprise/api-keys/route.ts
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { generateToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const apiKeys = await prisma.apiKey.findMany({
    where: { organizationId: tenant.organizationId },
    select: { id: true, name: true, keyPrefix: true, scopes: true, isActive: true, lastUsedAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ apiKeys });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const body = await req.json();
  const name = String(body?.name || "").trim();
  if (!name) return NextResponse.json({ error: "VALIDATION_ERROR", message: "API key name is required" }, { status: 400 });

  const rawKey = `cf_live_${generateToken(24)}`;
  const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
  const keyPrefix = rawKey.slice(0, 14);

  const apiKey = await prisma.apiKey.create({
    data: {
      organizationId: tenant.organizationId,
      name,
      keyHash,
      keyPrefix,
      scopes: Array.isArray(body.scopes) ? body.scopes : ["read", "write"],
      createdById: tenant.userId,
    },
    select: { id: true, name: true, keyPrefix: true, scopes: true, isActive: true, createdAt: true },
  });

  return NextResponse.json({ apiKey, rawKey }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "VALIDATION_ERROR", message: "id required" }, { status: 400 });

  await prisma.apiKey.deleteMany({ where: { id, organizationId: tenant.organizationId } });
  return NextResponse.json({ success: true });
}
