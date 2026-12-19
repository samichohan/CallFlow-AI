"use client";
// app/(dashboard)/deals/page.tsx
// Deals List View

import { useState, useEffect } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, Search, Edit2, Trash2, RefreshCw, DollarSign, Target, Users, Calendar, Eye
} from "lucide-react";
import { Deal } from "@/types";

export default function DealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [pipelines, setPipelines] = useState<Array<{ id: string; name: string; stages: Array<{ id: string; name: string; probability: number }> }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");

  // Form Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    pipelineId: "",
    stageId: "",
    customerId: "",
    leadId: "",
    value: 0,
    probability: 0,
    expectedCloseDate: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // View Modal
  const [viewDeal, setViewDeal] = useState<Deal | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Deal | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchDeals = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (stageFilter) params.append("stageId", stageFilter);

      const res = await fetch(`/api/deals?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load deals");
      const data = await res.json();
      setDeals(data.deals || []);
    } catch (e: any) {
      console.error("Fetch deals failed:", e);
      setFetchError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const openViewModal = async (deal: Deal) => {
    setViewLoading(true);
    try {
      const res = await fetch(`/api/deals/${deal.id}`);
      if (!res.ok) throw new Error("Failed to load deal details");
      const data = await res.json();
      setViewDeal(data.deal);
    } catch (e: any) {
      console.error("View deal failed:", e);
    } finally {
      setViewLoading(false);
    }
  };

  useEffect(() => {
    fetchDeals();
  }, [search, stageFilter]);

  useEffect(() => {
    fetch("/api/pipelines")
      .then((res) => (res.ok ? res.json() : { pipelines: [] }))
      .then((data) => setPipelines(data.pipelines || []))
      .catch(() => {});
  }, []);

  const handleOpenCreate = () => {
    setEditingDeal(null);
    const defaultPipeline = pipelines[0];
    const defaultStage = defaultPipeline?.stages?.[0];
    setFormData({
      name: "",
      pipelineId: defaultPipeline?.id || "",
      stageId: defaultStage?.id || "",
      customerId: "",
      leadId: "",
      value: 0,
      probability: defaultStage?.probability || 0,
      expectedCloseDate: "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (deal: Deal) => {
    setEditingDeal(deal);
    setFormData({
      name: deal.name,
      pipelineId: deal.pipelineId,
      stageId: deal.stageId,
      customerId: deal.customer?.id || "",
      leadId: deal.lead?.id || "",
      value: deal.value,
      probability: deal.probability,
      expectedCloseDate: deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toISOString().split('T')[0] : "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");

    try {
      const url = editingDeal ? `/api/deals/${editingDeal.id}` : "/api/deals";
      const method = editingDeal ? "PUT" : "POST";

      const payload = {
        ...formData,
        customerId: formData.customerId || null,
        leadId: formData.leadId || null,
        value: Number(formData.value) || 0,
        probability: Number(formData.probability) || 0,
        expectedCloseDate: formData.expectedCloseDate
          ? new Date(formData.expectedCloseDate).toISOString()
          : null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to save deal");
      }

      setModalOpen(false);
      fetchDeals();
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = (deal: Deal) => setDeleteTarget(deal);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/deals/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete deal");
      fetchDeals();
    } catch (err: any) {
      console.error("Delete deal failed:", err);
    } finally {
      setDeleteTarget(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Deals" description="Manage and track your sales deals" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Deals" description="Track and manage your sales deals" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4 mr-2" /> New Deal
            </Button>
            <Button variant="outline" onClick={fetchDeals} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search deals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by stage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Stages</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {fetchError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {fetchError}
          </div>
        )}

        {/* Deals List */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle>Deals ({deals.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {deals.length === 0 ? (
              <div className="text-center py-12">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No deals found. Click "New Deal" to add your first deal.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {deals.map((deal) => (
                  <div
                    key={deal.id}
                    className="p-4 border border-border/40 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg">{deal.name}</h3>
                          <Badge variant="default">
                            ${deal.value.toLocaleString()}
                          </Badge>
                          {deal.stage && (
                            <Badge variant="secondary">{deal.stage.name}</Badge>
                          )}
                          <Badge variant="outline">{deal.probability}%</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Pipeline: {deal.pipeline?.name || "—"}
                          {deal.customer && ` · Customer: ${deal.customer.fullName}`}
                          {deal.lead && ` · From Lead: ${deal.lead.fullName}`}
                        </p>
                        {deal.expectedCloseDate && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Expected Close: {new Date(deal.expectedCloseDate).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openViewModal(deal)}
                        >
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(deal)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => confirmDelete(deal)}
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
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{editingDeal ? "Edit Deal" : "New Deal"}</DialogTitle>
            <DialogDescription>
              {editingDeal ? "Update deal information" : "Add a new deal to your pipeline"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="dealName">Deal Name *</Label>
                <Input
                  id="dealName"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Pipeline *</Label>
                <Select
                  value={formData.pipelineId}
                  onValueChange={(val) => {
                    const p = pipelines.find((x) => x.id === val);
                    setFormData({
                      ...formData,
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
                  value={formData.stageId}
                  onValueChange={(val) => setFormData({ ...formData, stageId: val })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select stage" />
                  </SelectTrigger>
                  <SelectContent>
                    {(pipelines.find((p) => p.id === formData.pipelineId)?.stages || []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dealValue">Value ($)</Label>
                <Input
                  id="dealValue"
                  type="number"
                  min={0}
                  step={0.01}
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dealProbability">Probability (%)</Label>
                <Input
                  id="dealProbability"
                  type="number"
                  min={0}
                  max={100}
                  value={formData.probability}
                  onChange={(e) => setFormData({ ...formData, probability: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dealExpectedClose">Expected Close Date</Label>
                <Input
                  id="dealExpectedClose"
                  type="date"
                  value={formData.expectedCloseDate}
                  onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
                />
              </div>
            </div>
            {formError && (
              <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                {formError}
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : (editingDeal ? "Update Deal" : "Create Deal")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Modal */}
      <Dialog open={!!viewDeal} onOpenChange={() => setViewDeal(null)}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{viewDeal?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4" style={{ display: viewLoading ? "none" : "block" }}>
            {viewLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">Value</span> <p>${(viewDeal?.value ?? 0).toLocaleString()}</p></div>
                <div><span className="text-muted-foreground">Probability</span> <p>{viewDeal?.probability}%</p></div>
                <div><span className="text-muted-foreground">Pipeline</span> <p>{viewDeal?.pipeline?.name || "—"}</p></div>
                <div><span className="text-muted-foreground">Stage</span> <p>{viewDeal?.stage?.name || "—"}</p></div>
                <div><span className="text-muted-foreground">Customer</span> <p>{viewDeal?.customer?.fullName || "—"}</p></div>
                <div><span className="text-muted-foreground">Lead</span> <p>{viewDeal?.lead?.fullName || "—"}</p></div>
                <div><span className="text-muted-foreground">Expected Close</span> <p>{viewDeal?.expectedCloseDate ? new Date(viewDeal.expectedCloseDate).toLocaleDateString() : "—"}</p></div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Deal</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteTarget?.name}"? This action cannot be undone.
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
