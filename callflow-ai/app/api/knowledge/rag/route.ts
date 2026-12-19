// app/api/knowledge/rag/route.ts
// RAG-based question answering endpoint for voice assistants and chat

import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { enforceModuleAccess } from "@/lib/entitlements";
import { generateEmbedding, getVectorStore } from "@/lib/embeddings";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";
import { z } from "zod";

export const dynamic = "force-dynamic";

const ragSchema = z.object({
  question: z.string().min(1, "Question is required"),
  topK: z.number().int().min(1).max(10).default(3),
  threshold: z.number().min(0).max(1).default(0.6),
  includeSources: z.boolean().default(true),
});

/**
 * POST /api/knowledge/rag
 * RAG-based question answering
 * Used by voice assistants to answer questions from organization's knowledge base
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
    const validation = ragSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const { question, topK, threshold, includeSources } = validation.data;

    // Generate question embedding
    const questionEmbedding = await generateEmbedding(question);

    // Search vector store for relevant chunks
    const vectorStore = getVectorStore();
    const results = await vectorStore.query(questionEmbedding, topK, { organizationId: tenantContext.organizationId });

    // Filter by similarity threshold
    const relevant = results.filter(r => r.score >= threshold);

    if (relevant.length === 0) {
      return NextResponse.json({
        answer: "I don't have enough information in the knowledge base to answer that question.",
        sources: [],
        confidence: 0,
      });
    }

    // Build context from relevant chunks
    const context = relevant
      .map((r, i) => `[Source ${i + 1}]: ${r.metadata.content}`)
      .join("\n\n");

    // Generate answer (in production, use LLM; here we return the context for the voice assistant to use)
    // The actual LLM call would happen in the voice assistant (Vapi/LiveKit) using this context
    const sources = includeSources ? relevant.map(r => ({
      chunkId: r.id,
      score: r.score,
      pageNumber: r.metadata.pageNumber,
      documentId: r.metadata.documentId,
    })) : [];

    return NextResponse.json({
      context,
      question,
      sources,
      confidence: relevant[0]?.score || 0,
    });
  } catch (error: any) {
    console.error("RAG query error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "RAG query failed" }, { status: 500 });
  }
}