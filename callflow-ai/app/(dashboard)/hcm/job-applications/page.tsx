"use client";
import { useState, useEffect, useCallback } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Edit2, ChevronLeft, ChevronRight, AlertCircle, RefreshCw } from "lucide-react";

interface JobApplication {
  id: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string | null;
  status: string;
  jobPosting: { id: string; title: string };
  appliedAt: string;
}

interface Pagination { page: number; pageSize: number; total: number; totalPages: number; }

export default function JobApplicationsPage() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApplication, setEditingApplication] = useState<JobApplication | null>(null);
  const [formData, setFormData] = useState({ status: "applied" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      if (search) params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      const res = await fetch(`/api/hcm/job-applications?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load applications");
      const data = await res.json();
      setApplications(data.jobApplications);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (e: any) { setFetchError(e.message || "Failed to load applications"); }
    finally { setLoading(false); }
  }, [pagination.page, pagination.pageSize, search, statusFilter]);

  useEffect(() => { fetchApplications(); }, [fetchApplications]);

  const handleOpenEdit = (a: JobApplication) => { setEditingApplication(a); setFormData({ status: a.status }); setFormError(""); setModalOpen(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/hcm/job-applications/${editingApplication!.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setModalOpen(false);
      fetchApplications();
    } catch (err: any) { setFormError(err.message || "Failed to update"); }
    finally { setSubmitting(false); }
  };

  const handlePageChange = (np: number) => { if (np >= 1 && np <= pagination.totalPages) setPagination(prev => ({ ...prev, page: np })); };

  const statusColor = (s: string) => {
    const map: Record<string, string> = { applied: "bg-blue-100 text-blue-700", screening: "bg-yellow-100 text-yellow-700", interviewed: "bg-purple-100 text-purple-700", offered: "bg-orange-100 text-orange-700", hired: "bg-green-100 text-green-700", rejected: "bg-red-100 text-red-700", withdrawn: "bg-gray-100 text-gray-700" };
    return map[s] || "bg-gray-100 text-gray-700";
  };

  return (
    <div className="flex flex-col">
      <Header title="Job Applications" description="Manage candidate applications" />
      <div className="space-y-6 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 max-w-lg">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by candidate name/email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9 text-xs" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40 h-9 text-xs"><SelectValue placeholder="All Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="applied">Applied</SelectItem>
                <SelectItem value="screening">Screening</SelectItem>
                <SelectItem value="interviewed">Interviewed</SelectItem>
                <SelectItem value="offered">Offered</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {fetchError && <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{fetchError}</div>}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? <div className="flex h-48 items-center justify-center"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : applications.length === 0 ? <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">No applications found</div> : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr><th className="px-4 py-3">Candidate</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Job</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Applied</th><th className="px-4 py-3 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {applications.map((a) => (
                        <tr key={a.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3"><p className="font-semibold text-foreground">{a.candidateName}</p></td>
                          <td className="px-4 py-3 text-muted-foreground">{a.candidateEmail}</td>
                          <td className="px-4 py-3">{a.jobPosting.title}</td>
                          <td className="px-4 py-3"><Badge variant="outline" className={statusColor(a.status)}>{a.status.toUpperCase()}</Badge></td>
                          <td className="px-4 py-3">{new Date(a.appliedAt).toLocaleDateString()}</td>
                          <td className="px-4 py-3 text-right">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenEdit(a)}><Edit2 className="h-3.5 w-3.5" /></Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {pagination.totalPages > 1 && <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
                  <p className="text-xs text-muted-foreground">Page {pagination.page} of {pagination.totalPages}</p>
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
          <DialogHeader><DialogTitle>Update Application Status</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="flex items-center gap-2 rounded bg-destructive/10 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="space-y-1"><Label className="text-xs">Status</Label><Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="applied">Applied</SelectItem>
                <SelectItem value="screening">Screening</SelectItem>
                <SelectItem value="interviewed">Interviewed</SelectItem>
                <SelectItem value="offered">Offered</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
              </SelectContent>
            </Select></div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={submitting}>{submitting ? "Saving..." : "Update"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}