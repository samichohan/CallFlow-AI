// app/api/hcm/recruitment/applications/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, logHcmAudit } from "@/lib/hcm";
import { serializeError, isAppError, getStatusCode, NotFoundError } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateApplicationSchema = z.object({
  status: z.enum(["applied", "screening", "interviewed", "offered", "hired", "rejected", "withdrawn"]).optional(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:update");
    const { id } = await params;
    const existing = await prisma.jobApplication.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("JobApplication", id);

    const body = await req.json();
    const validation = updateApplicationSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const application = await prisma.jobApplication.update({
      where: { id },
      data: validation.data,
    });

    await logHcmAudit(organizationId, admin.id, "job_application.updated", "JobApplication", id, validation.data);
    return NextResponse.json({ application });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to update application" }, { status: 500 });
  }
}
