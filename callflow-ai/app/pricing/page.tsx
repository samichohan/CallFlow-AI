// app/pricing/page.tsx
import Link from "next/link";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const TIERS = [
  {
    name: "Starter",
    price: "$29",
    desc: "For small teams launching CRM & Voice AI",
    features: ["Up to 5 team members", "Select any 2 core modules", "14-day free trial", "Role-based access control", "Audit logs"],
  },
  {
    name: "Growth",
    price: "$79",
    desc: "For scaling companies running multi-department ops",
    features: ["Up to 25 team members", "CRM, HCM, Finance, Voice, RAG & Workflows", "Custom roles & API keys", "Outbound webhooks", "Priority support"],
    popular: true,
  },
  {
    name: "Enterprise",
    price: "$199",
    desc: "Full Enterprise suite with unlimited scale",
    features: ["Unlimited team members", "All modules enabled", "Multi-organization switching", "Double-entry GL & multi-currency", "Dedicated onboarding"],
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-background px-6 py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Home</Link>
          </Button>
          <Button size="sm" asChild><Link href="/signup">Start 14-Day Trial</Link></Button>
        </div>

        <div className="text-center space-y-3">
          <h1 className="text-4xl font-bold">Modular SaaS Pricing</h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Every organization gets strict tenant isolation and backend-enforced module entitlements.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {TIERS.map((tier) => (
            <Card key={tier.name} className={tier.popular ? "border-primary shadow-lg" : "border-border/60"}>
              <CardHeader>
                <CardTitle>{tier.name}</CardTitle>
                <CardDescription>{tier.desc}</CardDescription>
                <p className="text-3xl font-extrabold pt-2">{tier.price}<span className="text-sm font-normal text-muted-foreground">/mo</span></p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button className="w-full" variant={tier.popular ? "default" : "outline"} asChild>
                  <Link href="/signup">Choose {tier.name}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
