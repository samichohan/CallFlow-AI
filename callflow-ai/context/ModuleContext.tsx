// context/ModuleContext.tsx
// Module access context for frontend entitlement checks

"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { ModuleKey } from "@/lib/entitlements";

interface ModuleAccess {
  [key: string]: boolean;
}

interface ModuleContextType {
  enabledModules: ModuleAccess;
  loading: boolean;
  refreshModuleAccess: () => Promise<void>;
  hasModuleAccess: (module: ModuleKey) => boolean;
}

const ModuleContext = createContext<ModuleContextType | null>(null);

export function ModuleProvider({ children }: { children: ReactNode }) {
  const [enabledModules, setEnabledModules] = useState<ModuleAccess>({});
  const [loading, setLoading] = useState(true);

  const fetchModuleAccess = async () => {
    try {
      const res = await fetch("/api/core/modules");
      if (res.status === 401) {
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/admin/login")) {
          window.location.href = `/admin/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
        }
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const access: ModuleAccess = { crm: true, voice: true };
        data.modules?.forEach((m: any) => {
          access[m.key] = m.isCore ? true : Boolean(m.isEnabled);
        });
        setEnabledModules(access);
      } else {
        // Fallback for unauthenticated/local dev so core modules remain accessible
        setEnabledModules({ crm: true, voice: true, knowledge: true });
      }
    } catch (error) {
      console.error("Failed to fetch module access:", error);
      setEnabledModules({ crm: true, voice: true, knowledge: true });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModuleAccess();
  }, []);

  const hasModuleAccess = (module: ModuleKey): boolean => {
    return enabledModules[module] === true;
  };

  return (
    <ModuleContext.Provider value={{ enabledModules, loading, refreshModuleAccess: fetchModuleAccess, hasModuleAccess }}>
      {children}
    </ModuleContext.Provider>
  );
}

export function useModuleAccess() {
  const context = useContext(ModuleContext);
  if (!context) {
    throw new Error("useModuleAccess must be used within ModuleProvider");
  }
  return context;
}

/**
 * Component to guard content by module access
 */
export function ModuleGuard({ module, children, fallback }: { 
  module: ModuleKey; 
  children: ReactNode; 
  fallback?: ReactNode;
}) {
  const { hasModuleAccess, loading } = useModuleAccess();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!hasModuleAccess(module)) {
    return fallback || (
      <div className="text-center py-12">
        <div className="mx-auto mb-4 text-muted-foreground">
          <svg className="h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-foreground mb-2">Module Not Enabled</h3>
        <p className="text-sm text-muted-foreground mb-4">
          The "{module}" module is not enabled for your organization.
        </p>
        <a href="/settings" className="text-primary hover:underline text-sm">
          Manage modules in Settings →
        </a>
      </div>
    );
  }

  return <>{children}</>;
}