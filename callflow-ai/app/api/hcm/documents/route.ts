// app/api/hcm/documents/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHcmAccess, assertSameOrgEntity, resolveCurrentEmployee, logHcmAudit } from "@/lib/hcm";
import { uploadFile, deleteFile, generateStorageKey, getMimeType } from "@/lib/storage";
import { serializeError, isAppError, getStatusCode, NotFoundError, AppError, ErrorCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "image/png",
  "image/jpeg",
]);

export async function GET(req: NextRequest) {
  try {
    const { organizationId } = await requireHcmAccess("hcm:documents:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId") || "";
    const documentType = searchParams.get("documentType") || "";

    const where: any = { organizationId };
    if (employeeId) where.employeeId = employeeId;
    if (documentType && documentType !== "all") where.documentType = documentType;

    const documents = await prisma.employeeDocument.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    return NextResponse.json({ documents });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to fetch employee documents" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:documents:create");
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const employeeId = String(formData.get("employeeId") || "").trim();
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim() || null;
    const documentType = String(formData.get("documentType") || "other").trim();
    const isConfidential = String(formData.get("isConfidential") ?? "true") !== "false";
    const expiryDateRaw = String(formData.get("expiryDate") || "").trim();

    if (!file) throw new AppError("File is required", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    if (!employeeId) throw new AppError("Employee ID is required", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    if (!title) throw new AppError("Document title is required", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    if (file.size > MAX_FILE_SIZE) {
      throw new AppError("File exceeds maximum 20MB limit", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    const mimeType = file.type || getMimeType(file.name);
    if (!ALLOWED_TYPES.has(mimeType)) {
      throw new AppError(`Unsupported file type: ${mimeType}`, { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });
    }

    await assertSameOrgEntity("employee", employeeId, organizationId, "Employee");
    const uploader = await resolveCurrentEmployee(organizationId, admin);

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = generateStorageKey(organizationId, `hcm-${file.name}`);
    const stored = await uploadFile(buffer, key, mimeType);

    const document = await prisma.employeeDocument.create({
      data: {
        organizationId,
        employeeId,
        title,
        description,
        fileName: file.name,
        fileSize: file.size,
        mimeType,
        s3Key: stored.key,
        s3Bucket: stored.bucket,
        documentType,
        expiryDate: expiryDateRaw ? new Date(expiryDateRaw) : null,
        isConfidential,
        uploadedById: uploader?.id || null,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
      },
    });

    await logHcmAudit(organizationId, admin.id, "employee_document.uploaded", "EmployeeDocument", document.id, {
      employeeId,
      documentType,
      fileName: file.name,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Failed to upload document" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { admin, organizationId } = await requireHcmAccess("hcm:documents:delete");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) throw new AppError("Document id is required", { statusCode: 400, code: ErrorCode.VALIDATION_ERROR });

    const existing = await prisma.employeeDocument.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundError("EmployeeDocument", id);

    await deleteFile(existing.s3Bucket, existing.s3Key);
    await prisma.employeeDocument.delete({ where: { id } });
    await logHcmAudit(organizationId, admin.id, "employee_document.deleted", "EmployeeDocument", id, {
      fileName: existing.fileName,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to delete document" }, { status: 500 });
  }
}
