// app/api/hcm/recruitment/resume/route.ts
// ATS Resume Upload & Assistive Parsing (human decision-making preserved)

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, logHcmAudit } from "@/lib/hcm";
import { uploadFile, generateStorageKey, getMimeType } from "@/lib/storage";
import { processDocument } from "@/lib/document-processor";
import { parseResumeSignals } from "@/lib/hcm-docs";
import { serializeError, isAppError, getStatusCode, AppError, ErrorCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const MAX_RESUME_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_RESUME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:recruitment:create");
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const applicationId = String(formData.get("applicationId") || "").trim() || null;

    if (!file) throw new AppError("Resume file is required", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    if (file.size > MAX_RESUME_SIZE) {
      throw new AppError("Resume file exceeds 10MB limit", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    const mimeType = file.type || getMimeType(file.name);
    if (!ALLOWED_RESUME_TYPES.has(mimeType)) {
      throw new AppError(`Unsupported resume file type: ${mimeType}`, { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    if (applicationId) {
      await assertSameOrgEntity("jobApplication", applicationId, organizationId, "JobApplication");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = generateStorageKey(organizationId, `resume-${file.name}`);
    const stored = await uploadFile(buffer, key, mimeType);
    const processed = await processDocument(buffer, mimeType, file.name);
    const signals = parseResumeSignals(processed.text);

    const downloadUrl = `/api/documents/download?bucket=${encodeURIComponent(stored.bucket)}&key=${encodeURIComponent(stored.key)}`;

    if (applicationId) {
      const summaryNote = `[Assistive Resume Parse] Words: ${signals.wordCount}, Est. Exp: ${
        signals.estimatedYearsExperience ?? "N/A"
      } yrs, Keywords: ${signals.matchedKeywords.join(", ") || "none"}`;

      await prisma.jobApplication.update({
        where: { id: applicationId },
        data: {
          resumeUrl: downloadUrl,
          ...(signals.estimatedYearsExperience != null && { experience: signals.estimatedYearsExperience }),
          notes: summaryNote,
        },
      });
    }

    await logHcmAudit(organizationId, admin.id, "job_application.resume_uploaded", "JobApplication", applicationId || stored.key, {
      fileName: file.name,
      wordCount: signals.wordCount,
    });

    return NextResponse.json(
      {
        resumeUrl: downloadUrl,
        storageKey: stored.key,
        parsed: {
          ...signals,
          preview: processed.text.slice(0, 600),
          pageCount: processed.pageCount,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to upload resume" }, { status: 500 });
  }
}
