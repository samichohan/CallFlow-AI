"use client";
// app/(dashboard)/hcm/organization/page.tsx
// Designations & Branches Management

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Building2, Briefcase } from "lucide-react";
import { toast } from "sonner";

export default function HcmOrganizationPage() {
  const [designations, setDesignations] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [desigName, setDesigName] = useState("");
  const [desigLevel, setDesigLevel] = useState("1");
  const [desigDeptId, setDesigDeptId] = useState("");

  const [branchName, setBranchName] = useState("");
  const [branchCity, setBranchCity] = useState("");
  const [branchCountry, setBranchCountry] = useState("");
  const [branchTimezone, setBranchTimezone] = useState("UTC");

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, bRes, deptRes] = await Promise.all([
        fetch("/api/hcm/designations"),
        fetch("/api/hcm/branches"),
        fetch("/api/hcm/departments?pageSize=100"),
      ]);
      if (dRes.ok) setDesignations((await dRes.json()).designations || []);
      if (bRes.ok) setBranches((await bRes.json()).branches || []);
      if (deptRes.ok) setDepartments((await deptRes.json()).departments || []);
    } catch {
      toast.error("Failed to load organization structure");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createDesignation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/designations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: desigName,
          level: parseInt(desigLevel, 10) || 1,
          ...(desigDeptId ? { departmentId: desigDeptId } : {}),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Designation created");
      setDesigName("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteDesignation = async (id: string) => {
    const res = await fetch(`/api/hcm/designations/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Designation deleted");
      load();
    } else {
      toast.error("Failed to delete designation");
    }
  };

  const createBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: branchName,
          city: branchCity || undefined,
          country: branchCountry || undefined,
          timezone: branchTimezone || "UTC",
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Branch created");
      setBranchName("");
      setBranchCity("");
      setBranchCountry("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteBranch = async (id: string) => {
    const res = await fetch(`/api/hcm/branches/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Branch deleted");
      load();
    } else {
      toast.error("Failed to delete branch");
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Designations & Branches" description="Manage job titles, hierarchy levels, and office locations" />
      <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Briefcase className="h-4 w-4" /> Designations</CardTitle>
            <CardDescription>Create and manage employee roles & levels</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={createDesignation} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Title</Label>
                <Input value={desigName} onChange={(e) => setDesigName(e.target.value)} placeholder="Senior Engineer" required />
              </div>
              <div>
                <Label className="text-xs">Level (1-10)</Label>
                <Input type="number" min={1} max={10} value={desigLevel} onChange={(e) => setDesigLevel(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Department</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={desigDeptId}
                  onChange={(e) => setDesigDeptId(e.target.value)}
                >
                  <option value="">Any</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <Button type="submit" size="sm" className="sm:col-span-3 gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Designation
              </Button>
            </form>

            <div className="space-y-2">
              {loading ? <p className="text-xs text-muted-foreground">Loading...</p> : designations.map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-md border border-border p-2.5 text-sm">
                  <div>
                    <span className="font-medium">{d.name}</span>
                    {d.level && <Badge variant="outline" className="ml-2 text-[10px]">L{d.level}</Badge>}
                    {d.department?.name && <span className="ml-2 text-xs text-muted-foreground">· {d.department.name}</span>}
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteDesignation(d.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Building2 className="h-4 w-4" /> Branches</CardTitle>
            <CardDescription>Manage office locations and branch timezones</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={createBranch} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">Branch Name</Label>
                <Input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="HQ - New York" required />
              </div>
              <div>
                <Label className="text-xs">Timezone</Label>
                <Input value={branchTimezone} onChange={(e) => setBranchTimezone(e.target.value)} placeholder="America/New_York" />
              </div>
              <div>
                <Label className="text-xs">City</Label>
                <Input value={branchCity} onChange={(e) => setBranchCity(e.target.value)} placeholder="New York" />
              </div>
              <div>
                <Label className="text-xs">Country</Label>
                <Input value={branchCountry} onChange={(e) => setBranchCountry(e.target.value)} placeholder="USA" />
              </div>
              <Button type="submit" size="sm" className="sm:col-span-2 gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Branch
              </Button>
            </form>

            <div className="space-y-2">
              {loading ? <p className="text-xs text-muted-foreground">Loading...</p> : branches.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-md border border-border p-2.5 text-sm">
                  <div>
                    <span className="font-medium">{b.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {[b.city, b.country].filter(Boolean).join(", ")} · {b.timezone}
                    </span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteBranch(b.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
