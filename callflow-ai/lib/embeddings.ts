// lib/embeddings.ts
// Embeddings generation and vector operations for RAG

import { pipeline, env } from "@xenova/transformers";

env.allowLocalModels = true;
env.useBrowserCache = false;

let embedder: any = null;
let embedderUnavailable = false;

/**
 * Deterministic local hashing embedding fallback (384-dim, normalized).
 * Used when HuggingFace model download fails (e.g. ECONNRESET / offline).
 */
function localFallbackEmbedding(text: string, dims: number = 384): number[] {
  const vec = new Float64Array(dims);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] += 1;
    if (t + 1 < tokens.length) {
      const bigram = `${token}_${tokens[t + 1]}`;
      let bh = 2166136261;
      for (let i = 0; i < bigram.length; i++) {
        bh ^= bigram.charCodeAt(i);
        bh = Math.imul(bh, 16777619);
      }
      vec[Math.abs(bh) % dims] += 0.5;
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return Array.from(vec, (v) => v / norm);
}

export async function getEmbedder() {
  if (embedderUnavailable) return null;
  if (!embedder) {
    try {
      // Dynamic import to avoid build-time issues with onnxruntime
      const { pipeline: pipe, env: penv } = await import("@xenova/transformers");
      penv.allowLocalModels = true;
      penv.useBrowserCache = false;
      embedder = await pipe("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
        quantized: true,
      });
    } catch (err) {
      console.warn("Transformers embedder unavailable, using local fallback embedding:", (err as any)?.message || err);
      embedderUnavailable = true;
      return null;
    }
  }
  return embedder;
}

/**
 * Generate embedding for a single text
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const emb = await getEmbedder();
  if (!emb) return localFallbackEmbedding(text);
  const output = await emb(text, { pooling: "mean", normalize: true });
  return Array.from(output.data) as number[];
}

/**
 * Generate embeddings for multiple texts (batch)
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  const emb = await getEmbedder();
  if (!emb) {
    return texts.map((t) => localFallbackEmbedding(t));
  }
  const embeddings: number[][] = [];
  
  // Process in small batches to avoid memory issues
  const batchSize = 8;
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const outputs = await Promise.all(
      batch.map(text => emb(text, { pooling: "mean", normalize: true }))
    );
    for (const output of outputs) {
      embeddings.push(Array.from(output.data) as number[]);
    }
  }
  
  return embeddings;
}

/**
 * Cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  
  let dot = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Find top-k most similar vectors
 */
export function findTopK(
  queryEmbedding: number[],
  embeddings: number[][],
  k: number
): Array<{ index: number; score: number }> {
  const scores = embeddings.map((emb, index) => ({
    index,
    score: cosineSimilarity(queryEmbedding, emb),
  }));
  
  scores.sort((a, b) => b.score - a.score);
  return scores.slice(0, k);
}

/**
 * Vector storage interface - can be implemented with pgvector, Pinecone, etc.
 */
export interface VectorStore {
  upsert(vectors: Array<{ id: string; embedding: number[]; metadata: Record<string, any> }>): Promise<void>;
  query(embedding: number[], topK: number, filter?: Record<string, any>): Promise<Array<{ id: string; score: number; metadata: Record<string, any> }>>;
  delete(ids: string[]): Promise<void>;
}

/**
 * In-memory vector store (for development/testing)
 */
export class InMemoryVectorStore implements VectorStore {
  private store: Map<string, { embedding: number[]; metadata: Record<string, any> }> = new Map();
  
  async upsert(vectors: Array<{ id: string; embedding: number[]; metadata: Record<string, any> }>): Promise<void> {
    for (const v of vectors) {
      this.store.set(v.id, { embedding: v.embedding, metadata: v.metadata });
    }
  }
  
  async query(embedding: number[], topK: number, filter?: Record<string, any>): Promise<Array<{ id: string; score: number; metadata: Record<string, any> }>> {
    const results: Array<{ id: string; score: number; metadata: Record<string, any> }> = [];
    
    const entries = Array.from(this.store.entries());
    for (const entry of entries) {
      const [id, { embedding: emb, metadata }] = entry;
      if (filter) {
        let match = true;
        for (const [key, value] of Object.entries(filter)) {
          if (metadata[key] !== value) {
            match = false;
            break;
          }
        }
        if (!match) continue;
      }
      
      const score = cosineSimilarity(embedding, emb);
      results.push({ id, score, metadata });
    }
    
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }
  
  async delete(ids: string[]): Promise<void> {
    for (const id of ids) {
      this.store.delete(id);
    }
  }
}

// Singleton instance
let vectorStore: VectorStore | null = null;

export function getVectorStore(): VectorStore {
  if (!vectorStore) {
    vectorStore = new InMemoryVectorStore();
  }
  return vectorStore;
}

export function setVectorStore(store: VectorStore): void {
  vectorStore = store;
}