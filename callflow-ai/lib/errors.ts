// lib/errors.ts
// Centralized error handling for CallFlow AI
// Provides AppError classes, error codes, and serialization

export enum ErrorCode {
  // Authentication
  UNAUTHENTICATED = "UNAUTHENTICATED",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  ACCOUNT_LOCKED = "ACCOUNT_LOCKED",

  // Authorization
  FORBIDDEN = "FORBIDDEN",
  INSUFFICIENT_PERMISSIONS = "INSUFFICIENT_PERMISSIONS",

  // Validation
  VALIDATION_ERROR = "VALIDATION_ERROR",
  INVALID_INPUT = "INVALID_INPUT",

  // Not Found
  NOT_FOUND = "NOT_FOUND",
  ORGANIZATION_NOT_FOUND = "ORGANIZATION_NOT_FOUND",
  USER_NOT_FOUND = "USER_NOT_FOUND",
  CUSTOMER_NOT_FOUND = "CUSTOMER_NOT_FOUND",
  TICKET_NOT_FOUND = "TICKET_NOT_FOUND",
  ORDER_NOT_FOUND = "ORDER_NOT_FOUND",
  CALL_NOT_FOUND = "CALL_NOT_FOUND",
  VOICE_PROVIDER_NOT_FOUND = "VOICE_PROVIDER_NOT_FOUND",

  // Conflict
  DUPLICATE_RECORD = "DUPLICATE_RECORD",
  EMAIL_ALREADY_EXISTS = "EMAIL_ALREADY_EXISTS",
  PHONE_ALREADY_EXISTS = "PHONE_ALREADY_EXISTS",
  SLUG_ALREADY_EXISTS = "SLUG_ALREADY_EXISTS",
  INVALID_INVITATION = "INVALID_INVITATION",
  INVITATION_EXPIRED = "INVITATION_EXPIRED",
  NO_TRIAL = "NO_TRIAL",
  NO_SUBSCRIPTION = "NO_SUBSCRIPTION",
  NOT_ENTITLED = "NOT_ENTITLED",

  // Tenant Isolation
  TENANT_ISOLATION_VIOLATION = "TENANT_ISOLATION_VIOLATION",
  CROSS_TENANT_ACCESS = "CROSS_TENANT_ACCESS",

  // Finance
  FINANCE_MODULE_NOT_ENTITLED = "FINANCE_MODULE_NOT_ENTITLED",
  UNBALANCED_JOURNAL_ENTRY = "UNBALANCED_JOURNAL_ENTRY",
  INVALID_ACCOUNT_TYPE = "INVALID_ACCOUNT_TYPE",
  INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS",
  INVOICE_NOT_FOUND = "INVOICE_NOT_FOUND",
  BILL_NOT_FOUND = "BILL_NOT_FOUND",
  ACCOUNT_NOT_FOUND = "ACCOUNT_NOT_FOUND",

  // Internal
  INTERNAL_ERROR = "INTERNAL_ERROR",
  DATABASE_ERROR = "DATABASE_ERROR",
  EXTERNAL_SERVICE_ERROR = "EXTERNAL_SERVICE_ERROR",
}

export interface AppErrorOptions {
  statusCode?: number;
  code?: ErrorCode;
  details?: Record<string, any>;
  cause?: Error;
  isOperational?: boolean;
}

/**
 * Application error class with structured error codes
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details: Record<string, any> | undefined;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    options: AppErrorOptions = {}
  ) {
    super(message);
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? ErrorCode.INTERNAL_ERROR;
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;

    if (options.cause) {
      this.cause = options.cause;
    }

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }

    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * Authentication errors
 */
export class UnauthenticatedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, {
      statusCode: 401,
      code: ErrorCode.UNAUTHENTICATED,
    });
  }
}

export class InvalidCredentialsError extends AppError {
  constructor(message = "Invalid email or password") {
    super(message, {
      statusCode: 401,
      code: ErrorCode.INVALID_CREDENTIALS,
    });
  }
}

