// app/api/finance/periods/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const periods = await prisma.accountingPeriod.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: [{ fiscalYear: "desc" }, { startDate: "desc" }],
  });
  return NextResponse.json({ periods });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { name, fiscalYear, startDate, endDate } = body;
    if (!name || !fiscalYear || !startDate || !endDate) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "name, fiscalYear, startDate, endDate required" }, { status: 400 });
    }

    const period = await prisma.accountingPeriod.create({
      data: {
        organizationId: auth.organizationId,
        name: String(name).trim(),
        fiscalYear: Number(fiscalYear),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        status: "open",
      },
    });
    return NextResponse.json({ period }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create period" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { periodId, status } = body;
    if (!periodId || !["open", "closed"].includes(status)) {
      return NextResponse.json({ error: "VALIDATION_ERROR", message: "Valid periodId and status ('open'|'closed') required" }, { status: 400 });
    }

    const existing = await prisma.accountingPeriod.findFirst({
      where: { id: periodId, organizationId: auth.organizationId },
    });
    if (!existing) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Period not found" }, { status: 404 });
    }

    const period = await prisma.accountingPeriod.update({
      where: { id: periodId },
      data: {
        status,
        closedAt: status === "closed" ? new Date() : null,
        closedById: status === "closed" ? auth.tenant.userId : null,
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: auth.organizationId,
        userId: auth.tenant.userId,
        action: `finance.period.${status}`,
        resource: "accounting_period",
        resourceId: periodId,
        newData: { name: period.name, fiscalYear: period.fiscalYear },
      },
    });

    return NextResponse.json({ period });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to update period" }, { status: 500 });
  }
}
