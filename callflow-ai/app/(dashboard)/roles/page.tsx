"use client";
// app/(dashboard)/roles/page.tsx
// Roles and Permissions Management

import { useEffect, useState } from "react";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Shield,
  Plus,
  User,
  Check,
  Lock,
  Trash2,
  Save,
} from "lucide-react";
import { toast } from "sonner";

interface Role {
  id: string;
  name: string;
  description: string | null;
  organizationId: string | null;
  isSystem: boolean;
  permissions: Array<{
    permission: { key: string; name: string };
  }>;
  _count: { members: number };
}

interface Permission {
  id: string;
  key: string;
  name: string;
  description: string | null;
  resource: string;
  action: string;
  scope: string;
  assigned: boolean;
}

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [createLoading, setCreateLoading] = useState(false);
  const [updateLoading, setUpdateLoading] = useState<string | null>(null);

  // Create role form
  [, setCreateLoading];
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRoleOrg, setNewRoleOrg] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [rRes, pRes] = await Promise.all([
          fetch("/api/core/roles"),
          fetch("/api/core/roles"),
        ]);
        if (rRes.ok) {
          const rJson = await rRes.json();
          setRoles(rJson.roles || []);
        }
      } catch (err: any) {
        toast.error(err.message || "Failed to load roles");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName) {
      toast.error("Role name is required");
      return;
    }
    setCreateLoading(true);
    try {
      const res = await fetch("/api/core/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newRoleName,
          description: newRoleDesc || undefined,
          organizationId: newRoleOrg || null,
          permissions: [],
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to create role");
      }
      toast.success("Role created");
      setNewRoleName("");
      setNewRoleDesc("");
      setNewRoleOrg("");
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to create role");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleUpdateRolePermissions = async (roleId: string, permissionIds: string[]) => {
    setUpdateLoading(roleId);
    try {
      const res = await fetch(`/api/core/roles/${roleId}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionIds }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to update permissions");
      }
      toast.success("Permissions updated");
      setSelectedRole(null);
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to update permissions");
    } finally {
      setUpdateLoading(null);
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    if (!window.confirm("Delete this role? Roles with members cannot be deleted.")) return;
    try {
      const res = await fetch(`/api/core/roles/${roleId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to delete role");
      }
      toast.success("Role deleted");
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete role");
    }
  };

  const isSystemRole = (role: Role) => role.isSystem;

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Roles & Permissions" description="Manage roles and permissions" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Roles & Permissions" description="Manage roles and assign permissions" />

      <div className="space-y-6 p-6">
        {/* Create role */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" /> Create Role
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateRole} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="space-y-1">
                <Label htmlFor="roleName">Role Name</Label>
                <Input
                  id="roleName"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Content Moderator"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="roleDesc">Description</Label>
                <Input
                  id="roleDesc"
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Optional description"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="roleOrg">Organization ID (optional)</Label>
                <Input
                  id="roleOrg"
                  value={newRoleOrg}
                  onChange={(e) => setNewRoleOrg(e.target.value)}
                  placeholder="Leave blank for platform role"
                />
              </div>
              <Button type="submit" disabled={createLoading} className="w-full">
                {createLoading ? "Creating..." : "Create Role"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Roles list */}
        <Card className="border-border/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4" /> Roles ({roles.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {roles.map((role) => (
                <div
                  key={role.id}
                  className="p-3 border border-border/40 rounded-lg flex items-center justify-between"
                >
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedRole(role)}>
                    <div>
                      <p className="font-medium text-sm">{role.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {role.description || "No description"} · {role.isSystem ? "System" : "Custom"} · {role._count.members} members
                      </p>
                    </div>
                    {role.isSystem && (
                      <Badge variant="secondary" className="text-xs">System</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {!isSystemRole(role) && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteRole(role.id)}
                        disabled={updateLoading === role.id}
                      >
                        {updateLoading === role.id ? "Deleting..." : <Trash2 className="h-3 w-3" />}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {roles.length === 0 && (
                <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                  No roles found
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Role permission editor */}
        {selectedRole && (
          <Card className="border-border/60 max-w-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-4 w-4" /> Permissions: {selectedRole.name}
                </CardTitle>
                <CardDescription>
                  Select permissions to assign to this role
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedRole(null)}
                >
                  Close
                </Button>
                <Button
                  size="sm"
                  disabled={updateLoading === selectedRole.id}
                  onClick={() => {
                    const assigned = permissions.filter((p) => p.assigned).map((p) => p.id);
                    handleUpdateRolePermissions(selectedRole.id, assigned);
                  }}
                >
                  {updateLoading === selectedRole.id ? "Saving..." : <Save className="h-3 w-3 mr-1" />} Save
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {permissions.map((perm) => (
                  <div key={perm.id} className="flex items-center justify-between p-2 rounded-lg border border-border/40 hover:bg-muted/50 transition-colors cursor-pointer">
                    <label className="flex items-center gap-2 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={perm.assigned}
                        onChange={() => {
                          setPermissions((prev) =>
                            prev.map((p) =>
                              p.id === perm.id ? { ...p, assigned: !p.assigned } : p
                            )
                          );
                        }}
                        className="rounded text-primary"
                      />
                      <span>
                        {perm.key}{" "}
                        <span className="text-xs text-muted-foreground block">
                          {perm.resource} • {perm.action}
                        </span>
                      </span>
                    </label>
                  </div>
                ))}
                {permissions.length === 0 && (
                  <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                    No permissions available
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
