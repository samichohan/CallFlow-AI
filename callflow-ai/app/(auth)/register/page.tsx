"use client";
// app/(auth)/register/page.tsx
// Company registration page

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Building2, Eye, EyeOff, AlertCircle, CheckCircle2, Sparkles, Target, Globe, Settings, Users, Phone, BookOpen, Zap, Users2, DollarSign, Shield, Key, Mail, AlertCircle as AlertCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function RegisterPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Step 1: Company info
  const [companyName, setCompanyName] = useState("");
  const [companySlug, setCompanySlug] = useState("");
  const [slugAvailable, setSlugAvailable] = useState<true | false | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);

  // Step 2: Owner info
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 3: Plan selection
  const [planKey, setPlanKey] = useState("starter");
  const [timezone, setTimezone] = useState("UTC");

  const plans = [
    { key: "starter", name: "Starter", price: 29, features: ["Up to 5 users", "CRM & Tickets", "Voice minutes: 500/mo", "Email support"] },
    { key: "professional", name: "Professional", price: 79, features: ["Up to 20 users", "CRM, Voice & KB", "Voice minutes: 2000/mo", "Priority support", "Analytics"] },
    { key: "enterprise", name: "Enterprise", price: 199, features: ["Unlimited users", "All modules", "Unlimited voice minutes", "24/7 phone support", "Custom integrations", "SSO & Audit logs"] },
  ];

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!companyName.trim()) newErrors.companyName = "Company name is required";
    if (!companySlug.trim()) newErrors.companySlug = "Company slug is required";
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(companySlug)) newErrors.companySlug = "Slug must be lowercase letters, numbers, and hyphens only";
    else if (companySlug.length < 2) newErrors.companySlug = "Slug must be at least 2 characters";
    if (slugAvailable === false) newErrors.companySlug = "This slug is already taken";
    if (slugAvailable === null && companySlug.trim()) newErrors.companySlug = "Please check slug availability";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (!ownerName.trim()) newErrors.ownerName = "Owner name is required";
    if (!ownerEmail.trim()) newErrors.ownerEmail = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) newErrors.ownerEmail = "Invalid email format";
    if (!ownerPassword) newErrors.ownerPassword = "Password is required";
    else if (ownerPassword.length < 8) newErrors.ownerPassword = "Password must be at least 8 characters";
    if (ownerPassword !== confirmPassword) newErrors.confirmPassword = "Passwords do not match";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const checkSlugAvailability = async () => {
    if (!companySlug.trim() || companySlug.length < 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(companySlug)) {
      setSlugAvailable(false);
      return;
    }
    setSlugChecking(true);
    try {
      const res = await fetch(`/api/core/organizations/check-slug?slug=${encodeURIComponent(companySlug)}`);
      const data = await res.json();
      setSlugAvailable(data.available === true);
    } catch {
      setSlugAvailable(false);
    } finally {
      setSlugChecking(false);
    }
  };

  useEffect(() => {
    if (companySlug.length >= 2 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(companySlug)) {
      const timer = setTimeout(checkSlugAvailability, 500);
      return () => clearTimeout(timer);
    } else {
      setSlugAvailable(null);
    }
  }, [companySlug]);

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/--+/g, '-');
    setCompanySlug(value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!validateStep2()) return;
      setStep(3);
      return;
    }
    if (step === 3) {
      setLoading(true);
      try {
        const res = await fetch("/api/core/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companyName,
            companySlug,
            ownerName,
            ownerEmail,
            ownerPassword,
            timezone,
            locale: "en-US",
            planKey,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          if (data.error === "SLUG_ALREADY_EXISTS") {
            setErrors({ companySlug: "This slug is already taken" });
            setStep(1);
          } else if (data.error === "EMAIL_ALREADY_EXISTS") {
            setErrors({ ownerEmail: "An account with this email already exists" });
            setStep(2);
          } else {
            toast.error(data.message || "Registration failed");
          }
          return;
        }

        toast.success("Company registered successfully!");
        router.push("/onboarding");
        router.refresh();
      } catch {
        toast.error("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    }
  };

  // Render step content
  const renderStep1 = () => (
    <div className="space-y-4" data-step="1">
      <div className="space-y-1.5">
        <Label htmlFor="companyName">Company Name</Label>
        <Input
          id="companyName"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="Acme Corporation"
          required
          disabled={loading}
          autoComplete="organization"
          aria-invalid={!!errors.companyName}
        />
        {errors.companyName && (
          <p className="text-sm text-destructive">{errors.companyName}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="companySlug">Company Slug</Label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            yourcompany.callflow.ai
          </span>
          <Input
            id="companySlug"
            value={companySlug}
            onChange={handleSlugChange}
            placeholder="acme-corp"
            required
            disabled={loading}
            className="pl-10"
            aria-invalid={!!errors.companySlug}
          />
          {slugChecking && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <svg className="animate-spin h-4 w-4 text-muted-foreground" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          )}
          {slugAvailable === true && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          )}
          {slugAvailable === false && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-destructive">
              <AlertCircleIcon className="h-4 w-4" />
            </span>
          )}
        </div>
        {errors.companySlug && (
          <p className="text-sm text-destructive">{errors.companySlug}</p>
        )}
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div>
      <div className="space-y-4" data-step="2">
        <div className="space-y-1.5">
          <Label htmlFor="ownerName">Full Name</Label>
          <Input
            id="ownerName"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="John Doe"
            required
            disabled={loading}
            autoComplete="name"
            aria-invalid={!!errors.ownerName}
          />
          {errors.ownerName && <p className="text-sm text-destructive">{errors.ownerName}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerEmail">Email Address</Label>
          <Input
            id="ownerEmail"
            type="email"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            placeholder="john@acme.com"
            required
            disabled={loading}
            autoComplete="email"
            aria-invalid={!!errors.ownerEmail}
          />
          {errors.ownerEmail && <p className="text-sm text-destructive">{errors.ownerEmail}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerPassword">Password</Label>
          <div className="relative">
            <Input
              id="ownerPassword"
              type={showPassword ? "text" : "password"}
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              placeholder="Create a strong password"
              required
              disabled={loading}
              className="pr-10"
              autoComplete="new-password"
              aria-invalid={!!errors.ownerPassword}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.ownerPassword && <p className="text-sm text-destructive">{errors.ownerPassword}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <Input
            id="confirmPassword"
            type={showPassword ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm your password"
            required
            disabled={loading}
            autoComplete="new-password"
            aria-invalid={!!errors.confirmPassword}
          />
          {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword}</p>}
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div>
      <div className="space-y-4" data-step="3">
        <p className="text-sm text-muted-foreground text-center">
          All plans include a 14-day free trial. No credit card required.
        </p>
        
        <div className="grid grid-cols-1 gap-4">
          {plans.map((plan) => (
            <button
              key={plan.key}
              type="button"
              onClick={() => setPlanKey(plan.key)}
              className={cn(
                "relative p-4 rounded-lg border-2 transition-all text-left",
                planKey === plan.key
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-accent"
              )}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-semibold text-foreground">{plan.name}</h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    ${plan.price}/month per user
                  </p>
                </div>
                {planKey === plan.key && (
                  <div className="absolute top-2 right-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  </div>
                )}
              </div>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-emerald-500 shrink-0" />
                    {feature}
                  </li>
                ))}
              </ul>
            </button>
          ))}
        </div>
        
        <div className="rounded-lg bg-muted/50 p-4">
          <p className="text-sm text-muted-foreground text-center">
            Your trial starts immediately. Upgrade or cancel anytime.
          </p>
        </div>
      </div>
    </div>
  );


  const renderStepContent = () => {
    if (step === 1) return renderStep1();
    if (step === 2) return renderStep2();
    return renderStep3();
  };

  const progressPercent = (step / 3) * 100;

  return (
    <div className="min-h-screen bg-background">
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-border">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="flex min-h-screen items-center justify-center px-4 py-10 pt-12">
        <div className="w-full max-w-2xl">
          <div className="mb-8 flex items-center justify-center">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium transition-colors",
                    s <= step ? "bg-primary text-white" : "bg-muted text-muted-foreground"
                  )}
                >
                  {s}
                </div>
                {s < 3 && <div className={cn("mx-2 h-0.5 w-16", step > s ? "bg-primary" : "bg-border")} />}
              </div>
            ))}
          </div>

          <Card className="border-border/60">
            <CardHeader className="pb-2 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
                <Building2 className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-xl">
                {step === 1 ? "Company Information" : step === 2 ? "Owner Account" : "Plan Selection"}
              </CardTitle>
              <CardDescription>
                {step === 1 && "Tell us about your company"}
                {step === 2 && "Create your owner account"}
                {step === 3 && "Choose your plan (14-day free trial)"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleSubmit}>
                {renderStepContent()}

                <div className="mt-6 flex justify-between border-t border-border/50 pt-4">
                  {step > 1 ? (
                    <Button type="button" variant="outline" onClick={() => setStep(step - 1)} disabled={loading}>
                      Back
                    </Button>
                  ) : (
                    <div />
                  )}
                  {step < 3 ? (
                    <Button type="submit" disabled={loading} size="lg">
                      {loading ? "Continuing..." : "Continue"}
                    </Button>
                  ) : (
                    <Button type="submit" disabled={loading} size="lg">
                      {loading ? "Creating Company..." : "Create Company & Start Trial"}
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            By creating an account, you agree to our{" "}
            <Link href="/terms" className="text-primary hover:underline">Terms of Service</Link>
            {" and "}
            <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
          </p>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/admin/login" className="font-medium text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