/**
 * Authorization errors
 */
export class ForbiddenError extends AppError {
  constructor(message = "Access forbidden") {
    super(message, {
      statusCode: 403,
      code: ErrorCode.FORBIDDEN,
    });
  }
}

export class InsufficientPermissionsError extends AppError {
  constructor(permission?: string) {
    super(
      permission
        ? `Insufficient permissions: ${permission} required`
        : "Insufficient permissions",
      {
        statusCode: 403,
        code: ErrorCode.INSUFFICIENT_PERMISSIONS,
        details: { requiredPermission: permission },
      }
    );
  }
}

/**
 * Validation errors
 */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(message, {
      statusCode: 400,
      code: ErrorCode.VALIDATION_ERROR,
      details,
    });
  }
}

export class InvalidInputError extends AppError {
  constructor(field: string, message: string) {
    super(`${field}: ${message}`, {
      statusCode: 400,
      code: ErrorCode.INVALID_INPUT,
      details: { field, message },
    });
  }
}

/**
 * Not Found errors
 */
export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super(
      id ? `${resource} with id "${id}" not found` : `${resource} not found`,
      {
        statusCode: 404,
        code: ErrorCode.NOT_FOUND,
        details: { resource, id },
      }
    );
  }
}

export class OrganizationNotFoundError extends AppError {
  constructor(organizationId?: string) {
    super(
      organizationId
        ? `Organization "${organizationId}" not found`
        : "Organization not found",
      {
        statusCode: 404,
        code: ErrorCode.ORGANIZATION_NOT_FOUND,
        details: { organizationId },
      }
    );
  }
}

export class CustomerNotFoundError extends AppError {
  constructor(customerId?: string) {
    super(
      customerId ? `Customer "${customerId}" not found` : "Customer not found",
      {
        statusCode: 404,
        code: ErrorCode.CUSTOMER_NOT_FOUND,
        details: { customerId },
      }
    );
  }
}

export class TicketNotFoundError extends AppError {
  constructor(ticketId?: string) {
    super(
      ticketId ? `Ticket "${ticketId}" not found` : "Ticket not found",
      {
        statusCode: 404,
        code: ErrorCode.TICKET_NOT_FOUND,
        details: { ticketId },
      }
    );
  }
}

export class OrderNotFoundError extends AppError {
  constructor(orderId?: string) {
    super(
      orderId ? `Order "${orderId}" not found` : "Order not found",
      {
        statusCode: 404,
        code: ErrorCode.ORDER_NOT_FOUND,
        details: { orderId },
      }
    );
  }
}

export class CallNotFoundError extends AppError {
  constructor(callId?: string) {
    super(callId ? `Call "${callId}" not found` : "Call not found", {
      statusCode: 404,
      code: ErrorCode.CALL_NOT_FOUND,
      details: { callId },
    });
  }
}

export class VoiceProviderNotFoundError extends AppError {
  constructor(providerId?: string) {
    super(
      providerId
        ? `Voice provider "${providerId}" not found`
        : "Voice provider not found",
      {
        statusCode: 404,
        code: ErrorCode.VOICE_PROVIDER_NOT_FOUND,
        details: { providerId },
      }
    );
  }
}

export class FinanceModuleNotEntitledError extends AppError {
  constructor() {
    super(
      "Finance module is not entitled for your organization",
      {
        statusCode: 403,
        code: ErrorCode.FINANCE_MODULE_NOT_ENTITLED,
      }
    );
  }
}

export class UnbalancedJournalEntryError extends AppError {
  constructor(debitCents: number, creditCents: number) {
    super(
      `Journal entry is unbalanced: debits (${debitCents}cents) ≠ credits (${creditCents}cents)`,
      {
        statusCode: 400,
        code: ErrorCode.UNBALANCED_JOURNAL_ENTRY,
        details: { debitCents, creditCents },
      }
    );
  }
}

