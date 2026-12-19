"use client";
// app/(dashboard)/integrations/page.tsx
// Enterprise API Keys, Outbound Webhooks, Custom Roles & CSV Data Exports

import { useState, useEffect } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Key, Webhook, Shield, Download, Trash2, Plus, Copy } from "lucide-react";

export default function IntegrationsPage() {
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("");
  const [roleName, setRoleName] = useState("");

  const loadAll = async () => {
    const [kRes, wRes, rRes] = await Promise.all([
      fetch("/api/enterprise/api-keys"),
      fetch("/api/enterprise/webhooks"),
      fetch("/api/enterprise/roles"),
    ]);
    if (kRes.ok) setApiKeys((await kRes.json()).apiKeys || []);
    if (wRes.ok) setEndpoints((await wRes.json()).endpoints || []);
    if (rRes.ok) setRoles((await rRes.json()).roles || []);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const createApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/enterprise/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newKeyName }),
    });
    if (res.ok) {
      const data = await res.json();
      setRevealedKey(data.rawKey);
      setNewKeyName("");
      void loadAll();
    }
  };

  const deleteApiKey = async (id: string) => {
    await fetch(`/api/enterprise/api-keys?id=${id}`, { method: "DELETE" });
    void loadAll();
  };

  const createWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/enterprise/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: whName, url: whUrl }),
    });
    if (res.ok) {
      setWhName(""); setWhUrl("");
      void loadAll();
    }
  };

  const deleteWebhook = async (id: string) => {
    await fetch(`/api/enterprise/webhooks?id=${id}`, { method: "DELETE" });
    void loadAll();
  };

  const createRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/enterprise/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: roleName }),
    });
    if (res.ok) {
      setRoleName("");
      void loadAll();
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Integrations, Security & Exports" description="Manage API keys, webhooks, custom RBAC roles, and CSV exports" />

      <div className="space-y-6 p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* API Keys */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Key className="h-4 w-4 text-primary" /> Organization API Keys</CardTitle>
              <CardDescription className="text-xs">SHA-256 hashed keys scoped to your organization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createApiKey} className="flex gap-2">
                <Input value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} placeholder="Key name (e.g. ERP Sync)" required />
                <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Generate</Button>
              </form>
              {revealedKey && (
                <div className="rounded border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-emerald-400">Copy your new API key now (shown once):</p>
                  <code className="block break-all font-mono">{revealedKey}</code>
                </div>
              )}
              <div className="space-y-2 text-xs">
                {apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between rounded border border-border/40 p-2.5">
                    <div>
                      <p className="font-medium">{k.name}</p>
                      <p className="font-mono text-muted-foreground">{k.keyPrefix}••••••••</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => deleteApiKey(k.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Webhooks */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Webhook className="h-4 w-4 text-primary" /> Outbound Webhooks</CardTitle>
              <CardDescription className="text-xs">Receive signed event notifications in external systems</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createWebhook} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input value={whName} onChange={(e) => setWhName(e.target.value)} placeholder="Webhook name" required />
                <Input value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://example.com/hook" required />
                <Button type="submit" size="sm" className="sm:col-span-2 w-fit"><Plus className="h-4 w-4 mr-1" /> Add Endpoint</Button>
              </form>
              <div className="space-y-2 text-xs">
                {endpoints.map((ep) => (
                  <div key={ep.id} className="flex items-center justify-between rounded border border-border/40 p-2.5">
                    <div className="min-w-0">
                      <p className="font-medium">{ep.name}</p>
                      <p className="truncate text-muted-foreground">{ep.url}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => deleteWebhook(ep.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Custom Roles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Shield className="h-4 w-4 text-primary" /> Organization Roles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createRole} className="flex gap-2">
                <Input value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="Custom role (e.g. auditor)" required />
                <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Add Role</Button>
              </form>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => (
                  <Badge key={r.id} variant="outline">{r.name} {r.isSystem ? "(System)" : ""}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* CSV Data Export */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Download className="h-4 w-4 text-primary" /> Tenant-Scoped CSV Exports</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {["customers", "leads", "employees", "invoices"].map((entity) => (
                <Button key={entity} variant="outline" size="sm" asChild>
                  <a href={`/api/enterprise/export?entity=${entity}`} download>
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Export {entity}
                  </a>
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
