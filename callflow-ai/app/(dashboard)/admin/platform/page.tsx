"use client";
// app/(dashboard)/admin/platform/page.tsx
// Platform Super Admin Dashboard — org management, subscription overview, plans, modules, audit logs

import * as React from "react";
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
import {
  Building2,
  Users,
  CreditCard,
  Shield,
  List,
  Activity,
  Clock,
  Wallet,
  CheckCircle2,
  DollarSign,
} from "lucide-react";
import Link from "next/link";

interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
  memberCount: number;
  customerCount: number;
  subscription?: {
    id: string;
    status: string;
    plan: { name: string; key: string };
  };
}

interface PlatformStats {
  totalOrganizations: number;
  totalUsers: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  canceledSubscriptions: number;
}

export default function PlatformAdminPage() {
  const [orgs, setOrgs] = useState<any[]>([]);
  const [allModules, setAllModules] = useState<any[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [billingSummary, setBillingSummary] = useState<any>(null);
  const [payoutAccounts, setPayoutAccounts] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);

  // New payout account form
  const [accProvider, setAccProvider] = useState("jazzcash");
  const [accTitle, setAccTitle] = useState("");
  const [accNumber, setAccNumber] = useState("");
  const [accBank, setAccBank] = useState("");
  // Withdraw form
  const [wdAccountId, setWdAccountId] = useState("");
  const [wdAmount, setWdAmount] = useState("");

  const loadBilling = async () => {
    try {
      const bRes = await fetch("/api/admin/billing");
      if (bRes.ok) {
        const b = await bRes.json();
        setBillingSummary(b.summary || null);
        setPayoutAccounts(b.payoutAccounts || []);
        setPaymentRequests(b.paymentRequests || []);
        setPayouts(b.payouts || []);
        if (b.payoutAccounts?.[0] && !wdAccountId) {
          setWdAccountId(b.payoutAccounts[0].id);
        }
      }
    } catch {}
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [oRes, sRes] = await Promise.all([
          fetch("/api/admin/platform/organizations"),
          fetch("/api/admin/platform/stats"),
        ]);
        if (oRes.ok) {
          const oJson = await oRes.json();
          setOrgs(oJson.organizations || []);
          setAllModules(oJson.modules || []);
        }
        if (sRes.ok) {
          const sJson = await sRes.json();
          setStats(sJson.stats || null);
        }
        await loadBilling();
      } catch (err: any) {
        // Super admin-only endpoints; if not super_admin, show error
        console.error("Platform admin load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Platform Admin" description="Super Admin Dashboard" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Platform Admin" description="Super administrator dashboard — manage organizations, subscriptions, and platform settings" />

      <div className="space-y-6 p-6">
        {/* Platform stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Organizations", value: stats.totalOrganizations, icon: Building2 },
              { label: "Users", value: stats.totalUsers, icon: Users },
              { label: "Subscriptions", value: stats.totalSubscriptions, icon: CreditCard },
              { label: "Active", value: stats.activeSubscriptions, icon: Shield },
            ].map((item) => (
              <Card key={item.label} className="border-border/60 p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                  {item.label}
                </p>
                <p className="text-2xl font-bold">{item.value}</p>
                <div className="mt-2">
                  {React.createElement(item.icon, { className: "h-4 w-4 text-primary" })}
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Organizations */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4" /> Organizations ({orgs.length})
            </CardTitle>
            <Link href="/settings">
              <Button size="sm" variant="outline">
                Create Organization
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {orgs.map((org) => {
                const sub = org.subscriptions?.[0];
                const enabledSet = new Set((sub?.items || []).map((it: any) => it.moduleId));
                return (
                  <div
                    key={org.id}
                    className="border border-border/50 rounded-lg p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-sm">{org.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {org.slug} · {org.status} · {org._count?.members ?? 0} members · Plan: {sub?.plan?.name || "None"}
                        </p>
                      </div>
                      <Badge
                        variant={
                          sub?.status === "active"
                            ? "default"
                            : sub?.status === "trialing"
                              ? "outline"
                              : "destructive"
                        }
                      >
                        {sub?.status || "no subscription"}
                      </Badge>
                    </div>
                    {sub && allModules.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40">
                        <span className="text-[11px] text-muted-foreground mr-1">Modules:</span>
                        {allModules.map((mod) => {
                          const isEnabled = mod.isCore || enabledSet.has(mod.id);
                          const key = `${org.id}:${mod.id}`;
                          return (
                            <Button
                              key={mod.id}
                              size="sm"
                              variant={isEnabled ? "default" : "outline"}
                              disabled={mod.isCore || togglingKey === key}
                              className="h-6 px-2 text-[11px]"
                              onClick={async () => {
                                setTogglingKey(key);
                                try {
                                  const res = await fetch("/api/core/modules", {
                                    method: "PUT",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      organizationId: org.id,
                                      moduleId: mod.id,
                                      enabled: !isEnabled,
                                    }),
                                  });
                                  if (res.ok) {
                                    const oRes = await fetch("/api/admin/platform/organizations");
                                    if (oRes.ok) {
                                      const oJson = await oRes.json();
                                      setOrgs(oJson.organizations || []);
                                    }
                                  }
                                } finally {
                                  setTogglingKey(null);
                                }
                              }}
                            >
                              {mod.key.toUpperCase()} {isEnabled ? "✓" : ""}
                            </Button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {orgs.length === 0 && (
                <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                  No organizations found
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick links */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <List className="h-4 w-4" /> Platform Management
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link href="/billing">
              <Button variant="default" className="justify-between w-full gap-2">
                <span>Billing & Subscriptions</span>
                <CreditCard className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/settings">
              <Button variant="default" className="justify-between w-full gap-2">
                <span>Platform Settings</span>
                <Shield className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/roles">
              <Button variant="default" className="justify-between w-full gap-2">
                <span>Roles & Permissions</span>
                <Users className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/modules-admin">
              <Button variant="default" className="justify-between w-full gap-2">
                <span>Module Management</span>
                <Activity className="h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Platform Revenue, Receiving Accounts & Payout Withdrawals */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" /> Platform Revenue, Approvals & Payouts (JazzCash / Easypaisa / Bank)
            </CardTitle>
            <CardDescription>
              Add receiving accounts, approve company subscription payments, and withdraw platform earnings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {billingSummary && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border p-3"><p className="text-muted-foreground">Total Revenue</p><p className="text-lg font-bold">${(billingSummary.totalRevenueCents / 100).toFixed(2)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-muted-foreground">Total Withdrawn</p><p className="text-lg font-bold">${(billingSummary.totalWithdrawnCents / 100).toFixed(2)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-muted-foreground">Available Balance</p><p className="text-lg font-bold text-emerald-500">${(billingSummary.availableBalanceCents / 100).toFixed(2)}</p></div>
                <div className="rounded-lg border p-3"><p className="text-muted-foreground">Pending Approvals</p><p className="text-lg font-bold">{billingSummary.pendingCount}</p></div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Add Receiving / Payout Account */}
              <div className="space-y-3">
                <p className="text-sm font-semibold">Add Receiving / Payout Account</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await fetch("/api/admin/billing", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "payout_account",
                        provider: accProvider,
                        accountTitle: accTitle,
                        accountNumber: accNumber,
                        bankName: accBank,
                      }),
                    });
                    if (res.ok) {
                      setAccTitle(""); setAccNumber(""); setAccBank("");
                      await loadBilling();
                    }
                  }}
                  className="grid grid-cols-2 gap-2"
                >
                  <Select value={accProvider} onValueChange={setAccProvider}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="jazzcash">JazzCash</SelectItem>
                      <SelectItem value="easypaisa">Easypaisa</SelectItem>
                      <SelectItem value="bank_transfer">Bank Account</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input value={accTitle} onChange={(e) => setAccTitle(e.target.value)} placeholder="Account Title" required />
                  <Input value={accNumber} onChange={(e) => setAccNumber(e.target.value)} placeholder="Phone / Account #" required />
                  <Input value={accBank} onChange={(e) => setAccBank(e.target.value)} placeholder="Bank Name (optional)" />
                  <Button type="submit" size="sm" className="col-span-2 w-fit">Save Account</Button>
                </form>
                <div className="space-y-1 text-xs">
                  {payoutAccounts.map((pa) => (
                    <div key={pa.id} className="flex justify-between rounded border border-border/40 p-2">
                      <span><strong className="uppercase">{pa.provider}</strong> · {pa.accountTitle} ({pa.accountNumber})</span>
                      <Badge variant="outline">Active</Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Record Withdrawal / Payout */}
              <div className="space-y-3">
                <p className="text-sm font-semibold">Withdraw Platform Funds</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await fetch("/api/admin/billing", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        kind: "withdraw",
                        payoutAccountId: wdAccountId,
                        amountCents: Math.round(Number(wdAmount) * 100),
                      }),
                    });
                    if (res.ok) {
                      setWdAmount("");
                      await loadBilling();
                    }
                  }}
                  className="flex gap-2"
                >
                  <Select value={wdAccountId} onValueChange={setWdAccountId}>
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Select payout account" /></SelectTrigger>
                    <SelectContent>
                      {payoutAccounts.map((pa) => (
                        <SelectItem key={pa.id} value={pa.id}>{pa.provider.toUpperCase()} — {pa.accountNumber}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input type="number" step="0.01" min="1" value={wdAmount} onChange={(e) => setWdAmount(e.target.value)} placeholder="Amount $" className="w-28" required />
                  <Button type="submit" size="sm"><DollarSign className="h-4 w-4 mr-1" /> Withdraw</Button>
                </form>
                <div className="space-y-1 text-xs max-h-36 overflow-y-auto">
                  {payouts.map((p) => (
                    <div key={p.id} className="flex justify-between rounded border border-border/40 p-2">
                      <span><strong className="uppercase">{p.provider}</strong> · {p.reference}</span>
                      <span className="font-mono font-semibold">${(p.amountCents / 100).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Incoming Company Payment Requests */}
            <div className="space-y-2 border-t border-border/40 pt-4">
              <p className="text-sm font-semibold">Company Subscription Payment Submissions ({paymentRequests.length})</p>
              <div className="space-y-2 text-xs">
                {paymentRequests.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/40 p-2.5">
                    <div>
                      <p className="font-medium"><span className="uppercase">{r.paymentMethod}</span> · TID: <code>{r.transactionRef}</code> · ${(r.amountCents / 100).toFixed(2)}</p>
                      <p className="text-muted-foreground">Org: {r.organizationId} {r.senderPhone ? `· From: ${r.senderPhone}` : ""}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>{r.status}</Badge>
                      {r.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            onClick={async () => {
                              await fetch("/api/admin/billing", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ requestId: r.id, action: "approve" }),
                              });
                              await loadBilling();
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve & Activate
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={async () => {
                              await fetch("/api/admin/billing", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ requestId: r.id, action: "reject" }),
                              });
                              await loadBilling();
                            }}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Audit logs */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" /> Audit Logs
            </CardTitle>
            <Link href="/admin/platform/audit-logs">
              <Button size="sm" variant="outline">View All</Button>
            </Link>
          </CardHeader>
          <CardContent className="p-4 text-center text-muted-foreground">
            <p>View platform-level configuration audit logs and voice provider activity.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
