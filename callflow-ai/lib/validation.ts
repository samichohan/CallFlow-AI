// lib/validation.ts
// Centralized validation using Zod schemas
// Provides reusable validation schemas for API requests

import { z } from "zod";

// ── Common validation patterns ──────────────────────────────────────────────

export const emailSchema = z.string().email("Invalid email address");

export const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const nameSchema = z.string()
  .min(1, "Name is required")
  .max(100, "Name must be at most 100 characters");

export const slugSchema = z.string()
  .min(1, "Slug is required")
  .max(50, "Slug must be at most 50 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens");

export const phoneSchema = z.string()
  .min(1, "Phone is required")
  .max(20, "Phone must be at most 20 characters")
  .regex(/^\+?[\d\s\-\(\)]+$/, "Invalid phone number format");

export const uuidSchema = z.string().uuid("Invalid ID format");

export const orgIdSchema = z.string().min(1, "Organization ID is required");

export const paginationSchema = z.object({
  page: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 1)),
  pageSize: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 20)),
});

// ── Authentication schemas ─────────────────────────────────────────────────

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: passwordSchema,
});

// ── Organization schemas ───────────────────────────────────────────────────

export const createOrganizationSchema = z.object({
  name: nameSchema,
  slug: slugSchema,
  timezone: z.string().optional().default("UTC"),
  locale: z.string().optional().default("en-US"),
});

export const updateOrganizationSchema = z.object({
  name: nameSchema.optional(),
  slug: slugSchema.optional(),
  timezone: z.string().optional(),
  locale: z.string().optional(),
  status: z.enum(["active", "suspended", "cancelled", "trial"]).optional(),
});

// ── Customer schemas ───────────────────────────────────────────────────────

export const createCustomerSchema = z.object({
  fullName: nameSchema,
  phone: phoneSchema,
  email: emailSchema.optional(),
  company: z.string().max(100).optional(),
  status: z.enum(["active", "inactive", "vip", "lead"]).optional().default("active"),
  source: z.string().max(100).optional(),
  assignedToId: z.string().optional(),
  tags: z.array(z.string()).optional().default([]),
  notes: z.string().optional(),
});

export const updateCustomerSchema = z.object({
  fullName: nameSchema.optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  company: z.string().max(100).optional(),
  status: z.enum(["active", "inactive", "vip", "lead"]).optional(),
  source: z.string().max(100).optional(),
  assignedToId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

export const customerSearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  assignedToId: z.string().optional(),
  ...paginationSchema.shape,
});

// ── Order schemas ──────────────────────────────────────────────────────────

export const createOrderSchema = z.object({
  customerId: z.string().uuid("Invalid customer ID"),
  productName: z.string().min(1, "Product name is required"),
  sku: z.string().max(50).optional(),
  quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
  unitPrice: z.number().min(0, "Unit price must be non-negative"),
  deliveryMethod: z.enum(["standard", "express", "pickup"]).optional().default("standard"),
  deliveryAddress: z.string().optional(),
  notes: z.string().optional(),
});

export const updateOrderSchema = z.object({
  status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned"]).optional(),
  paymentStatus: z.enum(["unpaid", "paid", "refunded", "partial"]).optional(),
  trackingNumber: z.string().optional(),
  carrier: z.string().optional(),
  deliveryAddress: z.string().optional(),
  deliveryMethod: z.enum(["standard", "express", "pickup"]).optional(),
  notes: z.string().optional(),
});

export const orderSearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  paymentStatus: z.string().optional(),
  customerId: z.string().optional(),
  ...paginationSchema.shape,
});

// ── Support ticket schemas ─────────────────────────────────────────────────

export const createTicketSchema = z.object({
  customerId: z.string().uuid("Invalid customer ID").optional(),
  subject: z.string().min(1, "Subject is required"),
  description: z.string().min(1, "Description is required"),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
  status: z.enum(["open", "in-progress", "resolved", "closed"]).optional().default("open"),
  category: z.enum(["general", "billing", "technical", "shipping", "returns"]).optional().default("general"),
  assignedToId: z.string().optional(),
});

export const updateTicketSchema = z.object({
  subject: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.enum(["open", "in-progress", "resolved", "closed"]).optional(),
  category: z.enum(["general", "billing", "technical", "shipping", "returns"]).optional(),
  assignedToId: z.string().optional(),
});

export const ticketSearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  category: z.string().optional(),
  customerId: z.string().optional(),
  assignedToId: z.string().optional(),
  ...paginationSchema.shape,
});

// ── Voice provider schemas ─────────────────────────────────────────────────

export const createVoiceProviderSchema = z.object({
  name: z.string().min(1, "Provider name is required"),
  type: z.enum(["vapi", "livekit", "retell"]),
  status: z.enum(["inactive", "configuring", "testing", "active", "error", "deprecated"]).optional().default("inactive"),
  isActive: z.boolean().optional().default(false),
  credentials: z.record(z.string(), z.string()).optional(),
  capabilities: z.record(z.string(), z.any()).optional(),
  aiModels: z.record(z.string(), z.any()).optional(),
  assistantConfig: z.record(z.string(), z.any()).optional(),
  webhooks: z.array(z.object({
    id: z.string(),
    url: z.string().url(),
    events: z.array(z.string()),
    secret: z.string().optional(),
    isActive: z.boolean().optional().default(true),
  })).optional(),
});

export const updateVoiceProviderSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(["vapi", "livekit", "retell"]).optional(),
  status: z.enum(["inactive", "configuring", "testing", "active", "error", "deprecated"]).optional(),
  isActive: z.boolean().optional(),
  credentials: z.record(z.string(), z.string()).optional(),
  capabilities: z.record(z.string(), z.any()).optional(),
  aiModels: z.record(z.string(), z.any()).optional(),
  assistantConfig: z.record(z.string(), z.any()).optional(),
  webhooks: z.array(z.object({
    id: z.string(),
    url: z.string().url(),
    events: z.array(z.string()),
    secret: z.string().optional(),
    isActive: z.boolean().optional().default(true),
  })).optional(),
});

// ── Validation result type ─────────────────────────────────────────────────

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    issues: Array<{ field: string; message: string }>;
  };
}

/**
 * Validate request body against a Zod schema
 */
export function validateBody<T>(schema: z.ZodSchema<T>, body: unknown): ValidationResult<T> {
  const result = schema.safeParse(body);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  const issues = result.error.issues.map((issue: any) => ({
    field: issue.path.join("."),
    message: issue.message,
  }));

  return {
    success: false,
    error: {
      message: "Validation failed",
      issues,
    },
  };
}

/**
 * Extract and validate query parameters
 */
export function validateQuery<T>(schema: z.ZodSchema<T>, query: unknown): ValidationResult<T> {
  return validateBody(schema, query);
}