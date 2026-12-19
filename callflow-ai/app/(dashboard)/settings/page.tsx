"use client";
// app/(dashboard)/settings/page.tsx
// Company Organization Settings & Module Entitlements

import { useState, useEffect } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, CheckCircle2, AlertCircle, Layers, Save, ShieldCheck, RefreshCw } from "lucide-react";
import { useModuleAccess } from "@/context/ModuleContext";

export default function SettingsPage() {
  const { refreshModuleAccess } = useModuleAccess();
  const [org, setOrg] = useState<any>(null);
  const [modules, setModules] = useState<any[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [locale, setLocale] = useState("en-US");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgRes, modRes, meRes] = await Promise.all([
        fetch("/api/core/organization"),
        fetch("/api/core/modules"),
        fetch("/api/auth/me"),
      ]);
      if (orgRes.ok) {
        const d = await orgRes.json();
        setOrg(d.organization);
        setName(d.organization?.name || "");
        setTimezone(d.organization?.timezone || "UTC");
        setLocale(d.organization?.locale || "en-US");
      }
      if (modRes.ok) {
        const m = await modRes.json();
        setModules(m.modules || []);
      }
      if (meRes.ok) {
        const me = await meRes.json();
        setIsSuperAdmin(Boolean(me.isSuperAdmin));
      }
    } catch (e: any) {
      setError(e.message || "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/core/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, timezone, locale }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Failed to update organization");
      }
      setNotice("Organization profile updated.");
      void loadData();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleModule = async (moduleId: string, enabled: boolean) => {
    setTogglingId(moduleId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/core/modules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, enabled }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Cannot update module status");
      }
      await refreshModuleAccess();
      await loadData();
      setNotice(`Module ${enabled ? "enabled" : "disabled"} successfully.`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="flex flex-col">
      <Header
        title="Organization Settings"
        description="Manage your company profile, timezone, and subscribed modules"
      />

      <div className="space-y-6 p-6 max-w-5xl">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
          </div>
        )}

        {/* Company Profile */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-4 w-4 text-primary" /> Company Profile
              </CardTitle>
              <CardDescription className="text-xs">
                Workspace slug: <code className="font-mono">{org?.slug || "—"}</code> • Status:{" "}
                <Badge variant="outline" className="ml-1 capitalize">{org?.status || "active"}</Badge>
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOrg} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-1.5">
                <Label htmlFor="orgName">Company Name</Label>
                <Input id="orgName" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgTz">Timezone</Label>
                <Input id="orgTz" value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="UTC" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgLocale">Locale</Label>
                <Input id="orgLocale" value={locale} onChange={(e) => setLocale(e.target.value)} placeholder="en-US" />
              </div>
              <Button type="submit" size="sm" disabled={saving} className="w-fit">
                <Save className="h-3.5 w-3.5 mr-1.5" /> {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Subscribed Modules */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" /> Module Entitlements
            </CardTitle>
            <CardDescription className="text-xs">
              Enable or disable modules included in your organization&apos;s subscription plan.{" "}
              <Link href="/billing" className="text-primary hover:underline">Upgrade plan in Billing →</Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {modules.map((mod) => (
              <div key={mod.id} className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                <div>
                  <p className="text-sm font-semibold capitalize">{mod.name || mod.key}</p>
                  <p className="text-xs text-muted-foreground">
                    {mod.isCore ? "Core Module" : mod.isEntitled ? "Included in Plan" : "Upgrade Required"}
                  </p>
                </div>
                {mod.isCore ? (
                  <Badge variant="secondary">Always On</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant={mod.isEnabled ? "default" : "outline"}
                    disabled={togglingId === mod.id || (!mod.isEntitled && !mod.isEnabled)}
                    onClick={() => handleToggleModule(mod.id, !mod.isEnabled)}
                  >
                    {mod.isEnabled ? "Enabled" : "Enable"}
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Super Admin System Link */}
        {isSuperAdmin && (
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" /> Platform Super Admin Controls
              </CardTitle>
              <CardDescription className="text-xs">
                Manage global voice providers, organizations, incoming payments, and payouts.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button size="sm" asChild><Link href="/admin/platform">Open Platform Admin & Payouts</Link></Button>
              <Button size="sm" variant="outline" asChild><Link href="/admin/voice">Open Voice Provider Admin</Link></Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
