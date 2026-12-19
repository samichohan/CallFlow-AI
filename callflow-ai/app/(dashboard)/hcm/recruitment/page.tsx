"use client";
// app/(dashboard)/hcm/recruitment/page.tsx
// Recruitment & Applicant Tracking System (ATS)

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Plus, Briefcase, Users, Calendar } from "lucide-react";
import { toast } from "sonner";

export default function RecruitmentPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [interviews, setInterviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("Remote");
  const [openings, setOpenings] = useState("1");
  const [resumeAppId, setResumeAppId] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [parsedPreview, setParsedPreview] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [jRes, aRes, iRes] = await Promise.all([
        fetch("/api/hcm/recruitment/jobs"),
        fetch("/api/hcm/recruitment/applications"),
        fetch("/api/hcm/recruitment/interviews"),
      ]);
      if (jRes.ok) setJobs((await jRes.json()).jobs || []);
      if (aRes.ok) setApplications((await aRes.json()).applications || []);
      if (iRes.ok) setInterviews((await iRes.json()).interviews || []);
    } catch {
      toast.error("Failed to load recruitment data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/recruitment/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          location,
          openings: parseInt(openings, 10) || 1,
          status: "published",
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Job posting published");
      setTitle("");
      setDescription("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const updateApplicationStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/hcm/recruitment/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Application moved to ${status}`);
      load();
    } else {
      toast.error("Failed to update application");
    }
  };

  const handleResumeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeFile) return;
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("file", resumeFile);
      if (resumeAppId) fd.append("applicationId", resumeAppId);
      const res = await fetch("/api/hcm/recruitment/resume", { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json()).message || "Resume upload failed");
      const json = await res.json();
      setParsedPreview(json.parsed);
      toast.success("Resume uploaded and parsed");
      setResumeFile(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploadingResume(false);
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Recruitment & ATS" description="Manage job postings, candidate applications, and interviews" />
      <div className="space-y-6 p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Briefcase className="h-4 w-4" /> Publish Job Posting</CardTitle>
            <CardDescription>Create an open position for internal and public careers pages</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createJob} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Job Title</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Full Stack Engineer" required />
              </div>
              <div>
                <Label className="text-xs">Location</Label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Remote / NYC" />
              </div>
              <div>
                <Label className="text-xs">Openings</Label>
                <Input type="number" min={1} value={openings} onChange={(e) => setOpenings(e.target.value)} />
              </div>
              <div className="sm:col-span-3">
                <Label className="text-xs">Description</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Role overview and requirements..." required />
              </div>
              <Button type="submit" size="sm" className="w-fit gap-1.5"><Plus className="h-3.5 w-3.5" /> Publish Job</Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Job Postings ({jobs.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {loading ? <p className="text-xs text-muted-foreground">Loading...</p> : jobs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No job postings yet.</p>
              ) : jobs.map((j) => (
                <div key={j.id} className="flex items-center justify-between rounded border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">{j.title}</p>
                    <p className="text-xs text-muted-foreground">{j.location || "Onsite"} · {j.openings} opening(s) · {j._count?.applications ?? 0} applicants</p>
                  </div>
                  <Badge>{j.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> Applications ({applications.length})</CardTitle>
              <CardDescription>Human-reviewed candidate pipeline</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {applications.length === 0 ? (
                <p className="text-sm text-muted-foreground">No applications received yet.</p>
              ) : applications.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">{a.candidateName}</p>
                    <p className="text-xs text-muted-foreground">{a.candidateEmail} · {a.jobPosting?.title}</p>
                  </div>
                  <select
                    className="rounded border border-input bg-background px-2 py-1 text-xs"
                    value={a.status}
                    onChange={(e) => updateApplicationStatus(a.id, e.target.value)}
                  >
                    {["applied", "screening", "interviewed", "offered", "hired", "rejected", "withdrawn"].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Calendar className="h-4 w-4" /> Scheduled Interviews ({interviews.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {interviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No interviews scheduled yet.</p>
            ) : interviews.map((iv) => (
              <div key={iv.id} className="flex items-center justify-between rounded border border-border p-3 text-sm">
                <div>
                  <p className="font-medium">{iv.application?.candidateName} — {iv.interviewType}</p>
                  <p className="text-xs text-muted-foreground">
                    Interviewer: {iv.interviewer?.firstName} {iv.interviewer?.lastName} · {new Date(iv.scheduledAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant="outline">{iv.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Resume Upload & Assistive Parsing</CardTitle>
            <CardDescription>Upload PDF, DOCX, or TXT resumes to extract assistive screening signals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleResumeUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Application (Optional)</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={resumeAppId}
                  onChange={(e) => setResumeAppId(e.target.value)}
                >
                  <option value="">Standalone parse</option>
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>{a.candidateName} ({a.jobPosting?.title})</option>
                  ))}
                </select>
              </div>
              <div>
                <Label className="text-xs">Resume File</Label>
                <Input type="file" onChange={(e) => setResumeFile(e.target.files?.[0] || null)} required />
              </div>
              <div className="flex items-end">
                <Button type="submit" size="sm" disabled={uploadingResume}>
                  {uploadingResume ? "Parsing..." : "Upload & Parse Resume"}
                </Button>
              </div>
            </form>
            {parsedPreview && (
              <div className="rounded border border-border bg-muted/30 p-3 text-xs space-y-1">
                <p><strong>Email:</strong> {parsedPreview.extractedEmail || "—"} · <strong>Phone:</strong> {parsedPreview.extractedPhone || "—"} · <strong>Est. Exp:</strong> {parsedPreview.estimatedYearsExperience ?? "—"} yrs</p>
                <p><strong>Keywords:</strong> {(parsedPreview.matchedKeywords || []).join(", ") || "none"}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
