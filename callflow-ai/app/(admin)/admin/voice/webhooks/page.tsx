// app/(admin)/admin/voice/webhooks/page.tsx
// Webhooks Configuration Page

"use client";

import { useState, useEffect } from "react";
import { Save, Globe, Shield, Trash2, Plus, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

interface ProviderWebhook {
  providerId: string;
  providerName: string;
  providerType: string;
  isActive: boolean;
  webhooks: {
    id: string;
    url: string;
    events: string[];
    secret?: string;
    isActive: boolean;
  }[];
}

export default function WebhooksPage() {
  const [providers, setProviders] = useState<ProviderWebhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  
  useEffect(() => {
    fetchWebhooks();
  }, []);
  
  const fetchWebhooks = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/voice/webhooks");
      const data = await res.json();
      if (res.ok) {
        setProviders(data.webhooks);
      }
    } catch (err) {
      toast.error("Failed to load webhooks");
    } finally {
      setLoading(false);
    }
  };
  
  const handleSave = async (providerId: string, webhooks: any[]) => {
    setSaving(providerId);
    try {
      const res = await fetch("/api/admin/voice/webhooks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, webhooks }),
      });
      if (res.ok) {
        toast.success("Webhooks saved");
        fetchWebhooks();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to save");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setSaving(null);
    }
  };
  
  const allEvents = [
    { value: "tool-calls", label: "Tool Calls", provider: "vapi" },
    { value: "end-of-call-report", label: "End of Call Report", provider: "vapi" },
    { value: "status-update", label: "Status Update", provider: "vapi" },
    { value: "transcript", label: "Transcript", provider: "both" },
    { value: "call_started", label: "Call Started", provider: "livekit" },
    { value: "call_ended", label: "Call Ended", provider: "livekit" },
    { value: "recording_ready", label: "Recording Ready", provider: "livekit" },
    { value: "egress_started", label: "Egress Started", provider: "livekit" },
    { value: "egress_ended", label: "Egress Ended", provider: "livekit" },
    { value: "ingress_started", label: "Ingress Started", provider: "livekit" },
    { value: "ingress_ended", label: "Ingress Ended", provider: "livekit" },
  ];
  
  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Webhook Configuration</h1>
        <p className="text-muted-foreground mt-1">
          Configure webhook endpoints for receiving real-time events from voice providers
        </p>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider first to configure webhooks</p>
            <a href="/admin/voice/providers"><Button>Add Provider</Button></a>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {providers.map((p) => (
            <Card key={p.providerId} className={p.isActive ? "border-primary/30 bg-primary/5" : ""}>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <Globe className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">{p.providerName}</CardTitle>
                    <p className="text-xs text-muted-foreground capitalize">{p.providerType}</p>
                  </div>
                </div>
                {p.isActive && (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                    Active
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                <WebhookList
                  providerId={p.providerId}
                  webhooks={p.webhooks}
                  availableEvents={allEvents.filter(e => e.provider === p.providerType || e.provider === "both")}
                  onSave={(webhooks) => handleSave(p.providerId, webhooks)}
                  saving={saving === p.providerId}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function WebhookList({ providerId, webhooks, availableEvents, onSave, saving }: { providerId: string; webhooks: any[]; availableEvents: any[]; onSave: (webhooks: any[]) => void; saving: boolean }) {
  const [localWebhooks, setLocalWebhooks] = useState(webhooks);
  const [newWebhook, setNewWebhook] = useState<{ url: string; events: string[]; secret: string; isActive: boolean }>({ url: "", events: [], secret: "", isActive: true });
  
  useEffect(() => {
    setLocalWebhooks(webhooks);
  }, [webhooks]);
  
  const addWebhook = () => {
    if (!newWebhook.url) return;
    setLocalWebhooks([
      ...localWebhooks,
      { ...newWebhook, id: `webhook-${Date.now()}` }
    ]);
    setNewWebhook({ url: "", events: [], secret: "", isActive: true });
  };
  
  const removeWebhook = (id: string) => {
    setLocalWebhooks(localWebhooks.filter((w: any) => w.id !== id));
  };
  
  const toggleEvent = (webhookId: string, event: string) => {
    setLocalWebhooks(localWebhooks.map((w: any) => 
      w.id === webhookId 
        ? { ...w, events: w.events.includes(event) ? w.events.filter((e: string) => e !== event) : [...w.events, event] }
        : w
    ));
  };
  
  const toggleActive = (webhookId: string) => {
    setLocalWebhooks(localWebhooks.map((w: any) => 
      w.id === webhookId ? { ...w, isActive: !w.isActive } : w
    ));
  };
  
  return (
    <div className="space-y-6">
      {localWebhooks.map((webhook: any, index: number) => (
        <Card key={webhook.id} className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold">Webhook #{index + 1}</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => toggleActive(webhook.id)}>
                {webhook.isActive ? <Check className="h-4 w-4 text-emerald-400" /> : <X className="h-4 w-4 text-muted-foreground" />}
              </Button>
              <Button variant="ghost" size="icon" onClick={() => removeWebhook(webhook.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={`webhook-url-${providerId}-${index}`}>Webhook URL</Label>
              <Input
                id={`webhook-url-${providerId}-${index}`}
                value={webhook.url}
                onChange={(e) => setLocalWebhooks(localWebhooks.map((w: any, i: number) => i === index ? { ...w, url: e.target.value } : w))}
                placeholder="https://yourdomain.com/api/webhooks/vapi"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Secret (for HMAC signature verification)</Label>
              <Input
                value={webhook.secret || ""}
                onChange={(e) => setLocalWebhooks(localWebhooks.map((w: any, i: number) => i === index ? { ...w, secret: e.target.value } : w))}
                placeholder="Optional secret for signature verification"
                type="password"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Events to Subscribe</Label>
              <div className="flex flex-wrap gap-2">
                {availableEvents.map((event: any) => (
                  <Button
                    key={event.value}
                    variant={webhook.events.includes(event.value) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleEvent(webhook.id, event.value)}
                  >
                    {event.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                id={`webhook-active-${providerId}-${index}`}
                checked={webhook.isActive}
                onChange={(e) => setLocalWebhooks(localWebhooks.map((w: any, i: number) => i === index ? { ...w, isActive: e.target.checked } : w))}
                className="h-4 w-4"
              />
              <Label htmlFor={`webhook-active-${providerId}-${index}`} className="cursor-pointer">Active</Label>
            </div>
          </CardContent>
        </Card>
      ))}
      
      <Card className="border-dashed">
        <CardContent className="py-6">
          <div className="space-y-4 max-w-2xl">
            <div className="space-y-1.5">
              <Label htmlFor="new-webhook-url">Webhook URL</Label>
              <Input
                id="new-webhook-url"
                value={newWebhook.url}
                onChange={(e) => setNewWebhook({ ...newWebhook, url: e.target.value })}
                placeholder="https://yourdomain.com/api/webhooks/vapi"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Secret</Label>
              <Input
                value={newWebhook.secret}
                onChange={(e) => setNewWebhook({ ...newWebhook, secret: e.target.value })}
                placeholder="Optional"
                type="password"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Events</Label>
              <div className="flex flex-wrap gap-2">
                {availableEvents.map((event: any) => (
                  <Button
                    key={event.value}
                    variant={newWebhook.events.includes(event.value) ? "default" : "outline"}
                    size="sm"
                    onClick={() => setNewWebhook({ ...newWebhook, events: newWebhook.events.includes(event.value) ? newWebhook.events.filter((e: string) => e !== event.value) : [...newWebhook.events, event.value] })}
                  >
                    {event.label}
                  </Button>
                ))}
              </div>
            </div>
            <Button onClick={addWebhook} disabled={!newWebhook.url}>
              <Plus className="h-4 w-4 mr-2" /> Add Webhook
            </Button>
          </div>
        </CardContent>
      </Card>
      
      <Button onClick={() => onSave(localWebhooks)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Webhooks"}
      </Button>
    </div>
  );
}
