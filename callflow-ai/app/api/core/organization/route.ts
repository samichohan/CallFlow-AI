// app/api/core/organization/route.ts
// Organization profile read & update (for authenticated organization owners/admins)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const organization = await prisma.organization.findUnique({
    where: { id: tenant.organizationId },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      locale: true,
      status: true,
      trialEndsAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ organization, role: tenant.userRole });
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const body = await req.json();
  const name = typeof body?.name === "string" ? body.name.trim() : undefined;
  const timezone = typeof body?.timezone === "string" ? body.timezone.trim() : undefined;
  const locale = typeof body?.locale === "string" ? body.locale.trim() : undefined;

  const organization = await prisma.organization.update({
    where: { id: tenant.organizationId },
    data: {
      ...(name ? { name } : {}),
      ...(timezone ? { timezone } : {}),
      ...(locale ? { locale } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      locale: true,
      status: true,
      trialEndsAt: true,
    },
  });

  return NextResponse.json({ organization });
}
