"use client";
// app/(dashboard)/onboarding/page.tsx
// Company onboarding wizard

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { 
  Building2, Users, Phone, BookOpen, Zap, CheckCircle2, 
  ArrowRight, ShieldCheck, Sparkles, Target, Globe, Settings,
  UserPlus, Plus, Upload, FileText, ArrowLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useModuleAccess } from "@/context/ModuleContext";

const ONBOARDING_STEPS = [
  { 
    id: "welcome", 
    title: "Welcome", 
    icon: Sparkles,
    description: "Get oriented with CallFlow AI" 
  },
  { 
    id: "company", 
    title: "Company Profile", 
    icon: Building2,
    description: "Complete your company details" 
  },
  { 
    id: "team", 
    title: "Invite Team", 
    icon: Users,
    description: "Add team members and assign roles" 
  },
  { 
    id: "voice", 
    title: "Voice Setup", 
    icon: Phone,
    description: "Configure your AI calling agent" 
  },
  { 
    id: "knowledge", 
    title: "Knowledge Base", 
    icon: BookOpen,
    description: "Add company knowledge for AI" 
  },
  { 
    id: "automation", 
    title: "Automation", 
    icon: Zap,
    description: "Set up workflows and triggers" 
  },
];

const STEP_COMPONENTS: Record<string, React.ReactNode> = {
  welcome: (
    <div className="text-center py-12">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
        <Sparkles className="h-10 w-10 text-primary" />
      </div>
      <h3 className="text-2xl font-bold mb-4">Welcome to CallFlow AI!</h3>
      <p className="text-muted-foreground text-lg mb-8 max-w-md mx-auto">
        You're now part of a platform that combines AI-powered voice calling, CRM, 
        knowledge management, and automation - all in one place.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-2xl mx-auto">
        {[
          { icon: Users, title: "Smart CRM", desc: "Customers, leads, deals & pipelines" },
          { icon: Phone, title: "AI Voice", desc: "Automated calling with Groq LLM" },
          { icon: Zap, title: "Automation", desc: "Workflows that run themselves" },
        ].map(({ icon: Icon, title, desc }) => (
          <Card key={title} className="text-center p-6">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <Icon className="h-6 w-6 text-primary" />
            </div>
            <h4 className="font-semibold mb-1">{title}</h4>
            <p className="text-sm text-muted-foreground">{desc}</p>
          </Card>
        ))}
      </div>
    </div>
  ),
  company: (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" /> Company Profile
          </CardTitle>
          <CardDescription>Complete your company information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Company Name</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background focus:ring-2 focus:ring-primary" placeholder="Acme Corporation" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Website</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background focus:ring-2 focus:ring-primary" placeholder="https://acme.com" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Industry</label>
              <select className="w-full px-3 py-2 rounded-md border border-border bg-background focus:ring-2 focus:ring-primary">
                <option>Technology</option>
                <option>Healthcare</option>
                <option>Finance</option>
                <option>Retail</option>
                <option>Manufacturing</option>
                <option>Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Company Size</label>
              <select className="w-full px-3 py-2 rounded-md border border-border bg-background focus:ring-2 focus:ring-primary">
                <option>1-10</option>
                <option>11-50</option>
                <option>51-200</option>
                <option>201-500</option>
                <option>500+</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" /> Address & Contact
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Address</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="123 Main St" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">City</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="San Francisco" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">State</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="CA" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">ZIP Code</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="94105" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Phone</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="+1 (555) 123-4567" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Support Email</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="support@acme.com" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  ),
  team: (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" /> Team Members
          </CardTitle>
          <CardDescription>Invite team members and assign roles</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-lg border border-dashed border-border/50 p-6 text-center">
              <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h4 className="font-semibold mb-2">No team members yet</h4>
              <p className="text-muted-foreground text-sm mb-4">Invite your colleagues to collaborate</p>
              <Button>
                <UserPlus className="h-4 w-4 mr-2" /> Invite Team Member
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Roles & Permissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">Define what each role can access:</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left pb-2 font-medium">Role</th>
                  <th className="text-left pb-2 font-medium">CRM</th>
                  <th className="text-left pb-2 font-medium">Voice</th>
                  <th className="text-left pb-2 font-medium">Settings</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { role: "Owner", crm: "Full", voice: "Full", settings: "Full" },
                  { role: "Admin", crm: "Full", voice: "Full", settings: "Read" },
                  { role: "Manager", crm: "Full", voice: "Manage", settings: "Read" },
                  { role: "Agent", crm: "Read/Write", voice: "Use", settings: "None" },
                ].map((role) => (
                  <tr key={role.role} className="border-b border-border/50">
                    <td className="py-3 font-medium">{role.role}</td>
                    <td className="py-3 text-muted-foreground">{role.crm}</td>
                    <td className="py-3 text-muted-foreground">{role.voice}</td>
                    <td className="py-3 text-muted-foreground">{role.settings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  ),
  voice: (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" /> Voice Agent Configuration
          </CardTitle>
          <CardDescription>Set up your AI calling agent</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Agent Name</label>
              <input className="w-full px-3 py-2 rounded-md border border-border bg-background" placeholder="Alex" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">First Message</label>
              <textarea className="w-full px-3 py-2 rounded-md border border-border bg-background h-20" placeholder="Hi! I'm Alex from CallFlow AI. How can I help you today?" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Voice Provider</label>
                <select className="w-full px-3 py-2 rounded-md border border-border bg-background">
                  <option>Vapi (Recommended)</option>
                  <option>LiveKit</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Voice</label>
                <select className="w-full px-3 py-2 rounded-md border border-border bg-background">
                  <option>Alloy (OpenAI)</option>
                  <option>Echo (OpenAI)</option>
                  <option>Fable (OpenAI)</option>
                  <option>Onyx (OpenAI)</option>
                  <option>Nova (OpenAI)</option>
                  <option>Shimmer (OpenAI)</option>
                </select>
              </div>
            </div>
          </div>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="pt-4">
              <p className="text-sm">
                <strong>Next steps:</strong> Configure your Vapi credentials in Settings → Voice Providers, 
                then sync the assistant to enable live calls.
              </p>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  ),
  knowledge: (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" /> Knowledge Base
          </CardTitle>
          <CardDescription>Add documents for AI-powered answers</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-lg border-2 border-dashed border-border/50 p-8 text-center">
              <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h4 className="font-semibold mb-2">No documents yet</h4>
              <p className="text-muted-foreground text-sm mb-4">Upload PDFs, DOCX, or text files to build your knowledge base</p>
              <Button>
                <Upload className="h-4 w-4 mr-2" /> Upload Documents
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>How it works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            "Upload PDF, DOCX, or TXT files",
            "Documents are automatically chunked & embedded",
            "AI retrieves relevant context during calls",
            "Answers are cited with source references"
          ].map((step, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-medium">
                {i + 1}
              </div>
              <span className="text-sm">{step}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  ),
  automation: (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" /> Workflow Automation
          </CardTitle>
          <CardDescription>Create workflows that run automatically</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-lg border-2 border-dashed border-border/50 p-8 text-center">
              <Zap className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h4 className="font-semibold mb-2">No workflows yet</h4>
              <p className="text-muted-foreground text-sm mb-4">Create your first automated workflow</p>
              <Button>
                <Plus className="h-4 w-4 mr-2" /> Create Workflow
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Popular Templates</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: "New Lead → Assign Owner", trigger: "Lead created", action: "Assign to agent" },
            { name: "Ticket → Notify Team", trigger: "Ticket created", action: "Slack notification" },
            { name: "Call Ended → Log CRM", trigger: "Call ended", action: "Create activity log" },
            { name: "Follow-up Reminder", trigger: "Deal stale", action: "Create task" },
          ].map((template) => (
            <Card key={template.name} className="p-4 hover:bg-accent transition-colors cursor-pointer">
              <h4 className="font-medium">{template.name}</h4>
              <p className="text-sm text-muted-foreground mt-1">{template.trigger} → {template.action}</p>
            </Card>
          ))}
        </CardContent>
      </Card>
    </div>
  ),
};

export default function OnboardingPage() {
  const router = useRouter();
  const { hasModuleAccess } = useModuleAccess();
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());

  const steps = ONBOARDING_STEPS.filter((step) =>
    step.id === "welcome" || hasModuleAccess(step.id as any)
  );

  const currentStepData = steps[currentStep];
  const isComplete = currentStep === steps.length - 1;
  const progress = ((currentStep + 1) / steps.length) * 100;

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCompletedSteps((prev) => {
        const next = new Set(prev);
        next.add(steps[currentStep].id);
        return next;
      });
      setCurrentStep((prev) => prev + 1);
    } else {
      router.push("/overview");
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSkip = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      router.push("/overview");
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-border z-50">
        <div 
          className="h-full bg-primary transition-all duration-300" 
          style={{ width: `${progress}%` }} 
        />
      </div>

      <div className="flex h-screen flex-col">
        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b border-border bg-card/50 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">Onboarding</h1>
              <p className="text-xs text-muted-foreground">Step {currentStep + 1} of {steps.length}</p>
            </div>
          </div>
          <Progress value={progress} className="w-48" />
        </header>

        {/* Progress Steps */}
        <div className="hidden md:flex items-center justify-center px-6 py-4 border-b border-border/50 bg-card/50">
          <div className="flex items-center gap-2">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center">
                <div className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors",
                  index < currentStep ? "bg-primary text-white" : 
                  index === currentStep ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                )}>
                  {index + 1}
                </div>
                {index < steps.length - 1 && (
                  <div className={cn("w-12 h-0.5 mx-2", index < currentStep ? "bg-primary" : "bg-border")} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-4xl mx-auto w-full">
            <div className="mb-6">
              <h2 className="text-2xl font-bold">{currentStepData?.title}</h2>
              <p className="text-muted-foreground">{currentStepData?.description}</p>
            </div>

            <div className="animate-fade-in">
              {STEP_COMPONENTS[currentStepData?.id || "welcome"]}
            </div>
          </div>
        </main>

        {/* Footer Navigation */}
        <footer className="border-t border-border bg-card/50 px-6 py-4">
          <div className="flex items-center justify-between max-w-4xl mx-auto w-full">
            <Button variant="outline" onClick={handleBack} disabled={currentStep === 0}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Button>
            <div className="flex-1" />
            {isComplete ? (
              <Button onClick={() => router.push("/overview")} size="lg">
                Complete Setup
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <Button onClick={handleNext} size="lg">
                Next
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            )}
            <Button variant="ghost" onClick={handleSkip} className="ml-auto">
              Skip
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}

// cn imported from @/lib/utils