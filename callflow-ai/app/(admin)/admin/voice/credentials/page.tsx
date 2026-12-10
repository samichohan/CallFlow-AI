// app/(admin)/admin/voice/credentials/page.tsx
// Credentials Management Page

"use client";

import { useState, useEffect } from "react";
import { Key, Eye, EyeOff, Save, Copy, Check, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

interface ProviderCreds {
  providerId: string;
  providerName: string;
  providerType: string;
  isActive: boolean;
  credentials: Record<string, string>;
}

export default function CredentialsPage() {
  const [providers, setProviders] = useState<ProviderCreds[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [showValues, setShowValues] = useState<Record<string, boolean>>({});
  
  useEffect(() => {
    fetchCredentials();
  }, []);
  
  const fetchCredentials = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/voice/credentials");
      const data = await res.json();
      if (res.ok) {
        // Need to fetch full credentials for each provider
        const fullProviders = await Promise.all(
          data.providers.map(async (p: any) => {
            const res = await fetch(`/api/admin/voice/credentials?providerId=${p.providerId}`);
            const data = await res.json();
            return { ...p, credentials: data.credentials || p.credentials };
          })
        );
        setProviders(fullProviders);
      }
    } catch (err) {
      toast.error("Failed to load credentials");
    } finally {
      setLoading(false);
    }
  };
  
  const handleSave = async (providerId: string, credentials: Record<string, string>) => {
    setSaving(providerId);
    try {
      const res = await fetch("/api/admin/voice/credentials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId, credentials }),
      });
      if (res.ok) {
        toast.success("Credentials saved");
        fetchCredentials();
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
  
  const maskValue = (value: string) => {
    if (!value) return "";
    if (value === "••••••••" || value.startsWith("enc:")) return "••••••••";
    if (value.length > 8) return value.slice(0, 4) + "••••" + value.slice(-4);
    return "••••••••";
  };
  
  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Credentials Management</h1>
        <p className="text-muted-foreground mt-1">
          Securely manage API keys and secrets for your voice providers. All values are encrypted at rest using AES-256-GCM.
        </p>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Key className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider first to manage credentials</p>
            <a href="/admin/voice/providers"><Button>Add Provider</Button></a>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={providers[0]?.providerId} className="space-y-6">
          <TabsList className="grid w-full grid-cols-{providers.length > 4 ? '4' : providers.length}">
            {providers.map((p) => (
              <TabsTrigger key={p.providerId} value={p.providerId} className="flex items-center gap-2">
                <Key className="h-4 w-4" />
                {p.providerName}
                {p.isActive && <Badge variant="secondary" className="ml-1">Active</Badge>}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {providers.map((p) => (
            <TabsContent key={p.providerId} value={p.providerId} className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-semibold">{p.providerName} Credentials</CardTitle>
                  <CardDescription className="text-xs">
                    {p.providerType === "vapi" ? "Vapi API keys and Assistant configuration" : "LiveKit server connection and agent settings"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {Object.entries(p.credentials).map(([key, value]) => {
                    const isHidden = !showValues[key] && (key.includes("Key") || key.includes("Secret") || key.includes("Password"));
                    const displayValue = isHidden ? maskValue(value) : value;
                    
                    return (
                      <div className="space-y-1.5" key={key}>
                        <Label htmlFor={key}>{key.replace(/([A-Z])/g, " $1")}</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id={key}
                            type={isHidden ? "password" : "text"}
                            value={displayValue}
                            onChange={(e) => {
                              const newCreds = { ...p.credentials, [key]: e.target.value };
                              setProviders(providers.map(pr => pr.providerId === p.providerId ? { ...pr, credentials: newCreds } : pr));
                            }}
                            className="flex-1 font-mono text-sm"
                            placeholder={`Enter ${key}`}
                          />
                          {(key.includes("Key") || key.includes("Secret")) && (
                            <Button variant="outline" size="icon" onClick={() => setShowValues({ ...showValues, [key]: !isHidden })}>
                              {isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                            </Button>
                          )}
                          {value && value !== "••••••••" && (
                            <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(value); toast.success("Copied"); }}>
                              <Copy className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <Button onClick={() => handleSave(p.providerId, p.credentials)} disabled={saving === p.providerId} className="w-full sm:w-auto">
                    <Save className="h-4 w-4 mr-2" />
                    {saving === p.providerId ? "Saving..." : "Save Credentials"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
