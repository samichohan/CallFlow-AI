// app/(admin)/admin/voice/history/page.tsx
// Configuration History & Rollback Page

"use client";

import { useState, useEffect } from "react";
import { RotateCcw, Clock, Loader2, Database, User, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format, subDays } from "date-fns";
import { toast } from "sonner";

interface ConfigVersion {
  id: string;
  version: number;
  configSnapshot: any;
  changedBy: string;
  changeReason?: string;
  createdAt: string;
}

export default function HistoryPage() {
  const [providers, setProviders] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [versions, setVersions] = useState<ConfigVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  
  useEffect(() => {
    fetchProviders();
  }, []);
  
  useEffect(() => {
    if (selectedProvider) {
      fetchVersions();
    }
  }, [selectedProvider]);
  
  const fetchProviders = async () => {
    try {
      const res = await fetch("/api/admin/voice/providers");
      const data = await res.json();
      if (res.ok && data.providers.length > 0) {
        setProviders(data.providers);
        setSelectedProvider(data.providers[0].id);
      }
    } catch (err) {
      toast.error("Failed to load providers");
    }
  };
  
  const fetchVersions = async () => {
    if (!selectedProvider) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/voice/config-history?providerId=${selectedProvider}`);
      const data = await res.json();
      if (res.ok) {
        setVersions(data.versions);
      }
    } catch (err) {
      toast.error("Failed to load configuration history");
    } finally {
      setLoading(false);
    }
  };
  
  const handleRestore = async (versionId: string) => {
    if (!confirm("Are you sure you want to restore this configuration version? This will overwrite the current configuration.")) return;
    
    setRestoring(versionId);
    try {
      const res = await fetch("/api/admin/voice/config-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: selectedProvider, versionId }),
      });
      if (res.ok) {
        toast.success("Configuration restored successfully");
        fetchVersions();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to restore");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setRestoring(null);
    }
  };
  
  const previewConfig = (config: any) => {
    alert(JSON.stringify(config, null, 2));
  };
  
  if (loading && versions.length === 0) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Configuration History</h1>
          <p className="text-muted-foreground mt-1">
            View and restore previous configuration versions for each provider
          </p>
        </div>
        <Select value={selectedProvider} onValueChange={setSelectedProvider}>
          <SelectTrigger className="w-[300px]">
            <SelectValue placeholder="Select provider" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((p: any) => (
              <SelectItem key={p.id} value={p.id}>{p.name} ({p.type})</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider to view configuration history</p>
            <a href="/admin/voice/providers"><Button>Add Provider</Button></a>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Version History</CardTitle>
            <CardDescription className="text-xs">
              Each time a provider configuration is changed, a new version is created. 
              You can restore any previous version.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {versions.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No configuration history yet</p>
                <p className="text-xs text-muted-foreground mt-1">Versions are created when you save provider settings</p>
              </div>
            ) : (
              <div className="space-y-3">
                {versions.map((version) => (
                  <VersionRow 
                    key={version.id} 
                    version={version} 
                    onRestore={handleRestore}
                    onPreview={previewConfig}
                    restoring={restoring === version.id}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function VersionRow({ version, onRestore, onPreview, restoring }: { version: ConfigVersion; onRestore: (id: string) => void; onPreview: (config: any) => void; restoring: boolean }) {
  const config = version.configSnapshot;
  const changes = [
    config.name && `Name: ${config.name}`,
    config.type && `Type: ${config.type}`,
    config.status && `Status: ${config.status}`,
    config.aiModels && `Models: ${Object.keys(config.aiModels).join(", ")}`,
    config.assistantConfig && `Assistant: ${config.assistantConfig.name}`,
    config.webhooks && `Webhooks: ${config.webhooks.length}`,
  ].filter(Boolean);
  
  return (
    <div className="p-4 rounded-lg border border-border/40 hover:bg-secondary/20 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
            <Database className="h-6 w-6 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium">Version {version.version}</span>
              <Badge variant="outline" className="text-xs">{version.changeReason || "Configuration update"}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {format(new Date(version.createdAt), "MMM d, yyyy HH:mm:ss")} • 
              Changed by: {version.changedBy}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => onPreview(config)}>
            <Clock className="h-3.5 w-3.5 mr-1.5" /> Preview
          </Button>
          <Button 
            variant="destructive" 
            size="sm" 
            onClick={() => onRestore(version.id)}
            disabled={restoring}
          >
            {restoring ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCcw className="h-3.5 w-3.5 mr-1.5" />}
            {restoring ? "Restoring..." : "Restore"}
          </Button>
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        {changes.map((change, i) => (
          <div key={i} className="text-muted-foreground">{change}</div>
        ))}
        {changes.length === 0 && (
          <div className="col-span-full text-xs text-muted-foreground">No change details recorded</div>
        )}
      </div>
    </div>
  );
}
