// app/api/documents/route.ts
// Document upload, listing, and management

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { uploadFile, generateStorageKey, getMimeType } from "@/lib/storage";
import { processDocument } from "@/lib/document-processor";
import { generateEmbeddings, getVectorStore } from "@/lib/embeddings";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode, AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "text/plain",
  "text/markdown",
  "text/html",
  "application/json",
  "text/csv",
];

/**
 * GET /api/documents
 * List documents for the organization
 */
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
    const entitlement = await enforceModuleAccess(tenantContext, "knowledge");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Knowledge module not enabled" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const skip = (page - 1) * limit;

    const where: any = {
      organizationId: tenantContext.organizationId,
    };

    if (status && status !== "all") where.status = status;

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          uploader: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.document.count({ where }),
    ]);

    return NextResponse.json({
      documents,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("List documents error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to list documents" }, { status: 500 });
  }
}

/**
 * POST /api/documents
 * Upload a new document
 */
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
    const entitlement = await enforceModuleAccess(tenantContext, "knowledge");
    if (!entitlement.allowed) {
      return NextResponse.json({ error: "FORBIDDEN", message: entitlement.reason || "Knowledge module not enabled" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const title = formData.get("title") as string || "";
    const description = formData.get("description") as string || "";

    if (!file) {
      return NextResponse.json({ error: "FILE_REQUIRED", message: "No file uploaded" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "FILE_TOO_LARGE", message: `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit` }, { status: 400 });
    }

    const mimeType = file.type || getMimeType(file.name);
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      return NextResponse.json({ error: "INVALID_FILE_TYPE", message: "File type not allowed" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = generateStorageKey(tenantContext.organizationId, file.name);

    // Upload to storage
    const storageResult = await uploadFile(buffer, storageKey, mimeType);

    // Resolve valid User.id for Document.uploadedById FK (AdminUser.id may differ from User.id)
    const uploaderUser = await prisma.user.findFirst({
      where: {
        OR: [
          ...(tenantContext.userId ? [{ id: tenantContext.userId }] : []),
          ...(admin.email ? [{ email: admin.email.toLowerCase() }] : []),
        ],
      },
      select: { id: true },
    });

    // Create document record
    const document = await prisma.document.create({
      data: {
        title: title || file.name,
        description: description || null,
        fileName: file.name,
        fileSize: file.size,
        mimeType,
        s3Key: storageResult.key,
        s3Bucket: storageResult.bucket,
        status: "processing",
        organizationId: tenantContext.organizationId,
        uploadedById: uploaderUser?.id || null,
      },
    });

    // Process document asynchronously (don't await)
    processDocumentAsync(document.id, buffer, mimeType, file.name, tenantContext.organizationId)
      .catch(err => console.error("Document processing failed:", err));

    return NextResponse.json({ document }, { status: 201 });
  } catch (error: any) {
    console.error("Upload document error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: error?.message || "Failed to upload document" },
      { status: 500 }
    );
  }
}

async function processDocumentAsync(
  documentId: string,
  buffer: Buffer,
  mimeType: string,
  fileName: string,
  organizationId: string
) {
  try {
    // Extract text and chunks
    const processed = await processDocument(buffer, mimeType, fileName);

    // Generate embeddings for chunks
    const chunkTexts = processed.chunks.map(c => c.content);
    const embeddings = await generateEmbeddings(chunkTexts);
    
    // Store in vector store
    const vectorStore = getVectorStore();
    await vectorStore.upsert(
      processed.chunks.map((chunk, index) => ({
        id: `${documentId}-chunk-${chunk.chunkIndex}`,
        embedding: embeddings[index],
        metadata: {
          documentId,
          organizationId,
          chunkIndex: chunk.chunkIndex,
          pageNumber: chunk.pageNumber,
          content: chunk.content,
        },
      }))
    );
    
    const stripNullBytes = (str: string) => str.replace(/\u0000/g, "");

    // Update document record (also persist chunks in metadata so RAG & Voice search work across restarts)
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "ready",
        chunkCount: processed.chunks.length,
        metadata: {
          pageCount: processed.pageCount,
          wordCount: processed.wordCount,
          textPreview: stripNullBytes(processed.text.slice(0, 500)),
          chunks: processed.chunks.slice(0, 200).map((c) => ({
            chunkIndex: c.chunkIndex,
            pageNumber: c.pageNumber ?? null,
            content: stripNullBytes(c.content),
          })),
        },
      },
    });
  } catch (error: any) {
    console.error("Document processing error:", error);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "failed",
        processingError: error.message || "Unknown processing error",
      },
    });
  }
}