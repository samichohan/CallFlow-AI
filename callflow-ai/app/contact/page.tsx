"use client";
// app/contact/page.tsx
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="min-h-screen bg-background px-6 py-14 flex items-center justify-center">
      <div className="w-full max-w-lg space-y-4">
        <Button variant="ghost" size="sm" asChild><Link href="/"><ArrowLeft className="mr-2 h-4 w-4" /> Home</Link></Button>
        <Card>
          <CardHeader>
            <CardTitle>Contact Enterprise Sales</CardTitle>
            <CardDescription>Request a custom deployment, SLA, or onboarding walkthrough</CardDescription>
          </CardHeader>
          <CardContent>
            {submitted ? (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-4 text-sm text-emerald-400">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>Thank you! Your inquiry has been recorded. You can also launch a 14-day trial immediately via Sign Up.</span>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }} className="space-y-4">
                <div><Label>Name</Label><Input required placeholder="Your full name" /></div>
                <div><Label>Work Email</Label><Input type="email" required placeholder="you@company.com" /></div>
                <div><Label>Company</Label><Input required placeholder="Company name" /></div>
                <div><Label>Message</Label><Textarea required placeholder="Tell us which modules you need..." /></div>
                <Button type="submit" className="w-full">Send Request</Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
