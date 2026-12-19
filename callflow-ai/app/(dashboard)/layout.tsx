"use client";
// app/(dashboard)/layout.tsx
// Main dashboard layout with sidebar navigation

import { useState, useEffect } from "react";
import { ReactNode, Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { ModuleGuard } from "@/components/auth/ModuleGuard";
import { ModuleProvider, useModuleAccess } from "@/context/ModuleContext";

const moduleRoutes: Array<{ module: string; prefixes: string[] }> = [
  { module: "crm", prefixes: ["/customers", "/leads", "/deals", "/pipeline", "/orders", "/tickets", "/analytics"] },
  { module: "voice", prefixes: ["/agent", "/calls"] },
  { module: "knowledge", prefixes: ["/knowledge", "/documents"] },
  { module: "automation", prefixes: ["/workflows", "/ai-agents", "/automation", "/agents"] },
  { module: "hcm", prefixes: ["/hcm"] },
  { module: "finance", prefixes: ["/finance"] },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ModuleProvider>
      <DashboardInner>{children}</DashboardInner>
    </ModuleProvider>
  );
}

function DashboardInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Determine current module from pathname (null for core/settings pages like /overview, /settings, /billing)
  const matchedModule = moduleRoutes.find(({ prefixes }) =>
    prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  )?.module;
  const currentModule = matchedModule || "crm";

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen || mobileMenuOpen}
        onClose={() => { setSidebarOpen(false); setMobileMenuOpen(false); }}
        currentModule={currentModule}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <Header
          title={currentModule.toUpperCase()}
          onMenuClick={() => setMobileMenuOpen(true)}
          currentModule={currentModule}
        />
        
        <main className="flex-1 overflow-auto">
          <div className="p-4 lg:p-6">
            {/* Module access guard (only for module-scoped routes) */}
            {matchedModule ? (
              <ModuleGuard module={matchedModule}>
                {children}
              </ModuleGuard>
            ) : (
              children
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

// withModuleAccess is exported from @/components/auth/ModuleGuard