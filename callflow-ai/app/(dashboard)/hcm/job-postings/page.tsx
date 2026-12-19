"use client";
// app/(dashboard)/hcm/job-postings/page.tsx
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Briefcase, Plus, Search, Edit2, Trash2, ChevronLeft, ChevronRight, AlertCircle, RefreshCw } from "lucide-react";

interface JobPosting {
  id: string;
  title: string;
  description: string;
  status: string;
  openings: number;
  department: { id: string; name: string } | null;
  designation: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
  createdBy: { id: string; firstName: string; lastName: string };
  _count: { applications: number };
  createdAt: string;
}

interface Pagination { page: number; pageSize: number; total: number; totalPages: number; }

export default function JobPostingsPage() {
  const [jobPostings, setJobPostings] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJobPosting, setEditingJobPosting] = useState<JobPosting | null>(null);
  const [formData, setFormData] = useState({ title: "", description: "", status: "draft", openings: "1", departmentId: "", designationId: "", branchId: "" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JobPosting | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);

  const fetchJobPostings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      if (search) params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      if (departmentFilter) params.append("departmentId", departmentFilter);
      const res = await fetch(`/api/hcm/job-postings?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load job postings");
      const data = await res.json();
      setJobPostings(data.jobPostings);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (e: any) { setFetchError(e.message || "Failed to load job postings"); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.pageSize, search, statusFilter, departmentFilter]);

  useEffect(() => { fetchJobPostings(); }, [fetchJobPostings]);

  const handleOpenAdd = () => { setEditingJobPosting(null); setFormData({ title: "", description: "", status: "draft", openings: "1", departmentId: "", designationId: "", branchId: "" }); setFormError(""); setModalOpen(true); };
  const handleOpenEdit = (j: JobPosting) => { setEditingJobPosting(j); setFormData({ title: j.title, description: j.description, status: j.status, openings: j.openings.toString(), departmentId: j.department?.id || "", designationId: j.designation?.id || "", branchId: j.branch?.id || "" }); setFormError(""); setModalOpen(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!formData.title.trim()) { setFormError("Title is required"); return; }
    setSubmitting(true);
    try {
      const url = editingJobPosting ? `/api/hcm/job-postings/${editingJobPosting.id}` : "/api/hcm/job-postings";
      const method = editingJobPosting ? "PUT" : "POST";
      const apiData: any = { ...formData, openings: parseInt(formData.openings) };
      Object.keys(apiData).forEach(k => { if (apiData[k] === "") apiData[k] = undefined; });
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(apiData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save job posting");
      setModalOpen(false);
      fetchJobPostings();
    } catch (err: any) { setFormError(err.message || "Failed to save"); }
    finally { setSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/hcm/job-postings/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      fetchJobPostings();
    } catch (e) { console.error("Delete error:", e); }
  };

  const handlePageChange = (np: number) => { if (np >= 1 && np <= pagination.totalPages) setPagination(prev => ({ ...prev, page: np })); };

  const statusColor = (s: string) => {
    const map: Record<string, string> = { draft: "bg-gray-100 text-gray-700", published: "bg-green-100 text-green-700", closed: "bg-red-100 text-red-700", filled: "bg-blue-100 text-blue-700" };
    return map[s] || "bg-gray-100 text-gray-700";
  };

  return (
    <div className="flex flex-col">
      <Header title="Job Postings" description="Manage job openings and recruitment" />
      <div className="space-y-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 max-w-lg">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by title..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9 text-xs" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 h-9 text-xs"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="filled">Filled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleOpenAdd} size="sm" className="gap-1.5 text-xs"><Plus className="h-3.5 w-3.5" /> Add Job Posting</Button>
        </div>
        {fetchError && <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{fetchError}</div>}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? <div className="flex h-48 items-center justify-center"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : jobPostings.length === 0 ? <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground"><Briefcase className="h-8 w-8 text-muted-foreground/50 mb-2" /><p className="font-semibold text-foreground">No job postings found</p></div> : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Openings</th><th className="px-4 py-3">Applications</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {jobPostings.map((j) => (
                        <tr key={j.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3"><p className="font-semibold text-foreground">{j.title}</p></td>
                          <td className="px-4 py-3 text-muted-foreground">{j.department?.name || "—"}</td>
                          <td className="px-4 py-3">{j.openings}</td>
                          <td className="px-4 py-3">{j._count?.applications ?? 0}</td>
                          <td className="px-4 py-3"><Badge variant="outline" className={statusColor(j.status)}>{j.status.toUpperCase()}</Badge></td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenEdit(j)}><Edit2 className="h-3.5 w-3.5" /></Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(j)}><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pagination.totalPages > 1 && <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
                  <p className="text-xs text-muted-foreground">Page {pagination.page} of {pagination.totalPages} • {pagination.total} job postings</p>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page === 1}><ChevronLeft className="h-3.5 w-3.5" /></Button>
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page === pagination.totalPages}><ChevronRight className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>}
              </>
            )}
          </CardContent>
        </Card>
      </div>
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingJobPosting ? "Edit Job Posting" : "Add New Job Posting"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="flex items-center gap-2 rounded bg-destructive/10 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="space-y-1"><Label className="text-xs">Title *</Label><Input required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="h-8 text-xs" /></div>
            <div className="space-y-1"><Label className="text-xs">Description *</Label><Input required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="h-8 text-xs" /></div>
            <div className="space-y-1"><Label className="text-xs">Status</Label><Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="closed">Closed</SelectItem><SelectItem value="filled">Filled</SelectItem></SelectContent>
            </Select></div>
            <div className="space-y-1"><Label className="text-xs">Openings</Label><Input type="number" value={formData.openings} onChange={(e) => setFormData({ ...formData, openings: e.target.value })} className="h-8 text-xs" /></div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={submitting}>{submitting ? "Saving..." : editingJobPosting ? "Save Changes" : "Create Job Posting"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Confirm Delete Job Posting</DialogTitle><DialogDescription className="text-xs">Are you sure you want to delete {deleteTarget?.title}?</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>Confirm Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}