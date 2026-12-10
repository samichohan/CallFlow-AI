// app/api/admin/platform/stats/route.ts
// Platform Super Admin - System statistics and health

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/platform/stats
 * Platform admin system statistics
 */
export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin();

    const [
      totalOrganizations,
      activeOrganizations,
      totalUsers,
      totalSubscriptions,
      activeSubscriptions,
      trialSubscriptions,
      totalCustomers,
      totalOrders,
      totalCalls,
      totalTickets,
      revenueThisMonth,
      planDistribution,
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.organization.count({ where: { status: "active" } }),
      prisma.user.count({ where: { isActive: true } }),
      prisma.subscription.count(),
      prisma.subscription.count({ where: { status: "active" } }),
      prisma.subscription.count({ where: { status: "trialing" } }),
      prisma.customer.count(),
      prisma.order.count(),
      prisma.call.count(),
      prisma.supportTicket.count(),
      // Revenue this month (simplified)
      prisma.payment.aggregate({
        where: {
          status: "succeeded",
          createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
        _sum: { amountCents: true },
      }),
      prisma.subscription.groupBy({
        by: ["planId"],
        _count: { planId: true },
      }),
    ]);

    // Get plan details for distribution
    const plans = await prisma.plan.findMany({ where: { isActive: true } });
    const planMap = new Map(plans.map(p => [p.id, p.name]));
    const planDist = planDistribution.map(p => ({
      plan: planMap.get(p.planId) || p.planId,
      count: p._count.planId,
    }));

    return NextResponse.json({
      stats: {
        organizations: { total: totalOrganizations, active: activeOrganizations },
        users: totalUsers,
        subscriptions: { total: totalSubscriptions, active: activeSubscriptions, trialing: trialSubscriptions },
        customers: totalCustomers,
        orders: totalOrders,
        calls: totalCalls,
        tickets: totalTickets,
        revenueThisMonthCents: revenueThisMonth._sum.amountCents || 0,
      },
      planDistribution: planDist,
    });
  } catch (error: any) {
    console.error("Platform admin stats error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}