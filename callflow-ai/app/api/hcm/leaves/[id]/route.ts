// app/api/hcm/leaves/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, resolveCurrentEmployee, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError, AppError, ErrorCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const actionSchema = z.object({
  status: z.enum(["approved", "rejected", "cancelled"]),
  rejectionReason: z.string().max(500).optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:leave:update");
    const { id } = await params;

    const existing = await prisma.leaveRequest.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("LeaveRequest", id);

    if (existing.status !== "pending" && !(existing.status === "approved" && (await req.clone().json()).status === "cancelled")) {
      throw new AppError(`Cannot transition leave request from '${existing.status}'`, {
        statusCode: 400,
        code: ErrorCode.VALIDATION_ERROR,
      });
    }

    const body = await req.json();
    const validation = actionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { status, rejectionReason } = validation.data;
    const approver = await resolveCurrentEmployee(organizationId, admin);

    const updated = await prisma.$transaction(async (tx) => {
      if (existing.leaveBalanceId) {
        if (existing.status === "pending" && status === "approved") {
          await tx.leaveBalance.update({
            where: { id: existing.leaveBalanceId },
            data: {
              pendingAllowance: { decrement: existing.days },
              usedAllowance: { increment: existing.days },
            },
          });
        } else if (existing.status === "pending" && (status === "rejected" || status === "cancelled")) {
          await tx.leaveBalance.update({
            where: { id: existing.leaveBalanceId },
            data: { pendingAllowance: { decrement: existing.days } },
          });
        } else if (existing.status === "approved" && status === "cancelled") {
          await tx.leaveBalance.update({
            where: { id: existing.leaveBalanceId },
            data: { usedAllowance: { decrement: existing.days } },
          });
        }
      }

      return tx.leaveRequest.update({
        where: { id },
        data: {
          status,
          approvedById: status === "approved" ? approver?.id || null : existing.approvedById,
          approvedAt: status === "approved" ? new Date() : existing.approvedAt,
          rejectionReason: status === "rejected" ? rejectionReason || null : existing.rejectionReason,
        },
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true } },
        },
      });
    });

    await logHcmAudit(organizationId, admin.id, `leave_request.${status}`, "LeaveRequest", id, {
      employeeId: existing.employeeId,
      days: existing.days,
    });
    return NextResponse.json({ leaveRequest: updated });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update leave request" }, { status: 500 });
  }
}