export class InvoiceNotFoundError extends AppError {
  constructor(invoiceId?: string) {
    super(
      invoiceId ? `Invoice "${invoiceId}" not found` : "Invoice not found",
      {
        statusCode: 404,
        code: ErrorCode.INVOICE_NOT_FOUND,
        details: { invoiceId },
      }
    );
  }
}

export class BillNotFoundError extends AppError {
  constructor(billId?: string) {
    super(
      billId ? `Bill "${billId}" not found` : "Bill not found",
      {
        statusCode: 404,
        code: ErrorCode.BILL_NOT_FOUND,
        details: { billId },
      }
    );
  }
}

export class AccountNotFoundError extends AppError {
  constructor(accountId?: string) {
    super(
      accountId ? `Account "${accountId}" not found` : "Account not found",
      {
        statusCode: 404,
        code: ErrorCode.ACCOUNT_NOT_FOUND,
        details: { accountId },
      }
    );
  }
}

/**
 * Conflict errors
 */
export class DuplicateRecordError extends AppError {
  constructor(resource: string, field: string, value: string) {
    super(`${resource} with ${field} "${value}" already exists`, {
      statusCode: 409,
      code: ErrorCode.DUPLICATE_RECORD,
      details: { resource, field, value },
    });
  }
}

export class EmailAlreadyExistsError extends AppError {
  constructor(email: string) {
    super(`Email "${email}" already exists`, {
      statusCode: 409,
      code: ErrorCode.EMAIL_ALREADY_EXISTS,
      details: { email },
    });
  }
}

export class PhoneAlreadyExistsError extends AppError {
  constructor(phone: string) {
    super(`Phone "${phone}" already exists`, {
      statusCode: 409,
      code: ErrorCode.PHONE_ALREADY_EXISTS,
      details: { phone },
    });
  }
}

export class SlugAlreadyExistsError extends AppError {
  constructor(slug: string) {
    super(`Slug "${slug}" already exists`, {
      statusCode: 409,
      code: ErrorCode.SLUG_ALREADY_EXISTS,
      details: { slug },
    });
  }
}

/**
 * Tenant isolation errors
 */
export class TenantIsolationError extends AppError {
  constructor(message = "Cross-tenant access is not allowed") {
    super(message, {
      statusCode: 403,
      code: ErrorCode.TENANT_ISOLATION_VIOLATION,
    });
  }
}

export class CrossTenantAccessError extends AppError {
  constructor(sourceOrg: string, targetOrg: string) {
    super(
      `Cross-tenant access denied: cannot access organization "${targetOrg}" from organization "${sourceOrg}"`,
      {
        statusCode: 403,
        code: ErrorCode.CROSS_TENANT_ACCESS,
        details: { sourceOrg, targetOrg },
      }
    );
  }
}

/**
 * Serialize error for API response
 * Never expose stack traces or internal details in production
 */
export function serializeError(error: Error, isProduction = false): {
  error: string;
  message: string;
  code?: string;
  statusCode: number;
  details?: Record<string, any>;
} {
  if (error instanceof AppError) {
    return {
      error: error.code,
      message: error.message,
      statusCode: error.statusCode,
      ...(error.details && { details: error.details }),
    };
  }

  // For unexpected errors, don't leak details in production
  return {
    error: ErrorCode.INTERNAL_ERROR,
    message: isProduction
      ? "Internal server error"
      : error.message,
    statusCode: 500,
    ...(!isProduction && { details: { stack: error.stack } }),
  };
}

/**
 * Check if error is an AppError
 */
export function isAppError(error: Error): error is AppError {
  return error instanceof AppError;
}

/**
 * Get status code from error
 */
export function getStatusCode(error: Error): number {
  if (isAppError(error)) {
    return error.statusCode;
  }
  return 500;
}