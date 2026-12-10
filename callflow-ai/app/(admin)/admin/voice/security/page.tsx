// app/(admin)/admin/voice/security/page.tsx
// Security Settings Page

"use client";

import { useState, useEffect } from "react";
import { Users, UserPlus, Shield, Lock, Key, Save, Eye, EyeOff, Trash2, AlertCircle, CheckCircle2, Edit, X, Clock, RotateCcw, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

interface AdminUser {
  id: string;
  email: string;
  role: "admin" | "super_admin";
  name: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export default function SecurityPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({ email: "", password: "", confirmPassword: "", name: "", role: "admin" as "admin" | "super_admin" });
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [changePasswordForm, setChangePasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [encryptionKey, setEncryptionKey] = useState("");
  const [showEncryptionKey, setShowEncryptionKey] = useState(false);
  
  useEffect(() => {
    fetchUsers();
    fetchCurrentUser();
    fetchEncryptionKey();
  }, []);
  
  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/auth/users");
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users);
      }
    } catch (err) {
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };
  
  const fetchCurrentUser = async () => {
    try {
      const res = await fetch("/api/admin/auth/me");
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data.adminUser);
      }
    } catch (err) {
      // Ignore
    }
  };
  
  const fetchEncryptionKey = async () => {
    // In production, this would be fetched from a secure endpoint
    // For now, we show a placeholder
    setEncryptionKey("••••••••••••••••••••••••••••••••");
  };
  
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.password !== createForm.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    
    setSaving(true);
    try {
      const res = await fetch("/api/admin/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      if (res.ok) {
        toast.success("Admin user created");
        setShowCreateDialog(false);
        setCreateForm({ email: "", password: "", confirmPassword: "", name: "", role: "admin" });
        fetchUsers();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to create user");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };
  
  const handleUpdateUser = async (userId: string, data: any) => {
    try {
      const res = await fetch(`/api/admin/auth/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        toast.success("User updated");
        fetchUsers();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to update");
      }
    } catch (err) {
      toast.error("Network error");
    }
  };
  
  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this admin user? This cannot be undone.")) return;
    if (currentUser?.id === userId) {
      toast.error("Cannot delete your own account");
      return;
    }
    
    try {
      const res = await fetch(`/api/admin/auth/users/${userId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("User deleted");
        fetchUsers();
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to delete");
      }
    } catch (err) {
      toast.error("Network error");
    }
  };
  
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changePasswordForm.newPassword !== changePasswordForm.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (changePasswordForm.newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    
    setSaving(true);
    try {
      const res = await fetch("/api/admin/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminUserId: currentUser?.id,
          currentPassword: changePasswordForm.currentPassword,
          newPassword: changePasswordForm.newPassword,
        }),
      });
      if (res.ok) {
        toast.success("Password changed successfully");
        setChangePasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      } else {
        const err = await res.json();
        toast.error(err.error || "Failed to change password");
      }
    } catch (err) {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  };
  
  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Security Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage admin users, passwords, and encryption settings
        </p>
      </div>
      
      <Tabs defaultValue="users" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="users"><Users className="h-4 w-4 mr-2" />Admin Users</TabsTrigger>
          <TabsTrigger value="password"><Lock className="h-4 w-4 mr-2" />Change Password</TabsTrigger>
          <TabsTrigger value="encryption"><Key className="h-4 w-4 mr-2" />Encryption</TabsTrigger>
        </TabsList>
        
        {/* Admin Users Tab */}
        <TabsContent value="users" className="space-y-6">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold">Admin Users</CardTitle>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button><UserPlus className="h-4 w-4 mr-2" /> Add Admin</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Admin User</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateUser}>
                  <div className="space-y-4 py-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="name">Full Name</Label>
                      <Input id="name" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="password">Password</Label>
                      <Input id="password" type="password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} required minLength={8} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="confirmPassword">Confirm Password</Label>
                      <Input id="confirmPassword" type="password" value={createForm.confirmPassword} onChange={(e) => setCreateForm({ ...createForm, confirmPassword: e.target.value })} required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="role">Role</Label>
                      <Select value={createForm.role} onValueChange={(v) => setCreateForm({ ...createForm, role: v as any })}>
                        <SelectTrigger id="role"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="super_admin">Super Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
                    <Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create User"}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
          
          <Card>
            <CardContent className="p-0">
              {users.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">No admin users found</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {users.map((user) => (
                    <UserRow 
                      key={user.id} 
                      user={user} 
                      isCurrentUser={currentUser?.id === user.id}
                      onUpdate={handleUpdateUser}
                      onDelete={handleDeleteUser}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Change Password Tab */}
        <TabsContent value="password" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Change Password</CardTitle>
              <CardDescription className="text-xs">
                Update your admin password. Requires current password for verification.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input 
                    id="currentPassword" 
                    type="password" 
                    value={changePasswordForm.currentPassword} 
                    onChange={(e) => setChangePasswordForm({ ...changePasswordForm, currentPassword: e.target.value })}
                    required 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input 
                    id="newPassword" 
                    type="password" 
                    value={changePasswordForm.newPassword} 
                    onChange={(e) => setChangePasswordForm({ ...changePasswordForm, newPassword: e.target.value })}
                    required 
                    minLength={8}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <Input 
                    id="confirmPassword" 
                    type="password" 
                    value={changePasswordForm.confirmPassword} 
                    onChange={(e) => setChangePasswordForm({ ...changePasswordForm, confirmPassword: e.target.value })}
                    required 
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving..." : "Change Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Encryption Tab */}
        <TabsContent value="encryption" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Credential Encryption</CardTitle>
              <CardDescription className="text-xs">
                All provider credentials are encrypted at rest using AES-256-GCM. 
                The encryption key is stored in the environment variable VOICE_PROVIDER_ENCRYPTION_KEY.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="encryptionKey">Encryption Key (64 hex characters)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="encryptionKey"
                    type={showEncryptionKey ? "text" : "password"}
                    value={encryptionKey}
                    readOnly
                    className="font-mono text-sm flex-1"
                  />
                  <Button variant="outline" size="icon" onClick={() => setShowEncryptionKey(!showEncryptionKey)}>
                    {showEncryptionKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(encryptionKey); toast.success("Copied"); }}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Generate a new key: <code>openssl rand -hex 32</code> or use the button below
                </p>
              </div>
              
              <Button variant="outline" onClick={() => { 
                const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
                navigator.clipboard.writeText(key);
                toast.success("New encryption key generated and copied to clipboard. Add to .env as VOICE_PROVIDER_ENCRYPTION_KEY");
              }}>
                <Key className="h-4 w-4 mr-2" /> Generate New Key
              </Button>
              
              <div className="p-3 rounded bg-amber-500/10 border border-amber-500/20 text-sm text-amber-400">
                <AlertCircle className="h-4 w-4 inline mr-1" />
                <strong>Important:</strong> Changing the encryption key will make all existing encrypted credentials unreadable. 
                Only rotate the key if you understand the implications and have a migration plan.
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Security Features</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <SecurityFeature 
                title="AES-256-GCM Encryption" 
                description="All provider credentials encrypted at rest with authenticated encryption"
                status="active" 
              />
              <SecurityFeature 
                title="HttpOnly Session Cookies" 
                description="Admin sessions use secure, HttpOnly, SameSite cookies"
                status="active" 
              />
              <SecurityFeature 
                title="Role-Based Access Control" 
                description="Admin and Super Admin roles with different permissions"
                status="active" 
              />
              <SecurityFeature 
                title="Audit Logging" 
                description="All configuration changes logged with user, timestamp, and IP"
                status="active" 
              />
              <SecurityFeature 
                title="Webhook Signature Verification" 
                description="HMAC verification for Vapi and LiveKit webhooks"
                status="active" 
              />
              <SecurityFeature 
                title="Credential Masking in UI" 
                description="API keys and secrets masked in admin interface"
                status="active" 
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function UserRow({ user, isCurrentUser, onUpdate, onDelete }: { user: AdminUser; isCurrentUser: boolean; onUpdate: (id: string, data: any) => void; onDelete: (id: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: user.name, role: user.role, isActive: user.isActive });
  
  const handleSave = () => {
    onUpdate(user.id, editForm);
    setEditing(false);
  };
  
  return (
    <div className={`flex items-center justify-between p-4 border-b ${isCurrentUser ? "bg-primary/5" : ""}`}>
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <Shield className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">{user.name} {isCurrentUser && <Badge variant="secondary" className="ml-2 text-xs">You</Badge>}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <Badge variant={user.role === "super_admin" ? "default" : "secondary"} className="capitalize">
          {user.role.replace("_", " ")}
        </Badge>
        <Badge variant={user.isActive ? "default" : "secondary"}>
          {user.isActive ? "Active" : "Inactive"}
        </Badge>
        {user.lastLoginAt && (
          <span className="text-xs text-muted-foreground">Last: {new Date(user.lastLoginAt).toLocaleDateString()}</span>
        )}
        
        {editing ? (
          <>
            <Select value={editForm.role} onValueChange={(v) => setEditForm({ ...editForm, role: v as any })}>
              <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-1.5 text-sm">
              <input 
                type="checkbox" 
                checked={editForm.isActive} 
                onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                className="h-4 w-4" 
              />
              Active
            </label>
            <Button variant="outline" size="sm" onClick={handleSave}>
              <CheckCircle2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="icon" onClick={() => setEditing(true)}>
              <Edit className="h-3.5 w-3.5" />
            </Button>
            {!isCurrentUser && (
              <Button variant="ghost" size="icon" onClick={() => onDelete(user.id)}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function SecurityFeature({ title, description, status }: { title: string; description: string; status: "active" | "inactive" | "planned" }) {
  return (
    <div className="flex items-center justify-between p-3 rounded-lg border border-border/40">
      <div className="flex items-center gap-3">
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${status === "active" ? "bg-emerald-500/10" : status === "planned" ? "bg-blue-500/10" : "bg-gray-500/10"}`}>
          {status === "active" && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          {status === "planned" && <Clock className="h-4 w-4 text-blue-400" />}
          {status === "inactive" && <X className="h-4 w-4 text-gray-400" />}
        </div>
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <Badge variant={status === "active" ? "default" : status === "planned" ? "default" : "secondary"}>
        {status}
      </Badge>
    </div>
  );
}
