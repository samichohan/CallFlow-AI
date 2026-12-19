"use client";
// app/(dashboard)/admin/platform/audit-logs/page.tsx
// Platform Audit Logs — view and filter platform-level audit events

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Clock,
  Search,
  RefreshCw,
  Filter,
  User,
  Building2,
  Activity,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";

interface AuditLog {
  id: string;
  action: string;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  success: boolean;
  error: string | null;
  createdAt: string;
  adminUser: {
    id: string;
    email: string;
    name: string | null;
    role: string;
  } | null;
  provider: {
    id: string;
    name: string;
    organizationId: string | null;
  } | null;
}

interface AuditLogFilters {
  action: string;
  organizationId: string;
  adminUserId: string;
  search: string;
  sortBy: string;
  sortOrder: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filters, setFilters] = useState<AuditLogFilters>({
    action: "",
    organizationId: "",
    adminUserId: "",
    search: "",
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("pageSize", pageSize.toString());
      if (filters.action) params.append("action", filters.action);
      if (filters.organizationId) params.append("organizationId", filters.organizationId);
      if (filters.adminUserId) params.append("adminUserId", filters.adminUserId);
      if (filters.search) params.append("search", filters.search);
      params.append("sortBy", filters.sortBy);
      params.append("sortOrder", filters.sortOrder);

      const res = await fetch(`/api/admin/platform/audit-logs?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load audit logs");
      const data = await res.json();
      setLogs(data.auditLogs || []);
      setTotal(data.pagination?.total || 0);
    } catch (err: any) {
      setError(err.message || "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, pageSize, filters.action, filters.organizationId, filters.adminUserId, filters.search, filters.sortBy, filters.sortOrder]);

  const actionBadge = (action: string) => {
    const variants: Record<string, string> = {
      create: "default",
      update: "primary",
      delete: "destructive",
      activate: "secondary",
      deactivate: "secondary",
      test: "outline",
      switch: "outline",
      rollback: "destructive",
    };
    return <Badge variant={(variants[action] || "secondary") as any}>{action}</Badge>;
  };

  const successIcon = (success: boolean) => (
    <span className={`w-6 h-6 rounded-full flex items-center justify-center ${success ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"}`}>
      {success ? "✓" : "✗"}
    </span>
  );

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Audit Logs" description="Platform configuration and activity audit trail" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Audit Logs" description="Platform configuration changes and system activity" />

      <div className="space-y-6 p-6">
        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Filters */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-4 w-4" /> Filters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="actionFilter">Action</Label>
                <Input
                  id="actionFilter"
                  value={filters.action}
                  onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                  placeholder="e.g. create, update, delete"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orgFilter">Organization</Label>
                <Input
                  id="orgFilter"
                  value={filters.organizationId}
                  onChange={(e) => setFilters({ ...filters, organizationId: e.target.value })}
                  placeholder="Organization ID or name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="userFilter">Admin User</Label>
                <Input
                  id="userFilter"
                  value={filters.adminUserId}
                  onChange={(e) => setFilters({ ...filters, adminUserId: e.target.value })}
                  placeholder="Admin email or ID"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="searchFilter">Search</Label>
                <Input
                  id="searchFilter"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  placeholder="Action, field, error..."
                />
              </div>
              <div className="space-y-1.5 flex items-end">
                <Button
                  onClick={() => {
                    setFilters({
                      action: "",
                      organizationId: "",
                      adminUserId: "",
                      search: "",
                      sortBy: "createdAt",
                      sortOrder: "desc",
                    });
                    setPage(1);
                  }}
                  variant="outline"
                >
                  Reset
                </Button>
              </div>
              <div className="space-y-1.5 flex items-end">
                <Button onClick={fetchLogs}>
                  <Search className="h-4 w-4 mr-1" /> Apply
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Audit Logs Table */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4" /> Audit Events ({logs.length} of {total})
            </CardTitle>
            <div className="flex items-center gap-2">
              <Select value={filters.sortOrder} onValueChange={(v) => setFilters({ ...filters, sortOrder: v as "asc" | "desc" })}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">Newest First</SelectItem>
                  <SelectItem value="asc">Oldest First</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={fetchLogs} variant="outline" size="sm">
                <RefreshCw className="h-3 w-3 mr-1" /> Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-border/40">
                    <th className="pb-3 font-medium text-muted-foreground">Time</th>
                    <th className="pb-3 font-medium text-muted-foreground">Action</th>
                    <th className="pb-3 font-medium text-muted-foreground">Actor</th>
                    <th className="pb-3 font-medium text-muted-foreground">Organization</th>
                    <th className="pb-3 font-medium text-muted-foreground">Field</th>
                    <th className="pb-3 font-medium text-muted-foreground text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="h-64 text-center text-muted-foreground">
                        No audit logs found
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/50 transition-colors">
                        <td className="pb-3">
                          <div className="text-sm text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</div>
                        </td>
                        <td className="pb-3">
                          <div className="text-sm font-medium">{log.action}</div>
                          {actionBadge(log.action)}
                        </td>
                        <td className="pb-3">
                          <div className="flex items-center gap-2">
                            <User className="h-3 w-3 text-muted-foreground" />
                            <div className="text-sm">
                              {log.adminUser?.name || log.adminUser?.email || "Unknown"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {log.adminUser?.role || ""}
                            </div>
                          </div>
                        </td>
                        <td className="pb-3">
                          <div className="text-sm text-muted-foreground">
                            {log.provider?.name || "—"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Provider: {log.provider?.id.slice(0, 8) || ""}
                          </div>
                        </td>
                        <td className="pb-3">
                          <div className="text-sm text-muted-foreground truncate" style={{ maxWidth: 120 }}>
                            {log.field || "—"}
                          </div>
                        </td>
                        <td className="pb-3 text-right">
                          {successIcon(log.success)}
                          {log.error && (
                            <div className="text-xs text-destructive mt-1" title={log.error}>
                              {log.error.length > 30 ? log.error.substring(0, 30) + "..." : log.error}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>

          {/* Pagination */}
          {total > pageSize && (
            <div className="border-t border-border/40 pt-4 flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                Showing {((page - 1) * pageSize + 1).toLocaleString()} to{" "}
                {Math.min(page * pageSize, total).toLocaleString()} of {total.toLocaleString()}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronRight className="h-3 w-3 rotate-180 mr-1" /> Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(Math.ceil(total / pageSize), p + 1))}
                  disabled={page >= Math.ceil(total / pageSize)}
                >
                  Next <ChevronRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
