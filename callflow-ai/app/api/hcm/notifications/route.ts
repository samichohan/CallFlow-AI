// app/api/hcm/notifications/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createNotificationSchema = z.object({
  employeeId: z.string().min(1).optional().nullable(),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(2000),
  type: z.enum(["info", "warning", "alert", "announcement", "reminder"]).default("info"),
  link: z.string().max(300).optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:notifications:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";

    const where: any = { organizationId };
    if (employeeId) {
      where.OR = [{ employeeId }, { employeeId: null }];
    }

    const notifications = await prisma.hRNotification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
      },
    });

    return NextResponse.json({ notifications });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch HR notifications" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:notifications:create");
    const body = await req.json();
    const validation = createNotificationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    if (data.employeeId) {
      await assertSameOrgEntity("employee", data.employeeId, organizationId, "Employee");
    }

    const notification = await prisma.hRNotification.create({
      data: {
        organizationId,
        employeeId: data.employeeId || null,
        title: data.title.trim(),
        message: data.message.trim(),
        type: data.type,
        link: data.link || null,
      },
    });

    await logHcmAudit(organizationId, admin.id, "hr_notification.created", "HRNotification", notification.id, {
      title: notification.title,
    });
    return NextResponse.json({ notification }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to create HR notification" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:notifications:read");
    const body = await req.json();
    const id = body?.id as string | undefined;
    if (!id) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Notification id is required" }, { status: 400 });
    }

    const existing = await prisma.hRNotification.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("HRNotification", id);

    const notification = await prisma.hRNotification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    return NextResponse.json({ notification });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to mark notification read" }, { status: 500 });
  }
}
