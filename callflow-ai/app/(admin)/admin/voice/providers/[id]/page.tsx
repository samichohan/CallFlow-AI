// app/(admin)/admin/voice/providers/[id]/page.tsx
// Provider Configuration Detail Page

"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  Save, TestTube2, Play, Eye, EyeOff, 
  Copy, CheckCircle2, AlertCircle, Loader2,
  Wifi, Cpu, Database, Key, Settings,
  ChevronDown, ChevronUp, Trash2, Plus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

interface Provider {
  id: string;
  name: string;
  type: "vapi" | "livekit" | "retell";
  status: string;
  isActive: boolean;
  credentials: any;
  capabilities: any;
  aiModels: any;
  assistantConfig: any;
  webhooks: any;
  lastTestedAt?: string;
  lastError?: string;
  testResults?: any;
  createdAt: string;
  updatedAt: string;
}

export default function ProviderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const providerId = params.id as string;
  
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [activating, setActivating] = useState(false);
  const [showCredentials, setShowCredentials] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState("credentials");
  
  useEffect(() => {
    fetchProvider();
  }, [providerId]);
  
  const fetchProvider = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/voice/providers/${providerId}`);
      const data = await res.json();
      if (res.ok) {
        setProvider(data.provider);
      } else {
        toast.error("Provider not found");
        router.push("/admin/voice/providers");
      }
    } catch (err) {
      toast.error("Failed to load provider");
      router.push("/admin/voice/providers");
    } finally {
      setLoading(false);
    }
  };
  
  const handleSave = async (section: string, data: any) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/voice/providers/${providerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [section]: data }),
      });
      if (res.ok) {
        toast.success(`${section} saved`);
        fetchProvider();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to save");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };
  
  const handleTest = async () => {
    if (!provider) return;
    setTesting(true);
    try {
      const res = await fetch(`/api/admin/voice/providers/${providerId}/test`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Test passed");
      } else {
        toast.error(data.message || "Test failed");
      }
      fetchProvider();
    } catch (err) {
      toast.error("Test failed");
    } finally {
      setTesting(false);
    }
  };
  
  const handleActivate = async () => {
    if (!provider) return;
    setActivating(true);
    try {
      const res = await fetch("/api/admin/voice/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        fetchProvider();
      } else {
        toast.error(data.message || "Activation failed");
      }
    } catch (err) {
      toast.error("Activation failed");
    } finally {
      setActivating(false);
    }
  };
  
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };
  
  const maskValue = (value: string) => {
    if (!value) return "";
    if (value.startsWith("enc:") || value === "••••••••") return "••••••••";
    if (value.length > 8) return value.slice(0, 4) + "••••" + value.slice(-4);
    return "••••••••";
  };
  
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!provider) return null;
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{provider.name}</h1>
            <Badge variant="outline" className="capitalize">{provider.type}</Badge>
            {provider.isActive && (
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                Active
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-1">Configure provider settings and credentials</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleTest} disabled={testing || provider.status === "testing"}>
            {testing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <TestTube2 className="h-4 w-4 mr-2" />}
            {testing ? "Testing..." : "Test Connection"}
          </Button>
          {!provider.isActive && (
            <Button onClick={handleActivate} disabled={activating || provider.status === "error"}>
              {activating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              {activating ? "Activating..." : "Activate Provider"}
            </Button>
          )}
        </div>
      </div>
      
      {/* Status Banner */}
      <Card className={provider.isActive ? "border-emerald-500/30 bg-emerald-500/5" : provider.status === "error" ? "border-destructive/30 bg-destructive/5" : ""}>
        <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              provider.isActive ? "bg-emerald-500" : provider.status === "error" ? "bg-destructive" : "bg-primary/10"
            }`}>
              {provider.isActive ? <CheckCircle2 className="h-5 w-5 text-white" /> : provider.status === "error" ? <AlertCircle className="h-5 w-5 text-white" /> : <Wifi className="h-5 w-5 text-primary" />}
            </div>
            <div>
              <p className="font-medium">{provider.isActive ? "Provider Active" : provider.status === "error" ? "Configuration Error" : "Provider Inactive"}</p>
              <p className="text-sm text-muted-foreground">
                Status: {provider.status} • {provider.lastTestedAt ? `Last tested: ${new Date(provider.lastTestedAt).toLocaleString()}` : "Never tested"}
              </p>
            </div>
          </div>
          {provider.lastError && (
            <div className="text-sm text-destructive flex items-center gap-1">
              <AlertCircle className="h-4 w-4" />
              {provider.lastError}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="credentials"><Key className="h-4 w-4 mr-2" />Credentials</TabsTrigger>
          <TabsTrigger value="models"><Cpu className="h-4 w-4 mr-2" />AI Models</TabsTrigger>
          <TabsTrigger value="assistant"><Database className="h-4 w-4 mr-2" />Assistant</TabsTrigger>
          <TabsTrigger value="webhooks"><Settings className="h-4 w-4 mr-2" />Webhooks</TabsTrigger>
          <TabsTrigger value="capabilities"><Wifi className="h-4 w-4 mr-2" />Capabilities</TabsTrigger>
        </TabsList>
        
        <TabsContent value="credentials" className="space-y-6">
          <CredentialSection 
            provider={provider} 
            onSave={(data) => handleSave("credentials", data)}
            showCredentials={showCredentials}
            setShowCredentials={setShowCredentials}
            maskValue={maskValue}
            copyToClipboard={copyToClipboard}
            saving={saving}
          />
        </TabsContent>
        
        <TabsContent value="models" className="space-y-6">
          <ModelsSection provider={provider} onSave={(data) => handleSave("aiModels", data)} saving={saving} />
        </TabsContent>
        
        <TabsContent value="assistant" className="space-y-6">
          <AssistantSection provider={provider} onSave={(data) => handleSave("assistantConfig", data)} saving={saving} />
        </TabsContent>
        
        <TabsContent value="webhooks" className="space-y-6">
          <WebhooksSection provider={provider} onSave={(data) => handleSave("webhooks", data)} saving={saving} />
        </TabsContent>
        
        <TabsContent value="capabilities" className="space-y-6">
          <CapabilitiesSection provider={provider} onSave={(data) => handleSave("capabilities", data)} saving={saving} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CredentialSection({ provider, onSave, showCredentials, setShowCredentials, maskValue, copyToClipboard, saving }: { provider: any; onSave: (data: any) => void; showCredentials: Record<string, boolean>; setShowCredentials: (v: Record<string, boolean>) => void; maskValue: (v: string) => string; copyToClipboard: (v: string) => void; saving: boolean }) {
  const credentialFields: Record<string, { label: string; type: string; placeholder: string; required: boolean }> = {
    vapiPrivateKey: { label: "Vapi Private API Key", type: "password", placeholder: "vapi_sk_...", required: true },
    vapiPublicKey: { label: "Vapi Public Key", type: "text", placeholder: "vapi_pk_...", required: false },
    vapiAssistantId: { label: "Vapi Assistant ID", type: "text", placeholder: "assistant_...", required: true },
    vapiPhoneNumberId: { label: "Vapi Phone Number ID", type: "text", placeholder: "phone_...", required: false },
    livekitUrl: { label: "LiveKit URL", type: "text", placeholder: "wss://your-project.livekit.cloud", required: true },
    livekitApiKey: { label: "LiveKit API Key", type: "text", placeholder: "API...", required: true },
    livekitApiSecret: { label: "LiveKit API Secret", type: "password", placeholder: "secret...", required: true },
    livekitAgentName: { label: "LiveKit Agent Name", type: "text", placeholder: "callflow-agent", required: false },
    webhookUrl: { label: "Webhook URL", type: "text", placeholder: "https://yourdomain.com/api/webhooks/vapi", required: false },
    groqApiKey: { label: "Groq API Key", type: "password", placeholder: "gsk_...", required: false },
  };
  
  const fields = provider.type === "vapi" 
    ? ["vapiPrivateKey", "vapiPublicKey", "vapiAssistantId", "vapiPhoneNumberId", "webhookUrl", "groqApiKey"]
    : ["livekitUrl", "livekitApiKey", "livekitApiSecret", "livekitAgentName", "webhookUrl", "groqApiKey"];
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">Credentials</CardTitle>
        <CardDescription className="text-xs">
          API keys and secrets for {provider.type.toUpperCase()}. Values are encrypted at rest.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {fields.map((field) => {
          const config = credentialFields[field];
          const value = provider.credentials[field] || "";
          const isHidden = !showCredentials[field] && config.type === "password";
          const displayValue = isHidden ? maskValue(value) : value;
          
          return (
            <div className="space-y-1.5" key={field}>
              <Label htmlFor={field}>{config.label}</Label>
              <div className="flex items-center gap-2">
                <Input
                  id={field}
                  type={isHidden ? "password" : config.type}
                  value={displayValue}
                  placeholder={config.placeholder}
                  onChange={(e) => {
                    const newVal = e.target.value;
                    // Update local state and trigger onSave
                    const updatedCredentials = { ...provider!.credentials, [field]: newVal };
                    onSave(updatedCredentials);
                  }}
                  className="flex-1 font-mono text-sm"
                />
                {config.type === "password" && (
                  <Button variant="outline" size="icon" onClick={() => setShowCredentials({ ...showCredentials, [field]: !isHidden })}>
                    {isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                )}
                {value && (
                  <Button variant="outline" size="icon" onClick={() => copyToClipboard(value)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
        
        <Button onClick={() => onSave(provider.credentials)} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? "Saving..." : "Save Credentials"}
        </Button>
      </CardContent>
    </Card>
  );
}

function ModelsSection({ provider, onSave, saving }: { provider: any; onSave: (data: any) => void; saving: boolean }) {
  const [models, setModels] = useState(provider.aiModels);
  
  const modelTypes = ["stt", "llm", "tts", "vad"] as const;
  
  return (
    <div className="space-y-4">
      {modelTypes.map((type) => (
        <Card key={type}>
          <CardHeader>
            <CardTitle className="text-base font-semibold capitalize">{type.toUpperCase()} Configuration</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Provider</Label>
              <Input
                value={models[type]?.provider || ""}
                onChange={(e) => setModels({ ...models, [type]: { ...models[type], provider: e.target.value } })}
                placeholder="e.g., deepgram, groq, 11labs, silero"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Model</Label>
              <Input
                value={models[type]?.model || ""}
                onChange={(e) => setModels({ ...models, [type]: { ...models[type], model: e.target.value } })}
                placeholder="e.g., nova-2, gpt-4o-mini, eleven_turbo_v2"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Language</Label>
              <Input
                value={models[type]?.language || ""}
                onChange={(e) => setModels({ ...models, [type]: { ...models[type], language: e.target.value } })}
                placeholder="en-US"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Voice ID</Label>
              <Input
                value={models[type]?.voiceId || ""}
                onChange={(e) => setModels({ ...models, [type]: { ...models[type], voiceId: e.target.value } })}
                placeholder="21m00Tcm4TlvDq8ikWAM"
              />
            </div>
            
            {models[type]?.provider === "groq" && (
              <div className="space-y-1.5 sm:col-span-4">
                <Label>Parameters (JSON)</Label>
                <Textarea
                  value={JSON.stringify(models[type]?.parameters || {}, null, 2)}
                  onChange={(e) => {
                    try {
                      setModels({ ...models, [type]: { ...models[type], parameters: JSON.parse(e.target.value) } });
                    } catch {}
                  }}
                  rows={3}
                  className="font-mono text-sm"
                  placeholder='{"temperature": 0.7, "maxTokens": 1000}'
                />
              </div>
            )}
          </CardContent>
        </Card>
      ))}
      <Button onClick={() => onSave(models)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Model Configuration"}
      </Button>
    </div>
  );
}

function AssistantSection({ provider, onSave, saving }: { provider: any; onSave: (data: any) => void; saving: boolean }) {
  const [config, setConfig] = useState(provider.assistantConfig);
  
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Basic Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Assistant Name</Label>
            <Input
              id="name"
              value={config.name}
              onChange={(e) => setConfig({ ...config, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="firstMessage">First Message</Label>
            <Textarea
              id="firstMessage"
              value={config.firstMessage}
              onChange={(e) => setConfig({ ...config, firstMessage: e.target.value })}
              rows={2}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="language">Language</Label>
              <Input
                id="language"
                value={config.language}
                onChange={(e) => setConfig({ ...config, language: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voiceProvider">Voice Provider</Label>
              <Input
                id="voiceProvider"
                value={config.voice?.provider || ""}
                onChange={(e) => setConfig({ ...config, voice: { ...config.voice, provider: e.target.value } })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voiceId">Voice ID</Label>
              <Input
                id="voiceId"
                value={config.voice?.voiceId || ""}
                onChange={(e) => setConfig({ ...config, voice: { ...config.voice, voiceId: e.target.value } })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stability">Stability</Label>
              <Input
                id="stability"
                type="number"
                step="0.1"
                min="0"
                max="1"
                value={config.voice?.stability ?? 0.5}
                onChange={(e) => setConfig({ ...config, voice: { ...config.voice, stability: parseFloat(e.target.value) } })}
              />
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">System Prompt</CardTitle>
          <CardDescription className="text-xs">Instructions for the AI agent</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={config.systemPrompt}
            onChange={(e) => setConfig({ ...config, systemPrompt: e.target.value })}
            rows={20}
            className="font-mono text-sm"
            placeholder="System prompt..."
          />
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Call Settings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="maxDuration">Max Duration (seconds)</Label>
            <Input
              id="maxDuration"
              type="number"
              value={config.callSettings?.maxDurationSeconds || 600}
              onChange={(e) => setConfig({ ...config, callSettings: { ...config.callSettings, maxDurationSeconds: parseInt(e.target.value) } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="silenceTimeout">Silence Timeout (seconds)</Label>
            <Input
              id="silenceTimeout"
              type="number"
              value={config.callSettings?.silenceTimeoutSeconds || 30}
              onChange={(e) => setConfig({ ...config, callSettings: { ...config.callSettings, silenceTimeoutSeconds: parseInt(e.target.value) } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Recording Enabled</Label>
            <Select
              value={String(config.callSettings?.recordingEnabled ?? true)}
              onValueChange={(v) => setConfig({ ...config, callSettings: { ...config.callSettings, recordingEnabled: v === "true" } })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Yes</SelectItem>
                <SelectItem value="false">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Transcription Enabled</Label>
            <Select
              value={String(config.callSettings?.transcriptionEnabled ?? true)}
              onValueChange={(v) => setConfig({ ...config, callSettings: { ...config.callSettings, transcriptionEnabled: v === "true" } })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="true">Yes</SelectItem>
                <SelectItem value="false">No</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">CRM Tools ({config.tools?.length || 11})</CardTitle>
          <CardDescription className="text-xs">These tools are automatically configured from the shared business tool router</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {config.tools?.map((tool: any, index: number) => (
              <Badge key={index} variant="outline" className="h-auto py-2 px-3 text-left font-normal">
                <div className="font-medium">{tool.name}</div>
                <div className="text-xs text-muted-foreground">{tool.description?.slice(0, 60)}...</div>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
      
      <Button onClick={() => onSave(config)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Assistant Configuration"}
      </Button>
    </div>
  );
}

function WebhooksSection({ provider, onSave, saving }: { provider: any; onSave: (data: any) => void; saving: boolean }) {
  const [webhooks, setWebhooks] = useState(provider.webhooks);
  const [newWebhook, setNewWebhook] = useState<{ url: string; events: string[]; secret: string; isActive: boolean }>({ url: "", events: [], secret: "", isActive: true });
  
  const allEvents: string[] = [
    "tool-calls", "end-of-call-report", "status-update", "transcript",
    "call_started", "call_ended", "recording_ready"
  ];
  
  const addWebhook = () => {
    if (!newWebhook.url) return;
    setWebhooks([...webhooks, { ...newWebhook, id: `webhook-${Date.now()}` }]);
    setNewWebhook({ url: "", events: [], secret: "", isActive: true });
  };
  
  const removeWebhook = (id: string) => {
    setWebhooks(webhooks.filter((w: any) => w.id !== id));
  };
  
  const toggleEvent = (webhookId: string, event: string) => {
    setWebhooks(webhooks.map((w: any) => 
      w.id === webhookId 
        ? { ...w, events: w.events.includes(event) ? w.events.filter((e: string) => e !== event) : [...w.events, event] }
        : w
    ));
  };
  
  const toggleActive = (webhookId: string) => {
    setWebhooks(webhooks.map((w: any) => 
      w.id === webhookId ? { ...w, isActive: !w.isActive } : w
    ));
  };
  
  return (
    <div className="space-y-6">
      {webhooks.map((webhook: any, index: number) => (
        <Card key={webhook.id}>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-semibold">Webhook #{index + 1}</CardTitle>
            <Button variant="ghost" size="icon" onClick={() => removeWebhook(webhook.id)}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={`webhook-url-${index}`}>Webhook URL</Label>
              <Input
                id={`webhook-url-${index}`}
                value={webhook.url}
                onChange={(e) => setWebhooks(webhooks.map((w: any, i: number) => i === index ? { ...w, url: e.target.value } : w))}
                placeholder="https://yourdomain.com/api/webhooks/vapi"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Secret (for signature verification)</Label>
              <Input
                value={webhook.secret || ""}
                onChange={(e) => setWebhooks(webhooks.map((w: any, i: number) => i === index ? { ...w, secret: e.target.value } : w))}
                placeholder="Optional secret for signature verification"
                type="password"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Events</Label>
              <div className="flex flex-wrap gap-2">
                {allEvents.map((event) => (
                  <Button
                    key={event}
                    variant={webhook.events.includes(event) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleEvent(webhook.id, event)}
                  >
                    {event}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id={`webhook-active-${index}`}
                checked={webhook.isActive}
                onChange={(e) => setWebhooks(webhooks.map((w: any, i: number) => i === index ? { ...w, isActive: e.target.checked } : w))}
                className="h-4 w-4"
              />
              <Label htmlFor={`webhook-active-${index}`} className="text-sm cursor-pointer">Active</Label>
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
                {allEvents.map((event) => (
                  <Button
                    key={event}
                    variant={newWebhook.events.includes(event) ? "default" : "outline"}
                    size="sm"
                    onClick={() => setNewWebhook({ ...newWebhook, events: newWebhook.events.includes(event) ? newWebhook.events.filter((e: string) => e !== event) : [...newWebhook.events, event] })}
                  >
                    {event}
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
      
      <Button onClick={() => onSave(webhooks)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Webhooks"}
      </Button>
    </div>
  );
}

function CapabilitiesSection({ provider, onSave, saving }: { provider: any; onSave: (data: any) => void; saving: boolean }) {
  const [capabilities, setCapabilities] = useState(provider.capabilities);
  
  const capabilityGroups = {
    "Call Features": ["inboundCalls", "outboundCalls", "browserCalls", "phoneCalls", "sipTrunking"],
    "AI Capabilities": ["stt", "llm", "tts", "vad", "turnDetection", "interruptionHandling"],
    "Features": ["transcriptions", "recordings", "summaries", "analytics", "handoff", "multiLanguage"],
    "Integration": ["webhooks", "crmTools", "customTools", "functions"],
  };
  
  return (
    <div className="space-y-6">
      {Object.entries(capabilityGroups).map(([group, caps]) => (
        <Card key={group}>
          <CardHeader>
            <CardTitle className="text-base font-semibold">{group}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {caps.map((cap) => (
              <div key={cap} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={cap}
                  checked={capabilities[cap]}
                  onChange={(e) => setCapabilities({ ...capabilities, [cap]: e.target.checked })}
                  className="h-4 w-4"
                />
                <Label htmlFor={cap} className="text-sm cursor-pointer capitalize">
                  {cap.replace(/([A-Z])/g, " $1")}
                </Label>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
      <Button onClick={() => onSave(capabilities)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Capabilities"}
      </Button>
    </div>
  );
}
