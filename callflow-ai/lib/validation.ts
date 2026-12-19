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

export const uuidSchema = z.string().min(1, "Invalid ID format");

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
  customerId: z.string().min(1, "Invalid customer ID"),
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
  customerId: z.string().min(1, "Invalid customer ID").optional(),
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

// ── HCM schemas ───────────────────────────────────────────────────────────────

export const employmentTypeSchema = z.enum(["full_time", "part_time", "contract", "intern"]);
export const employmentStatusSchema = z.enum(["active", "on_leave", "terminated", "resigned"]);
export const genderSchema = z.enum(["male", "female", "other", "prefer_not_to_say"]);
export const maritalStatusSchema = z.enum(["single", "married", "divorced", "widowed"]);

export const createEmployeeSchema = z.object({
  userId: z.string().min(1).optional(),
  employeeId: z.string().min(1, "Employee ID is required").max(50),
  firstName: nameSchema,
  lastName: nameSchema,
  middleName: z.string().max(50).optional(),
  preferredName: z.string().max(100).optional(),
  email: emailSchema.optional(),
  personalEmail: emailSchema.optional(),
  phone: phoneSchema.optional(),
  personalPhone: phoneSchema.optional(),
  dateOfBirth: z.string().datetime().optional(),
  gender: genderSchema.optional(),
  maritalStatus: maritalStatusSchema.optional(),
  nationality: z.string().max(100).optional(),
  address: z.any().optional(),
  emergencyContactName: z.string().max(100).optional(),
  emergencyContactPhone: phoneSchema.optional(),
  emergencyContactRelation: z.string().max(50).optional(),
  departmentId: z.string().min(1).optional(),
  designationId: z.string().min(1).optional(),
  branchId: z.string().min(1).optional(),
  managerId: z.string().min(1).optional(),
  salaryStructureId: z.string().min(1).optional(),
  employmentType: employmentTypeSchema.optional().default("full_time"),
  employmentStatus: employmentStatusSchema.optional().default("active"),
  hireDate: z.string().datetime("Invalid hire date format"),
  terminationDate: z.string().datetime().optional(),
  terminationReason: z.string().optional(),
  salaryCurrency: z.string().max(3).optional().default("USD"),
  salaryAmountCents: z.number().int().min(0).optional(),
  payGrade: z.string().max(50).optional(),
  workLocation: z.string().max(100).optional(),
  workEmail: emailSchema.optional(),
  workPhone: phoneSchema.optional(),
  skills: z.array(z.string()).optional().default([]),
  certifications: z.any().optional(),
  education: z.any().optional(),
  profileImageUrl: z.string().url().optional(),
});

export const updateEmployeeSchema = z.object({
  userId: z.string().min(1).optional(),
  employeeId: z.string().min(1).max(50).optional(),
  firstName: nameSchema.optional(),
  lastName: nameSchema.optional(),
  middleName: z.string().max(50).optional(),
  preferredName: z.string().max(100).optional(),
  email: emailSchema.optional(),
  personalEmail: emailSchema.optional(),
  phone: phoneSchema.optional(),
  personalPhone: phoneSchema.optional(),
  dateOfBirth: z.string().datetime().optional(),
  gender: genderSchema.optional(),
  maritalStatus: maritalStatusSchema.optional(),
  nationality: z.string().max(100).optional(),
  address: z.any().optional(),
  emergencyContactName: z.string().max(100).optional(),
  emergencyContactPhone: phoneSchema.optional(),
  emergencyContactRelation: z.string().max(50).optional(),
  departmentId: z.string().min(1).optional(),
  designationId: z.string().min(1).optional(),
  branchId: z.string().min(1).optional(),
  managerId: z.string().min(1).optional(),
  salaryStructureId: z.string().min(1).optional().nullable(),
  employmentType: employmentTypeSchema.optional(),
  employmentStatus: employmentStatusSchema.optional(),
  hireDate: z.string().datetime().optional(),
  terminationDate: z.string().datetime().optional(),
  terminationReason: z.string().optional(),
  salaryCurrency: z.string().max(3).optional(),
  salaryAmountCents: z.number().int().min(0).optional(),
  payGrade: z.string().max(50).optional(),
  workLocation: z.string().max(100).optional(),
  workEmail: emailSchema.optional(),
  workPhone: phoneSchema.optional(),
  skills: z.array(z.string()).optional(),
  certifications: z.any().optional(),
  education: z.any().optional(),
  profileImageUrl: z.string().url().optional(),
  isActive: z.boolean().optional(),
});

