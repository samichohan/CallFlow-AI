"use client";
// app/(dashboard)/pipeline/page.tsx
// Sales Pipeline - Kanban Board (simplified without dnd library)

import { useState, useEffect } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, RefreshCw, DollarSign, Target } from "lucide-react";

interface Pipeline {
  id: string;
  name: string;
  isDefault: boolean;
  stages: Stage[];
  _count?: { deals: number };
}

interface Stage {
  id: string;
  name: string;
  order: number;
  probability: number;
  isClosed: boolean;
  isWon: boolean;
  color: string | null;
  deals: Deal[];
}

interface Deal {
  id: string;
  name: string;
  value: number;
  probability: number;
  pipelineId: string;
  stageId: string;
  customer?: { id: string; fullName: string; phone: string } | null;
  stage?: { id: string; name: string; isWon: boolean; isClosed: boolean } | null;
}

export default function PipelinePage() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Create Pipeline Modal
  const [pipelineModalOpen, setPipelineModalOpen] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState("");
  const [newPipelineDefault, setNewPipelineDefault] = useState(false);

  // Create Stage Modal
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [newStageName, setNewStageName] = useState("");
  const [newStageOrder, setNewStageOrder] = useState("");
  const [newStageProbability, setNewStageProbability] = useState(0);
  const [newStageIsClosed, setNewStageIsClosed] = useState(false);
  const [newStageIsWon, setNewStageIsWon] = useState(false);
  const [newStageColor, setNewStageColor] = useState("");

  // Create Deal Modal
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [dealError, setDealError] = useState<string | null>(null);
  const [dealForm, setDealForm] = useState({
    name: "",
    pipelineId: "",
    stageId: "",
    customerId: "",
    leadId: "",
    value: 0,
    probability: 0,
    expectedCloseDate: "",
  });

  useEffect(() => {
    fetchPipelines();
  }, []);

  const fetchPipelines = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/pipelines");
      if (!res.ok) throw new Error("Failed to load pipelines");
      const data = await res.json();
      setPipelines(data.pipelines || []);
      if (!selectedPipelineId && data.pipelines?.[0]) {
        setSelectedPipelineId(data.pipelines[0].id);
      }
    } catch (e: any) {
      setFetchError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/pipelines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newPipelineName, isDefault: newPipelineDefault }),
      });
      if (!res.ok) throw new Error("Failed to create pipeline");
      fetchPipelines();
      setPipelineModalOpen(false);
      setNewPipelineName("");
      setNewPipelineDefault(false);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleCreateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPipelineId) return;
    try {
      const res = await fetch("/api/pipeline-stages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pipelineId: selectedPipelineId,
          name: newStageName,
          order: newStageOrder ? parseInt(newStageOrder) : undefined,
          probability: newStageProbability,
          isClosed: newStageIsClosed,
          isWon: newStageIsWon,
          color: newStageColor || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create stage");
      fetchPipelines();
      setStageModalOpen(false);
      setNewStageName("");
      setNewStageOrder("");
      setNewStageProbability(0);
      setNewStageIsClosed(false);
      setNewStageIsWon(false);
      setNewStageColor("");
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setDealError(null);
    const activePipelineId = dealForm.pipelineId || selectedPipelineId;
    const activePipelineObj = pipelines.find((p) => p.id === activePipelineId);
    const activeStageId = dealForm.stageId || activePipelineObj?.stages?.[0]?.id || "";
    if (!activePipelineId || !activeStageId) {
      setDealError("Please select a pipeline and stage (create a stage first if none exist).");
      return;
    }
    try {
      const payload = {
        name: dealForm.name,
        pipelineId: activePipelineId,
        stageId: activeStageId,
        customerId: dealForm.customerId || null,
        leadId: dealForm.leadId || null,
        value: Number(dealForm.value) || 0,
        probability: Number(dealForm.probability) || 0,
        expectedCloseDate: dealForm.expectedCloseDate
          ? new Date(dealForm.expectedCloseDate).toISOString()
          : null,
      };
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || err.error || "Failed to create deal");
      }
      fetchPipelines();
      setDealModalOpen(false);
      setDealForm({ name: "", pipelineId: "", stageId: "", customerId: "", leadId: "", value: 0, probability: 0, expectedCloseDate: "" });
    } catch (err: any) {
      setDealError(err.message || "Failed to create deal");
    }
  };

  const currentPipeline = pipelines.find((p) => p.id === selectedPipelineId);

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Sales Pipeline" description="Visualize and manage your sales deals" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Sales Pipeline" description="Manage your sales deals across stages" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={() => setPipelineModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> New Pipeline
            </Button>
            {currentPipeline && (
              <Button onClick={() => setStageModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" /> New Stage
              </Button>
            )}
            <Button variant="outline" onClick={fetchPipelines} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedPipelineId} onValueChange={setSelectedPipelineId}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select pipeline" />
              </SelectTrigger>
              <SelectContent>
                {pipelines.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} {p.isDefault && "(Default)"} ({p._count?.deals || 0} deals)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => {
                setDealError(null);
                setDealForm({
                  name: "",
                  pipelineId: selectedPipelineId || pipelines[0]?.id || "",
                  stageId: currentPipeline?.stages?.[0]?.id || "",
                  customerId: "",
                  leadId: "",
                  value: 0,
                  probability: currentPipeline?.stages?.[0]?.probability || 0,
                  expectedCloseDate: "",
                });
                setDealModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-2" /> New Deal
            </Button>
          </div>
        </div>

        {fetchError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {fetchError}
          </div>
        )}

        {/* Pipeline Board */}
        {currentPipeline ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {(currentPipeline.stages || []).map((stage) => (
              <Card key={stage.id} className="min-w-[320px] max-w-[320px] flex-1 h-[calc(100vh-300px)] flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">{stage.name}</CardTitle>
                    <Badge variant="secondary">{(stage.deals || []).length}</Badge>
                  </div>
                  <CardDescription className="text-xs">
                    Prob: {stage.probability}% {stage.isWon && "✓ Won"} {stage.isClosed && "🔒 Closed"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-0 space-y-2">
                  {(stage.deals || []).map((deal) => (
                    <div key={deal.id} className="p-3 border border-border/40 rounded-lg mb-2 bg-card">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{deal.name}</p>
                          <p className="text-xs text-muted-foreground">
                            ${(deal.value ?? 0).toLocaleString()} · {deal.probability}%
                          </p>
                          {deal.customer && (
                            <p className="text-xs text-primary mt-1">
                              {deal.customer.fullName}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {(stage.deals || []).length === 0 && (
                    <div className="px-3 py-8 text-center text-muted-foreground text-sm">
                      No deals in this stage
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-border/60">
            <CardContent className="py-12 text-center">
              <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No pipeline selected. Create a pipeline to get started.</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Pipeline Modal */}
      <Dialog open={pipelineModalOpen} onOpenChange={setPipelineModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Pipeline</DialogTitle>
            <DialogDescription>Create a new sales pipeline</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePipeline}>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="pipelineName">Pipeline Name *</Label>
                <Input
                  id="pipelineName"
                  value={newPipelineName}
                  onChange={(e) => setNewPipelineName(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={newPipelineDefault}
                  onChange={(e) => setNewPipelineDefault(e.target.checked)}
                  className="rounded border-border"
                />
                <Label htmlFor="isDefault">Set as default pipeline</Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPipelineModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Pipeline</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stage Modal */}
      <Dialog open={stageModalOpen} onOpenChange={setStageModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Stage</DialogTitle>
            <DialogDescription>Add a stage to "{currentPipeline?.name}"</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateStage}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="stageName">Stage Name *</Label>
                <Input id="stageName" value={newStageName} onChange={(e) => setNewStageName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stageOrder">Order</Label>
                <Input id="stageOrder" type="number" value={newStageOrder} onChange={(e) => setNewStageOrder(e.target.value)} placeholder="Auto-assigned" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stageProbability">Probability (%)</Label>
                <Input id="stageProbability" type="number" min={0} max={100} value={newStageProbability} onChange={(e) => setNewStageProbability(parseInt(e.target.value) || 0)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stageColor">Color (hex)</Label>
                <Input id="stageColor" value={newStageColor} onChange={(e) => setNewStageColor(e.target.value)} placeholder="#3b82f6" />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="isClosed" checked={newStageIsClosed} onChange={(e) => setNewStageIsClosed(e.target.checked)} className="rounded border-border" />
                <Label htmlFor="isClosed">Closed Stage</Label>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="isWon" checked={newStageIsWon} onChange={(e) => setNewStageIsWon(e.target.checked)} className="rounded border-border" />
                <Label htmlFor="isWon">Won Stage</Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setStageModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Stage</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Deal Modal */}
      <Dialog open={dealModalOpen} onOpenChange={setDealModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>New Deal</DialogTitle>
            <DialogDescription>Add a deal to your pipeline</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDeal}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dealName">Deal Name *</Label>
                <Input id="dealName" value={dealForm.name} onChange={(e) => setDealForm({...dealForm, name: e.target.value})} required />
              </div>
              <div className="space-y-1.5">
                <Label>Pipeline *</Label>
                <Select
                  value={dealForm.pipelineId || selectedPipelineId}
                  onValueChange={(val) => {
                    const p = pipelines.find((x) => x.id === val);
                    setDealForm({
                      ...dealForm,
                      pipelineId: val,
                      stageId: p?.stages?.[0]?.id || "",
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select pipeline" />
                  </SelectTrigger>
                  <SelectContent>
                    {pipelines.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Stage *</Label>
                <Select
                  value={dealForm.stageId}
                  onValueChange={(val) => setDealForm({ ...dealForm, stageId: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {(pipelines.find((p) => p.id === (dealForm.pipelineId || selectedPipelineId))?.stages || []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dealValue">Value ($)</Label>
                <Input id="dealValue" type="number" min={0} step={0.01} value={dealForm.value} onChange={(e) => setDealForm({...dealForm, value: parseFloat(e.target.value) || 0})} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dealProbability">Probability (%)</Label>
                <Input id="dealProbability" type="number" min={0} max={100} value={dealForm.probability} onChange={(e) => setDealForm({...dealForm, probability: parseInt(e.target.value) || 0})} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dealExpectedClose">Expected Close Date</Label>
                <Input id="dealExpectedClose" type="date" value={dealForm.expectedCloseDate} onChange={(e) => setDealForm({...dealForm, expectedCloseDate: e.target.value})} />
              </div>
            </div>
            {dealError && (
              <div className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                {dealError}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDealModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create Deal</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
