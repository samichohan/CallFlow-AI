// lib/document-processor.ts
// Document text extraction and chunking for RAG

import { PDFDocument } from "pdf-lib";
import mammoth from "mammoth";
import * as fs from "fs/promises";
import zlib from "zlib";

export interface DocumentChunk {
  content: string;
  pageNumber?: number;
  chunkIndex: number;
  metadata: Record<string, any>;
}

export interface ProcessedDocument {
  text: string;
  chunks: DocumentChunk[];
  pageCount: number;
  wordCount: number;
}

/**
 * Extract text from PDF
 */
function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2 || clean.length % 2 !== 0) return "";
  let out = "";
  for (let i = 0; i < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!isNaN(code) && code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    } else if (code === 10 || code === 13 || code === 9) {
      out += " ";
    }
  }
  return out;
}

function extractPdfOperators(content: string): string[] {
  const tokens: string[] = [];

  const litRegex = /\(([^()\\]{1,300})\)\s*(?:Tj|'|")/g;
  let m: RegExpExecArray | null;
  while ((m = litRegex.exec(content)) !== null) {
    tokens.push(m[1]);
  }

  const hexRegex = /<([0-9a-fA-F\s]{2,600})>\s*(?:Tj|'|")/g;
  while ((m = hexRegex.exec(content)) !== null) {
    const decoded = decodePdfHex(m[1]);
    if (decoded.trim()) tokens.push(decoded);
  }

  const tjArrayRegex = /\[([^\]]+)\]\s*TJ/g;
  while ((m = tjArrayRegex.exec(content)) !== null) {
    const arrBody = m[1];
    let combined = "";
    const itemRegex = /\(([^()\\]{1,300})\)|<([0-9a-fA-F\s]{2,600})>/g;
    let inner: RegExpExecArray | null;
    while ((inner = itemRegex.exec(arrBody)) !== null) {
      if (inner[1]) combined += inner[1];
      else if (inner[2]) combined += decodePdfHex(inner[2]);
    }
    if (combined.trim()) tokens.push(combined);
  }

  return tokens;
}

export async function extractPdfText(buffer: Buffer): Promise<ProcessedDocument> {
  if (!buffer || typeof (buffer as any).length !== "number" || buffer.length < 5) {
    throw new Error("Invalid PDF buffer: empty or too short");
  }

  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const header = nodeBuffer.subarray(0, 5).toString("ascii");
  if (header !== "%PDF-") {
    throw new Error(`Invalid PDF buffer: expected %PDF- header, got '${header}'`);
  }

  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(Uint8Array.from(nodeBuffer));
  } catch {
    // Fallback to base64 string to avoid cross-realm Uint8Array instanceof issues in jsdom
    pdf = await PDFDocument.load(nodeBuffer.toString("base64"));
  }
  const pageCount = pdf.getPageCount();

  const raw = nodeBuffer.toString("latin1");
  const collected: string[] = [...extractPdfOperators(raw)];

  // Decompress FlateDecode PDF streams using Node's built-in zlib
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let streamMatch: RegExpExecArray | null;
  while ((streamMatch = streamRegex.exec(raw)) !== null) {
    const streamStr = streamMatch[1];
    const streamBuf = Buffer.from(streamStr, "latin1");
    let inflated: Buffer | null = null;
    try {
      inflated = zlib.inflateSync(streamBuf);
    } catch {
      try {
        inflated = zlib.inflateRawSync(streamBuf);
      } catch {
        inflated = null;
      }
    }
    if (inflated) {
      collected.push(...extractPdfOperators(inflated.toString("latin1")));
    }
  }

  const extracted = collected.join(" ").replace(/\s+/g, " ").trim();
  const text =
    extracted.length > 0
      ? extracted
      : `[PDF with ${pageCount} page(s) — image-only/scanned PDF requires OCR for text extraction]`;

  const chunks = chunkText(text);
  const finalChunks =
    chunks.length > 0
      ? chunks.map((content, index) => ({ content, pageNumber: 1, chunkIndex: index, metadata: { pageCount } }))
      : [{ content: text, pageNumber: 1, chunkIndex: 0, metadata: { pageCount } }];

  return {
    text,
    chunks: finalChunks,
    pageCount,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

/**
 * Extract text from DOCX
 */
export async function extractDocxText(buffer: Buffer): Promise<ProcessedDocument> {
  const result = await mammoth.extractRawText({ buffer });
  const text = result.value;
  
  // Chunk the text
  const chunks = chunkText(text);
  
  return {
    text,
    chunks: chunks.map((content, index) => ({
      content,
      chunkIndex: index,
      metadata: {},
    })),
    pageCount: 1,
    wordCount: text.split(/\s+/).length,
  };
}

/**
 * Extract text from plain text files
 */
export async function extractPlainText(buffer: Buffer): Promise<ProcessedDocument> {
  const text = buffer.toString("utf-8");
  const chunks = chunkText(text);
  
  return {
    text,
    chunks: chunks.map((content, index) => ({
      content,
      chunkIndex: index,
      metadata: {},
    })),
    pageCount: 1,
    wordCount: text.split(/\s+/).length,
  };
}

/**
 * Chunk text into overlapping segments for better retrieval
 */
export function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 200
): string[] {
  const chunks: string[] = [];
  if (!text || text.length === 0) return chunks;

  const safeChunkSize = Math.max(1, chunkSize);
  const safeOverlap = Math.max(0, Math.min(overlap, safeChunkSize - 1));
  let start = 0;

  while (start < text.length) {
    const end = Math.min(start + safeChunkSize, text.length);
    let chunk = text.slice(start, end);

    // Try to break at sentence boundary when not at the end of text
    if (end < text.length) {
      const lastPeriod = chunk.lastIndexOf(". ");
      const lastNewline = chunk.lastIndexOf("\n");
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > safeChunkSize * 0.5) {
        chunk = chunk.slice(0, breakPoint + 1);
      }
    }

    const trimmed = chunk.trim();
    if (trimmed.length > 0) {
      chunks.push(trimmed);
    }

    if (end >= text.length) break;

    const advance = Math.max(1, chunk.length - safeOverlap);
    start += advance;
  }

  return chunks.filter((c) => c.length > 50); // Filter very short chunks
}

/**
 * Main document processor - routes by mime type
 */
export async function processDocument(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<ProcessedDocument> {
  switch (mimeType) {
    case "application/pdf":
      return extractPdfText(buffer);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/msword":
      return extractDocxText(buffer);
    case "text/plain":
    case "text/markdown":
    case "text/html":
    case "application/json":
    case "text/csv":
      return extractPlainText(buffer);
    default:
      // Try as plain text
      return extractPlainText(buffer);
  }
}