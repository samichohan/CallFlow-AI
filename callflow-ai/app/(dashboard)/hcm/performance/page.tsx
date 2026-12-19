"use client";
// app/(dashboard)/hcm/performance/page.tsx
// Employee Goals & Performance Reviews

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Award, Target } from "lucide-react";
import { toast } from "sonner";

export default function PerformancePage() {
  const [goals, setGoals] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  const [goalEmployeeId, setGoalEmployeeId] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalStart, setGoalStart] = useState("");

  const [revEmployeeId, setRevEmployeeId] = useState("");
  const [revReviewerId, setRevReviewerId] = useState("");
  const [revCycle, setRevCycle] = useState("Q4 2026");
  const [revRating, setRevRating] = useState("4");

  const load = async () => {
    try {
      const [gRes, rRes, eRes] = await Promise.all([
        fetch("/api/hcm/performance/goals"),
        fetch("/api/hcm/performance/reviews"),
        fetch("/api/hcm/employees?pageSize=100"),
      ]);
      if (gRes.ok) setGoals((await gRes.json()).goals || []);
      if (rRes.ok) setReviews((await rRes.json()).reviews || []);
      if (eRes.ok) setEmployees((await eRes.json()).employees || []);
    } catch {
      toast.error("Failed to load performance data");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/performance/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: goalEmployeeId, title: goalTitle, startDate: goalStart }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Goal created");
      setGoalTitle("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const createReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/performance/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: revEmployeeId,
          reviewerId: revReviewerId,
          reviewCycle: revCycle,
          reviewType: "manager",
          overallRating: parseFloat(revRating) || 4,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Performance review created");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Performance & Goals" description="Track employee OKRs, goals, and performance review cycles" />
      <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Target className="h-4 w-4" /> Employee Goals</CardTitle>
            <CardDescription>Assign measurable targets and track progress</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={createGoal} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">Employee</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={goalEmployeeId} onChange={(e) => setGoalEmployeeId(e.target.value)} required>
                  <option value="">Select employee</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={goalStart} onChange={(e) => setGoalStart(e.target.value)} required />
              </div>
              <div className="sm:col-span-2">
                <Label className="text-xs">Goal Title</Label>
                <Input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Improve CSAT to 95%" required />
              </div>
              <Button type="submit" size="sm" className="sm:col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Add Goal</Button>
            </form>
            <div className="space-y-2">
              {goals.map((g) => (
                <div key={g.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                  <div>
                    <p className="font-medium">{g.title}</p>
                    <p className="text-xs text-muted-foreground">{g.employee?.firstName} {g.employee?.lastName}</p>
                  </div>
                  <Badge variant="outline">{g.progress}% · {g.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Award className="h-4 w-4" /> Performance Reviews</CardTitle>
            <CardDescription>Conduct manager, self, and 360 reviews</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={createReview} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">Employee</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={revEmployeeId} onChange={(e) => setRevEmployeeId(e.target.value)} required>
                  <option value="">Select employee</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-xs">Reviewer</Label>
                <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={revReviewerId} onChange={(e) => setRevReviewerId(e.target.value)} required>
                  <option value="">Select reviewer</option>
                  {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName}</option>)}
                </select>
              </div>
              <div><Label className="text-xs">Review Cycle</Label><Input value={revCycle} onChange={(e) => setRevCycle(e.target.value)} required /></div>
              <div><Label className="text-xs">Rating (1-5)</Label><Input type="number" min={1} max={5} step="0.5" value={revRating} onChange={(e) => setRevRating(e.target.value)} /></div>
              <Button type="submit" size="sm" className="sm:col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Create Review</Button>
            </form>
            <div className="space-y-2">
              {reviews.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                  <div>
                    <p className="font-medium">{r.employee?.firstName} {r.employee?.lastName} ({r.reviewCycle})</p>
                    <p className="text-xs text-muted-foreground">Reviewer: {r.reviewer?.firstName} {r.reviewer?.lastName} · Rating: {r.overallRating ?? "—"}/5</p>
                  </div>
                  <Badge>{r.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
