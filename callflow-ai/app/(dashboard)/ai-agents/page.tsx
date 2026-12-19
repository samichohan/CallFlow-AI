"use client";
// app/(dashboard)/ai-agents/page.tsx
// AI Agent Management — create and manage AI agents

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
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Search, Edit2, Trash2, RefreshCw, Bot, Shield, Zap, Eye, CheckCircle2
} from "lucide-react";
import { toast } from "sonner";

interface AIModel {
  id: string;
  name: string;
  provider: string;
  modelId: string;
}

interface AIAgent {
  id: string;
  name: string;
  description: string | null;
  instructions: string;
  modelId: string;
  tools: string[];
  voiceConfig: any;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  model: AIModel | null;
}

export default function AIAgentsPage() {
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [models, setModels] = useState<AIModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelsLoading, setModelsLoading] = useState(true);

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AIAgent | null>(null);
  const [formData, setFormData] = useState<{ name: string; description: string; instructions: string; modelId: string; tools: string[]; voiceConfig: any; isActive: boolean; isDefault: boolean }>({
    name: "",
    description: "",
    instructions: "",
    modelId: "",
    tools: [],
    voiceConfig: {},
    isActive: true,
    isDefault: false,
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    fetchAgents();
    fetchModels();
  }, []);

  const fetchAgents = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/core/ai-agents");
      if (!res.ok) throw new Error("Failed to load AI agents");
      const data = await res.json();
      setAgents(data.agents || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load AI agents");
    } finally {
      setLoading(false);
    }
  };

  const fetchModels = async () => {
    setModelsLoading(true);
    try {
      const res = await fetch("/api/core/ai-models");
      if (!res.ok) throw new Error("Failed to load AI models");
      const data = await res.json();
      setModels(data.models || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load AI models");
    } finally {
      setModelsLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingAgent(null);
    setFormData({
      name: "",
      description: "",
      instructions: "",
      modelId: "",
      tools: [],
      voiceConfig: {},
      isActive: true,
      isDefault: false,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (agent: AIAgent) => {
    setEditingAgent(agent);
    setFormData({
      name: agent.name,
      description: agent.description || "",
      instructions: agent.instructions,
      modelId: agent.modelId,
      tools: agent.tools || [],
      voiceConfig: agent.voiceConfig || {},
      isActive: agent.isActive,
      isDefault: agent.isDefault,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");

    try {
      const url = editingAgent ? `/api/core/ai-agents/${editingAgent.id}` : "/api/core/ai-agents";
      const method = editingAgent ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to save AI agent");
      }

      setModalOpen(false);
      fetchAgents();
      toast.success(editingAgent ? "AI agent updated" : "AI agent created");
    } catch (err: any) {
      setFormError(err.message || "Failed to save AI agent");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (id: string) => setDeleteTarget(id);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/core/ai-agents/${deleteTarget}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete AI agent");
      fetchAgents();
      toast.success("AI agent deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete AI agent");
    } finally {
      setDeleteTarget(null);
    }
  };

  const availableTools = [
    { id: "create_customer", name: "Create Customer" },
    { id: "lookup_customer", name: "Lookup Customer" },
    { id: "update_customer", name: "Update Customer" },
    { id: "create_support_ticket", name: "Create Support Ticket" },
    { id: "lookup_support_ticket", name: "Lookup Support Ticket" },
    { id: "update_support_ticket", name: "Update Support Ticket" },
    { id: "get_latest_order", name: "Get Latest Order" },
    { id: "lookup_order", name: "Lookup Order" },
    { id: "get_customer_orders", name: "Get Customer Orders" },
    { id: "create_order", name: "Create Order" },
    { id: "update_order", name: "Update Order" },
    { id: "create_lead", name: "Create Lead" },
    { id: "lookup_lead", name: "Lookup Lead" },
    { id: "update_lead", name: "Update Lead" },
    { id: "convert_lead", name: "Convert Lead" },
    { id: "create_pipeline", name: "Create Pipeline" },
    { id: "lookup_pipeline", name: "Lookup Pipeline" },
    { id: "create_pipeline_stage", name: "Create Pipeline Stage" },
    { id: "create_deal", name: "Create Deal" },
    { id: "lookup_deal", name: "Lookup Deal" },
    { id: "update_deal", name: "Update Deal" },
    { id: "create_activity", name: "Create Activity" },
    { id: "lookup_activity", name: "Lookup Activity" },
  ];

  const toggleTool = (toolId: string) => {
    setFormData((prev) => {
      const tools = prev.tools.includes(toolId)
        ? prev.tools.filter((t) => t !== toolId)
        : [...prev.tools, toolId];
      return { ...prev, tools };
    });
  };

  if (loading || modelsLoading) {
    return (
      <div className="flex flex-col">
        <Header title="AI Agents" description="Configure AI voice agents" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="AI Agents" description="Create and manage AI agents for voice calls and automation" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={handleOpenCreate} disabled={models.length === 0}>
              <Plus className="h-4 w-4 mr-2" /> Add Agent
            </Button>
            {models.length === 0 && (
              <Button variant="outline" size="sm" disabled>
                Configure AI Model First
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={fetchAgents} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-1" />
            </Button>
          </div>
        </div>

        {models.length === 0 && (
          <Card className="border-border/60 bg-amber-50 border border-amber-100">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Shield className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-800">No AI models configured</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Configure at least one AI model before creating agents. Go to{" "}
                    <a href="/ai-models" className="text-amber-600 hover:underline font-medium">AI Models</a>.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Agents List */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4" /> AI Agents ({agents.length})
            </CardTitle>
            <CardDescription>Manage AI agents for voice calls and task automation</CardDescription>
          </CardHeader>
          <CardContent>
            {agents.length === 0 ? (
              <div className="text-center py-12">
                <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No AI agents configured. Click "Add Agent" to create your first agent.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {agents.map((agent) => (
                  <div key={agent.id} className="p-4 border border-border/40 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg">{agent.name}</h3>
                          <Badge variant="secondary">{agent.isDefault ? "Default" : "Custom"}</Badge>
                          <Badge variant={modelStatus(agent)}>{agentStatus(agent)}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {agent.description || "No description"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Model: {agent.model?.name || "Unknown"} · Tools: {agent.tools.length}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(agent)}
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(agent)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => confirmDelete(agent.id)}
                          disabled={agent.isDefault}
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

        {/* Available Tools Reference */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4" /> Available CRM Tools
            </CardTitle>
            <CardDescription>Tools that can be assigned to AI agents</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {availableTools.map((tool) => (
                <div key={tool.id} className="p-3 rounded-lg border border-border/40 bg-muted/50 text-center">
                  <span className="text-xs font-medium">{tool.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[2xl]">
          <DialogHeader>
            <DialogTitle>{editingAgent ? "Edit AI Agent" : "Add AI Agent"}</DialogTitle>
            <DialogDescription>
              {editingAgent ? "Update AI agent configuration" : "Create a new AI agent for voice calls"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="agentName">Agent Name *</Label>
                  <Input
                    
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Support Agent"
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="agentDescription">Description</Label>
                  <Input
                    id="agentDescription"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="e.g. Handles customer support calls"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="agentModel">AI Model *</Label>
                  <Select
                    
                    value={formData.modelId}
                    onValueChange={(v) => setFormData({ ...formData, modelId: v })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select AI model" />
                    </SelectTrigger>
                    <SelectContent>
                      {models.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name} ({m.modelId})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agentInstructions">System Instructions *</Label>
                <Textarea
                  
                  value={formData.instructions}
                  onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                  rows={6}
                  placeholder="You are a helpful AI assistant..."
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Define the agent's behavior, tone, and capabilities for voice conversations.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agentTools">Available Tools</Label>
                <p className="text-xs text-muted-foreground">Select CRM tools this agent can execute</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {availableTools.map((tool) => {
                    const isSelected = formData.tools.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleTool(tool.id)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-md border border-border text-sm transition-colors ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground hover:bg-muted/80"
                        }`}
                      >
                        <CheckCircle2 className={`h-3 w-3 ${isSelected ? "text-primary-foreground" : "text-muted-foreground"}`} />
                        {tool.name}
                      </button>
                    );
                  })}
                </div>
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
                  <Label htmlFor="isDefault">Set as default agent</Label>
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
                  <Label htmlFor="isActive">Agent is active</Label>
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
              <Button type="submit" disabled={submitting || models.length === 0}>
                {submitting ? "Saving..." : (editingAgent ? "Update Agent" : "Create Agent")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete AI Agent</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this AI agent? This cannot be undone.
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

function modelStatus(agent: AIAgent) {
  return agent.isActive ? "default" : "destructive";
}

function agentStatus(agent: AIAgent) {
  return agent.isActive ? "Active" : "Inactive";
}
