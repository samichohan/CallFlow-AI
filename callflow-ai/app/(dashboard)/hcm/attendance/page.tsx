"use client";
// app/(dashboard)/hcm/attendance/page.tsx
// Attendance Tracking & Attendance Policies Management

import { useState, useEffect, useCallback } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronLeft, ChevronRight, AlertCircle, RefreshCw, Plus, Trash2, Clock } from "lucide-react";
import { toast } from "sonner";

interface Attendance {
  id: string;
  employeeId: string;
  date: string;
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  workHoursCents: number | null;
  employee: { id: string; firstName: string; lastName: string; employeeId: string };
}

interface Pagination { page: number; pageSize: number; total: number; totalPages: number; }

export default function AttendancePage() {
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [policies, setPolicies] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [empId, setEmpId] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState("present");

  const [policyName, setPolicyName] = useState("");
  const [workHours, setWorkHours] = useState("8");
  const [lateThreshold, setLateThreshold] = useState("15");

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      const [aRes, pRes, eRes] = await Promise.all([
        fetch(`/api/hcm/attendance?${params.toString()}`),
        fetch("/api/hcm/attendance/policies"),
        fetch("/api/hcm/employees?pageSize=100"),
      ]);
      if (!aRes.ok) throw new Error("Failed to load attendance");
      const data = await aRes.json();
      setAttendances(data.attendances || []);
      setPagination((prev) => ({ ...prev, ...(data.pagination || {}) }));
      if (pRes.ok) setPolicies((await pRes.json()).policies || []);
      if (eRes.ok) setEmployees((await eRes.json()).employees || []);
    } catch (e: any) {
      setFetchError(e.message || "Failed to load attendance");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.pageSize]);

  useEffect(() => { fetchAttendance(); }, [fetchAttendance]);

  const recordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          date: attDate,
          checkIn: new Date().toISOString(),
          status: attStatus,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Attendance recorded");
      fetchAttendance();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const checkOut = async (id: string) => {
    const res = await fetch("/api/hcm/attendance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, checkOut: new Date().toISOString() }),
    });
    if (res.ok) {
      toast.success("Check-out recorded");
      fetchAttendance();
    } else {
      toast.error("Failed to check out");
    }
  };

  const createPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/attendance/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: policyName,
          workHoursPerDay: parseFloat(workHours) || 8,
          lateThresholdMin: parseInt(lateThreshold, 10) || 15,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Attendance policy created");
      setPolicyName("");
      fetchAttendance();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deletePolicy = async (id: string) => {
    const res = await fetch(`/api/hcm/attendance/policies?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Policy deleted");
      fetchAttendance();
    }
  };

  const handlePageChange = (np: number) => { if (np >= 1 && np <= pagination.totalPages) setPagination((prev) => ({ ...prev, page: np })); };

  const statusColor = (s: string) => {
    const map: Record<string, string> = { present: "bg-green-100 text-green-700", absent: "bg-red-100 text-red-700", late: "bg-yellow-100 text-yellow-700", early_departure: "bg-orange-100 text-orange-700", on_leave: "bg-purple-100 text-purple-700" };
    return map[s] || "bg-gray-100 text-gray-700";
  };

  return (
    <div className="flex flex-col">
      <Header title="Attendance & Policies" description="Track daily check-ins, work hours, and shift policies" />
      <div className="space-y-6 p-6">
        {fetchError && <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{fetchError}</div>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Clock className="h-4 w-4" /> Record Attendance / Check-In</CardTitle>
              <CardDescription>Prevents duplicate entries per employee per date</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={recordAttendance} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-xs">Employee</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={empId} onChange={(e) => setEmpId(e.target.value)} required>
                    <option value="">Select</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Date</Label>
                  <Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} required />
                </div>
                <div>
                  <Label className="text-xs">Status</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={attStatus} onChange={(e) => setAttStatus(e.target.value)}>
                    {["present", "late", "half_day", "absent", "on_leave"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <Button type="submit" size="sm" className="sm:col-span-3 w-fit gap-1.5"><Plus className="h-3.5 w-3.5" /> Check In</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Attendance Policies ({policies.length})</CardTitle>
              <CardDescription>Configure standard work hours & late thresholds</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={createPolicy} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input placeholder="Standard 8h Policy" value={policyName} onChange={(e) => setPolicyName(e.target.value)} required />
                <Input type="number" step="0.5" placeholder="Hours/day" value={workHours} onChange={(e) => setWorkHours(e.target.value)} />
                <Input type="number" placeholder="Late min" value={lateThreshold} onChange={(e) => setLateThreshold(e.target.value)} />
                <Button type="submit" size="sm" className="sm:col-span-3 w-fit gap-1.5"><Plus className="h-3.5 w-3.5" /> Add Policy</Button>
              </form>
              {policies.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded border border-border p-2 text-xs">
                  <span><strong>{p.name}</strong> · {p.workHoursPerDay}h/day · Late {p.lateThresholdMin}m</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deletePolicy(p.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? <div className="flex h-48 items-center justify-center"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : attendances.length === 0 ? <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">No attendance records found</div> : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Check In</th><th className="px-4 py-3">Check Out</th><th className="px-4 py-3">Hours</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {attendances.map((a) => (
                        <tr key={a.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3"><p className="font-semibold text-foreground">{a.employee.firstName} {a.employee.lastName}</p><p className="text-[11px] text-muted-foreground font-mono">{a.employee.employeeId}</p></td>
                          <td className="px-4 py-3">{new Date(a.date).toLocaleDateString()}</td>
                          <td className="px-4 py-3">{a.checkIn ? new Date(a.checkIn).toLocaleTimeString() : "—"}</td>
                          <td className="px-4 py-3">{a.checkOut ? new Date(a.checkOut).toLocaleTimeString() : "—"}</td>
                          <td className="px-4 py-3">{a.workHoursCents != null ? `${(a.workHoursCents / 100).toFixed(2)}h` : "—"}</td>
                          <td className="px-4 py-3"><Badge variant="outline" className={statusColor(a.status)}>{a.status.toUpperCase()}</Badge></td>
                          <td className="px-4 py-3">
                            {!a.checkOut && (
                              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => checkOut(a.id)}>Check Out</Button>
                            )}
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
    </div>
  );
}
