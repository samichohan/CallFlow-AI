// app/(admin)/layout.tsx
// Admin layout with authentication check

import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import Link from "next/link";
import { 
  LayoutDashboard, Mic, Cpu, Database, Key, 
  History, Shield, Settings, LogOut, Users, 
  ChevronLeft, Menu
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { label: "Overview", href: "/admin/voice", icon: LayoutDashboard },
  { label: "Providers", href: "/admin/voice/providers", icon: Mic },
  { label: "AI Models", href: "/admin/voice/models", icon: Cpu },
  { label: "Credentials", href: "/admin/voice/credentials", icon: Key },
  { label: "Assistant", href: "/admin/voice/assistant", icon: Database },
  { label: "Webhooks", href: "/admin/voice/webhooks", icon: Settings },
  { label: "Usage", href: "/admin/voice/usage", icon: Database },
  { label: "Logs", href: "/admin/voice/logs", icon: History },
  { label: "History", href: "/admin/voice/history", icon: History },
  { label: "Security", href: "/admin/voice/security", icon: Shield },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  
  if (!admin) {
    redirect("/admin/login");
  }
  
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="flex h-screen w-64 flex-col border-r bg-sidebar border-sidebar-border">
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Mic className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-sidebar-foreground">CallFlow Admin</p>
            <p className="text-[10px] text-muted-foreground">Voice Provider Center</p>
          </div>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Voice Management
          </p>
          <ul className="space-y-1">
            {ADMIN_NAV.map(({ label, href, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        
        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                <Users className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-sidebar-foreground">{admin.name}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{admin.role}</p>
              </div>
            </div>
            <form action="/api/admin/auth/logout" method="POST">
              <button type="submit" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </form>
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 items-center justify-between border-b border-border bg-card/50 px-6 backdrop-blur">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Voice Provider Management</h1>
        </header>
        <main className="flex-1 overflow-y-auto bg-background/50 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
