"use client";
// app/(dashboard)/workflows/page.tsx
// Workflow Automation — create and manage automated workflows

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
  Plus, Search, Edit2, Trash2, RefreshCw, Bot, Zap, Shield, Clock, Play, Pause, Eye, CheckCircle2
} from "lucide-react";
import { toast } from "sonner";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  triggerConfig: any;
  isActive: boolean;
  version: number;
  agentId: string | null;
  agent: { id: string; name: string } | null;
  steps: Array<{
    id: string;
    order: number;
    type: string;
    name: string;
    config: any;
    isActive: boolean;
  }>;
  _count: { runs: number };
  createdAt: string;
  updatedAt: string;
}

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    triggerType: "manual",
    triggerConfig: {},
    agentId: "",
    isActive: true,
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [runsWorkflowId, setRunsWorkflowId] = useState<string | null>(null);
  const [runs, setRuns] = useState<any[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);

  useEffect(() => {
    fetchWorkflows();
  }, []);

  const fetchWorkflows = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      const res = await fetch(`/api/core/workflows?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load workflows");
      const data = await res.json();
      setWorkflows(data.workflows || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load workflows");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingWorkflow(null);
    setFormData({
      name: "",
      description: "",
      triggerType: "manual",
      triggerConfig: {},
      agentId: "",
      isActive: true,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (workflow: Workflow) => {
    setEditingWorkflow(workflow);
    setFormData({
      name: workflow.name,
      description: workflow.description || "",
      triggerType: workflow.triggerType,
      triggerConfig: workflow.triggerConfig,
      agentId: workflow.agentId || "",
      isActive: workflow.isActive,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");

    try {
      const url = editingWorkflow ? `/api/core/workflows/${editingWorkflow.id}` : "/api/core/workflows";
      const method = editingWorkflow ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to save workflow");
      }

      setModalOpen(false);
      fetchWorkflows();
      toast.success(editingWorkflow ? "Workflow updated" : "Workflow created");
    } catch (err: any) {
      setFormError(err.message || "Failed to save workflow");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (id: string) => setDeleteTarget(id);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/core/workflows/${deleteTarget}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete workflow");
      fetchWorkflows();
      toast.success("Workflow deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete workflow");
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleExecute = async (id: string) => {
    try {
      const res = await fetch(`/api/core/workflows/${id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: {} }),
      });
      if (!res.ok) throw new Error("Failed to execute workflow");
      const data = await res.json();
      toast.success(`Workflow executed (run: ${data.run.id})`);
      fetchWorkflows();
    } catch (err: any) {
      toast.error(err.message || "Failed to execute workflow");
    }
  };

  const openRunsModal = async (workflowId: string) => {
    setRunsWorkflowId(workflowId);
    setRunsLoading(true);
    try {
      const res = await fetch(`/api/core/workflows/${workflowId}/execute`);
      if (!res.ok) throw new Error("Failed to load workflow runs");
      const data = await res.json();
      setRuns(data.runs || []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load runs");
    } finally {
      setRunsLoading(false);
    }
  };

  const handleApproval = async (runId: string, approved: boolean) => {
    try {
      const res = await fetch(`/api/core/workflows/runs/${runId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved }),
      });
      if (!res.ok) throw new Error("Approval request failed");
      toast.success(approved ? "Workflow approved and resumed" : "Workflow rejected");
      if (runsWorkflowId) openRunsModal(runsWorkflowId);
      fetchWorkflows();
    } catch (err: any) {
      toast.error(err.message || "Failed to process approval");
    }
  };

  const filteredWorkflows = workflows.filter((w) =>
    w.name.toLowerCase().includes(search.toLowerCase())
  );

  const triggerLabels: Record<string, string> = {
    event: "Event-based",
    schedule: "Scheduled",
    manual: "Manual",
  };

  const triggerIcons: Record<string, any> = {
    event: Zap,
    schedule: Clock,
    manual: Play,
  };

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Workflows" description="Automate business processes" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Workflow Automation" description="Create automated workflows for your business processes" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4 mr-2" /> New Workflow
            </Button>
            <Button variant="outline" onClick={fetchWorkflows} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-1" />
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search workflows..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
          </div>
        </div>

        {/* Workflows List */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4" /> Workflows ({filteredWorkflows.length})
            </CardTitle>
            <CardDescription>Automate tasks across your CRM and voice systems</CardDescription>
          </CardHeader>
          <CardContent>
            {filteredWorkflows.length === 0 ? (
              <div className="text-center py-12">
                <Zap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No workflows configured. Click "New Workflow" to create your first automation.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredWorkflows.map((w) => (
                  <div key={w.id} className="p-4 border border-border/40 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg">{w.name}</h3>
                          <Badge variant="secondary">{w.version}</Badge>
                          <Badge variant={w.isActive ? "default" : "destructive"}>
                            {w.isActive ? "Active" : "Inactive"}
                          </Badge>
                          <Badge variant="outline">{triggerLabels[w.triggerType] || w.triggerType}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {w.description || "No description"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Steps: {w.steps.length} · Runs: {w._count.runs} · Agent: {w.agent?.name || "None"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleExecute(w.id)}
                          disabled={!w.isActive}
                        >
                          <Play className="h-4 w-4 mr-1" /> Run
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openRunsModal(w.id)}
                        >
                          <Eye className="h-4 w-4 mr-1" /> Runs
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(w)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => confirmDelete(w.id)}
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

        {/* Workflow Step Types Reference */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> Step Types
            </CardTitle>
            <CardDescription>Available workflow step types</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <StepTypeCard
              icon={<Zap className="h-4 w-4 text-primary" />}
              title="Tool"
              desc="Execute a CRM tool (create customer, lookup order, etc.)"
            />
            <StepTypeCard
              icon={<Clock className="h-4 w-4 text-secondary" />}
              title="Delay"
              desc="Pause execution for a specified duration"
            />
            <StepTypeCard
              icon={<Shield className="h-4 w-4 text-secondary" />}
              title="Condition"
              desc="Conditional logic (if/else) based on data"
            />
            <StepTypeCard
              icon={<Bot className="h-4 w-4 text-secondary" />}
              title="Agent"
              desc="Execute an AI agent with instructions"
            />
            <StepTypeCard
              icon={<Play className="h-4 w-4 text-secondary" />}
              title="Approval"
              desc="Human approval step (pauses until approved)"
            />
            <StepTypeCard
              icon={<Eye className="h-4 w-4 text-secondary" />}
              title="Transform"
              desc="Transform or map data between steps"
            />
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[2xl]">
          <DialogHeader>
            <DialogTitle>{editingWorkflow ? "Edit Workflow" : "New Workflow"}</DialogTitle>
            <DialogDescription>
              {editingWorkflow ? "Update workflow configuration" : "Create a new automated workflow"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-6 py-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="workflowName">Workflow Name *</Label>
                <Input
                  
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Lead Follow-up"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="workflowDescription">Description</Label>
                <Input
                  
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional description"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="workflowTrigger">Trigger Type *</Label>
                <Select
                  
                  value={formData.triggerType}
                  onValueChange={(v) => setFormData({ ...formData, triggerType: v })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select trigger type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual Trigger</SelectItem>
                    <SelectItem value="event">Event-based</SelectItem>
                    <SelectItem value="schedule">Scheduled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="workflowAgent">AI Agent (optional)</Label>
                <Select
                  
                  value={formData.agentId}
                  onValueChange={(v) => setFormData({ ...formData, agentId: v || "" })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select agent (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                  </SelectContent>
                </Select>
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
                  <Label htmlFor="isActive">Workflow is active</Label>
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2 bg-muted p-4 rounded-lg">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  Steps Configuration
                </p>
                <p className="text-sm text-muted-foreground">
                  Workflow steps are configured in the workflow detail view after creation.
                </p>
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
                {submitting ? "Saving..." : (editingWorkflow ? "Update Workflow" : "Create Workflow")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Workflow</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this workflow? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Run History & Approval Modal */}
      <Dialog open={!!runsWorkflowId} onOpenChange={() => setRunsWorkflowId(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Workflow Execution History</DialogTitle>
            <DialogDescription>View step logs, retries, and approve paused runs</DialogDescription>
          </DialogHeader>
          {runsLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading runs...</div>
          ) : runs.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No execution runs recorded yet.</div>
          ) : (
            <div className="space-y-3">
              {runs.map((r) => (
                <div key={r.id} className="rounded border border-border p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono">{r.id}</span>
                    <div className="flex items-center gap-2">
                      <Badge>{r.status}</Badge>
                      {r.status === "paused" && (
                        <>
                          <Button size="sm" className="h-6 text-[11px]" onClick={() => handleApproval(r.id, true)}>Approve</Button>
                          <Button size="sm" variant="destructive" className="h-6 text-[11px]" onClick={() => handleApproval(r.id, false)}>Reject</Button>
                        </>
                      )}
                    </div>
                  </div>
                  {r.error && <p className="text-destructive">Error: {r.error}</p>}
                  {(r.stepRuns || []).map((sr: any) => (
                    <div key={sr.id} className="flex items-center justify-between bg-muted/40 px-2 py-1 rounded">
                      <span>{sr.step?.name || sr.stepId} ({sr.step?.type})</span>
                      <span>{sr.status}{sr.retryCount > 0 ? ` · retries: ${sr.retryCount}` : ""}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepTypeCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="p-4 rounded-lg border border-border/40 bg-muted/50">
      <div className="flex items-center gap-3 mb-2">
        {icon}
        <span className="font-medium text-sm">{title}</span>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
    </div>
  );
}
