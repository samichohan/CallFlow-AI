// app/(admin)/admin/voice/logs/page.tsx
// Connection and Audit Logs Page

"use client";

import { useState, useEffect } from "react";
import { Filter, Download, Loader2, AlertCircle, CheckCircle2, Clock, Wifi, Database, Shield, Trash2, X, RotateCcw, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { format, subDays } from "date-fns";
import { toast } from "sonner";

interface ConnectionLog {
  id: string;
  eventType: string;
  status: string;
  message?: string;
  metadata?: any;
  durationMs?: number;
  createdAt: string;
}

interface AuditLog {
  id: string;
  action: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  error?: string;
  createdAt: string;
}

export default function LogsPage() {
  const [providers, setProviders] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [connectionLogs, setConnectionLogs] = useState<ConnectionLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("connection");
  const [filters, setFilters] = useState({
    eventType: "all",
    status: "all",
    dateFrom: subDays(new Date(), 30),
    dateTo: new Date(),
  });
  
  useEffect(() => {
    fetchProviders();
  }, []);
  
  useEffect(() => {
    if (selectedProvider) {
      fetchLogs();
    }
  }, [selectedProvider, activeTab, filters]);
  
  const fetchProviders = async () => {
    try {
      const res = await fetch("/api/admin/voice/providers");
      const data = await res.json();
      if (res.ok && data.providers.length > 0) {
        setProviders(data.providers);
        setSelectedProvider(data.providers[0].id);
      }
    } catch (err) {
      toast.error("Failed to load providers");
    }
  };
  
  const fetchLogs = async () => {
    if (!selectedProvider) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        providerId: selectedProvider,
        type: activeTab,
        limit: "500",
      });
      const res = await fetch(`/api/admin/voice/logs?${params}`);
      const data = await res.json();
      if (res.ok) {
        if (activeTab === "connection" || activeTab === "all") {
          setConnectionLogs(data.connectionLogs || []);
        }
        if (activeTab === "audit" || activeTab === "all") {
          setAuditLogs(data.auditLogs || []);
        }
      }
    } catch (err) {
      toast.error("Failed to load logs");
    } finally {
      setLoading(false);
    }
  };
  
  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "connect": return <Wifi className="h-3.5 w-3.5 text-blue-400" />;
      case "disconnect": return <Wifi className="h-3.5 w-3.5 text-gray-400" />;
      case "call_start": return <Clock className="h-3.5 w-3.5 text-green-400" />;
      case "call_end": return <Clock className="h-3.5 w-3.5 text-red-400" />;
      case "test": return <Database className="h-3.5 w-3.5 text-purple-400" />;
      case "error": return <AlertCircle className="h-3.5 w-3.5 text-red-400" />;
      default: return <Database className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };
  
  const getActionIcon = (action: string) => {
    switch (action) {
      case "create": return <Plus className="h-3.5 w-3.5 text-green-400" />;
      case "update": return <Database className="h-3.5 w-3.5 text-blue-400" />;
      case "delete": return <Trash2 className="h-3.5 w-3.5 text-red-400" />;
      case "activate": return <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />;
      case "deactivate": return <X className="h-3.5 w-3.5 text-gray-400" />;
      case "test": return <Database className="h-3.5 w-3.5 text-purple-400" />;
      case "switch": return <Wifi className="h-3.5 w-3.5 text-blue-400" />;
      case "rollback": return <RotateCcw className="h-3.5 w-3.5 text-yellow-400" />;
      default: return <Shield className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };
  
  if (loading && connectionLogs.length === 0 && auditLogs.length === 0) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Connection & Audit Logs</h1>
          <p className="text-muted-foreground mt-1">
            Monitor provider connections, tests, and configuration changes
          </p>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <Select value={selectedProvider} onValueChange={setSelectedProvider}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select provider" />
            </SelectTrigger>
            <SelectContent>
              {providers.map((p: any) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="hidden sm:flex">
            <TabsList>
              <TabsTrigger value="connection">Connection Logs</TabsTrigger>
              <TabsTrigger value="audit">Audit Logs</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
      
      {providers.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No providers configured</h3>
            <p className="text-muted-foreground mb-4">Add a provider to view logs</p>
            <a href="/admin/voice/providers"><Button>Add Provider</Button></a>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap gap-4">
                <div className="space-y-1.5 flex-1 min-w-[200px]">
                  <Label>Event Type</Label>
                  <Select value={filters.eventType} onValueChange={(v) => setFilters({ ...filters, eventType: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Events</SelectItem>
                      <SelectItem value="connect">Connect</SelectItem>
                      <SelectItem value="disconnect">Disconnect</SelectItem>
                      <SelectItem value="call_start">Call Start</SelectItem>
                      <SelectItem value="call_end">Call End</SelectItem>
                      <SelectItem value="test">Test</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 flex-1 min-w-[150px]">
                  <Label>Status</Label>
                  <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="success">Success</SelectItem>
                      <SelectItem value="failure">Failure</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" onClick={() => fetchLogs()}>
                  <Filter className="h-4 w-4 mr-2" /> Apply Filters
                </Button>
              </div>
            </CardContent>
          </Card>
          
          {/* Tabs for mobile */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="sm:hidden">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="connection">Connection</TabsTrigger>
              <TabsTrigger value="audit">Audit</TabsTrigger>
            </TabsList>
            
            <TabsContent value="connection">
              <ConnectionLogsTable logs={connectionLogs} loading={loading} getEventIcon={getEventIcon} />
            </TabsContent>
            <TabsContent value="audit">
              <AuditLogsTable logs={auditLogs} loading={loading} getActionIcon={getActionIcon} />
            </TabsContent>
          </Tabs>
          
          {/* Desktop tables */}
          <div className="hidden sm:block">
            {activeTab === "connection" && (
              <ConnectionLogsTable logs={connectionLogs} loading={loading} getEventIcon={getEventIcon} />
            )}
            {activeTab === "audit" && (
              <AuditLogsTable logs={auditLogs} loading={loading} getActionIcon={getActionIcon} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ConnectionLogsTable({ logs, loading, getEventIcon }: { logs: ConnectionLog[]; loading: boolean; getEventIcon: (type: string) => any }) {
  const filteredLogs = logs.filter(log => {
    // Filter logic would go here
    return true;
  });
  
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base font-semibold">Connection Logs</CardTitle>
        <span className="text-sm text-muted-foreground">{filteredLogs.length} entries</span>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No connection logs found</div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredLogs.slice(0, 100).map((log) => (
              <div key={log.id} className="flex items-center gap-3 p-3 rounded-lg border border-border/40 hover:bg-secondary/20">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary/20">
                  {getEventIcon(log.eventType)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm capitalize">{log.eventType.replace("_", " ")}</p>
                  <p className="text-xs text-muted-foreground truncate">{log.message || "No message"}</p>
                </div>
                <Badge variant={log.status === "success" ? "default" : "destructive"} className="shrink-0">
                  {log.status}
                </Badge>
                {log.durationMs && (
                  <span className="text-xs text-muted-foreground shrink-0">{log.durationMs}ms</span>
                )}
                <span className="text-xs text-muted-foreground shrink-0">
                  {format(new Date(log.createdAt), "MMM d, HH:mm:ss")}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AuditLogsTable({ logs, loading, getActionIcon }: { logs: AuditLog[]; loading: boolean; getActionIcon: (action: string) => any }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base font-semibold">Audit Logs</CardTitle>
        <span className="text-sm text-muted-foreground">{logs.length} entries</span>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : logs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No audit logs found</div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {logs.slice(0, 100).map((log) => (
              <div key={log.id} className="flex items-center gap-3 p-3 rounded-lg border border-border/40 hover:bg-secondary/20">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary/20">
                  {getActionIcon(log.action)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm capitalize">{log.action}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {log.field ? `Field: ${log.field}` : log.error || "Configuration change"}
                  </p>
                </div>
                <Badge variant={log.success ? "default" : "destructive"} className="shrink-0">
                  {log.success ? "Success" : "Failed"}
                </Badge>
                <span className="text-xs text-muted-foreground shrink-0">
                  {format(new Date(log.createdAt), "MMM d, HH:mm:ss")}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
