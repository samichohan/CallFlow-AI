// app/(admin)/admin/voice/page.tsx
// Voice Provider Overview Dashboard

import { Suspense } from "react";
import { 
  Mic, Cpu, Database, Key, Shield, 
  CheckCircle2, AlertCircle, Clock, 
  TrendingUp, Activity, Settings
} from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getVoiceProviderRegistry } from "@/lib/voice-providers/registry";
import { VoiceProviderDB } from "@/lib/voice-providers/db";

export const dynamic = "force-dynamic";

async function getOverviewData() {
  try {
    const providers = await VoiceProviderDB.getAllProviders();
    const registry = getVoiceProviderRegistry();
    const activeProvider = registry.getActiveProvider();

    return { providers, activeProvider, dbError: null as string | null };
  } catch (err: any) {
    return {
      providers: [],
      activeProvider: null,
      dbError: err?.message || "Database is temporarily unavailable.",
    };
  }
}

export default async function VoiceOverviewPage() {
  const { providers, activeProvider, dbError } = await getOverviewData();
  
  const stats = {
    totalProviders: providers.length,
    activeProviders: providers.filter(p => p.isActive).length,
    configuredProviders: providers.filter(p => p.status !== "inactive").length,
    errorProviders: providers.filter(p => p.status === "error").length,
  };
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Voice Provider Overview</h1>
          <p className="text-muted-foreground mt-1">
            Manage and monitor your voice AI providers
          </p>
        </div>
        <Link href="/admin/voice/providers" className="shrink-0">
          <Button>Add Provider</Button>
        </Link>
      </div>
      
      {/* Database unavailable banner */}
      {dbError && (
        <Card className="border-destructive/50 bg-destructive/10">
          <CardContent className="flex items-center gap-3 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Unable to load voice providers from PostgreSQL: {dbError}</span>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Providers"
          value={stats.totalProviders}
          icon={Mic}
          color="blue"
        />
        <StatCard
          title="Active Provider"
          value={stats.activeProviders}
          icon={CheckCircle2}
          color="green"
        />
        <StatCard
          title="Configured"
          value={stats.configuredProviders}
          icon={Settings}
          color="purple"
        />
        <StatCard
          title="Errors"
          value={stats.errorProviders}
          icon={AlertCircle}
          color="red"
        />
      </div>
      
      {/* Active Provider Status */}
      {activeProvider && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Mic className="h-5 w-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Active Provider</CardTitle>
                <p className="text-xs text-muted-foreground">{activeProvider.name} ({activeProvider.type})</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Active
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Status</p>
              <p className="font-medium capitalize">{activeProvider.status}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Last Tested</p>
              <p className="font-medium">
                {activeProvider.lastTestedAt 
                  ? new Date(activeProvider.lastTestedAt).toLocaleDateString()
                  : "Never"}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Capabilities</p>
              <p className="font-medium">
                {Object.entries(activeProvider.capabilities).filter(([_, v]) => v).length} / {Object.keys(activeProvider.capabilities).length}
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Provider List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">All Providers</CardTitle>
        </CardHeader>
        <CardContent>
          {providers.length === 0 ? (
            <div className="text-center py-8">
              <Mic className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No providers configured yet</p>
              <Link href="/admin/voice/providers" className="mt-4 inline-block">
                <Button size="sm">Add Your First Provider</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {providers.map((provider) => (
                <ProviderRow key={provider.id} provider={provider} isActive={provider.isActive} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <QuickActionCard
            title="Add Vapi Provider"
            description="Configure Vapi AI with your API keys"
            icon={Mic}
            href="/admin/voice/providers?type=vapi"
          />
          <QuickActionCard
            title="Add LiveKit Provider"
            description="Set up LiveKit with agent worker"
            icon={Activity}
            href="/admin/voice/providers?type=livekit"
          />
          <QuickActionCard
            title="Switch Provider"
            description="Change active voice provider"
            icon={Settings}
            href="/admin/voice/providers"
            disabled={providers.length < 2}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    green: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    red: "bg-destructive/10 text-destructive border-destructive/30",
  };
  
  return (
    <Card className="border-border/60 bg-card">
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg", colors[color as keyof typeof colors])}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function ProviderRow({ provider, isActive }: { provider: any; isActive: boolean }) {
  const statusColors: Record<string, string> = {
    active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    inactive: "bg-gray-500/10 text-gray-400 border-gray-500/30",
    configuring: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    testing: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    error: "bg-destructive/10 text-destructive border-destructive/30",
    deprecated: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  };
  
  return (
    <Link href={`/admin/voice/providers/${provider.id}`} className="flex items-center justify-between p-3 rounded-lg border border-border/40 hover:bg-secondary/20 transition-colors">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Mic className="h-4 w-4 text-primary" />
        </div>
        <div>
          <p className="font-medium text-sm">{provider.name}</p>
          <p className="text-xs text-muted-foreground capitalize">{provider.type}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className={statusColors[provider.status] || statusColors.inactive}>
          {provider.status}
        </Badge>
        {isActive && (
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
            Active
          </Badge>
        )}
      </div>
    </Link>
  );
}

function QuickActionCard({ title, description, icon: Icon, href, disabled }: { title: string; description: string; icon: any; href: string; disabled?: boolean }) {
  return (
    <Link href={href} className={cn("flex flex-col gap-2 p-4 rounded-lg border border-border/40 hover:bg-secondary/20 transition-colors", disabled && "opacity-50 pointer-events-none")}>
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <p className="font-medium">{title}</p>
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </Link>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
