"use client";
// app/(dashboard)/modules-admin/page.tsx
// Module Activation — enable/disable modules based on plan entitlement

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, Check, X, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface Module {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isCore: boolean;
  defaultEnabled: boolean;
  isEntitled: boolean;
  isEnabled: boolean;
}

export default function ModulesAdminPage() {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/core/modules");
        if (!res.ok) throw new Error("Failed to load modules");
        const json = await res.json();
        setModules(json.modules || []);
      } catch (err: any) {
        toast.error(err.message || "Failed to load modules");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggle = async (moduleId: string, enabled: boolean) => {
    setSaving(moduleId);
    try {
      const res = await fetch("/api/core/modules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, enabled }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || `Failed to ${enabled ? "enable" : "disable"} module`);
      }
      toast.success(`Module ${enabled ? "enabled" : "disabled"}`);
      setModules((prev) =>
        prev.map((m) =>
          m.id === moduleId ? { ...m, isEnabled: enabled } : m
        )
      );
    } catch (err: any) {
      toast.error(err.message || `Failed to toggle module`);
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Module Activation" description="Enable or disable modules" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  const coreModules = modules.filter((m) => m.isCore);
  const toggleableModules = modules.filter((m) => !m.isCore);

  return (
    <div className="flex flex-col">
      <Header title="Module Activation" description="Enable or disable modules based on your plan entitlement" />

      <div className="space-y-6 p-6">
        {/* Core modules */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> Core Modules (Always On)
            </CardTitle>
            <CardDescription>Core modules are always enabled and cannot be disabled</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {coreModules.map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 border border-border/40 rounded-lg">
                <div>
                  <p className="font-medium text-sm">{m.name}</p>
                  <p className="text-xs text-muted-foreground">{m.description || ""}</p>
                </div>
                <Badge variant="default">Enabled</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Toggleable modules */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> Toggleable Modules
            </CardTitle>
            <CardDescription>
              Enable/disable modules included in your plan
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {toggleableModules.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-lg border border-border/40 flex items-center justify-between ${
                  m.isEnabled ? "bg-muted/50" : ""
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{m.name}</p>
                    {!m.isEntitled && (
                      <Badge variant="destructive" className="text-xs">Not Entitled</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">{m.description || ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!m.isEntitled ? (
                    <Badge variant="destructive">Not Entitled</Badge>
                  ) : (
                    <Button
                      size="sm"
                      disabled={saving === m.id}
                      onClick={() => handleToggle(m.id, !m.isEnabled)}
                    >
                      {saving === m.id
                        ? <RefreshCw className="h-3 w-3 animate-spin" />
                        : m.isEnabled ? (
                          <span className="flex items-center gap-1">
                            <X className="h-3 w-3" /> Disable
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Check className="h-3 w-3" /> Enable
                          </span>
                        )
                      }
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {toggleableModules.length === 0 && (
              <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                No toggleable modules found
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
