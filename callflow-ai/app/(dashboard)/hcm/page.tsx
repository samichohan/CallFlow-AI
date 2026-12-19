"use client";
// app/(dashboard)/hcm/page.tsx
// HCM Dashboard & Analytics

import { useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users, Building2, Briefcase, Clock, Calendar, DollarSign, Award, FileText, Bell, RefreshCw, UserCheck,
} from "lucide-react";

export default function HcmDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, notifRes] = await Promise.all([
        fetch("/api/hcm/analytics"),
        fetch("/api/hcm/notifications"),
      ]);
      if (!analyticsRes.ok) throw new Error("Failed to load HCM analytics");
      setData(await analyticsRes.json());
      if (notifRes.ok) {
        const n = await notifRes.json();
        setNotifications(n.notifications || []);
      }
    } catch (err: any) {
      setError(err.message || "Failed to load HCM dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const summary = data?.summary || {};
  const currency = data?.currency || "USD";

  const quickLinks = [
    { label: "Employees", href: "/hcm/employees", icon: Users },
    { label: "Self-Service", href: "/hcm/self-service", icon: UserCheck },
    { label: "Departments", href: "/hcm/departments", icon: Building2 },
    { label: "Designations & Branches", href: "/hcm/organization", icon: Briefcase },
    { label: "Recruitment & ATS", href: "/hcm/recruitment", icon: Briefcase },
    { label: "Attendance", href: "/hcm/attendance", icon: Clock },
    { label: "Leave", href: "/hcm/leave", icon: Calendar },
    { label: "Payroll", href: "/hcm/payroll", icon: DollarSign },
    { label: "Performance", href: "/hcm/performance", icon: Award },
    { label: "Documents", href: "/hcm/documents", icon: FileText },
  ];

  return (
    <div className="flex flex-col">
      <Header title="HCM Dashboard" description="Workforce analytics, attendance, recruitment, payroll & HR operations" />
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((q) => (
              <Button key={q.href} variant="outline" size="sm" asChild className="gap-1.5 text-xs">
                <Link href={q.href}>
                  <q.icon className="h-3.5 w-3.5" />
                  {q.label}
                </Link>
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2"><CardDescription>Total Employees</CardDescription><CardTitle className="text-2xl">{summary.totalEmployees ?? 0}</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">{summary.activeEmployees ?? 0} active · {summary.onLeaveEmployees ?? 0} on leave</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Departments</CardDescription><CardTitle className="text-2xl">{summary.departmentsCount ?? 0}</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">Active organizational units</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Open Job Postings</CardDescription><CardTitle className="text-2xl">{summary.openJobsCount ?? 0}</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">{summary.pendingApplicationsCount ?? 0} active candidates</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Pending Leave Requests</CardDescription><CardTitle className="text-2xl">{summary.pendingLeaveCount ?? 0}</CardTitle></CardHeader>
            <CardContent className="text-xs text-muted-foreground">{summary.recentAttendanceCount ?? 0} attendance logs (30d)</CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Department Headcount</CardTitle>
              <CardDescription>Employees per active department</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data?.departments || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No departments created yet.</p>
              ) : (
                data.departments.map((d: any) => (
                  <div key={d.id} className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0">
                    <span className="text-sm font-medium">{d.name}</span>
                    <Badge variant="secondary">{d.employeeCount} employees</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4" /> HR Notifications & Payroll
              </CardTitle>
              <CardDescription>Latest payroll run and HR announcements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {data?.latestPayroll && (
                <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                  <div className="flex items-center justify-between font-medium">
                    <span>Latest Payroll: {data.latestPayroll.name}</span>
                    <Badge>{data.latestPayroll.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Net Total: {currency} {((data.latestPayroll.totalNetCents || 0) / 100).toFixed(2)} · {data.latestPayroll.employeeCount || 0} employees
                  </p>
                </div>
              )}
              {notifications.length === 0 ? (
                <p className="text-sm text-muted-foreground">No HR notifications.</p>
              ) : (
                notifications.slice(0, 5).map((n: any) => (
                  <div key={n.id} className="border-b border-border/50 pb-2 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{n.title}</span>
                      <Badge variant="outline" className="text-[10px]">{n.type}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{n.message}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
