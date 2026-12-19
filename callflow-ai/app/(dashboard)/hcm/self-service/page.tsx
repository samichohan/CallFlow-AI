"use client";
// app/(dashboard)/hcm/self-service/page.tsx
// Employee Self-Service Portal

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export default function SelfServicePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    preferredName: "",
    personalEmail: "",
    personalPhone: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelation: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hcm/self-service");
      if (!res.ok) throw new Error("Failed to load self-service portal");
      const json = await res.json();
      setData(json);
      if (json.profile) {
        setForm({
          preferredName: json.profile.preferredName || "",
          personalEmail: json.profile.personalEmail || "",
          personalPhone: json.profile.personalPhone || "",
          emergencyContactName: json.profile.emergencyContactName || "",
          emergencyContactPhone: json.profile.emergencyContactPhone || "",
          emergencyContactRelation: json.profile.emergencyContactRelation || "",
        });
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/hcm/self-service", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredName: form.preferredName || null,
          personalEmail: form.personalEmail || null,
          personalPhone: form.personalPhone || null,
          emergencyContactName: form.emergencyContactName || null,
          emergencyContactPhone: form.emergencyContactPhone || null,
          emergencyContactRelation: form.emergencyContactRelation || null,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Update failed");
      toast.success("Profile updated");
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Employee Self-Service" description="View your profile, leave balances, payslips & goals" />
      <div className="space-y-6 p-6">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading your employee portal...</p>
        ) : !data?.linked ? (
          <Card>
            <CardHeader>
              <CardTitle>No Employee Record Linked</CardTitle>
              <CardDescription>
                Your login account is not yet linked to an Employee record in this organization. Create an employee with your email or link your user account in Employees.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {data.profile.firstName} {data.profile.lastName} ({data.profile.employeeId})
                  </CardTitle>
                  <CardDescription>
                    {data.profile.designation?.name || "Staff"} · {data.profile.department?.name || "General"} · {data.profile.branch?.name || "HQ"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSave} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label className="text-xs">Preferred Name</Label>
                        <Input value={form.preferredName} onChange={(e) => setForm({ ...form, preferredName: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs">Personal Email</Label>
                        <Input type="email" value={form.personalEmail} onChange={(e) => setForm({ ...form, personalEmail: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs">Personal Phone</Label>
                        <Input value={form.personalPhone} onChange={(e) => setForm({ ...form, personalPhone: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs">Emergency Contact Name</Label>
                        <Input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs">Emergency Phone</Label>
                        <Input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs">Relation</Label>
                        <Input value={form.emergencyContactRelation} onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })} />
                      </div>
                    </div>
                    <Button type="submit" size="sm" disabled={saving}>
                      {saving ? "Saving..." : "Save Personal Info"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Leave Balances</CardTitle>
                  <CardDescription>Your available annual leave allowance</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(data.leaveBalances || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No leave balances assigned yet.</p>
                  ) : (
                    data.leaveBalances.map((b: any) => {
                      const available = b.totalAllowance + b.carriedOver - b.usedAllowance - b.pendingAllowance;
                      return (
                        <div key={b.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                          <span>{b.leaveType?.name} ({b.year})</span>
                          <Badge variant="secondary">{available} days left</Badge>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Recent Payslips</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(data.payslips || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No payslips generated yet.</p>
                  ) : (
                    data.payslips.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                        <span>{p.payPeriod}</span>
                        <span className="font-medium">{p.currency} {(p.netSalaryCents / 100).toFixed(2)}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">My Goals</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(data.goals || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No goals assigned yet.</p>
                  ) : (
                    data.goals.map((g: any) => (
                      <div key={g.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                        <span>{g.title}</span>
                        <Badge variant="outline">{g.progress}% · {g.status}</Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
