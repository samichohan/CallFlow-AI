// app/api/enterprise/webhooks/route.ts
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

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { organizationId: tenant.organizationId },
    select: { id: true, name: true, url: true, events: true, isActive: true, lastTriggeredAt: true, lastStatus: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ endpoints });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const body = await req.json();
  const name = String(body?.name || "").trim();
  const url = String(body?.url || "").trim();
  if (!name || !url.startsWith("http")) {
    return NextResponse.json({ error: "VALIDATION_ERROR", message: "Valid name and http(s) URL required" }, { status: 400 });
  }

  const signingSecret = `whsec_${generateToken(20)}`;
  const secretHash = crypto.createHash("sha256").update(signingSecret).digest("hex");

  const endpoint = await prisma.webhookEndpoint.create({
    data: {
      organizationId: tenant.organizationId,
      name,
      url,
      secretHash,
      events: Array.isArray(body.events) ? body.events : ["crm.customer.created", "finance.invoice.created"],
    },
    select: { id: true, name: true, url: true, events: true, isActive: true, createdAt: true },
  });

  return NextResponse.json({ endpoint, signingSecret }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "VALIDATION_ERROR", message: "id required" }, { status: 400 });

  await prisma.webhookEndpoint.deleteMany({ where: { id, organizationId: tenant.organizationId } });
  return NextResponse.json({ success: true });
}
