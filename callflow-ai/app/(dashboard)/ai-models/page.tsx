"use client";
// app/(dashboard)/ai-models/page.tsx
// AI Model Configuration — manage AI provider models and credentials

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, Search, Edit2, Trash2, RefreshCw, Shield, Brain, CheckCircle2, AlertCircle, Eye, EyeOff
} from "lucide-react";
import { toast } from "sonner";

interface AIModel {
  id: string;
  name: string;
  provider: string;
  modelId: string;
  apiBaseUrl: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _maskedApiKey?: string | null;
}

export default function AIModelsPage() {
  const [models, setModels] = useState<AIModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("");

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<AIModel | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    provider: "",
    modelId: "",
    apiKey: "",
    apiBaseUrl: "",
    isDefault: false,
    isActive: true,
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Show/hide API key
  const [showApiKey, setShowApiKey] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    fetchModels();
  }, []);

  const fetchModels = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (providerFilter) params.append("provider", providerFilter);
      const res = await fetch(`/api/core/ai-models?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load AI models");
      const data = await res.json();
      setModels(data.models || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load AI models");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingModel(null);
    setFormData({ name: "", provider: "", modelId: "", apiKey: "", apiBaseUrl: "", isDefault: false, isActive: true });
    setFormError("");
    setShowApiKey(false);
    setModalOpen(true);
  };

  const handleOpenEdit = (model: AIModel) => {
    setEditingModel(model);
    setFormData({
      name: model.name,
      provider: model.provider,
      modelId: model.modelId,
      apiKey: "", // Never pre-fill secret keys
      apiBaseUrl: model.apiBaseUrl || "",
      isDefault: model.isDefault,
      isActive: model.isActive,
    });
    setFormError("");
    setShowApiKey(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");

    try {
      const url = editingModel ? `/api/core/ai-models/${editingModel.id}` : "/api/core/ai-models";
      const method = editingModel ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to save AI model");
      }

      setModalOpen(false);
      fetchModels();
      toast.success(editingModel ? "AI model updated" : "AI model created");
    } catch (err: any) {
      setFormError(err.message || "Failed to save AI model");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (id: string) => setDeleteTarget(id);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/core/ai-models/${deleteTarget}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete AI model");
      fetchModels();
      toast.success("AI model deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete AI model");
    } finally {
      setDeleteTarget(null);
    }
  };

  const providerIcon = (provider: string) => {
    switch (provider) {
      case "openai": return "OpenAI";
      case "anthropic": return "Anthropic";
      case "groq": return "Groq";
      case "local": return "Local";
      default: return provider;
    }
  };

  const filteredModels = models.filter((m) => {
    const matchesSearch = m.name.toLowerCase().includes(search.toLowerCase()) || m.modelId.toLowerCase().includes(search.toLowerCase());
    const matchesProvider = !providerFilter || m.provider === providerFilter;
    return matchesSearch && matchesProvider;
  });

  const providers = Array.from(new Set(models.map((m) => m.provider)));

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="AI Models" description="Configure AI provider models" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="AI Models" description="Configure and manage AI provider models for your organization" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4 mr-2" /> Add Model
            </Button>
            <Button variant="outline" onClick={fetchModels} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-1" />
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search models..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
            <Select value={providerFilter} onValueChange={setProviderFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by provider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Providers</SelectItem>
                {providers.map((p) => (
                  <SelectItem key={p} value={p}>{providerIcon(p)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Models List */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-4 w-4" /> AI Models ({filteredModels.length})
            </CardTitle>
            <CardDescription>Securely manage AI provider configurations and credentials</CardDescription>
          </CardHeader>
          <CardContent>
            {filteredModels.length === 0 ? (
              <div className="text-center py-12">
                <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No AI models configured. Click "Add Model" to configure your first AI provider.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredModels.map((model) => (
                  <div key={model.id} className="p-4 border border-border/40 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg">{model.name}</h3>
                          <Badge variant="secondary">{model.provider}</Badge>
                          {model.isDefault && <Badge variant="default">Default</Badge>}
                          <Badge variant={model.isActive ? "default" : "destructive"}>
                            {model.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {model.modelId} · {model.apiBaseUrl || "Default endpoint"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Model ID: {model.id.slice(0, 8)}... · Created: {new Date(model.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(model)}
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(model)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => confirmDelete(model.id)}
                          disabled={model.isDefault}
                        >
                          <Trash2 className="h-4 w-4 mr-1" /> Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* API Key Security Notice */}
        <Card className="border-border/60 bg-amber-50 border border-amber-100">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800">API Key Security</p>
                <p className="text-sm text-amber-700 mt-1">
                  API keys are encrypted at rest and never returned to the frontend. When editing a model, leave the API key field blank to preserve the existing value.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editingModel ? "Edit AI Model" : "Add AI Model"}</DialogTitle>
            <DialogDescription>
              {editingModel ? "Update AI model configuration" : "Add a new AI provider model"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="modelName">Model Name *</Label>
                <Input
                  
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. GPT-4o Production"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="modelProvider">Provider *</Label>
                <Select
                  
                  value={formData.provider}
                  onValueChange={(v) => setFormData({ ...formData, provider: v })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI</SelectItem>
                    <SelectItem value="anthropic">Anthropic</SelectItem>
                    <SelectItem value="groq">Groq</SelectItem>
                    <SelectItem value="local">Local</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="modelId">Model ID *</Label>
                <Input
                  
                  value={formData.modelId}
                  onChange={(e) => setFormData({ ...formData, modelId: e.target.value })}
                  placeholder="e.g. gpt-4o, claude-3-opus"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="apiKey">API Key</Label>
                <div className="relative">
                  <Input
                    id="apiKey"
                    type={showApiKey ? "text" : "password"}
                    value={formData.apiKey}
                    onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
                    placeholder="sk-..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-2"
                  >
                    {showApiKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Leave blank to keep existing key when editing.
                </p>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="apiBaseUrl">API Base URL (optional)</Label>
                <Input
                  
                  type="url"
                  value={formData.apiBaseUrl}
                  onChange={(e) => setFormData({ ...formData, apiBaseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2 flex items-start">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isDefault"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                    className="rounded border-border"
                  />
                  <Label htmlFor="isDefault">Set as default model</Label>
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2 flex items-start">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded border-border"
                  />
                  <Label htmlFor="isActive">Model is active</Label>
                </div>
              </div>
            </div>
            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                {formError}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : (editingModel ? "Update Model" : "Add Model")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete AI Model</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this AI model? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
