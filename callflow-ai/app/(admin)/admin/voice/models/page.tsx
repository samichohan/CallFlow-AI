// app/(admin)/admin/voice/models/page.tsx
// AI Models Configuration Page

"use client";

import { useState, useEffect } from "react";
import { Save, Cpu, Mic, Volume2, Activity, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

interface ProviderModel {
  providerId: string;
  providerName: string;
  providerType: string;
  isActive: boolean;
  aiModels: {
    stt: { provider: string; model: string; language?: string };
    llm: { provider: string; model: string; parameters?: any };
    tts: { provider: string; model: string; voiceId?: string };
    vad?: { provider: string; model: string };
  };
}

export default function ModelsPage() {
  const [providers, setProviders] = useState<ProviderModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("stt");
  
  useEffect(() => {
    fetchModels();
  }, []);
  
  const fetchModels = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/voice/models");
      const data = await res.json();
      if (res.ok) {
        setProviders(data.models);
      }
    } catch (err) {
      toast.error("Failed to load models");
    } finally {
      setLoading(false);
    }
  };
  
  const handleSave = async (providerId: string, models: any) => {
    setSaving(providerId);
    try {
      const res = await fetch("/api/admin/voice/models", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, aiModels: models }),
      });
      if (res.ok) {
        toast.success("Models saved");
        fetchModels();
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
  
  const modelTypes = [
    { key: "stt", label: "Speech-to-Text", icon: Mic },
    { key: "llm", label: "Language Model", icon: Cpu },
    { key: "tts", label: "Text-to-Speech", icon: Volume2 },
    { key: "vad", label: "Voice Activity Detection", icon: Activity },
  ] as const;
  
  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Models Configuration</h1>
        <p className="text-muted-foreground mt-1">
          Configure STT, LLM, TTS, and VAD models for each provider
        </p>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Cpu className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider first to configure AI models</p>
            <a href="/admin/voice/providers"><Button>Add Provider</Button></a>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            {modelTypes.map(({ key, label, icon: Icon }) => (
              <TabsTrigger key={key} value={key}>
                <Icon className="h-4 w-4 mr-2" />{label}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {modelTypes.map(({ key, label, icon: Icon }) => (
            <TabsContent key={key} value={key} className="space-y-4">
              {providers.map((p) => (
                <Card key={p.providerId} className={p.isActive ? "border-primary/30 bg-primary/5" : ""}>
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                        <Icon className="h-5 w-5 text-primary" />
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
                    <ModelConfigForm
                      providerId={p.providerId}
                      model={p.aiModels[key]}
                      onSave={(model) => handleSave(p.providerId, { ...p.aiModels, [key]: model })}
                      saving={saving === p.providerId}
                    />
                  </CardContent>
                </Card>
              ))}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}

function ModelConfigForm({ providerId, model, onSave, saving }: { providerId: string; model: any; onSave: (model: any) => void; saving: boolean }) {
  const [config, setConfig] = useState(model || {});
  
  return (
    <div className="grid gap-4 sm:grid-cols-4">
      <div className="space-y-1.5">
        <Label>Provider</Label>
        <Input
          value={config.provider || ""}
          onChange={(e) => setConfig({ ...config, provider: e.target.value })}
          placeholder="e.g., deepgram, groq, 11labs, silero"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Model</Label>
        <Input
          value={config.model || ""}
          onChange={(e) => setConfig({ ...config, model: e.target.value })}
          placeholder="e.g., nova-2, gpt-4o-mini, eleven_turbo_v2"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Language</Label>
        <Input
          value={config.language || ""}
          onChange={(e) => setConfig({ ...config, language: e.target.value })}
          placeholder="en-US"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Voice ID</Label>
        <Input
          value={config.voiceId || ""}
          onChange={(e) => setConfig({ ...config, voiceId: e.target.value })}
          placeholder="21m00Tcm4TlvDq8ikWAM"
        />
      </div>
      
      {config.provider === "groq" && (
        <div className="space-y-1.5 sm:col-span-4">
          <Label>Parameters (JSON)</Label>
          <Textarea
            value={JSON.stringify(config.parameters || {}, null, 2)}
            onChange={(e) => {
              try {
                setConfig({ ...config, parameters: JSON.parse(e.target.value) });
              } catch {}
            }}
            rows={3}
            className="font-mono text-sm"
            placeholder='{"temperature": 0.7, "maxTokens": 1000}'
          />
        </div>
      )}
      
      <Button onClick={() => onSave(config)} disabled={saving} className="sm:col-span-4 justify-start">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Saving..." : "Save Configuration"}
      </Button>
    </div>
  );
}
