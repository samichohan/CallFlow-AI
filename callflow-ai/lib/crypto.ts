// lib/crypto.ts
// AES-256-GCM encryption for provider credentials

import cryptoNode from "crypto";
import { Buffer } from "buffer";
import bcrypt from "bcryptjs";

function getEncryptionKey(): Buffer {
  const hex = process.env.VOICE_PROVIDER_ENCRYPTION_KEY;
  if (hex) {
    const buf = Buffer.from(hex, "hex");
    if (buf.length === 32) return buf;
    throw new Error("VOICE_PROVIDER_ENCRYPTION_KEY must be 32 bytes (64 hex characters)");
  }
  // Fallback: derive deterministic 32-byte key from NEXTAUTH_SECRET if server hasn't reloaded .env yet
  const secret = process.env.NEXTAUTH_SECRET;
  if (secret) {
    return cryptoNode.createHash("sha256").update(secret).digest();
  }
  throw new Error("VOICE_PROVIDER_ENCRYPTION_KEY environment variable is required");
}

export interface EncryptedData {
  encryptedData: string; // base64
  iv: string;            // base64
  authTag: string;       // base64
}

/**
 * Encrypt sensitive data using AES-256-GCM
 */
export async function encrypt(text: string): Promise<EncryptedData> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for GCM
  const key = await crypto.subtle.importKey(
    "raw",
    getEncryptionKey() as unknown as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  const encodedText = new TextEncoder().encode(text);
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encodedText
  );

  // Split the encrypted data and auth tag
  const encryptedArray = new Uint8Array(encryptedBuffer);
  const authTag = encryptedArray.slice(-16);
  const encryptedData = encryptedArray.slice(0, -16);

  return {
    encryptedData: Buffer.from(encryptedData).toString("base64"),
    iv: Buffer.from(iv).toString("base64"),
    authTag: Buffer.from(authTag).toString("base64"),
  };
}

/**
 * Decrypt data encrypted with encrypt()
 */
export async function decrypt(encryptedData: EncryptedData): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    getEncryptionKey() as unknown as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );

  const combined = Buffer.concat([
    Buffer.from(encryptedData.encryptedData, "base64"),
    Buffer.from(encryptedData.authTag, "base64"),
  ]);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: Buffer.from(encryptedData.iv, "base64") },
    key,
    combined
  );

  return new TextDecoder().decode(decryptedBuffer);
}

/**
 * Encrypt an object (JSON stringify + encrypt)
 */
export async function encryptObject<T extends Record<string, any>>(obj: T): Promise<EncryptedData> {
  return encrypt(JSON.stringify(obj));
}

/**
 * Decrypt to object (decrypt + JSON parse)
 */
export async function decryptObject<T extends Record<string, any>>(encryptedData: EncryptedData): Promise<T> {
  const decrypted = await decrypt(encryptedData);
  return JSON.parse(decrypted);
}

/**
 * Mask a credential for display in UI
 */
export function maskCredential(value: string | undefined): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return value.slice(0, 4) + "••••" + value.slice(-4);
}

/**
 * Hash a password using bcrypt (for admin users)
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const aBuf = Buffer.from(a, "hex");
  const bBuf = Buffer.from(b, "hex");
  if (aBuf.length !== bBuf.length || aBuf.length === 0) return false;
  return cryptoNode.timingSafeEqual(aBuf, bBuf);
}

/**
 * Verify a password against a hash.
 * Supports bcrypt (preferred) and legacy SHA-256 hex hashes for backward compatibility.
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  // Support bcrypt hashes (current format)
  if (hash.startsWith("$2a$") || hash.startsWith("$2b$") || hash.startsWith("$2y$")) {
    return bcrypt.compare(password, hash);
  }
  // Legacy fallback: SHA-256 hex hashes (pre-migration only). Kept for backward compatibility.
  if (/^[a-f0-9]{64}$/i.test(hash)) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const legacy = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    return timingSafeEqualHex(legacy, hash.toLowerCase());
  }
  return false;
}

/**
 * Generate a secure random token
 */
export function generateToken(length: number = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Generate encryption key for .env
 */
export function generateEncryptionKey(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16)).join("");
}