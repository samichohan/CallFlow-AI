"use client";
// components/layout/Header.tsx
// Enhanced header with module switcher, user menu, and notifications

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Bell, Sparkles, User, LogOut, Settings, ChevronDown, Menu, HelpCircle, Users, Phone, BookOpen, Zap, Users2, DollarSign, Building2, Sun, Moon, Search } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { Input } from "@/components/ui/input";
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
  { key: "automation", label: "Automation", icon: Zap, href: "/workflows" },
  { key: "hcm", label: "HCM", icon: Users2, href: "/hcm/employees" },
  { key: "finance", label: "Finance", icon: DollarSign, href: "/finance" },
] as const;

export function Header({ title, description, onMenuClick, currentModule }: HeaderProps) {
  const pathname = usePathname();
  const { hasModuleAccess } = useModuleAccess();
  const { theme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string; role: string }>>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ type: string; id: string; title: string; subtitle: string; href: string }>>([]);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/enterprise/search?q=${encodeURIComponent(q)}`)
        .then((res) => (res.ok ? res.json() : { results: [] }))
        .then((data) => {
          setSearchResults(data.results || []);
          setSearchOpen(true);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetch("/api/auth/switch-org")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.organizations) {
          setOrgs(data.organizations);
          setActiveOrgId(data.activeOrganizationId || null);
        }
      })
      .catch(() => {});
  }, []);

  const handleSwitchOrg = async (orgId: string) => {
    const res = await fetch("/api/auth/switch-org", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: orgId }),
    });
    if (res.ok) {
      setActiveOrgId(orgId);
      window.location.reload();
    }
  };

  const activeOrg = orgs.find((o) => o.id === activeOrgId) || orgs[0];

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
        {/* Global Enterprise Search */}
        <div className="relative hidden md:block w-52">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
            placeholder="Global search..."
            className="h-9 pl-8 text-xs"
          />
          {searchOpen && searchResults.length > 0 && (
            <div className="absolute right-0 top-10 z-50 w-72 rounded-md border border-border bg-popover p-1.5 shadow-lg">
              {searchResults.map((r) => (
                <Link
                  key={`${r.type}-${r.id}`}
                  href={r.href}
                  className="flex items-center justify-between rounded px-2.5 py-1.5 text-xs hover:bg-accent"
                >
                  <span className="truncate font-medium">{r.title}</span>
                  <Badge variant="outline" className="text-[10px] ml-2 shrink-0">{r.type}</Badge>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Light / Dark Theme Toggle */}
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          title={mounted && theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="h-9 w-9"
        >
          {mounted && theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </Button>

        {/* Organization switcher */}
        {orgs.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-9 max-w-[180px]">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate hidden md:inline">{activeOrg?.name || "Organization"}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={5} className="w-56">
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Switch Organization</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {orgs.map((org) => (
                <DropdownMenuItem
                  key={org.id}
                  onClick={() => handleSwitchOrg(org.id)}
                  className={cn("flex items-center justify-between", org.id === activeOrgId && "bg-primary/10 font-medium")}
                >
                  <span className="truncate">{org.name}</span>
                  <Badge variant="secondary" className="text-[10px] ml-2">{org.role}</Badge>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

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