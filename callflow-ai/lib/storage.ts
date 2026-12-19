// lib/storage.ts
// Storage abstraction for document uploads (S3-compatible or local filesystem)

import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export interface StorageConfig {
  provider: "s3" | "local";
  // S3 config
  s3Region?: string;
  s3Bucket?: string;
  s3Endpoint?: string; // For S3-compatible (MinIO, etc.)
  s3AccessKeyId?: string;
  s3SecretAccessKey?: string;
  // Local config
  localRoot?: string;
}

function getConfig(): StorageConfig {
  const provider = (process.env.STORAGE_PROVIDER || "local") as "s3" | "local";
  
  if (provider === "s3") {
    return {
      provider: "s3",
      s3Region: process.env.S3_REGION || "us-east-1",
      s3Bucket: process.env.S3_BUCKET || "",
      s3Endpoint: process.env.S3_ENDPOINT || undefined,
      s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    };
  }
  
  return {
    provider: "local",
    localRoot: process.env.LOCAL_STORAGE_ROOT || path.join(process.cwd(), "storage"),
  };
}

let s3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!s3Client) {
    const config = getConfig();
    if (config.provider !== "s3") throw new Error("S3 client requested but provider is not S3");
    s3Client = new S3Client({
      region: config.s3Region,
      endpoint: config.s3Endpoint,
      credentials: {
        accessKeyId: config.s3AccessKeyId!,
        secretAccessKey: config.s3SecretAccessKey!,
      },
      forcePathStyle: !!config.s3Endpoint, // Required for MinIO/local S3
    });
  }
  return s3Client;
}

export async function uploadFile(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<{ bucket: string; key: string; url: string }> {
  const config = getConfig();
  
  if (config.provider === "s3") {
    const client = getS3Client();
    await client.send(new PutObjectCommand({
      Bucket: config.s3Bucket!,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    }));
    return { bucket: config.s3Bucket!, key, url: `s3://${config.s3Bucket}/${key}` };
  } else {
    // Local storage
    const root = config.localRoot!;
    const fullPath = path.join(root, key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return { bucket: "local", key, url: `file://${fullPath}` };
  }
}

export async function deleteFile(bucket: string, key: string): Promise<void> {
  const config = getConfig();
  
  if (config.provider === "s3") {
    const client = getS3Client();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } else {
    const root = config.localRoot!;
    const fullPath = path.join(root, key);
    await fs.unlink(fullPath).catch(() => {}); // Ignore if not found
  }
}

export async function getFileStream(bucket: string, key: string): Promise<ReadableStream | null> {
  const config = getConfig();
  
  if (config.provider === "s3") {
    const client = getS3Client();
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return res.Body as ReadableStream;
  } else {
    const root = config.localRoot!;
    const fullPath = path.join(root, key);
    const file = await fs.readFile(fullPath).catch(() => null);
    if (!file) return null;
    return new ReadableStream({
      start(controller) {
        controller.enqueue(file);
        controller.close();
      },
    });
  }
}

export async function getPresignedDownloadUrl(bucket: string, key: string, expiresIn = 3600): Promise<string> {
  const config = getConfig();
  
  if (config.provider === "s3") {
    const client = getS3Client();
    const command = new GetObjectCommand({ Bucket: bucket, Key: key });
    return getSignedUrl(client, command, { expiresIn });
  } else {
    // For local, return a direct API route that streams the file
    return `/api/documents/download?bucket=${encodeURIComponent(bucket)}&key=${encodeURIComponent(key)}`;
  }
}

export function generateStorageKey(organizationId: string, fileName: string): string {
  const hash = crypto.createHash("sha256").update(`${organizationId}-${fileName}-${Date.now()}`).digest("hex").slice(0, 16);
  const ext = path.extname(fileName);
  return `orgs/${organizationId}/${hash}${ext}`;
}

export function getMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".html": "text/html",
    ".json": "application/json",
    ".csv": "text/csv",
  };
  return mimeTypes[ext] || "application/octet-stream";
}