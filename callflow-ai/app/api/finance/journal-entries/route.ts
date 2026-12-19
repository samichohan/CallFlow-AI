// app/api/finance/journal-entries/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeFinance } from "@/lib/finance-auth";
import {
  createAndPostJournalEntry,
  resolveFinanceActorEmployeeId,
  reverseJournalEntry,
} from "@/lib/finance";
import { isAppError, getStatusCode, serializeError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  const entries = await prisma.journalEntry.findMany({
    where: { organizationId: auth.organizationId },
    include: {
      lines: {
        include: { account: { select: { id: true, accountCode: true, name: true, type: true } } },
      },
    },
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    take: 100,
  });

  return NextResponse.json({ entries });
}

export async function POST(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const createdById = await resolveFinanceActorEmployeeId(
      auth.organizationId,
      auth.tenant.userId,
      auth.admin.email,
      auth.admin.name
    );

    const entry = await createAndPostJournalEntry({
      organizationId: auth.organizationId,
      entryDate: body.entryDate ? new Date(body.entryDate) : new Date(),
      description: String(body.description || "Manual journal entry"),
      reference: body.reference || null,
      createdById,
      lines: body.lines || [],
      postImmediately: body.postImmediately !== false,
      auditUserId: auth.tenant.userId,
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: any) {
    if (isAppError(err)) {
      return NextResponse.json(serializeError(err, process.env.NODE_ENV === "production"), { status: getStatusCode(err) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to create journal entry" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await authorizeFinance(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (body.action !== "reverse" || !body.journalEntryId) {
      return NextResponse.json({ error: "INVALID_ACTION", message: "Provide action='reverse' and journalEntryId" }, { status: 400 });
    }

    const createdById = await resolveFinanceActorEmployeeId(
      auth.organizationId,
      auth.tenant.userId,
      auth.admin.email,
      auth.admin.name
    );

    const reversal = await reverseJournalEntry({
      organizationId: auth.organizationId,
      journalEntryId: body.journalEntryId,
      createdById,
      reason: body.reason,
      auditUserId: auth.tenant.userId,
    });

    return NextResponse.json({ reversal });
  } catch (err: any) {
    if (isAppError(err)) {
      return NextResponse.json(serializeError(err, process.env.NODE_ENV === "production"), { status: getStatusCode(err) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Failed to reverse journal entry" }, { status: 500 });
  }
}
