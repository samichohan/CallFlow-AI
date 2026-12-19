"use client";
// app/(dashboard)/billing/page.tsx
// Billing & Subscription — plan, status, actions

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreditCard, Clock, RefreshCw, DollarSign, Wallet, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface Plan {
  id: string;
  name: string;
  key: string;
  description: string | null;
  monthlyPriceCents: number;
  yearlyPriceCents: number;
}

interface Subscription {
  id: string;
  status: string;
  trialEnd: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  endedAt: string | null;
  plan: Plan;
}

export default function BillingPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [payoutAccounts, setPayoutAccounts] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [payPlanId, setPayPlanId] = useState("");
  const [payMethod, setPayMethod] = useState("jazzcash");
  const [payTid, setPayTid] = useState("");
  const [payPhone, setPayPhone] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);

  const loadManualBilling = async () => {
    try {
      const res = await fetch("/api/billing/manual-payment");
      if (res.ok) {
        const d = await res.json();
        setPayoutAccounts(d.payoutAccounts || []);
        setPaymentRequests(d.requests || []);
      }
    } catch {}
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [subRes, plansRes] = await Promise.all([
          fetch("/api/core/subscriptions"),
          fetch("/api/core/plans"),
        ]);
        if (subRes.ok) {
          const subJson = await subRes.json();
          setSubscription(subJson.subscription || null);
        }
        if (plansRes.ok) {
          const plansJson = await plansRes.json();
          const list = plansJson.plans || [];
          setPlans(list);
          if (list[0]) setPayPlanId(list[0].id);
        }
        await loadManualBilling();
      } catch (err: any) {
        toast.error(err.message || "Failed to load billing data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAction = async (action: string) => {
    setActionLoading(action);
    try {
      const subId = subscription?.id;
      if (!subId) throw new Error("No subscription found");
      const res = await fetch(`/api/core/subscriptions/${subId}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || `Action ${action} failed`);
      }
      toast.success(`${action} succeeded`);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || `Action ${action} failed`);
    } finally {
      setActionLoading(null);
    }
  };

  const handlePlanChange = async (planId: string) => {
    setActionLoading("plan-change");
    try {
      const subId = subscription?.id;
      if (!subId) throw new Error("No subscription found");
      const res = await fetch(`/api/core/subscriptions/${subId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Plan change failed");
      }
      toast.success("Plan changed successfully");
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Plan change failed");
    } finally {
      setActionLoading(null);
    }
  };

  const statusLabel = (s: string) =>
    s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ");

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Billing" description="Subscription and payment management" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  const sub = subscription;
  const isTrial = sub?.status === "trialing";

  return (
    <div className="flex flex-col">
      <Header title="Billing" description="Manage your subscription and payment method" />

      <div className="space-y-6 p-6">
        {/* Current subscription */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" /> Current Subscription
            </CardTitle>
            <CardDescription>View and manage your active plan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!sub ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No active subscription found.</p>
                <Button asChild>
                  <Link href="/settings">Go to Settings</Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                      Plan
                    </p>
                    <p className="text-lg font-medium">
                      {sub.plan.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      ${(sub.plan.monthlyPriceCents / 100).toFixed(2)}/month
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                      Status
                    </p>
                    <Badge
                      variant={
                        sub.status === "active"
                          ? "default"
                          : sub.status === "trialing"
                            ? "outline"
                            : "destructive"
                      }
                    >
                      {statusLabel(sub.status)}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                      Period starts
                    </p>
                    <p className="text-sm">
                      {sub.currentPeriodStart ? new Date(sub.currentPeriodStart).toLocaleDateString() : "—"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                      Period ends
                    </p>
                    <p className="text-sm">
                      {sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : "—"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                      Trial ends
                    </p>
                    <p className="text-sm">
                      {sub.trialEnd ? new Date(sub.trialEnd).toLocaleDateString() : "—"}
                    </p>
                  </div>
                </div>
                {isTrial && sub.trialEnd ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                    <p className="text-sm text-amber-800">
                      You are on a 14-day free trial ending{" "}
                      <span className="font-medium">
                        {new Date(sub.trialEnd).toLocaleDateString()}
                      </span>
                      . Upgrade to a paid plan before then.
                    </p>
                  </div>
                ) : null}
                {sub.cancelAtPeriodEnd ? (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                    <p className="text-sm text-destructive">
                      Subscription is set to cancel at the end of the period.
                    </p>
                  </div>
                ) : null}
                <div className="flex gap-3">
                  {sub.status === "paused" ? (
                    <Button
                      disabled={actionLoading === "resume"}
                      onClick={() => handleAction("resume")}
                    >
                      {actionLoading === "resume" ? "Resuming..." : "Resume Subscription"}
                    </Button>
                  ) : (
                    <>
                      <Button
                        disabled={actionLoading === "pause"}
                        onClick={() => handleAction("pause")}
                      >
                        {actionLoading === "pause" ? "Pausing..." : "Pause Subscription"}
                      </Button>
                      <Button
                        disabled={actionLoading === "cancel"}
                        onClick={() => handleAction("cancel")}
                        variant="destructive"
                      >
                        {actionLoading === "cancel" ? "Canceling..." : "Cancel Subscription"}
                      </Button>
                    </>
                  )}
                  {isTrial && (
                    <Button
                      disabled={actionLoading === "extend_trial"}
                      onClick={() => handleAction("extend_trial")}
                      variant="outline"
                    >
                      {actionLoading === "extend_trial" ? "Extending..." : "Extend Trial (+14 days)"}
                    </Button>
                  )}
                </div>
                <div className="mt-4 border-t border-border/40 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Change Plan
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    {plans.map((p) => (
                      <Button
                        key={p.id}
                        onClick={() => handlePlanChange(p.id)}
                        disabled={actionLoading === "plan-change" || sub?.plan.id === p.id}
                        variant={sub?.plan.id === p.id ? "default" : "outline"}
                        className="w-full justify-between gap-2"
                      >
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            ${(p.monthlyPriceCents / 100).toFixed(2)}/mo
                          </p>
                        </div>
                        <DollarSign className="h-4 w-4" />
                      </Button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Renew / Extend actions for past-due */}
        {sub && (sub.status === "past_due" || sub.status === "canceled") && (
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4" /> Subscription Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 rounded-lg bg-warning/10 border border-warning/20">
                <p className="text-sm">
                  Your subscription is {statusLabel(sub.status)}. Reactivate or renew to restore access.
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  disabled={actionLoading === "renew"}
                  onClick={() => handleAction("renew")}
                >
                  {actionLoading === "renew" ? "Renewing..." : "Reactivate Subscription"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Pay via JazzCash / Easypaisa / Bank Transfer */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4 text-primary" /> Pay via JazzCash, Easypaisa or Bank Transfer
            </CardTitle>
            <CardDescription className="text-xs">
              Send your subscription fee to any active platform account below and submit your Transaction ID (TID) for verification.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {payoutAccounts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {payoutAccounts.map((acc) => (
                  <div key={acc.id} className="rounded-lg border border-border/60 p-3 space-y-1">
                    <Badge variant="outline" className="uppercase">{acc.provider.replace("_", " ")}</Badge>
                    <p className="font-semibold text-sm">{acc.accountTitle}</p>
                    <p className="font-mono text-primary">{acc.accountNumber}</p>
                    {acc.bankName && <p className="text-muted-foreground">{acc.bankName}</p>}
                    {acc.iban && <p className="font-mono text-[11px] text-muted-foreground">{acc.iban}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No local receiving accounts configured yet by Platform Admin.
              </p>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSubmittingPay(true);
                try {
                  const res = await fetch("/api/billing/manual-payment", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      planId: payPlanId || subscription?.plan?.id,
                      paymentMethod: payMethod,
                      transactionRef: payTid,
                      senderPhone: payPhone,
                    }),
                  });
                  const d = await res.json();
                  if (!res.ok) throw new Error(d.message || "Failed to submit payment");
                  toast.success("Payment proof submitted! Pending admin verification.");
                  setPayTid("");
                  setPayPhone("");
                  await loadManualBilling();
                } catch (err: any) {
                  toast.error(err.message);
                } finally {
                  setSubmittingPay(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div className="space-y-1">
                <Label className="text-xs">Plan</Label>
                <Select value={payPlanId} onValueChange={setPayPlanId}>
                  <SelectTrigger><SelectValue placeholder="Select plan" /></SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} (${(p.monthlyPriceCents / 100).toFixed(2)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Method</Label>
                <Select value={payMethod} onValueChange={setPayMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="jazzcash">JazzCash</SelectItem>
                    <SelectItem value="easypaisa">Easypaisa</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Transaction ID (TID) *</Label>
                <Input value={payTid} onChange={(e) => setPayTid(e.target.value)} placeholder="e.g. TID-982341" required />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sender Phone / Account</Label>
                <Input value={payPhone} onChange={(e) => setPayPhone(e.target.value)} placeholder="03001234567" />
              </div>
              <Button type="submit" disabled={submittingPay} className="sm:col-span-4 w-fit">
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                {submittingPay ? "Submitting..." : "Submit Payment Proof"}
              </Button>
            </form>

            {paymentRequests.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border/40 text-xs">
                <p className="font-semibold">Recent Payment Submissions</p>
                {paymentRequests.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded border border-border/40 p-2">
                    <span>
                      <strong className="uppercase">{r.paymentMethod}</strong> · TID: <code>{r.transactionRef}</code> · ${(r.amountCents / 100).toFixed(2)}
                    </span>
                    <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
                      {r.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
