// app/api/calls/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "voice");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Voice module not enabled" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const callType = searchParams.get("callType") || "";

    const where: any = {
      organizationId: tenantContext.organizationId,
    };

    if (status && status !== "all") {
      where.status = status;
    }

    if (callType && callType !== "all") {
      where.callType = callType;
    }

    if (search) {
      where.OR = [
        { phoneNumber: { contains: search } },
        { summary: { contains: search } },
        { customer: { fullName: { contains: search } } },
      ];
    }

    const calls = await prisma.call.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
      },
    });

    return NextResponse.json(calls);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to fetch calls" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }
    const entitlement = await enforceModuleAccess(tenantContext, "voice");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Voice module not enabled" }, { status: 403 });
    }

    const body = await req.json();
    const {
      customerId,
      phoneNumber,
      callType = "demo",
      status = "initiated",
      duration = 0,
      transcript,
      summary,
      recordingUrl,
      outcome = "resolved",
      startedAt,
      endedAt,
      vapiCallId,
    } = body;

    let finalCustomerId = customerId;

    // If phone number is given without customerId, try to link with existing customer
    if (!finalCustomerId && phoneNumber) {
      const match = await prisma.customer.findUnique({
        where: { organizationId_phone: { organizationId: tenantContext.organizationId, phone: phoneNumber } },
      });
      if (match) finalCustomerId = match.id;
    }

    const callData = {
      vapiCallId: vapiCallId || null,
      customerId: finalCustomerId || null,
      phoneNumber: phoneNumber || null,
      callType,
      status,
      duration: duration !== undefined && duration !== null ? Number(duration) : null,
      transcript: transcript || null,
      summary: summary || null,
      recordingUrl: recordingUrl || null,
      outcome: outcome || null,
      startedAt: startedAt ? new Date(startedAt) : new Date(),
      endedAt: endedAt ? new Date(endedAt) : null,
      organizationId: tenantContext.organizationId,
    };

    const call = vapiCallId
      ? await prisma.call.upsert({
          where: { organizationId_vapiCallId: { organizationId: tenantContext.organizationId, vapiCallId } },
          update: {
            customerId: finalCustomerId || undefined,
            phoneNumber: phoneNumber || undefined,
            status,
            duration: callData.duration ?? undefined,
            transcript: transcript || undefined,
            summary: summary || undefined,
            outcome: outcome || undefined,
            endedAt: endedAt ? new Date(endedAt) : new Date(),
          },
          create: callData,
          include: { customer: true },
        })
      : await prisma.call.create({
          data: callData,
          include: { customer: true },
        });

    return NextResponse.json(call, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to record call" }, { status: 500 });
  }
}