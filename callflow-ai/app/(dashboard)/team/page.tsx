"use client";
// app/(dashboard)/team/page.tsx
// Team Management — members, invitations, role assignment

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
import { UserPlus, Users, Mail } from "lucide-react";
import { toast } from "sonner";

interface Member {
  id: string;
  user: { id: string; email: string; name: string | null; isActive: boolean };
  role: { id: string; name: string; description: string | null };
  status: string;
  joinedAt: string;
  invitedBy: { name: string | null; email: string | null } | null;
}

interface Invitation {
  id: string;
  email: string;
  role: { name: string; description: string | null };
  organization: { name: string; slug: string };
  status: string;
  createdAt: string;
  expiresAt: string;
  invitedBy: { name: string | null; email: string | null };
}

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteLoading, setInviteLoading] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [mRes, iRes] = await Promise.all([
          fetch("/api/core/members"),
          fetch("/api/core/invitations"),
        ]);
        if (mRes.ok) {
          const mJson = await mRes.json();
          setMembers(mJson.members || []);
        }
        if (iRes.ok) {
          const iJson = await iRes.json();
          setInvitations(iJson.invitations || []);
        }
      } catch (err: any) {
        toast.error(err.message || "Failed to load team data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !inviteRole) {
      toast.error("Email and role are required");
      return;
    }
    setInviteLoading(true);
    try {
      const res = await fetch("/api/core/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          roleId: inviteRole,
          expiresInDays: 7,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to send invitation");
      }
      toast.success("Invitation sent");
      setInviteEmail("");
      setInviteRole("");
      setInvitations((prev) => [...prev]); // refresh handled by reload
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to send invitation");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleUpdateMember = async (memberId: string, roleId: string) => {
    try {
      const res = await fetch(`/api/core/members/${memberId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleId }),
      });
      if (!res.ok) throw new Error("Failed to update member");
      toast.success("Member role updated");
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to update member");
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!window.confirm("Remove this member from the organization?")) return;
    try {
      const res = await fetch(`/api/core/members/${memberId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove member");
      toast.success("Member removed");
      window.location.reload();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove member");
    }
  };

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      active: "default",
      suspended: "secondary",
      removed: "destructive",
      pending: "outline",
    };
    return <Badge variant={(variants[status] as any) || "outline"}>{status}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex flex-col">
        <Header title="Team Management" description="Invite and manage team members" />
        <div className="p-6 flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <Header title="Team Management" description="Invite members, assign roles, and manage access" />

      <div className="space-y-6 p-6">
        {/* Invite new member */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> Invite Team Member
            </CardTitle>
            <CardDescription>Send an email invitation to join your organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleInvite} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground block">
                  Email
                </label>
                <Input
                  placeholder="name@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground block">
                  Role
                </label>
                <select
                  className="w-full px-3 py-2 rounded-md border border-border bg-background"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="">Select role</option>
                  <option value="role_org_admin">Organization Admin</option>
                  <option value="role_org_manager">Manager</option>
                  <option value="role_org_employee">Employee</option>
                  <option value="role_org_agent">Agent</option>
                </select>
              </div>
              <Button type="submit" disabled={inviteLoading} className="w-full">
                {inviteLoading ? "Sending..." : "Send Invitation"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Members */}
          <Card className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4" /> Members ({members.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-3 border border-border/40 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{m.user.name || m.user.email}</p>
                      <p className="text-xs text-muted-foreground">{m.role.name}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {m.status}
                      </Badge>
                      <select
                        className="text-xs px-2 py-1 rounded-md border border-border bg-background"
                        defaultValue={m.role.id}
                        onChange={(e) => handleUpdateMember(m.id, e.target.value)}
                      >
                        <option value="role_org_admin">Admin</option>
                        <option value="role_org_manager">Manager</option>
                        <option value="role_org_employee">Employee</option>
                        <option value="role_org_agent">Agent</option>
                      </select>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleRemoveMember(m.id)}
                        className="ml-1"
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
                {members.length === 0 && (
                  <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                    No members yet
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Pending invitations */}
          <Card className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> Pending Invitations ({invitations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {invitations.map((inv) => (
                  <div key={inv.id} className="p-3 border border-border/40 rounded-lg flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{inv.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {inv.role.name} · expires{" "}
                        {new Date(inv.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {inv.status}
                    </Badge>
                  </div>
                ))}
                {invitations.length === 0 && (
                  <div className="h-24 flex items-center justify-center text-muted-foreground text-sm">
                    No pending invitations
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
