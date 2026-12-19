"use client";
// app/(dashboard)/hcm/leave/page.tsx
// Leave Management, Approvals & Holidays

import { RefreshCw, AlertCircle, Plus, Trash2, Calendar, Check, X } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface LeaveRequest {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  status: string;
  days: number;
  employee: { id: string; firstName: string; lastName: string; employeeId: string };
  leaveType: { name: string };
}

export default function LeavePage() {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [ltName, setLtName] = useState("");
  const [ltAllowance, setLtAllowance] = useState("15");

  const [reqEmpId, setReqEmpId] = useState("");
  const [reqTypeId, setReqTypeId] = useState("");
  const [reqStart, setReqStart] = useState("");
  const [reqEnd, setReqEnd] = useState("");
  const [reqDays, setReqDays] = useState("1");

  const [holidayName, setHolidayName] = useState("");
  const [holidayDate, setHolidayDate] = useState("");

  const fetchLeaveData = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [reqRes, typeRes, empRes, holRes] = await Promise.all([
        fetch("/api/hcm/leaves?type=leaveRequests"),
        fetch("/api/hcm/leaves?type=leaveTypes"),
        fetch("/api/hcm/employees?pageSize=100"),
        fetch("/api/hcm/holidays"),
      ]);
      if (!reqRes.ok) throw new Error("Failed to load leave requests");
      setRequests((await reqRes.json()).leaveRequests || []);
      if (typeRes.ok) setLeaveTypes((await typeRes.json()).leaveTypes || []);
      if (empRes.ok) setEmployees((await empRes.json()).employees || []);
      if (holRes.ok) setHolidays((await holRes.json()).holidays || []);
    } catch (e: any) {
      setFetchError(e.message || "Failed to load leave data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchLeaveData(); }, [fetchLeaveData]);

  const createLeaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/hcm/leaves?type=leaveType", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: ltName, annualAllowance: parseFloat(ltAllowance) || 0 }),
    });
    if (res.ok) {
      toast.success("Leave type created");
      setLtName("");
      fetchLeaveData();
    } else {
      toast.error("Failed to create leave type");
    }
  };

  const submitLeaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/hcm/leaves?type=leaveRequest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: reqEmpId,
        leaveTypeId: reqTypeId,
        startDate: reqStart,
        endDate: reqEnd,
        days: parseFloat(reqDays) || 1,
      }),
    });
    if (res.ok) {
      toast.success("Leave request submitted");
      fetchLeaveData();
    } else {
      toast.error((await res.json()).message || "Failed to submit leave request");
    }
  };

  const handleLeaveAction = async (id: string, status: "approved" | "rejected") => {
    const res = await fetch(`/api/hcm/leaves/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(`Leave request ${status}`);
      fetchLeaveData();
    } else {
      toast.error("Failed to update leave request");
    }
  };

  const createHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/hcm/holidays", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: holidayName, date: holidayDate }),
    });
    if (res.ok) {
      toast.success("Holiday added");
      setHolidayName("");
      setHolidayDate("");
      fetchLeaveData();
    } else {
      toast.error("Failed to add holiday");
    }
  };

  const deleteHoliday = async (id: string) => {
    const res = await fetch(`/api/hcm/holidays?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Holiday deleted");
      fetchLeaveData();
    }
  };

  const statusColor = (s: string) => {
    const map: Record<string, string> = { pending: "bg-yellow-100 text-yellow-700", approved: "bg-green-100 text-green-700", rejected: "bg-red-100 text-red-700", cancelled: "bg-gray-100 text-gray-700" };
    return map[s] || "bg-gray-100 text-gray-700";
  };

  return (
    <div className="flex flex-col">
      <Header title="Leave & Holidays" description="Manage leave types, approvals, balances & company holidays" />
      <div className="space-y-6 p-6">
        {fetchError && <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{fetchError}</div>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle className="text-base">Leave Types ({leaveTypes.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={createLeaveType} className="grid grid-cols-2 gap-2">
                <Input placeholder="Annual Leave" value={ltName} onChange={(e) => setLtName(e.target.value)} required />
                <Input type="number" placeholder="Days/year" value={ltAllowance} onChange={(e) => setLtAllowance(e.target.value)} />
                <Button type="submit" size="sm" className="col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Add Leave Type</Button>
              </form>
              {leaveTypes.map((lt) => (
                <div key={lt.id} className="flex items-center justify-between rounded border border-border p-2 text-xs">
                  <span>{lt.name}</span><Badge variant="outline">{lt.annualAllowance} days</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Submit Leave Request</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submitLeaveRequest} className="grid grid-cols-2 gap-2">
                <select className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs col-span-2" value={reqEmpId} onChange={(e) => setReqEmpId(e.target.value)} required>
                  <option value="">Select Employee</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
                </select>
                <select className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs col-span-2" value={reqTypeId} onChange={(e) => setReqTypeId(e.target.value)} required>
                  <option value="">Select Leave Type</option>
                  {leaveTypes.map((lt) => <option key={lt.id} value={lt.id}>{lt.name}</option>)}
                </select>
                <div><Label className="text-[10px]">Start</Label><Input type="date" value={reqStart} onChange={(e) => setReqStart(e.target.value)} required /></div>
                <div><Label className="text-[10px]">End</Label><Input type="date" value={reqEnd} onChange={(e) => setReqEnd(e.target.value)} required /></div>
                <Input type="number" step="0.5" placeholder="Days" value={reqDays} onChange={(e) => setReqDays(e.target.value)} className="col-span-2" required />
                <Button type="submit" size="sm" className="col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Submit Request</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Calendar className="h-4 w-4" /> Holidays ({holidays.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={createHoliday} className="grid grid-cols-2 gap-2">
                <Input placeholder="New Year's Day" value={holidayName} onChange={(e) => setHolidayName(e.target.value)} required />
                <Input type="date" value={holidayDate} onChange={(e) => setHolidayDate(e.target.value)} required />
                <Button type="submit" size="sm" className="col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Add Holiday</Button>
              </form>
              {holidays.map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded border border-border p-2 text-xs">
                  <span><strong>{h.name}</strong> · {new Date(h.date).toLocaleDateString()}</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteHoliday(h.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? <div className="flex h-48 items-center justify-center"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : requests.length === 0 ? <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">No leave requests found</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                    <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Leave Type</th><th className="px-4 py-3">Start Date</th><th className="px-4 py-3">End Date</th><th className="px-4 py-3">Days</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {requests.map((r) => (
                      <tr key={r.id} className="hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3"><p className="font-semibold text-foreground">{r.employee.firstName} {r.employee.lastName}</p><p className="text-[11px] text-muted-foreground font-mono">{r.employee.employeeId}</p></td>
                        <td className="px-4 py-3">{r.leaveType.name}</td>
                        <td className="px-4 py-3">{new Date(r.startDate).toLocaleDateString()}</td>
                        <td className="px-4 py-3">{new Date(r.endDate).toLocaleDateString()}</td>
                        <td className="px-4 py-3">{r.days}</td>
                        <td className="px-4 py-3"><Badge variant="outline" className={statusColor(r.status)}>{r.status.toUpperCase()}</Badge></td>
                        <td className="px-4 py-3">
                          {r.status === "pending" && (
                            <div className="flex gap-1">
                              <Button variant="outline" size="icon" className="h-7 w-7 text-green-600" onClick={() => handleLeaveAction(r.id, "approved")} title="Approve"><Check className="h-3.5 w-3.5" /></Button>
                              <Button variant="outline" size="icon" className="h-7 w-7 text-red-600" onClick={() => handleLeaveAction(r.id, "rejected")} title="Reject"><X className="h-3.5 w-3.5" /></Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
