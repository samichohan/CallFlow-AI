// lib/stripe.ts
// Stripe integration for payment processing and subscription management
// Supports test mode - production mode disabled until explicitly configured

import Stripe from "stripe";

export const isStripeConfigured = () => {
  return Boolean(process.env.STRIPE_SECRET_KEY);
};

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!isStripeConfigured()) {
    return null;
  }
  if (!stripeInstance) {
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2026-11-18.endive" as any,
    });
  }
  return stripeInstance;
}

export interface StripeCheckoutSessionData {
  organizationId: string;
  planId: string;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
}

export async function createCheckoutSession(
  data: StripeCheckoutSessionData
): Promise<{ sessionId: string; url: string } | { success: false; error: string }> {
  const stripe = getStripe();
  if (!stripe) {
    return { success: false, error: "Stripe is not configured. Please set STRIPE_SECRET_KEY." };
  }

  try {
    const { prisma } = await import("@/lib/prisma");
    const plan = await prisma.plan.findUnique({
      where: { id: data.planId },
    });
    if (!plan) {
      return { success: false, error: "Plan not found" };
    }

    const org = await prisma.organization.findUnique({
      where: { id: data.organizationId },
      include: {
        members: {
          include: { user: true },
        },
        billingCustomer: true,
      },
    });
    if (!org) {
      return { success: false, error: "Organization not found" };
    }

    let stripeCustomerId = org.billingCustomer?.stripeCustomerId || "";

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: data.customerEmail || org.members?.[0]?.user.email || undefined,
        metadata: {
          organizationId: org.id,
          organizationName: org.name,
        },
      });
      stripeCustomerId = customer.id;

      await prisma.billingCustomer.create({
        data: {
          organizationId: org.id,
          stripeCustomerId,
          email: customer.email || "",
          name: org.name,
        },
      });
    }

    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: plan.name,
              description: plan.description || "",
            },
            unit_amount: plan.monthlyPriceCents,
            recurring: {
              interval: "month",
            },
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: data.successUrl,
      cancel_url: data.cancelUrl,
      metadata: {
        organizationId: org.id,
        planId: plan.id,
      },
    });

    return { sessionId: session.id as string, url: session.url as string };
  } catch (error: any) {
    console.error("Stripe checkout session error:", error);
    return { success: false, error: error.message || "Failed to create checkout session" };
  }
}

export async function createCustomerPortalSession(
  organizationId: string,
  returnUrl: string
): Promise<{ url: string } | { success: false; error: string }> {
  const stripe = getStripe();
  if (!stripe) {
    return { success: false, error: "Stripe is not configured" };
  }

  try {
    const { prisma } = await import("@/lib/prisma");
    const billingCustomer = await prisma.billingCustomer.findUnique({
      where: { organizationId },
    });
    if (!billingCustomer || !billingCustomer.stripeCustomerId) {
      return { success: false, error: "No Stripe customer found" };
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: billingCustomer.stripeCustomerId,
      return_url: returnUrl,
    });

    return { url: session.url };
  } catch (error: any) {
    console.error("Stripe portal session error:", error);
    return { success: false, error: error.message || "Failed to create portal session" };
  }
}

export async function syncSubscriptionFromStripe(
  stripeSubscriptionId: string
): Promise<{ success: boolean; error?: string }> {
  const stripe = getStripe();
  if (!stripe) {
    return { success: false, error: "Stripe is not configured" };
  }

  try {
    const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    const organizationId = sub.metadata.organizationId as string | undefined;

    if (!organizationId) {
      return { success: false, error: "No organization ID in subscription metadata" };
    }

    const { prisma } = await import("@/lib/prisma");
    let subscription = await prisma.subscription.findFirst({
      where: { organizationId },
      include: { plan: true },
    });

    const statusMap: Record<string, string> = {
      active: "active",
      trialing: "trialing",
      past_due: "past_due",
      canceled: "canceled",
      incomplete: "incomplete",
      incomplete_expired: "incomplete_expired",
      paused: "paused",
    };

    const subData = sub as any;
    const customerId = typeof subData.customer === "string" ? subData.customer : "";

    if (!subscription) {
      const plan = await prisma.plan.findFirst({
        where: { monthlyPriceCents: subData.items.data[0]?.price.unit_amount || 0 },
      });

      subscription = await prisma.subscription.create({
        data: {
          organizationId,
          planId: plan?.id || "",
          status: statusMap[subData.status] || "active",
          currentPeriodStart: new Date(subData.current_period_start * 1000),
          currentPeriodEnd: new Date(subData.current_period_end * 1000),
          trialEnd: subData.trial_end ? new Date(subData.trial_end * 1000) : null,
          canceledAt: subData.canceled_at ? new Date(subData.canceled_at * 1000) : null,
          cancelAtPeriodEnd: subData.cancel_at_period_end,
          endedAt: subData.ended_at ? new Date(subData.ended_at * 1000) : null,
          stripeCustomerId: customerId,
          stripeSubscriptionId: sub.id,
        },
      }) as any;
    } else {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          status: statusMap[subData.status] || subscription.status,
          currentPeriodStart: new Date(subData.current_period_start * 1000),
          currentPeriodEnd: new Date(subData.current_period_end * 1000),
          trialEnd: subData.trial_end ? new Date(subData.trial_end * 1000) : null,
          canceledAt: subData.canceled_at ? new Date(subData.canceled_at * 1000) : null,
          cancelAtPeriodEnd: subData.cancel_at_period_end,
          endedAt: subData.ended_at ? new Date(subData.ended_at * 1000) : null,
          stripeCustomerId: customerId,
          stripeSubscriptionId: sub.id,
        },
      }) as any;
    }

    return { success: true };
  } catch (error: any) {
    console.error("Stripe subscription sync error:", error);
    return { success: false, error: error.message || "Failed to sync subscription" };
  }
}
