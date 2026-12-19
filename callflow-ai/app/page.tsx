// app/page.tsx
// Public Enterprise SaaS Landing Page for CallFlow AI

import Link from "next/link";
import {
  Zap, Users, Users2, DollarSign, Phone, BookOpen, GitBranch,
  ShieldCheck, ArrowRight, CheckCircle2, Building2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const MODULES = [
  { title: "Enterprise CRM", desc: "Customers, leads, custom sales pipelines, deals, orders, and SLA support tickets.", icon: Users },
  { title: "HCM & Payroll", desc: "Employees, ATS recruitment, shifts & attendance, leave approvals, and integer-exact payroll.", icon: Users2 },
  { title: "Finance & Accounting", desc: "Double-entry General Ledger, AR invoices, AP bills, banking reconciliation, and P&L/Balance Sheet.", icon: DollarSign },
  { title: "Voice AI Agents", desc: "Vapi, LiveKit & Groq Voice AI calling agents that execute real-time CRM, HCM & Finance tools.", icon: Phone },
  { title: "Knowledge Base & RAG", desc: "Upload PDFs and company handbooks for semantic vector search and grounded AI answers.", icon: BookOpen },
  { title: "Workflow Automation", desc: "Multi-step server workflows with conditions, retries, timeouts, and human approval gates.", icon: GitBranch },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navbar */}
      <header className="border-b border-border/60 bg-card/50 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <Zap className="h-4 w-4" />
            </div>
            CallFlow AI
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/features" className="hover:text-foreground">Features</Link>
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
            <Link href="/overview" className="hover:text-foreground">Dashboard</Link>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/login">Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Start Free Trial</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 py-20 text-center space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium text-primary">
          <ShieldCheck className="h-3.5 w-3.5" /> Multi-Tenant Enterprise SaaS Platform
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          One Modular Platform for <span className="text-primary">CRM, HR, Finance & Voice AI</span>
        </h1>
        <p className="mx-auto max-w-2xl text-base text-muted-foreground sm:text-lg">
          Subscribe only to the modules your company needs. Launch an isolated organization workspace in seconds with role-based access, double-entry accounting, and AI calling agents.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Button size="lg" asChild>
            <Link href="/signup">
              Create Company Workspace <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/pricing">View Modular Pricing</Link>
          </Button>
        </div>
      </section>

      {/* Modules Grid */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Card key={m.title} className="border-border/60 bg-card">
              <CardContent className="p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <m.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold">{m.title}</h3>
                <p className="text-sm text-muted-foreground">{m.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-border/60 py-8 text-center text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> CallFlow AI Enterprise SaaS</span>
          <div className="flex gap-5">
            <Link href="/features" className="hover:text-foreground">Features</Link>
            <Link href="/pricing" className="hover:text-foreground">Pricing</Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
            <Link href="/signup" className="hover:text-foreground">Sign Up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
