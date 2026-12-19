"use client";
// app/(dashboard)/documents/page.tsx
// Document Management - upload, list, and manage documents for RAG

import { useState, useEffect } from "react";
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
  FileText, Upload, Search, RefreshCw, Eye, Trash2, Download, AlertCircle, CheckCircle2, Clock
} from "lucide-react";
import { Document } from "@/types";

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Upload Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // View Modal
  const [viewDoc, setViewDoc] = useState<Document | null>(null);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (statusFilter && statusFilter !== "all") params.append("status", statusFilter);
      params.append("page", page.toString());
      params.append("limit", "20");

      const res = await fetch(`/api/documents?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load documents");
      const data = await res.json();
      setDocuments(data.documents || []);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (e: any) {
      console.error("Fetch documents failed:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [page, statusFilter, search]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (!uploadTitle) setUploadTitle(file.name);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", uploadTitle);
      formData.append("description", uploadDescription);

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }

      setUploadProgress(100);
      setUploadOpen(false);
      setSelectedFile(null);
      setUploadTitle("");
      setUploadDescription("");
      fetchDocuments();
    } catch (err: any) {
      console.error("Upload failed:", err);
      alert(err.message);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/documents/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete document");
      fetchDocuments();
    } catch (err: any) {
      console.error("Delete failed:", err);
    } finally {
      setDeleteTarget(null);
    }
  };

  const statusConfig: Record<string, { variant: string; icon: any }> = {
    uploaded: { variant: "secondary", icon: Clock },
    processing: { variant: "outline", icon: Clock },
    ready: { variant: "default", icon: CheckCircle2 },
    failed: { variant: "destructive", icon: AlertCircle },
  };

  const statusLabels: Record<string, string> = {
    uploaded: "Uploaded",
    processing: "Processing",
    ready: "Ready",
    failed: "Failed",
  };

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Documents" description="Upload and manage documents for knowledge base" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Documents" description="Upload documents for AI knowledge base and RAG" />

      <div className="space-y-6 p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4 mr-2" /> Upload Document
            </Button>
            <Button variant="outline" onClick={fetchDocuments} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="uploaded">Uploaded</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="ready">Ready</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Documents List */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4" /> Documents ({documents.length})
            </CardTitle>
            <CardDescription>Documents ready for AI knowledge base</CardDescription>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <div className="text-center py-12">
                <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No documents uploaded yet. Click "Upload Document" to get started.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => {
                  const config = statusConfig[doc.status] || statusConfig.uploaded;
                  const StatusIcon = config.icon;
                  return (
                    <div key={doc.id} className="p-4 border border-border/40 rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-lg">{doc.title}</h3>
                            <Badge variant={config.variant as any}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {statusLabels[doc.status] || doc.status}
                            </Badge>
                            {doc.chunkCount > 0 && (
                              <Badge variant="secondary">{doc.chunkCount} chunks</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {doc.fileName} · {formatFileSize(doc.fileSize)} · {doc.mimeType}
                          </p>
                          {doc.description && (
                            <p className="text-xs text-muted-foreground mt-1">{doc.description}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            Uploaded by {doc.uploader?.name || "Unknown"} · {new Date(doc.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setViewDoc(doc)}
                          >
                            <Eye className="h-4 w-4 mr-1" /> View
                          </Button>
                          {doc.status === "ready" && (
                            <a
                              href={
                                doc.downloadUrl ||
                                `/api/documents/download?key=${encodeURIComponent(doc.s3Key)}&filename=${encodeURIComponent(doc.fileName)}`
                              }
                              download={doc.fileName}
                            >
                              <Button variant="outline" size="sm">
                                <Download className="h-4 w-4 mr-1" /> Download
                              </Button>
                            </a>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteTarget(doc)}
                            disabled={doc.status === "processing"}
                          >
                            <Trash2 className="h-4 w-4 mr-1" /> Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-6">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                >
                  Next
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upload Modal */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>Add a document to your knowledge base for AI retrieval</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpload}>
            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="file">File *</Label>
                <Input
                  id="file"
                  type="file"
                  onChange={handleFileSelect}
                  required
                  disabled={uploading}
                />
                <p className="text-xs text-muted-foreground">
                  Supported: PDF, DOCX, TXT, MD, HTML, JSON, CSV (max 50MB)
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <textarea
                  id="description"
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-md border border-border bg-background"
                  rows={3}
                />
              </div>
              {uploading && (
                <div className="space-y-2">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    Uploading... {uploadProgress}%
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)} disabled={uploading}>
                Cancel
              </Button>
              <Button type="submit" disabled={uploading || !selectedFile}>
                {uploading ? "Uploading..." : "Upload Document"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Modal */}
      <Dialog open={!!viewDoc} onOpenChange={() => setViewDoc(null)}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{viewDoc?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-muted-foreground">File Name</span> <p>{viewDoc?.fileName}</p></div>
              <div><span className="text-muted-foreground">Type</span> <p>{viewDoc?.mimeType}</p></div>
              <div><span className="text-muted-foreground">Size</span> <p>{formatFileSize(viewDoc?.fileSize || 0)}</p></div>
              <div><span className="text-muted-foreground">Status</span>
                <p>
                  <Badge variant={(statusConfig[viewDoc?.status || "uploaded"]?.variant || "secondary") as any}>
                    {statusLabels[viewDoc?.status || ""] || viewDoc?.status}
                  </Badge>
                </p></div>
              <div><span className="text-muted-foreground">Chunks</span> <p>{viewDoc?.chunkCount || 0}</p></div>
              <div><span className="text-muted-foreground">Uploaded</span> <p>{viewDoc?.createdAt ? new Date(viewDoc.createdAt).toLocaleDateString() : "—"}</p></div>
            </div>
            {viewDoc?.description && (
              <div className="pt-4 border-t">
                <p className="text-sm text-muted-foreground">{viewDoc.description}</p>
              </div>
            )}
            {viewDoc?.processingError && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                Processing Error: {viewDoc.processingError}
              </div>
            )}
          </div>
          <DialogFooter>
            {viewDoc?.downloadUrl && viewDoc.status === "ready" && (
              <a href={viewDoc.downloadUrl} download>
                <Button variant="outline">Download</Button>
              </a>
            )}
            <Button onClick={() => setViewDoc(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Document</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{deleteTarget?.title}"? This will also remove it from the knowledge base.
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

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}
