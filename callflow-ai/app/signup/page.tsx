"use client";
// app/signup/page.tsx
// Public SaaS Company Registration & Module Onboarding Wizard

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, CheckCircle2, AlertCircle, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const AVAILABLE_MODULES = [
  { key: "crm", name: "CRM", desc: "Customers, Leads, Pipelines, Deals, Orders & Tickets" },
  { key: "hcm", name: "HCM & HR", desc: "Employees, Attendance, Leaves, Payroll & ATS" },
  { key: "finance", name: "Finance & Accounting", desc: "Double-Entry GL, AR/AP, Banking, Tax & Reports" },
  { key: "voice", name: "Voice AI Agents", desc: "AI Calling Console, Vapi, LiveKit & Groq Voice" },
  { key: "knowledge", name: "Knowledge Base & RAG", desc: "Document Upload, Embeddings & Semantic Search" },
  { key: "automation", name: "Workflow Automation", desc: "Multi-step Workflows, Approvals & AI Agents" },
];

const PLANS = [
  { key: "starter", name: "Starter", price: "$29/mo", desc: "Up to 5 team members • 14-day free trial" },
  { key: "growth", name: "Growth", price: "$79/mo", desc: "Up to 25 team members • All core & AI modules" },
  { key: "enterprise", name: "Enterprise", price: "$199/mo", desc: "Unlimited members • Full Enterprise Suite" },
];

export default function CompanySignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [planKey, setPlanKey] = useState("growth");
  const [selectedModules, setSelectedModules] = useState<string[]>(["crm", "voice", "finance"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggleModule = (key: string) => {
    setSelectedModules((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedModules.length === 0) {
      setError("Please select at least one module for your organization.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          companyName,
          timezone,
          planKey,
          selectedModules,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Registration failed");
        return;
      }
      router.push("/overview");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-2xl border-border/60">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Building2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Create Your Company Workspace</CardTitle>
          <CardDescription>
            Step {step} of 2 — {step === 1 ? "Account & Company Details" : "Choose Modules & Plan"}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Your Full Name *</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sara Ahmed" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Work Email *</Label>
                    <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sara@acme.com" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="company">Company Name *</Label>
                    <Input id="company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Corporation" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="timezone">Timezone</Label>
                    <Input id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="UTC" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password (min 8 characters) *</Label>
                  <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
                </div>
                <Button
                  type="button"
                  className="w-full"
                  size="lg"
                  onClick={() => {
                    if (!name.trim() || !email.trim() || !companyName.trim() || password.length < 8) {
                      setError("Please fill all required fields (password min 8 chars).");
                      return;
                    }
                    setError("");
                    setStep(2);
                  }}
                >
                  Continue to Module Selection <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Select Modules for {companyName}</Label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {AVAILABLE_MODULES.map((mod) => {
                      const active = selectedModules.includes(mod.key);
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          onClick={() => toggleModule(mod.key)}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                            active
                              ? "border-primary bg-primary/10"
                              : "border-border/60 hover:bg-secondary/40"
                          }`}
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground/40"}`}
                          />
                          <div>
                            <p className="text-sm font-medium text-foreground">{mod.name}</p>
                            <p className="text-xs text-muted-foreground">{mod.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Select Plan (14-day free trial)</Label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {PLANS.map((plan) => (
                      <button
                        key={plan.key}
                        type="button"
                        onClick={() => setPlanKey(plan.key)}
                        className={`rounded-lg border p-3 text-left transition-colors ${
                          planKey === plan.key
                            ? "border-primary bg-primary/10"
                            : "border-border/60 hover:bg-secondary/40"
                        }`}
                      >
                        <p className="text-sm font-semibold">{plan.name}</p>
                        <p className="text-base font-bold text-primary">{plan.price}</p>
                        <p className="text-[11px] text-muted-foreground mt-1">{plan.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button type="button" variant="outline" onClick={() => setStep(1)} disabled={loading}>
                    Back
                  </Button>
                  <Button type="submit" className="flex-1" size="lg" disabled={loading}>
                    <Sparkles className="mr-2 h-4 w-4" />
                    {loading ? "Creating Organization..." : "Launch Workspace"}
                  </Button>
                </div>
              </>
            )}
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Already have a workspace?{" "}
            <Link href="/admin/login" className="text-primary hover:underline font-medium">
              Sign in here
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
