// lib/hcm.ts
// Shared HCM authorization, tenant isolation, calculation, and audit helpers

import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, AdminUser } from "@/lib/auth";
import { resolveTenantContext, TenantContext } from "@/lib/tenant";
import { enforcePermission } from "@/lib/entitlements";
import { AppError, ErrorCode, ForbiddenError, NotFoundError } from "@/lib/errors";

export interface HcmContext {
  admin: AdminUser;
  tenantContext: TenantContext;
  organizationId: string;
}

/**
 * Authenticate admin, resolve tenant context, and enforce HCM permission + module entitlement.
 */
export async function requireHcmAccess(permissionKey: string): Promise<HcmContext> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new AppError("Not authenticated", {
      statusCode: 401,
      code: ErrorCode.UNAUTHENTICATED,
    });
  }

  const tenantContext = await resolveTenantContext(admin.id);
  if (!tenantContext.organizationId) {
    throw new ForbiddenError("No organization context");
  }

  const entitlement = await enforcePermission(tenantContext, permissionKey);
  if (!entitlement.allowed) {
    throw new ForbiddenError(entitlement.reason || "HCM module not entitled");
  }

  return {
    admin,
    tenantContext,
    organizationId: tenantContext.organizationId,
  };
}

/**
 * Resolve the current authenticated user's Employee record within the organization.
 */
export async function resolveCurrentEmployee(organizationId: string, admin: AdminUser) {
  const user = await prisma.user.findUnique({
    where: { email: admin.email.toLowerCase() },
  });

  if (user) {
    const byUser = await prisma.employee.findFirst({
      where: { organizationId, userId: user.id },
    });
    if (byUser) return byUser;
  }

  return prisma.employee.findFirst({
    where: {
      organizationId,
      OR: [
        { email: admin.email.toLowerCase() },
        { workEmail: admin.email.toLowerCase() },
      ],
    },
  });
}

/**
 * Resolve organization configured currency (defaults to USD).
 */
export async function getOrganizationCurrency(organizationId: string): Promise<string> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { settings: true },
  });
  const settings = (org?.settings as Record<string, any> | null) || {};
  return typeof settings.currency === "string" && settings.currency.trim()
    ? settings.currency.trim().toUpperCase()
    : "USD";
}

/**
 * Verify that an optional foreign key record exists and belongs to the same organization.
 */
export async function assertSameOrgEntity(
  model:
    | "department"
    | "designation"
    | "branch"
    | "employee"
    | "salaryStructure"
    | "leaveType"
    | "leaveBalance"
    | "jobPosting"
    | "jobApplication"
    | "payrollPeriod",
  id: string | null | undefined,
  organizationId: string,
  label: string
) {
  if (!id) return null;
  const delegate = (prisma as any)[model];
  const record = await delegate.findFirst({
    where: { id, organizationId },
  });
  if (!record) {
    throw new NotFoundError(label, id);
  }
  return record;
}

/**
 * Normalize a date string/Date to UTC midnight (YYYY-MM-DDT00:00:00.000Z) for deduplicated daily attendance.
 */
export function normalizeAttendanceDate(input: string | Date): Date {
  const d = typeof input === "string" ? new Date(input) : new Date(input.getTime());
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

/**
 * Calculate work hours (in cents, e.g., 800 = 8.00 hrs) and overtime hours (in cents).
 * Supports overnight shifts where checkOut is on the following day.
 */
export function calculateAttendanceHoursCents(
  checkIn: Date | null,
  checkOut: Date | null,
  breakMin: number = 0,
  standardHoursPerDay: number = 8
): { workHoursCents: number | null; overtimeHoursCents: number | null } {
  if (!checkIn || !checkOut) {
    return { workHoursCents: null, overtimeHoursCents: null };
  }

  let diffMs = checkOut.getTime() - checkIn.getTime();
  // Support overnight shift when checkOut time-of-day is earlier than checkIn on same nominal date
  if (diffMs < 0) {
    diffMs += 24 * 60 * 60 * 1000;
  }

  const workedMinutes = Math.max(0, Math.floor(diffMs / 60000) - Math.max(0, breakMin));
  const workHoursCents = Math.round((workedMinutes / 60) * 100);
  const standardCents = Math.round(standardHoursPerDay * 100);
  const overtimeHoursCents = Math.max(0, workHoursCents - standardCents);

  return { workHoursCents, overtimeHoursCents };
}

/**
 * Integer-minor-unit payroll calculation (all values in cents).
 */
export function calculateSalaryTotals(params: {
  basicSalaryCents: number;
  housingAllowanceCents?: number;
  transportAllowanceCents?: number;
  medicalAllowanceCents?: number;
  otherAllowancesCents?: number;
  taxRate?: number;
  otherDeductionsCents?: number;
}) {
  const basic = Math.max(0, Math.round(params.basicSalaryCents));
  const housing = Math.max(0, Math.round(params.housingAllowanceCents || 0));
  const transport = Math.max(0, Math.round(params.transportAllowanceCents || 0));
  const medical = Math.max(0, Math.round(params.medicalAllowanceCents || 0));
  const otherAllowances = Math.max(0, Math.round(params.otherAllowancesCents || 0));
  const allowancesCents = housing + transport + medical + otherAllowances;
  const totalGrossCents = basic + allowancesCents;

  const rate = Math.max(0, Math.min(100, params.taxRate || 0));
  const taxDeductionCents = Math.round((totalGrossCents * rate) / 100);
  const otherDeductionsCents = Math.max(0, Math.round(params.otherDeductionsCents || 0));
  const totalDeductionsCents = taxDeductionCents + otherDeductionsCents;
  const netSalaryCents = Math.max(0, totalGrossCents - totalDeductionsCents);

  return {
    basicSalaryCents: basic,
    allowancesCents,
    totalGrossCents,
    taxDeductionCents,
    otherDeductionsCents,
    totalDeductionsCents,
    netSalaryCents,
  };
}

/**
 * Write an organization-scoped HCM audit log entry.
 */
export async function logHcmAudit(
  organizationId: string,
  actorIdOrEmail: string | null | undefined,
  action: string,
  resource: string,
  resourceId: string,
  details?: Record<string, any>
) {
  try {
    let resolvedUserId: string | null = null;
    if (actorIdOrEmail) {
      const user = await prisma.user.findFirst({
        where: {
          OR: [{ id: actorIdOrEmail }, { email: actorIdOrEmail.toLowerCase() }],
        },
        select: { id: true },
      });
      resolvedUserId = user?.id ?? null;
    }

    await prisma.auditLog.create({
      data: {
        organizationId,
        userId: resolvedUserId,
        action,
        resource,
        resourceId,
        newData: details || {},
        metadata: actorIdOrEmail && !resolvedUserId ? { actorId: actorIdOrEmail } : undefined,
      },
    });
  } catch (err) {
    console.warn("HCM audit log failed:", err);
  }
}
