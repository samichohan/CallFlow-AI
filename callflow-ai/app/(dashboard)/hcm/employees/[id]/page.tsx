"use client";
// app/(dashboard)/hcm/employees/[id]/page.tsx
// Complete Employee Profile View

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft } from "lucide-react";

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/hcm/employees/${params.id}`);
        if (!res.ok) throw new Error("Failed to load employee profile");
        const json = await res.json();
        setEmployee(json.employee);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    if (params?.id) load();
  }, [params?.id]);

  return (
    <div className="flex flex-col">
      <Header title="Employee Profile" description="Detailed employee record, role, compensation & activity counts" />
      <div className="space-y-6 p-6">
        <Button variant="outline" size="sm" asChild className="gap-1.5 w-fit">
          <Link href="/hcm/employees"><ArrowLeft className="h-3.5 w-3.5" /> Back to Employees</Link>
        </Button>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading employee profile...</p>
        ) : error ? (
          <div className="rounded border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">{error}</div>
        ) : employee ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{employee.firstName} {employee.lastName}</CardTitle>
                    <CardDescription>{employee.employeeId} · {employee.designation?.name || "Unassigned"}</CardDescription>
                  </div>
                  <Badge>{employee.employmentStatus}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p><span className="text-muted-foreground">Department:</span> {employee.department?.name || "—"}</p>
                <p><span className="text-muted-foreground">Branch:</span> {employee.branch?.name || "—"}</p>
                <p><span className="text-muted-foreground">Work Email:</span> {employee.workEmail || employee.email || "—"}</p>
                <p><span className="text-muted-foreground">Phone:</span> {employee.workPhone || employee.phone || "—"}</p>
                <p><span className="text-muted-foreground">Employment Type:</span> {employee.employmentType}</p>
                <p><span className="text-muted-foreground">Hire Date:</span> {new Date(employee.hireDate).toLocaleDateString()}</p>
                <p><span className="text-muted-foreground">Manager:</span> {employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : "—"}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Compensation & HR Summary</CardTitle>
                <CardDescription>Protected compensation & activity overview</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <span className="text-muted-foreground">Base Salary:</span>{" "}
                  {employee.salaryAmountCents != null
                    ? `${employee.salaryCurrency} ${(employee.salaryAmountCents / 100).toFixed(2)}`
                    : "Not set"}
                </p>
                <p><span className="text-muted-foreground">Pay Grade:</span> {employee.payGrade || "—"}</p>
                <div className="grid grid-cols-2 gap-2 pt-3">
                  <div className="rounded border border-border p-2.5">Direct Reports: <strong>{employee._count?.directReports ?? 0}</strong></div>
                  <div className="rounded border border-border p-2.5">Attendance Logs: <strong>{employee._count?.attendances ?? 0}</strong></div>
                  <div className="rounded border border-border p-2.5">Leave Requests: <strong>{employee._count?.leaveRequests ?? 0}</strong></div>
                  <div className="rounded border border-border p-2.5">Documents: <strong>{employee._count?.documents ?? 0}</strong></div>
                  <div className="rounded border border-border p-2.5">Goals: <strong>{employee._count?.goals ?? 0}</strong></div>
                  <div className="rounded border border-border p-2.5">Reviews: <strong>{employee._count?.performanceReviews ?? 0}</strong></div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
