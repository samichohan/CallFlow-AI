"use client";
import { RefreshCw, AlertCircle } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import Header from "@/components/layout/Header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface HRNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  employeeId: string | null;
  employee: { id: string; firstName: string; lastName: string; employeeId: string } | null;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<HRNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hcm/notifications");
      if (!res.ok) throw new Error("Failed to load notifications");
      const data = await res.json();
      setNotifications(data.notifications);
    } catch (e: any) { setFetchError(e.message || "Failed to load notifications"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  return (
    <div className="flex flex-col">
      <Header title="HR Notifications" description="Manage HR notifications and announcements" />
      <div className="p-6">
        {fetchError && <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{fetchError}</div>}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? <div className="flex h-48 items-center justify-center"><RefreshCw className="h-5 w-5 animate-spin text-primary" /></div> : notifications.length === 0 ? <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">No notifications found</div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                    <tr><th className="px-4 py-3">Title</th><th className="px-4 py-3">Message</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Read</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {notifications.map((n) => (
                      <tr key={n.id} className="hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-3"><p className="font-semibold text-foreground">{n.title}</p></td>
                        <td className="px-4 py-3 text-muted-foreground">{n.message}</td>
                        <td className="px-4 py-3">{n.type.toUpperCase()}</td>
                        <td className="px-4 py-3">{n.employee ? `${n.employee.firstName} ${n.employee.lastName}` : "All Employees"}</td>
                        <td className="px-4 py-3"><Badge variant="outline">{n.isRead ? "Read" : "Unread"}</Badge></td>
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