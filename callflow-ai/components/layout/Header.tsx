"use client";
// components/layout/Header.tsx
// Enhanced header with module switcher, user menu, and notifications

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Bell, Sparkles, User, LogOut, Settings, ChevronDown, Menu, HelpCircle, Users, Phone, BookOpen, Zap, Users2, DollarSign } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { useModuleAccess } from "@/context/ModuleContext";

interface HeaderProps {
  title: string;
  description?: string;
  onMenuClick?: () => void;
  currentModule?: string;
}

const MODULES = [
  { key: "crm", label: "CRM", icon: Users, href: "/customers" },
  { key: "voice", label: "Voice", icon: Phone, href: "/agent" },
  { key: "knowledge", label: "Knowledge", icon: BookOpen, href: "/knowledge" },
  { key: "automation", label: "Automation", icon: Zap, href: "/automation" },
  { key: "hcm", label: "HCM", icon: Users2, href: "/hcm/employees" },
  { key: "finance", label: "Finance", icon: DollarSign, href: "/finance/invoices" },
] as const;

export function Header({ title, description, onMenuClick, currentModule }: HeaderProps) {
  const pathname = usePathname();
  const { hasModuleAccess } = useModuleAccess();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const moduleMenuRef = useRef<HTMLDivElement>(null);

  const filteredModules = MODULES.filter(m => hasModuleAccess(m.key as any));

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-card/50 px-6 backdrop-blur">
      {/* Mobile menu button */}
      <button
        onClick={onMenuClick}
        className="lg:hidden rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Title */}
      <div className="flex-1 lg:pl-8">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">{title}</h1>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>

      {/* Right side actions */}
      <div className="flex items-center gap-2">
        {/* Module switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 h-9">
              {currentModule ? (
                <>
                  {MODULES.find(m => m.key === currentModule)?.icon && React.createElement(MODULES.find(m => m.key === currentModule)!.icon, { className: "h-3.5 w-3.5" })}
                  <span className="capitalize hidden sm:inline">{currentModule}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Modules</span>
                </>
              )}
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={5} className="w-48">
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Switch Module</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {filteredModules.map((mod) => (
              <DropdownMenuItem
                key={mod.key}
                asChild
                className={cn("flex items-center gap-2", currentModule === mod.key && "bg-primary/10")}
              >
                <Link href={mod.href}>
                  <mod.icon className="h-3.5 w-3.5" />
                  <span className="capitalize">{mod.label}</span>
                  {!hasModuleAccess(mod.key as any) && (
                    <span className="ml-auto text-xs text-muted-foreground">Locked</span>
                  )}
                </Link>
              </DropdownMenuItem>
            ))}
            {filteredModules.length < MODULES.length && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Upgrade to unlock</DropdownMenuLabel>
                {MODULES.filter(m => !hasModuleAccess(m.key as any)).map((mod) => (
                  <DropdownMenuItem key={mod.key} className="opacity-50">
                    <mod.icon className="h-3.5 w-3.5" />
                    <span className="capitalize">{mod.label}</span>
                    <span className="ml-auto text-xs text-muted-foreground">Requires upgrade</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-9 w-9">
              <Bell className="h-4 w-4" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-primary" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={5} className="w-80">
            <DropdownMenuLabel className="font-medium">Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled className="text-center text-muted-foreground py-4">
              No new notifications
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative h-9 w-9 rounded-full">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                <User className="h-4 w-4 text-primary" />
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={5} className="w-56">
            <DropdownMenuLabel className="font-medium">Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <User className="h-4 w-4 mr-2" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                fetch("/api/admin/auth/logout", { method: "POST" }).then(() => window.location.reload());
              }}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

export default Header;