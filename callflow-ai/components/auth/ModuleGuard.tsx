"use client";
// components/auth/ModuleGuard.tsx
// Module access guard component

import { ReactNode, Suspense } from "react";
import { ModuleProvider, useModuleAccess } from "@/context/ModuleContext";

interface ModuleGuardProps {
  module: string;
  children: ReactNode;
  fallback?: ReactNode;
}

// Module access wrapper for page-level protection
export function withModuleAccess(moduleKey: string, children: ReactNode) {
  return (
    <ModuleProvider>
      <ModuleGuard module={moduleKey}>
        {children}
      </ModuleGuard>
    </ModuleProvider>
  );
}

export function ModuleGuard({ module, children, fallback }: ModuleGuardProps) {
  const { hasModuleAccess, loading } = useModuleAccess();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!hasModuleAccess(module as any)) {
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