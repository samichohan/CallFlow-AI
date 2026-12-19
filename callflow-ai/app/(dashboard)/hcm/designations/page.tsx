"use client";
// app/(dashboard)/hcm/designations/page.tsx
// Designation Management

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Briefcase, Plus, Search, Edit2, Trash2, Building2, ChevronLeft, ChevronRight,
  AlertCircle, RefreshCw
} from "lucide-react";

interface Designation {
  id: string;
  organizationId: string;
  name: string;
  level: number | null;
  departmentId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  department: { id: string; name: string } | null;
  _count: {
    employees: number;
    jobPostings: number;
  };
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export default function DesignationsPage() {
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });

  // Form Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDesignation, setEditingDesignation] = useState<Designation | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    level: "",
    departmentId: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Designation | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Departments for dropdown
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);

  const fetchDesignations = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      if (search) params.append("q", search);
      if (departmentFilter) params.append("departmentId", departmentFilter);
      if (activeFilter) params.append("isActive", activeFilter);

      const res = await fetch(`/api/hcm/designations?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load designations");
      const data = await res.json();
      setDesignations(data.designations);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (e: any) {
      console.error("Fetch designations failed:", e);
      setFetchError(e.message || "Failed to load designations");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.pageSize, search, departmentFilter, activeFilter]);

  const fetchReferenceData = async () => {
    try {
      const deptRes = await fetch("/api/hcm/departments?pageSize=200");
      if (deptRes.ok) { const data = await deptRes.json(); setDepartments(data.departments); }
    } catch (e) {
      console.error("Fetch reference data failed:", e);
    }
  };

  useEffect(() => {
    fetchDesignations();
    fetchReferenceData();
  }, [fetchDesignations]);

  const handleOpenAdd = () => {
    setEditingDesignation(null);
    setFormData({ name: "", level: "", departmentId: "" });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (d: Designation) => {
    setEditingDesignation(d);
    setFormData({
      name: d.name,
      level: d.level?.toString() || "",
      departmentId: d.departmentId || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formData.name.trim()) {
      setFormError("Designation name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingDesignation ? `/api/hcm/designations/${editingDesignation.id}` : "/api/hcm/designations";
      const method = editingDesignation ? "PUT" : "POST";

      const apiData: any = { ...formData };
      if (formData.level) apiData.level = parseInt(formData.level);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save designation");

      setModalOpen(false);
      fetchDesignations();
    } catch (err: any) {
      setFormError(err.message || "Failed to save");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/hcm/designations/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      fetchDesignations();
    } catch (err) {
      console.error("Delete designation error:", err);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPagination(prev => ({ ...prev, page: newPage }));
    }
  };

  return (
    <div className="flex flex-col">
      <Header
        title="Designations"
        description="Manage job titles, levels, and department associations"
      />

      <div className="space-y-6 p-6">
        {/* Actions & Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 max-w-lg">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-48 h-9 text-xs">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={activeFilter} onValueChange={setActiveFilter}>
              <SelectTrigger className="w-28 h-9 text-xs">
                <SelectValue placeholder="Active" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="true">Active Only</SelectItem>
                <SelectItem value="false">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button onClick={handleOpenAdd} size="sm" className="gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Designation
          </Button>
        </div>

        {/* Error Banner */}
        {fetchError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Designation Table */}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex h-48 items-center justify-center">
                <RefreshCw className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : designations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
                <Briefcase className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="font-semibold text-foreground">No designations found</p>
                <p>Try modifying your search or click 'Add Designation' above.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr>
                        <th className="px-4 py-3">Designation</th>
                        <th className="px-4 py-3">Level</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Employees</th>
                        <th className="px-4 py-3">Job Postings</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {designations.map((d) => (
                        <tr key={d.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-foreground">{d.name}</p>
                          </td>
                          <td className="px-4 py-3">{d.level !== null ? d.level : "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground">{d.department?.name || "—"}</td>
                          <td className="px-4 py-3">{d._count?.employees ?? 0}</td>
                          <td className="px-4 py-3">{d._count?.jobPostings ?? 0}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className={d.isActive ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-50 text-gray-700 border-gray-200"}>
                              {d.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => handleOpenEdit(d)}
                                title="Edit Designation"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => setDeleteTarget(d)}
                                title="Deactivate Designation"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
                    <p className="text-xs text-muted-foreground">
                      Page {pagination.page} of {pagination.totalPages} • {pagination.total} designations
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handlePageChange(pagination.page - 1)}
                        disabled={pagination.page === 1}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handlePageChange(pagination.page + 1)}
                        disabled={pagination.page === pagination.totalPages}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add / Edit Designation Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDesignation ? "Edit Designation" : "Add New Designation"}</DialogTitle>
            <DialogDescription className="text-xs">
              Create or update a job title/designation in the organization.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && (
              <div className="flex items-center gap-2 rounded bg-destructive/10 p-2.5 text-xs text-destructive">
                <AlertCircle className="h-4 w-4" />
                {formError}
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Designation Name *</Label>
              <Input
                required
                placeholder="Senior Software Engineer"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Level (1-10)</Label>
              <Input
                type="number"
                min="1"
                max="10"
                placeholder="5"
                value={formData.level}
                onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Department</Label>
              <Select value={formData.departmentId} onValueChange={(val) => setFormData({ ...formData, departmentId: val })}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select department (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No department</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Saving..." : editingDesignation ? "Save Changes" : "Create Designation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Deactivate Designation</DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to deactivate <strong>{deleteTarget?.name}</strong>?
              This will set the designation as inactive. Designations with employees cannot be deactivated.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Confirm Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}