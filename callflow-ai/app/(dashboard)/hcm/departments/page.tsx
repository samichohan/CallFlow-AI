"use client";
// app/(dashboard)/hcm/departments/page.tsx
// Department Management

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
  Building2, Building, Plus, Search, Edit2, Trash2, Users, ChevronLeft, ChevronRight,
  AlertCircle, RefreshCw
} from "lucide-react";
import { statusColor } from "@/lib/utils";

interface Department {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  headId: string | null;
  parentId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  head: { id: string; firstName: string; lastName: string; employeeId: string } | null;
  parent: { id: string; name: string } | null;
  children: { id: string; name: string }[];
  _count: {
    employees: number;
    designations: number;
    jobPostings: number;
  };
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });

  // Form Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    headId: "",
    parentId: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Departments for parent dropdown
  const [allDepartments, setAllDepartments] = useState<{ id: string; name: string }[]>([]);
  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string; employeeId: string }[]>([]);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      if (search) params.append("q", search);
      if (activeFilter) params.append("isActive", activeFilter);

      const res = await fetch(`/api/hcm/departments?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load departments");
      const data = await res.json();
      setDepartments(data.departments);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (e: any) {
      console.error("Fetch departments failed:", e);
      setFetchError(e.message || "Failed to load departments");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.pageSize, search, activeFilter]);

  const fetchReferenceData = async () => {
    try {
      const [deptRes, empRes] = await Promise.all([
        fetch("/api/hcm/departments?pageSize=200"),
        fetch("/api/hcm/employees?pageSize=200&isActive=true"),
      ]);

      if (deptRes.ok) { const data = await deptRes.json(); setAllDepartments(data.departments); }
      if (empRes.ok) { const data = await empRes.json(); setEmployees(data.employees.map((e: any) => ({ id: e.id, firstName: e.firstName, lastName: e.lastName, employeeId: e.employeeId }))); }
    } catch (e) {
      console.error("Fetch reference data failed:", e);
    }
  };

  useEffect(() => {
    fetchDepartments();
    fetchReferenceData();
  }, [fetchDepartments]);

  const handleOpenAdd = () => {
    setEditingDepartment(null);
    setFormData({ name: "", description: "", headId: "", parentId: "" });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (d: Department) => {
    setEditingDepartment(d);
    setFormData({
      name: d.name,
      description: d.description || "",
      headId: d.headId || "",
      parentId: d.parentId || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formData.name.trim()) {
      setFormError("Department name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingDepartment ? `/api/hcm/departments/${editingDepartment.id}` : "/api/hcm/departments";
      const method = editingDepartment ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save department");

      setModalOpen(false);
      fetchDepartments();
    } catch (err: any) {
      setFormError(err.message || "Failed to save");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/hcm/departments/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      fetchDepartments();
    } catch (err) {
      console.error("Delete department error:", err);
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
        title="Departments"
        description="Manage organizational departments, heads, and hierarchy"
      />

      <div className="space-y-6 p-6">
        {/* Actions & Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 max-w-lg">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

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
            Add Department
          </Button>
        </div>

        {/* Error Banner */}
        {fetchError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Department Table */}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex h-48 items-center justify-center">
                <RefreshCw className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : departments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
                <Building2 className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="font-semibold text-foreground">No departments found</p>
                <p>Try modifying your search or click 'Add Department' above.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Head</th>
                        <th className="px-4 py-3">Parent</th>
                        <th className="px-4 py-3">Employees</th>
                        <th className="px-4 py-3">Designations</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {departments.map((d) => (
                        <tr key={d.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-foreground">{d.name}</p>
                            {d.description && <p className="text-[11px] text-muted-foreground">{d.description}</p>}
                          </td>
                          <td className="px-4 py-3">
                            {d.head ? (
                              <>
                                <p className="font-medium">{d.head.firstName} {d.head.lastName}</p>
                                <p className="text-[11px] text-muted-foreground font-mono">{d.head.employeeId}</p>
                              </>
                            ) : (
                              <span className="text-muted-foreground text-xs">No head assigned</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{d.parent?.name || "—"}</td>
                          <td className="px-4 py-3">{d._count?.employees ?? 0}</td>
                          <td className="px-4 py-3">{d._count?.designations ?? 0}</td>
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
                                title="Edit Department"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => setDeleteTarget(d)}
                                title="Deactivate Department"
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
                      Page {pagination.page} of {pagination.totalPages} • {pagination.total} departments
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

      {/* Add / Edit Department Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingDepartment ? "Edit Department" : "Add New Department"}</DialogTitle>
            <DialogDescription className="text-xs">
              Create or update a department in the organizational structure.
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
              <Label className="text-xs">Department Name *</Label>
              <Input
                required
                placeholder="Engineering"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input
                placeholder="Engineering department responsible for product development"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Department Head</Label>
              <Select value={formData.headId} onValueChange={(val) => setFormData({ ...formData, headId: val })}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select department head (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No head assigned</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeId})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Parent Department</Label>
              <Select value={formData.parentId} onValueChange={(val) => setFormData({ ...formData, parentId: val })}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select parent department (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No parent (top level)</SelectItem>
                  {allDepartments
                    .filter(d => d.id !== (editingDepartment?.id || ""))
                    .map((d) => (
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
                {submitting ? "Saving..." : editingDepartment ? "Save Changes" : "Create Department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Deactivate Department</DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to deactivate <strong>{deleteTarget?.name}</strong>?
              This will set the department as inactive. Departments with employees or sub-departments cannot be deactivated.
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