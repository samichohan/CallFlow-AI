"use client";
// components/layout/Sidebar.tsx
// Dynamic sidebar with module-based navigation

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { cn } from "@/lib/utils";
import { useModuleAccess } from "@/context/ModuleContext";
import {
  LayoutDashboard, Phone, Users, PhoneCall,
  Ticket, BarChart3, BookOpen, Settings, Zap, ShoppingCart, ShieldCheck,
  Package, Brain, FileText, Users2, DollarSign, Cog,
  UserPlus, Target, GitBranch, Building2, Clock, Calendar, CreditCard, Bot, Building,
  Phone as PhoneIcon,
} from "lucide-react";

import { ComponentType } from "react";
import { LucideIcon } from "lucide-react";

const MODULE_NAV: Record<string, { label: string; href: string; icon: ComponentType<{ className?: string }>; module: string }[]> = {
  crm: [
    { label: "Customers", href: "/customers", icon: Users, module: "crm" },
    { label: "Leads", href: "/leads", icon: UserPlus, module: "crm" },
    { label: "Deals", href: "/deals", icon: Target, module: "crm" },
    { label: "Pipeline", href: "/pipeline", icon: GitBranch, module: "crm" },
    { label: "Orders", href: "/orders", icon: ShoppingCart, module: "crm" },
  ],
  voice: [
    { label: "AI Calling Agent", href: "/agent", icon: PhoneIcon, module: "voice" },
    { label: "Call History", href: "/calls", icon: PhoneCall, module: "voice" },
    { label: "Phone Numbers", href: "/phone-numbers", icon: PhoneIcon, module: "voice" },
  ],
  knowledge: [
    { label: "Knowledge Base", href: "/knowledge", icon: BookOpen, module: "knowledge" },
    { label: "Documents", href: "/documents", icon: FileText, module: "knowledge" },
  ],
  automation: [
    { label: "Workflows", href: "/automation", icon: Zap, module: "automation" },
    { label: "AI Agents", href: "/agents", icon: Bot, module: "automation" },
  ],
  hcm: [
    { label: "Employees", href: "/hcm/employees", icon: Users2, module: "hcm" },
    { label: "Departments", href: "/hcm/departments", icon: Building2, module: "hcm" },
    { label: "Attendance", href: "/hcm/attendance", icon: Clock, module: "hcm" },
    { label: "Leave", href: "/hcm/leave", icon: Calendar, module: "hcm" },
  ],
  finance: [
    { label: "Invoices", href: "/finance/invoices", icon: FileText, module: "finance" },
    { label: "Expenses", href: "/finance/expenses", icon: CreditCard, module: "finance" },
    { label: "Payments", href: "/finance/payments", icon: DollarSign, module: "finance" },
    { label: "Reports", href: "/finance/reports", icon: BarChart3, module: "finance" },
  ],
};

export function Sidebar({ isOpen, onClose, currentModule }: { 
  isOpen: boolean; 
  onClose: () => void; 
  currentModule: string;
}) {
  const pathname = usePathname();
  const { hasModuleAccess, loading } = useModuleAccess();

  const moduleConfig = MODULE_NAV[currentModule] || [];

  if (loading) {
    return (
      <aside className={cn("fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 lg:static lg:translate-x-0", isOpen ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex h-screen items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </aside>
    );
  }

  return (
    <aside className={cn(
      "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 lg:static lg:translate-x-0",
      isOpen ? "translate-x-0" : "-translate-x-full"
    )}>
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <Zap className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-sidebar-foreground">CallFlow AI</p>
          <p className="text-[10px] text-muted-foreground">Smart CRM Platform</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {/* Main module switcher */}
        <div className="mb-4 space-y-1">
          {Object.entries(MODULE_NAV).map(([moduleKey, items]) => {
            const hasAccess = hasModuleAccess(moduleKey as any);
            if (!hasAccess && moduleKey !== currentModule) return null;
            
            const active = currentModule === moduleKey;
            return (
              <button
                key={moduleKey}
                onClick={() => {}} // Module switching handled by URL navigation
                className={cn(
                  "flex items-center gap-3 w-full rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-white"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                {items[0]?.icon && React.createElement(items[0].icon as React.ComponentType<{ className?: string }>, { className: "h-4 w-4 shrink-0" })}
                {items[0]?.label.replace(/s$/, "")} {/* Singular module name */}
              </button>
            );
          })}
        </div>

        {/* Module-specific navigation */}
        <div>
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            {currentModule.toUpperCase()}
          </p>
          <ul className="space-y-1">
            {moduleConfig.map(({ label, href, icon: Icon, module }) => {
              const hasAccess = hasModuleAccess(module as any);
              if (!hasAccess) return null;
              
              const active = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onClose}
                    className={cn(
                      "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-white"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-sidebar-border p-4">
        <div className="rounded-md bg-sidebar-accent p-3">
          <p className="text-xs font-semibold text-sidebar-foreground">Navigation</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Modules are enabled based on your plan.
          </p>
        </div>
      </div>
    </aside>
  );
}

// Export default for backward compatibility
export default function SidebarLegacy() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-sidebar border-sidebar-border">
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <Zap className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-sidebar-foreground">CallFlow AI</p>
          <p className="text-[10px] text-muted-foreground">Smart CRM Platform</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Main Menu
        </p>
        <ul className="space-y-1">
          {[
            { label: "Overview", href: "/overview", icon: LayoutDashboard },
            { label: "AI Calling Agent", href: "/agent", icon: Phone },
            { label: "Customers", href: "/customers", icon: Users },
            { label: "Orders", href: "/orders", icon: ShoppingCart },
            { label: "Call History", href: "/calls", icon: PhoneCall },
            { label: "Support Tickets", href: "/tickets", icon: Ticket },
            { label: "Analytics", href: "/analytics", icon: BarChart3 },
            { label: "Knowledge Base", href: "/knowledge", icon: BookOpen },
            { label: "Settings", href: "/settings", icon: Settings },
            { label: "Voice Admin", href: "/admin/voice", icon: ShieldCheck },
          ].map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-white"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border p-4">
        <div className="rounded-md bg-sidebar-accent p-3">
          <p className="text-xs font-semibold text-sidebar-foreground">Demo Mode</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Add Vapi keys in Settings to enable real calls.
          </p>
        </div>
      </div>
    </aside>
  );
}