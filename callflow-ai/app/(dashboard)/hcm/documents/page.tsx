"use client";
// app/(dashboard)/hcm/documents/page.tsx
// Employee Documents Management

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Upload, Trash2, FileText } from "lucide-react";
import { toast } from "sonner";

export default function EmployeeDocumentsPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState("contract");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    try {
      const [dRes, eRes] = await Promise.all([
        fetch("/api/hcm/documents"),
        fetch("/api/hcm/employees?pageSize=100"),
      ]);
      if (dRes.ok) setDocuments((await dRes.json()).documents || []);
      if (eRes.ok) setEmployees((await eRes.json()).employees || []);
    } catch {
      toast.error("Failed to load employee documents");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !employeeId || !title) {
      toast.error("Employee, title, and file are required");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("employeeId", employeeId);
      fd.append("title", title);
      fd.append("documentType", documentType);
      fd.append("file", file);
      const res = await fetch("/api/hcm/documents", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json()).message || "Upload failed");
      toast.success("Document uploaded");
      setTitle("");
      setFile(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/hcm/documents?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Document deleted");
      load();
    } else {
      toast.error("Failed to delete document");
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Employee Documents" description="Securely store contracts, ID proofs, offer letters & appraisals" />
      <div className="space-y-6 p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Upload className="h-4 w-4" /> Upload Employee Document</CardTitle>
            <CardDescription>PDF, Word, TXT, PNG, or JPEG (max 20MB)</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <Label className="text-xs">Employee</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required>
                  <option value="">Select employee</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs">Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Employment Contract" required />
              </div>
              <div>
                <Label className="text-xs">Type</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                  {["contract", "id_proof", "certificate", "offer_letter", "appraisal", "other"].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs">File</Label>
                <Input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} required />
              </div>
              <Button type="submit" size="sm" disabled={uploading} className="sm:col-span-4 w-fit gap-1.5">
                <Upload className="h-3.5 w-3.5" /> {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileText className="h-4 w-4" /> Stored Documents ({documents.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No employee documents uploaded yet.</p>
            ) : documents.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded border border-border p-3 text-sm">
                <div>
                  <p className="font-medium">{d.title} <Badge variant="outline" className="ml-2 text-[10px]">{d.documentType}</Badge></p>
                  <p className="text-xs text-muted-foreground">
                    {d.employee?.firstName} {d.employee?.lastName} · {d.fileName} ({Math.round(d.fileSize / 1024)} KB)
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(d.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
