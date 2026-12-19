"use client";
// app/(dashboard)/company/page.tsx
// Company Dashboard — organization details, usage, modules, subscription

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
import {
  Building2,
  Users,
  CreditCard,
  BarChart3,
  Shield,
  Clock,
  LayoutDashboard,
} from "lucide-react";
import Link from "next/link";

interface SubscriptionItem {
  moduleId: string;
  module: { key: string; name: string };
}

interface OrgDetail {
  id: string;
  name: string;
  slug: string;
  status: string;
  trialEndsAt: string | null;
  createdAt: string;
  timezone: string;
  locale: string;
  members: Array<{ id: string; user: { name: string | null; email: string }; role: { name: string } }>;
  _count: {
    customers: number;
    orders: number;
    tickets: number;
    calls: number;
    knowledgeBase: number;
  };
  subscriptions: Array<{
    id: string;
    status: string;
    trialEnd: string | null;
    currentPeriodEnd: string | null;
    plan: { id: string; name: string; key: string; monthlyPriceCents: number };
    items: SubscriptionItem[];
  }>;
}

interface CompanyDashboardData {
  organization: OrgDetail;
}

export default function CompanyPage() {
  const [data, setData] = useState<CompanyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const listRes = await fetch("/api/core/organizations");
        if (!listRes.ok) {
          if (listRes.status === 401) {
            setError("Not authenticated");
            return;
          }
          throw new Error("Failed to load organizations");
        }
        const listJson = await listRes.json();
        const orgs = listJson.organizations || listJson;
        const orgList = Array.isArray(orgs) ? orgs : [];
        if (orgList.length === 0) {
          setError("No organization found");
          return;
        }
        const orgId = orgList[0].id;

        const detailRes = await fetch(`/api/core/organizations/${orgId}`);
        if (!detailRes.ok) {
          throw new Error("Failed to load organization details");
        }
        const detailJson = await detailRes.json();
        const org = detailJson.organization || detailJson;
        if (!cancelled) setData({ organization: org as OrgDetail });
      } catch (err: any) {
        if (!cancelled) setError(err.message || "Failed to load company dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const org = data?.organization;
  const sub = org?.subscriptions?.[0];
  const isTrial = sub?.status === "trialing";
  const trialEnds = sub?.trialEnd || org?.trialEndsAt;

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Company Dashboard" description="Your organization overview" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (error || !org) {
    return (
      <div className="flex flex-col">
        <Header title="Company Dashboard" description="Your organization overview" />
        <div className="p-6 text-center">
          <p className="text-destructive">{error || "No organization data"}</p>
          <Button onClick={() => window.location.reload()} variant="outline">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Company Dashboard" description={`Overview for ${org.name}`} />

      <div className="space-y-6 p-6">
        {/* Organization header */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <Building2 className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-semibold">{org.name}</CardTitle>
                <Badge variant="outline">
                  {org.status.charAt(0).toUpperCase() + org.status.slice(1)}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Slug: {org.slug} · {org.timezone} · {org.locale.toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/settings">
                <Button variant="outline" size="sm">
                  Settings
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
            <div className="p-3 rounded-lg bg-muted/50">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                Created
              </p>
              <p className="text-sm font-medium">
                {new Date(org.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted/50">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                Members
              </p>
              <p className="text-sm font-medium">{org.members.length}</p>
            </div>
            {isTrial && trialEnds ? (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                <p className="text-xs text-amber-700 uppercase tracking-wider font-semibold">
                  Trial ends
                </p>
                <p className="text-sm font-medium text-amber-800">
                  {new Date(trialEnds).toLocaleDateString()}
                </p>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                  Subscription
                </p>
                <p className="text-sm font-medium">
                  {sub?.status ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1) : "—"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Usage stats */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" /> Usage & Activity
            </CardTitle>
            <CardDescription>Organization resource usage this billing period</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Customers",
                value: org._count.customers,
                icon: Users,
              },
              {
                label: "Orders",
                value: org._count.orders,
                icon: CreditCard,
              },
              {
                label: "Tickets",
                value: org._count.tickets,
                icon: Shield,
              },
              {
                label: "Calls",
                value: org._count.calls,
                icon: Clock,
              },
            ].map((item) => (
              <Card key={item.label} className="border-border/40 p-3 text-center">
                <div className="mb-2">
                  {React.createElement(item.icon, {
                    className: "h-4 w-4 text-primary mx-auto",
                  })}
                </div>
                <p className="text-2xl font-bold">{item.value}</p>
                <p className="text-xs text-muted-foreground">{item.label}</p>
              </Card>
            ))}
          </CardContent>
        </Card>

        {/* Subscription & Modules */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="border-border/60 col-span-1 lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> Subscription & Plan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Plan
                </p>
                <p className="text-lg font-medium">
                  {sub?.plan?.name ?? "—"} ({sub?.plan?.key ?? "—"})
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                </p>
                <Badge
                  variant={
                    sub?.status === "active"
                      ? "default"
                      : sub?.status === "trialing"
                        ? "outline"
                        : "destructive"
                  }
                >
                  {sub?.status ? sub.status.charAt(0).toUpperCase() + sub.status.slice(1) : "—"}
                </Badge>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Billing period ends
                </p>
                <p className="text-sm">
                  {sub?.currentPeriodEnd
                    ? new Date(sub.currentPeriodEnd).toLocaleDateString()
                    : "—"}
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Enabled modules
                </p>
                <div className="flex flex-wrap gap-2">
                  {sub?.items.map((item) => (
                    <Badge key={item.moduleId} variant="secondary">
                      {item.module.name}
                    </Badge>
                  ))}
                  {!sub?.items?.length && (
                    <span className="text-xs text-muted-foreground">None</span>
                  )}
                </div>
              </div>
              {isTrial && trialEnds && sub?.plan?.monthlyPriceCents > 0 ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
                  <p className="text-sm text-amber-800">
                    Trial ends{" "}
                    <span className="font-medium">
                      {new Date(trialEnds).toLocaleDateString()}
                    </span>
                    . Upgrade before then to avoid service interruption.
                  </p>
                  <Link href="/billing">
                    <Button size="sm" variant="default">
                      Manage Subscription
                    </Button>
                  </Link>
                </div>
              ) : (
                <Link href="/billing">
                  <Button size="sm" variant="outline">
                    Manage Subscription
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4" /> Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link href="/team">
                <Button variant="default" className="justify-between w-full gap-2">
                  <span>Team Management</span>
                  <Users className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/billing">
                <Button variant="outline" className="w-full gap-2">
                  <span>Billing & Subscription</span>
                  <CreditCard className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="outline" className="w-full gap-2">
                  <span>Organization Settings</span>
                  <LayoutDashboard className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
