// app/api/webhooks/stripe/route.ts
// Stripe webhook handler - verifies signatures and syncs subscription status

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/webhooks/stripe
 * Handle Stripe webhook events
 */
export async function POST(req: NextRequest) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!stripeSecretKey || !stripeWebhookSecret) {
      return NextResponse.json(
        { error: "Stripe not configured" },
        { status: 503 }
      );
    }

    // Dynamic import to avoid build-time issues with Stripe native modules
    const Stripe = (await import("stripe")).default;

    const stripeInstance = new Stripe(stripeSecretKey, {
      apiVersion: "2026-11-18.endive" as any,
    });

    const body = await req.text();
    const signature = req.headers.get("stripe-signature");

    if (!signature) {
      return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
    }

    let event: Stripe.Event;

    try {
      event = stripeInstance.webhooks.constructEvent(body, signature, stripeWebhookSecret);
    } catch (err: any) {
      console.error("Stripe webhook signature verification failed:", err.message);
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // Handle the event
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const organizationId = session.metadata?.organizationId;
        const planId = session.metadata?.planId;

        if (organizationId && planId) {
          const { syncSubscriptionFromStripe } = await import("@/lib/stripe");
          await syncSubscriptionFromStripe(session.subscription as string);

          logger.info("stripe_checkout_completed", {
            sessionId: session.id,
            organizationId,
            planId,
            customer: session.customer,
          });
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        const subscription = event.data.object as Stripe.Subscription;
        const { syncSubscriptionFromStripe } = await import("@/lib/stripe");
        await syncSubscriptionFromStripe(subscription.id);

        logger.info("stripe_subscription_updated", {
          subscriptionId: subscription.id,
          status: subscription.status,
          type: event.type,
        });
        break;
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        logger.info("stripe_payment_succeeded", {
          invoiceId: invoice.id,
          customer: invoice.customer,
          amount: invoice.amount_due,
        });
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        logger.warn("stripe_payment_failed", {
          invoiceId: invoice.id,
          customer: invoice.customer,
          amount: invoice.amount_due,
        });
        break;
      }

      default:
        // Ignore unhandled event types
        break;
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error: any) {
    console.error("Stripe webhook error:", error);
    if (isAppError(error)) {
      return NextResponse.json(serializeError(error, process.env.NODE_ENV === "production"), { status: getStatusCode(error) });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Webhook processing failed" }, { status: 500 });
  }
}
