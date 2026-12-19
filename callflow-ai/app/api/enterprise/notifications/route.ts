// app/api/enterprise/notifications/route.ts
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

  const notifications = await prisma.notification.findMany({
    where: {
      organizationId: tenant.organizationId,
      OR: [{ userId: null }, { userId: tenant.userId }],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  if (body.notificationId) {
    await prisma.notification.updateMany({
      where: { id: body.notificationId, organizationId: tenant.organizationId },
      data: { isRead: true },
    });
  } else {
    await prisma.notification.updateMany({
      where: { organizationId: tenant.organizationId, isRead: false },
      data: { isRead: true },
    });
  }

  return NextResponse.json({ success: true });
}