export const employeeSearchSchema = z.object({
  q: z.string().optional(),
  departmentId: z.string().min(1).optional(),
  designationId: z.string().min(1).optional(),
  branchId: z.string().min(1).optional(),
  employmentStatus: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

export const createDepartmentSchema = z.object({
  name: nameSchema,
  description: z.string().optional(),
  headId: z.string().min(1).optional(),
  parentId: z.string().min(1).optional(),
});

export const updateDepartmentSchema = z.object({
  name: nameSchema.optional(),
  description: z.string().optional(),
  headId: z.string().min(1).optional(),
  parentId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});

export const departmentSearchSchema = z.object({
  q: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

export const createDesignationSchema = z.object({
  name: nameSchema,
  level: z.number().int().min(1).max(10).optional(),
  departmentId: z.string().min(1).optional(),
});

export const updateDesignationSchema = z.object({
  name: nameSchema.optional(),
  level: z.number().int().min(1).max(10).optional(),
  departmentId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const designationSearchSchema = z.object({
  q: z.string().optional(),
  departmentId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

export const createBranchSchema = z.object({
  name: nameSchema,
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  phone: phoneSchema.optional(),
  timezone: z.string().max(50).optional().default("UTC"),
});

export const updateBranchSchema = z.object({
  name: nameSchema.optional(),
  address: z.string().max(500).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  phone: phoneSchema.optional(),
  timezone: z.string().max(50).optional(),
  isActive: z.boolean().optional(),
});

export const branchSearchSchema = z.object({
  q: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

// ── Finance schemas ──────────────────────────────────────────────────────────

export const accountTypeSchema = z.enum(["asset", "liability", "equity", "revenue", "expense"]);
export const accountCategorySchema = z.enum([
  "current_asset", "fixed_asset", "current_liability", "long_term_liability",
  "equity", "revenue", "expense", "cogs"
]);

export const createChartOfAccountSchema = z.object({
  accountCode: z.string().min(1, "Account code is required").max(20),
  name: nameSchema,
  type: accountTypeSchema,
  category: accountCategorySchema,
  description: z.string().optional(),
  parentId: z.string().min(1).optional(),
  openingBalanceCents: z.number().int().optional().default(0),
  currency: z.string().max(3).optional().default("USD"),
});

export const updateChartOfAccountSchema = z.object({
  accountCode: z.string().min(1).max(20).optional(),
  name: nameSchema.optional(),
  type: accountTypeSchema.optional(),
  category: accountCategorySchema.optional(),
  description: z.string().optional(),
  parentId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
  openingBalanceCents: z.number().int().optional(),
  currency: z.string().max(3).optional(),
});

export const chartOfAccountSearchSchema = z.object({
  q: z.string().optional(),
  type: z.string().optional(),
  category: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

export const journalEntryStatusSchema = z.enum(["draft", "pending_approval", "approved", "posted", "voided"]);

export const journalEntryLineSchema = z.object({
  accountId: z.string().uuid("Invalid account ID"),
  description: z.string().optional(),
  debitCents: z.number().int().min(0).default(0),
  creditCents: z.number().int().min(0).default(0),
});

export const createJournalEntrySchema = z.object({
  reference: z.string().optional(),
  description: z.string().min(1, "Description is required"),
  entryDate: z.string().datetime("Invalid date format"),
  status: journalEntryStatusSchema.optional().default("draft"),
  lines: z.array(journalEntryLineSchema).min(1, "At least one line item is required"),
});

export const updateJournalEntrySchema = z.object({
  reference: z.string().optional(),
  description: z.string().optional(),
  entryDate: z.string().datetime().optional(),
  status: journalEntryStatusSchema.optional(),
});

export const journalEntrySearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ...paginationSchema.shape,
});

// Invoice schemas
export const invoiceStatusSchema = z.enum(["draft", "sent", "paid", "partially_paid", "overdue", "voided", "cancelled"]);

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Invalid customer ID"),
  customerName: nameSchema,
  customerEmail: emailSchema.optional(),
  issueDate: z.string().datetime("Invalid date format"),
  dueDate: z.string().datetime("Invalid date format"),
  status: invoiceStatusSchema.optional().default("draft"),
  currency: z.string().max(3).optional().default("USD"),
  notes: z.string().optional(),
  terms: z.string().optional(),
  lines: z.array(z.object({
    description: z.string().min(1),
    quantity: z.number().int().min(1).default(1),
    unitPriceCents: z.number().int().min(0).default(0),
    accountId: z.string().min(1).optional(),
    taxRate: z.number().min(0).max(100).optional().default(0),
  })).min(1, "At least one line item is required"),
});

export const updateInvoiceSchema = z.object({
  customerName: nameSchema.optional(),
  customerEmail: emailSchema.optional(),
  issueDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  status: invoiceStatusSchema.optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
});

export const invoiceSearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  customerId: z.string().min(1).optional(),
  ...paginationSchema.shape,
});

// Bill schemas
export const billStatusSchema = z.enum(["draft", "sent", "paid", "partially_paid", "overdue", "voided", "cancelled"]);

export const createBillSchema = z.object({
  vendorName: nameSchema,
  vendorEmail: emailSchema.optional(),
  issueDate: z.string().datetime("Invalid date format"),
  dueDate: z.string().datetime("Invalid date format"),
  status: billStatusSchema.optional().default("draft"),
  currency: z.string().max(3).optional().default("USD"),
  notes: z.string().optional(),
  terms: z.string().optional(),
  lines: z.array(z.object({
    description: z.string().min(1),
    quantity: z.number().int().min(1).default(1),
    unitPriceCents: z.number().int().min(0).default(0),
    accountId: z.string().min(1).optional(),
    taxRate: z.number().min(0).max(100).optional().default(0),
  })).min(1, "At least one line item is required"),
});

export const updateBillSchema = z.object({
  vendorName: nameSchema.optional(),
  vendorEmail: emailSchema.optional(),
  issueDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  status: billStatusSchema.optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
});

export const billSearchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ...paginationSchema.shape,
});

// Payment schemas
export const paymentTypeSchema = z.enum(["received", "paid"]);
export const paymentMethodSchema = z.enum(["cash", "check", "bank_transfer", "credit_card", "other"]);
export const paymentStatusSchema = z.enum(["draft", "posted", "voided"]);

export const createFinancePaymentSchema = z.object({
  paymentNumber: z.string().min(1, "Payment number is required"),
  paymentDate: z.string().datetime("Invalid date format"),
  paymentType: paymentTypeSchema,
  paymentMethod: paymentMethodSchema,
  amountCents: z.number().int().min(0, "Amount must be non-negative"),
  currency: z.string().max(3).optional().default("USD"),
  reference: z.string().optional(),
  notes: z.string().optional(),
  status: paymentStatusSchema.optional().default("posted"),
  arInvoiceId: z.string().min(1).optional(),
  apBillId: z.string().min(1).optional(),
});

export const updateFinancePaymentSchema = z.object({
  paymentNumber: z.string().min(1).optional(),
  paymentDate: z.string().datetime().optional(),
  paymentType: paymentTypeSchema.optional(),
  paymentMethod: paymentMethodSchema.optional(),
  amountCents: z.number().int().min(0).optional(),
  currency: z.string().max(3).optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
  status: paymentStatusSchema.optional(),
});

export const financePaymentSearchSchema = z.object({
  q: z.string().optional(),
  paymentType: z.string().optional(),
  paymentMethod: z.string().optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ...paginationSchema.shape,
});

// Income Category schemas
export const createIncomeCategorySchema = z.object({
  name: nameSchema,
  description: z.string().optional(),
  accountId: z.string().min(1).optional(),
});

export const updateIncomeCategorySchema = z.object({
  name: nameSchema.optional(),
  description: z.string().optional(),
  accountId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const incomeCategorySearchSchema = z.object({
  q: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

// Expense Category schemas
export const createExpenseCategorySchema = z.object({
  name: nameSchema,
  description: z.string().optional(),
  accountId: z.string().min(1).optional(),
});

export const updateExpenseCategorySchema = z.object({
  name: nameSchema.optional(),
  description: z.string().optional(),
  accountId: z.string().min(1).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const expenseCategorySearchSchema = z.object({
  q: z.string().optional(),
  isActive: z.boolean().optional(),
  ...paginationSchema.shape,
});

// Expense Record schemas
export const expenseRecordStatusSchema = z.enum(["submitted", "approved", "paid", "rejected"]);

export const createExpenseRecordSchema = z.object({
  employeeId: z.string().min(1, "Invalid employee ID"),
  categoryId: z.string().min(1, "Invalid category ID"),
  accountId: z.string().min(1).optional(),
  description: z.string().min(1, "Description is required"),
  amountCents: z.number().int().min(0, "Amount must be non-negative"),
  currency: z.string().max(3).optional().default("USD"),
  expenseDate: z.string().datetime("Invalid date format"),
  receiptUrl: z.string().url().optional(),
  receiptFileName: z.string().optional(),
  notes: z.string().optional(),
});

export const updateExpenseRecordSchema = z.object({
  categoryId: z.string().min(1).optional(),
  accountId: z.string().min(1).optional().nullable(),
  description: z.string().optional(),
  amountCents: z.number().int().min(0).optional(),
  currency: z.string().max(3).optional(),
  expenseDate: z.string().datetime().optional(),
  receiptUrl: z.string().url().optional(),
  receiptFileName: z.string().optional(),
  status: expenseRecordStatusSchema.optional(),
  notes: z.string().optional(),
});

export const expenseRecordSearchSchema = z.object({
  q: z.string().optional(),
  categoryId: z.string().min(1).optional(),
  employeeId: z.string().min(1).optional(),
  status: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ...paginationSchema.shape,
});

// Financial Report schemas
export const financialReportTypeSchema = z.enum(["profit_loss", "balance_sheet", "cash_flow", "trial_balance", "income_expense"]);

export const generateFinancialReportSchema = z.object({
  reportType: financialReportTypeSchema,
  reportName: z.string().min(1),
  periodStart: z.string().datetime("Invalid date format"),
  periodEnd: z.string().datetime("Invalid date format"),
});

export const financialReportSearchSchema = z.object({
  reportType: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  ...paginationSchema.shape,
});