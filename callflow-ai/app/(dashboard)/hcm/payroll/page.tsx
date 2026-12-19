"use client";
// app/(dashboard)/hcm/payroll/page.tsx
// Salary Structures, Payroll Periods, Processing & Payslips

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Play, DollarSign, FileText } from "lucide-react";
import { toast } from "sonner";

export default function PayrollPage() {
  const [structures, setStructures] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [payslips, setPayslips] = useState<any[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [structName, setStructName] = useState("");
  const [basicDollars, setBasicDollars] = useState("3000");
  const [housingDollars, setHousingDollars] = useState("500");
  const [taxRate, setTaxRate] = useState("10");

  const [periodName, setPeriodName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [payDate, setPayDate] = useState("");

  const load = async () => {
    try {
      const [sRes, pRes, psRes] = await Promise.all([
        fetch("/api/hcm/payroll/structures"),
        fetch("/api/hcm/payroll/periods"),
        fetch("/api/hcm/payroll/payslips"),
      ]);
      if (sRes.ok) setStructures((await sRes.json()).structures || []);
      if (pRes.ok) setPeriods((await pRes.json()).periods || []);
      if (psRes.ok) setPayslips((await psRes.json()).payslips || []);
    } catch {
      toast.error("Failed to load payroll data");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/payroll/structures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: structName,
          basicSalaryCents: Math.round(parseFloat(basicDollars || "0") * 100),
          housingAllowanceCents: Math.round(parseFloat(housingDollars || "0") * 100),
          taxRate: parseFloat(taxRate || "0"),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Salary structure created");
      setStructName("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const createPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/hcm/payroll/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: periodName, startDate, endDate, payDate }),
      });
      if (!res.ok) throw new Error((await res.json()).message || "Failed");
      toast.success("Payroll period created");
      setPeriodName("");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const processPayroll = async (id: string) => {
    setProcessingId(id);
    try {
      const res = await fetch(`/api/hcm/payroll/periods/${id}/process`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json()).message || "Processing failed");
      toast.success("Payroll processed & payslips generated");
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="flex flex-col">
      <Header title="Payroll & Compensation" description="Manage salary structures, run payroll periods & view payslips" />
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><DollarSign className="h-4 w-4" /> Salary Structures</CardTitle>
              <CardDescription>Integer-cent salary templates with tax calculation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createStructure} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><Label className="text-xs">Name</Label><Input value={structName} onChange={(e) => setStructName(e.target.value)} placeholder="Engineering L3" required /></div>
                <div><Label className="text-xs">Basic Salary</Label><Input type="number" step="0.01" value={basicDollars} onChange={(e) => setBasicDollars(e.target.value)} required /></div>
                <div><Label className="text-xs">Housing Allowance</Label><Input type="number" step="0.01" value={housingDollars} onChange={(e) => setHousingDollars(e.target.value)} /></div>
                <div><Label className="text-xs">Tax Rate (%)</Label><Input type="number" step="0.1" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} /></div>
                <Button type="submit" size="sm" className="sm:col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Create Structure</Button>
              </form>
              <div className="space-y-2">
                {structures.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground">Gross: {s.currency} {(s.totalGrossCents / 100).toFixed(2)} · Tax: {s.taxRate}%</p>
                    </div>
                    <Badge variant="secondary">Net: {s.currency} {(s.netSalaryCents / 100).toFixed(2)}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payroll Periods</CardTitle>
              <CardDescription>Create and process monthly/bi-weekly payroll runs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={createPeriod} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2"><Label className="text-xs">Period Name</Label><Input value={periodName} onChange={(e) => setPeriodName(e.target.value)} placeholder="December 2026" required /></div>
                <div><Label className="text-xs">Start Date</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required /></div>
                <div><Label className="text-xs">End Date</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required /></div>
                <div className="sm:col-span-2"><Label className="text-xs">Pay Date</Label><Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required /></div>
                <Button type="submit" size="sm" className="sm:col-span-2 gap-1.5"><Plus className="h-3.5 w-3.5" /> Create Period</Button>
              </form>
              <div className="space-y-2">
                {periods.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded border border-border p-2.5 text-sm">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(p.startDate).toLocaleDateString()} – {new Date(p.endDate).toLocaleDateString()}
                        {p.totalNetCents != null ? ` · Net: ${(p.totalNetCents / 100).toFixed(2)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{p.status}</Badge>
                      {p.status === "draft" && (
                        <Button size="sm" onClick={() => processPayroll(p.id)} disabled={processingId === p.id} className="gap-1">
                          <Play className="h-3 w-3" /> {processingId === p.id ? "Running..." : "Process"}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileText className="h-4 w-4" /> Generated Payslips ({payslips.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {payslips.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payslips generated yet.</p>
            ) : payslips.map((ps) => (
              <div key={ps.id} className="flex items-center justify-between rounded border border-border p-3 text-sm">
                <div>
                  <p className="font-medium">{ps.employee?.firstName} {ps.employee?.lastName} ({ps.employee?.employeeId})</p>
                  <p className="text-xs text-muted-foreground">{ps.payPeriod} · Gross: {ps.currency} {(ps.grossSalaryCents / 100).toFixed(2)} · Deductions: {ps.currency} {(ps.totalDeductionsCents / 100).toFixed(2)}</p>
                </div>
                <Badge variant="secondary">Net: {ps.currency} {(ps.netSalaryCents / 100).toFixed(2)}</Badge>
                <Button variant="outline" size="sm" asChild>
                  <a href={`/api/hcm/payroll/payslips/${ps.id}/pdf`} target="_blank" rel="noopener noreferrer">
                    Download PDF
                  </a>
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
