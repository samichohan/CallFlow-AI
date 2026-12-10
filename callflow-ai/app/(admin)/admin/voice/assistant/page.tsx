// app/(admin)/admin/voice/assistant/page.tsx
// Assistant Configuration Page

"use client";

import { useState, useEffect } from "react";
import { Save, Bot, FileText, Settings, Copy, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

interface ProviderAssistant {
  providerId: string;
  providerName: string;
  providerType: string;
  isActive: boolean;
  assistantConfig: {
    name: string;
    systemPrompt: string;
    firstMessage: string;
    voice: { provider: string; voiceId: string; stability?: number; similarityBoost?: number };
    language: string;
    tools: any[];
    callSettings: {
      maxDurationSeconds: number;
      silenceTimeoutSeconds: number;
      recordingEnabled: boolean;
      transcriptionEnabled: boolean;
    };
  };
}

export default function AssistantPage() {
  const [providers, setProviders] = useState<ProviderAssistant[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  
  useEffect(() => {
    fetchAssistants();
  }, []);
  
  const fetchAssistants = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/voice/assistant");
      const data = await res.json();
      if (res.ok) {
        setProviders(data.assistants);
      }
    } catch (err) {
      toast.error("Failed to load assistants");
    } finally {
      setLoading(false);
    }
  };
  
  const handleSave = async (providerId: string, config: any, sync = false) => {
    setSaving(providerId);
    try {
      const res = await fetch("/api/admin/voice/assistant", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, assistantConfig: config, syncToProvider: sync }),
      });
      if (res.ok) {
        toast.success(sync ? "Assistant saved and synced to provider" : "Assistant saved");
        fetchAssistants();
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
  
  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Assistant Configuration</h1>
        <p className="text-muted-foreground mt-1">
          Configure the AI assistant personality, prompt, voice, and tools for each provider
        </p>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider first to configure the assistant</p>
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
                    <Bot className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">{p.providerName}</CardTitle>
                    <p className="text-xs text-muted-foreground capitalize">{p.providerType}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {p.isActive && (
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                      Active
                    </Badge>
                  )}
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleSave(p.providerId, p.assistantConfig, true)}
                    disabled={saving === p.providerId || syncing === p.providerId}
                  >
                    {syncing === p.providerId ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Settings className="h-3.5 w-3.5 mr-1.5" />}
                    {syncing === p.providerId ? "Syncing..." : "Sync to Provider"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <AssistantConfigForm
                  providerId={p.providerId}
                  config={p.assistantConfig}
                  onSave={(config) => handleSave(p.providerId, config)}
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

function AssistantConfigForm({ providerId, config, onSave, saving }: { providerId: string; config: any; onSave: (config: any) => void; saving: boolean }) {
  const [formConfig, setFormConfig] = useState(config);
  
  return (
    <div className="space-y-6">
      {/* Basic Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Basic Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Assistant Name</Label>
            <Input
              id="name"
              value={formConfig.name}
              onChange={(e) => setFormConfig({ ...formConfig, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="firstMessage">First Message</Label>
            <Textarea
              id="firstMessage"
              value={formConfig.firstMessage}
              onChange={(e) => setFormConfig({ ...formConfig, firstMessage: e.target.value })}
              rows={2}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="language">Language</Label>
              <Input
                id="language"
                value={formConfig.language}
                onChange={(e) => setFormConfig({ ...formConfig, language: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voiceProvider">Voice Provider</Label>
              <Input
                id="voiceProvider"
                value={formConfig.voice?.provider || ""}
                onChange={(e) => setFormConfig({ ...formConfig, voice: { ...formConfig.voice, provider: e.target.value } })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voiceId">Voice ID</Label>
              <Input
                id="voiceId"
                value={formConfig.voice?.voiceId || ""}
                onChange={(e) => setFormConfig({ ...formConfig, voice: { ...formConfig.voice, voiceId: e.target.value } })}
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
                value={formConfig.voice?.stability ?? 0.5}
                onChange={(e) => setFormConfig({ ...formConfig, voice: { ...formConfig.voice, stability: parseFloat(e.target.value) } })}
              />
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* System Prompt */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">System Prompt</CardTitle>
          <CardDescription className="text-xs">Instructions that define the AI agent's behavior and personality</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={formConfig.systemPrompt}
            onChange={(e) => setFormConfig({ ...formConfig, systemPrompt: e.target.value })}
            rows={20}
            className="font-mono text-sm"
            placeholder="System prompt..."
          />
        </CardContent>
      </Card>
      
      {/* Call Settings */}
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
              value={formConfig.callSettings?.maxDurationSeconds || 600}
              onChange={(e) => setFormConfig({ ...formConfig, callSettings: { ...formConfig.callSettings, maxDurationSeconds: parseInt(e.target.value) } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="silenceTimeout">Silence Timeout (seconds)</Label>
            <Input
              id="silenceTimeout"
              type="number"
              value={formConfig.callSettings?.silenceTimeoutSeconds || 30}
              onChange={(e) => setFormConfig({ ...formConfig, callSettings: { ...formConfig.callSettings, silenceTimeoutSeconds: parseInt(e.target.value) } })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Recording Enabled</Label>
            <Select
              value={String(formConfig.callSettings?.recordingEnabled ?? true)}
              onValueChange={(v) => setFormConfig({ ...formConfig, callSettings: { ...formConfig.callSettings, recordingEnabled: v === "true" } })}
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
              value={String(formConfig.callSettings?.transcriptionEnabled ?? true)}
              onValueChange={(v) => setFormConfig({ ...formConfig, callSettings: { ...formConfig.callSettings, transcriptionEnabled: v === "true" } })}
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
      
      {/* Tools */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">CRM Tools ({formConfig.tools?.length || 11})</CardTitle>
          <CardDescription className="text-xs">These tools are automatically configured from the shared business tool router</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {formConfig.tools?.map((tool: any, index: number) => (
              <Badge key={index} variant="outline" className="h-auto py-2 px-3 text-left font-normal">
                <div className="font-medium">{tool.name}</div>
                <div className="text-xs text-muted-foreground">{tool.description?.slice(0, 60)}...</div>
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
      
      <Button onClick={() => onSave(formConfig)} disabled={saving} className="w-full sm:w-auto">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Assistant Configuration"}
      </Button>
    </div>
  );
}
