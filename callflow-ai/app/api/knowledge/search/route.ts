// app/api/knowledge/search/route.ts
// RAG-based knowledge base search

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { generateEmbedding, getVectorStore, cosineSimilarity } from "@/lib/embeddings";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const searchSchema = z.object({
  query: z.string().min(1, "Query is required"),
  topK: z.number().int().min(1).max(20).default(5),
  threshold: z.number().min(0).max(1).default(0.5),
});

/**
 * POST /api/knowledge/search
 * Search knowledge base using RAG (vector similarity)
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

    const body = await req.json();
    const validation = searchSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { query, topK, threshold } = validation.data;

    // Generate query embedding
    const queryEmbedding = await generateEmbedding(query);

    // Search vector store
    const vectorStore = getVectorStore();
    const results = await vectorStore.query(queryEmbedding, topK, { organizationId: tenantContext.organizationId });

    // Filter by similarity threshold
    const filtered = results.filter(r => r.score >= threshold);

    // Get full document details for top results
    const documentIds = Array.from(new Set(filtered.map(r => r.metadata.documentId)));
    const documents = await prisma.document.findMany({
      where: { id: { in: documentIds }, organizationId: tenantContext.organizationId },
      select: { id: true, title: true, fileName: true, metadata: true },
    });

    const docMap = new Map(documents.map(d => [d.id, d]));

    const searchResults = filtered.map(r => ({
      chunkId: r.id,
      score: r.score,
      content: r.metadata.content,
      pageNumber: r.metadata.pageNumber,
      document: docMap.get(r.metadata.documentId),
    }));

    // Fallback to PostgreSQL Document metadata chunks if InMemoryVectorStore is empty (e.g. after restart)
    if (searchResults.length === 0) {
      const dbDocs = await prisma.document.findMany({
        where: { organizationId: tenantContext.organizationId, status: "ready" },
        select: { id: true, title: true, fileName: true, metadata: true },
        take: 25,
        orderBy: { createdAt: "desc" },
      });

      const scored: Array<{ chunkId: string; score: number; content: string; pageNumber: number | null; document: any }> = [];
      for (const doc of dbDocs) {
        const meta = (doc.metadata as any) || {};
        const chunks: Array<{ chunkIndex?: number; pageNumber?: number | null; content: string }> =
          Array.isArray(meta.chunks)
            ? meta.chunks
            : meta.textPreview
            ? [{ chunkIndex: 0, pageNumber: 1, content: meta.textPreview }]
            : [];

        for (const chunk of chunks) {
          if (!chunk?.content) continue;
          const emb = await generateEmbedding(chunk.content);
          const score = cosineSimilarity(queryEmbedding, emb);
          scored.push({
            chunkId: `${doc.id}-chunk-${chunk.chunkIndex ?? 0}`,
            score,
            content: chunk.content,
            pageNumber: chunk.pageNumber ?? null,
            document: { id: doc.id, title: doc.title, fileName: doc.fileName, metadata: doc.metadata },
          });
        }
      }

      const dbFiltered = scored
        .filter((r) => r.score >= Math.min(threshold, 0.25))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);

      return NextResponse.json({ results: dbFiltered, query });
    }

    return NextResponse.json({ results: searchResults, query });
  } catch (error: any) {
    console.error("Knowledge search error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Search failed" }, { status: 500 });
  }
}