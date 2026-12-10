// app/(admin)/admin/voice/providers/page.tsx
// Provider Management Page

"use client";

import { useState, useEffect } from "react";
import { 
  Plus, Edit, Trash2, Play, Pause, 
  CheckCircle2, AlertCircle, Clock, 
  Loader2, Wifi, WifiOff, ExternalLink
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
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

export default function ProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", type: "vapi" });
  const [testingId, setTestingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  useEffect(() => {
    fetchProviders();
  }, []);
  
  const fetchProviders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/voice/providers");
      const data = await res.json();
      if (res.ok) {
        setProviders(data.providers);
      }
    } catch (err) {
      toast.error("Failed to load providers");
    } finally {
      setLoading(false);
    }
  };
  
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/voice/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Provider "${data.provider.name}" created`);
        setShowCreateDialog(false);
        setCreateForm({ name: "", type: "vapi" });
        fetchProviders();
      } else {
        toast.error(data.error || "Failed to create provider");
      }
    } catch (err) {
      toast.error("Network error");
    }
  };
  
  const handleTest = async (providerId: string) => {
    setTestingId(providerId);
    try {
      const res = await fetch(`/api/admin/voice/providers/${providerId}/test`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Provider test passed");
      } else {
        toast.error(data.message || "Provider test failed");
      }
      fetchProviders();
    } catch (err) {
      toast.error("Test failed");
    } finally {
      setTestingId(null);
    }
  };
  
  const handleActivate = async (providerId: string) => {
    setActivatingId(providerId);
    try {
      const res = await fetch("/api/admin/voice/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
      } else {
        toast.error(data.message || "Failed to activate provider");
      }
      fetchProviders();
    } catch (err) {
      toast.error("Activation failed");
    } finally {
      setActivatingId(null);
    }
  };
  
  const handleDelete = async (providerId: string) => {
    if (!confirm("Are you sure you want to delete this provider? This cannot be undone.")) return;
    
    try {
      const res = await fetch(`/api/admin/voice/providers/${providerId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Provider deleted");
        fetchProviders();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete provider");
      }
    } catch (err) {
      toast.error("Network error");
    }
  };
  
  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      active: "default",
      inactive: "secondary",
      configuring: "default",
      testing: "default",
      error: "destructive",
      deprecated: "secondary",
    };
    
    return (
      <Badge variant={variants[status] || "secondary"} className="capitalize">
        {status}
      </Badge>
    );
  };
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Voice Providers</h1>
          <p className="text-muted-foreground mt-1">
            Configure and manage your voice AI providers
          </p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> Add Provider</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Provider</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate}>
              <div className="space-y-4 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Provider Name</Label>
                  <Input
                    id="name"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="e.g., Production Vapi"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="type">Provider Type</Label>
                  <Select value={createForm.type} onValueChange={(v) => setCreateForm({ ...createForm, type: v as any })} required>
                    <SelectTrigger id="type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="vapi">Vapi AI</SelectItem>
                      <SelectItem value="livekit">LiveKit</SelectItem>
                      <SelectItem value="retell">Retell (Coming Soon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
                <Button type="submit" disabled={!createForm.name || !createForm.type}>Create Provider</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <WifiOff className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add your first voice provider to get started</p>
            <Button onClick={() => setShowCreateDialog(true)}>Add Provider</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {providers.map((provider) => (
            <Card key={provider.id} className={provider.isActive ? "border-primary/30 bg-primary/5" : ""}>
              <CardHeader className="pb-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      {provider.type === "vapi" ? <Wifi className="h-5 w-5 text-primary" /> : <Wifi className="h-5 w-5 text-primary" />}
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">{provider.name}</CardTitle>
                      <p className="text-xs text-muted-foreground capitalize">{provider.type}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {getStatusBadge(provider.status)}
                    {provider.isActive && (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Active
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="font-medium capitalize">{provider.status}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Last Tested</p>
                    <p className="font-medium">
                      {provider.lastTestedAt ? new Date(provider.lastTestedAt).toLocaleDateString() : "Never"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Capabilities</p>
                    <p className="font-medium">
                      {Object.entries(provider.capabilities).filter(([_, v]) => v).length} / {Object.keys(provider.capabilities).length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Created</p>
                    <p className="font-medium">{new Date(provider.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                
                {provider.lastError && (
                  <div className="p-3 rounded bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 inline mr-1" />
                    Last error: {provider.lastError}
                  </div>
                )}
                
                <div className="flex flex-wrap gap-2 pt-2 border-t">
                  <Link href={`/admin/voice/providers/${provider.id}`}>
                    <Button variant="outline" size="sm"><Edit className="h-3.5 w-3.5 mr-1.5" /> Configure</Button>
                  </Link>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleTest(provider.id)}
                    disabled={testingId === provider.id || provider.status === "testing"}
                  >
                    {testingId === provider.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />}
                    {testingId === provider.id ? "Testing..." : "Test Connection"}
                  </Button>
                  {!provider.isActive && (
                    <Button 
                      variant={provider.status === "active" || provider.status === "error" ? "default" : "outline"} 
                      size="sm" 
                      onClick={() => handleActivate(provider.id)}
                      disabled={activatingId === provider.id || provider.status === "testing" || provider.status === "error"}
                    >
                      {activatingId === provider.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Play className="h-3.5 w-3.5 mr-1.5" />}
                      {activatingId === provider.id ? "Activating..." : "Activate"}
                    </Button>
                  )}
                  {!provider.isActive && (
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      onClick={() => handleDelete(provider.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
