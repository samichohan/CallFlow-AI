// app/features/page.tsx
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Lock, Layers, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function FeaturesPage() {
  const pillars = [
    { title: "Multi-Tenant Isolation", icon: Lock, points: ["Dedicated organizationId scoping on every query", "Active organization switcher for multi-org users", "Backend module entitlement enforcement"] },
    { title: "Enterprise Finance & Accounting", icon: Layers, points: ["Double-entry General Ledger (Debits = Credits)", "AR Invoices, AP Bills, Aging & Bank Reconciliation", "Live P&L, Balance Sheet, Trial Balance & Cash Flow"] },
    { title: "Voice AI & Knowledge RAG", icon: Cpu, points: ["Vapi, LiveKit & Built-in Groq Voice AI", "30+ CRM, HCM, Workflow & Finance voice tools", "PDF/Document chunking and semantic search"] },
    { title: "Governance, RBAC & Audit", icon: ShieldCheck, points: ["Custom organization roles & granular permissions", "API keys, outbound webhooks & CSV exports", "Immutable audit trail across modules"] },
  ];

  return (
    <div className="min-h-screen bg-background px-6 py-14">
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" asChild><Link href="/"><ArrowLeft className="mr-2 h-4 w-4" /> Home</Link></Button>
          <Button size="sm" asChild><Link href="/signup">Create Workspace</Link></Button>
        </div>
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold">Enterprise Platform Capabilities</h1>
          <p className="text-muted-foreground">Built as a modular, API-first multi-tenant SaaS monolith.</p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {pillars.map((p) => (
            <Card key={p.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <p.icon className="h-5 w-5 text-primary" /> {p.title}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {p.points.map((pt) => <li key={pt}>• {pt}</li>)}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
