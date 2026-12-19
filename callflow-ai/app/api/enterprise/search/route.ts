// app/api/enterprise/search/route.ts
// Global tenant-scoped search across CRM, HCM, Documents, and Finance

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin(req);
  if (!admin) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const tenant = await resolveTenantContext(admin.id);
  if (!tenant.organizationId) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ results: [] });

  const orgId = tenant.organizationId;
  const [customers, leads, deals, employees, documents, invoices] = await Promise.all([
    prisma.customer.findMany({
      where: { organizationId: orgId, OR: [{ fullName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] },
      take: 5,
      select: { id: true, fullName: true, phone: true },
    }),
    prisma.lead.findMany({
      where: { organizationId: orgId, OR: [{ fullName: { contains: q, mode: "insensitive" } }, { company: { contains: q, mode: "insensitive" } }] },
      take: 5,
      select: { id: true, fullName: true, status: true },
    }),
    prisma.deal.findMany({
      where: { organizationId: orgId, name: { contains: q, mode: "insensitive" } },
      take: 5,
      select: { id: true, name: true, value: true },
    }),
    prisma.employee.findMany({
      where: { organizationId: orgId, OR: [{ firstName: { contains: q, mode: "insensitive" } }, { lastName: { contains: q, mode: "insensitive" } }, { employeeId: { contains: q, mode: "insensitive" } }] },
      take: 5,
      select: { id: true, firstName: true, lastName: true, employeeId: true },
    }),
    prisma.document.findMany({
      where: { organizationId: orgId, title: { contains: q, mode: "insensitive" } },
      take: 5,
      select: { id: true, title: true, status: true },
    }),
    prisma.arInvoice.findMany({
      where: { organizationId: orgId, OR: [{ invoiceNumber: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }] },
      take: 5,
      select: { id: true, invoiceNumber: true, customerName: true },
    }),
  ]);

  const results = [
    ...customers.map((c) => ({ type: "Customer", id: c.id, title: c.fullName, subtitle: c.phone, href: "/customers" })),
    ...leads.map((l) => ({ type: "Lead", id: l.id, title: l.fullName, subtitle: l.status, href: "/leads" })),
    ...deals.map((d) => ({ type: "Deal", id: d.id, title: d.name, subtitle: `$${d.value}`, href: "/deals" })),
    ...employees.map((e) => ({ type: "Employee", id: e.id, title: `${e.firstName} ${e.lastName}`, subtitle: e.employeeId, href: "/hcm/employees" })),
    ...documents.map((d) => ({ type: "Document", id: d.id, title: d.title, subtitle: d.status, href: "/documents" })),
    ...invoices.map((i) => ({ type: "Invoice", id: i.id, title: i.invoiceNumber, subtitle: i.customerName, href: "/finance?tab=ar" })),
  ];

  return NextResponse.json({ results });
}
