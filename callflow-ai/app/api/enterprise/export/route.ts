// app/api/enterprise/export/route.ts
// Tenant-isolated CSV Export with formula-injection protection

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity") || "customers";
  const orgId = tenant.organizationId;

  let rows: string[][] = [];
  if (entity === "customers") {
    const data = await prisma.customer.findMany({ where: { organizationId: orgId }, take: 1000 });
    rows = [["ID", "Full Name", "Phone", "Email", "Status"], ...data.map((r) => [r.id, r.fullName, r.phone, r.email || "", r.status])];
  } else if (entity === "leads") {
    const data = await prisma.lead.findMany({ where: { organizationId: orgId }, take: 1000 });
    rows = [["ID", "Full Name", "Phone", "Company", "Status", "Score"], ...data.map((r) => [r.id, r.fullName, r.phone, r.company || "", r.status, String(r.score)])];
  } else if (entity === "employees") {
    const data = await prisma.employee.findMany({ where: { organizationId: orgId }, take: 1000 });
    rows = [["Code", "First Name", "Last Name", "Email", "Status"], ...data.map((r) => [r.employeeId || "", r.firstName || "", r.lastName || "", r.workEmail || "", r.employmentStatus || ""])];
  } else if (entity === "invoices") {
    const data = await prisma.arInvoice.findMany({ where: { organizationId: orgId }, take: 1000 });
    rows = [["Invoice #", "Customer", "Status", "Total ($)", "Due ($)"], ...data.map((r) => [r.invoiceNumber, r.customerName, r.status, (r.totalCents / 100).toFixed(2), (r.amountDueCents / 100).toFixed(2)])];
  } else {
    return NextResponse.json({ error: "INVALID_ENTITY", message: "Supported: customers, leads, employees, invoices" }, { status: 400 });
  }

  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${entity}-export.csv"`,
    },
  });
}
