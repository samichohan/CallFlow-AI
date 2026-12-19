"use client";
// app/(dashboard)/hcm/employees/page.tsx
// Employee Directory

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, UserPlus, Search, Edit2, Trash2, Phone, Mail, Building2, Briefcase, Eye, RefreshCw, AlertCircle,
  ChevronLeft, ChevronRight
} from "lucide-react";
import { statusColor } from "@/lib/utils";

interface Employee {
  id: string;
  employeeId: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  middleName: string | null;
  preferredName: string | null;
  email: string | null;
  personalEmail: string | null;
  phone: string | null;
  personalPhone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  maritalStatus: string | null;
  nationality: string | null;
  address: any;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  departmentId: string | null;
  designationId: string | null;
  branchId: string | null;
  managerId: string | null;
  employmentType: string;
  employmentStatus: string;
  hireDate: string;
  terminationDate: string | null;
  terminationReason: string | null;
  salaryCurrency: string;
  salaryAmountCents: number | null;
  payGrade: string | null;
  workLocation: string | null;
  workEmail: string | null;
  workPhone: string | null;
  skills: string[];
  certifications: any;
  education: any;
  profileImageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  department: { id: string; name: string } | null;
  designation: { id: string; name: string } | null;
  branch: { id: string; name: string } | null;
  manager: { id: string; firstName: string; lastName: string } | null;
  user: { id: string; email: string; name: string } | null;
  _count: {
    directReports: number;
    leaveRequests: number;
    attendances: number;
    documents: number;
  };
}

interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [designationFilter, setDesignationFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 0 });

  // Form Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState({
    userId: "",
    employeeId: "",
    firstName: "",
    lastName: "",
    middleName: "",
    preferredName: "",
    email: "",
    personalEmail: "",
    phone: "",
    personalPhone: "",
    dateOfBirth: "",
    gender: "",
    maritalStatus: "",
    nationality: "",
    address: {},
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelation: "",
    departmentId: "",
    designationId: "",
    branchId: "",
    managerId: "",
    employmentType: "full_time",
    employmentStatus: "active",
    hireDate: "",
    terminationDate: "",
    terminationReason: "",
    salaryCurrency: "USD",
    salaryAmountCents: "",
    payGrade: "",
    workLocation: "",
    workEmail: "",
    workPhone: "",
    skills: [] as string[],
    certifications: {},
    education: {},
    profileImageUrl: "",
  });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // View Modal
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Departments, Designations, Branches for dropdowns
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [designations, setDesignations] = useState<{ id: string; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [potentialManagers, setPotentialManagers] = useState<{ id: string; firstName: string; lastName: string; employeeId: string }[]>([]);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("pageSize", pagination.pageSize.toString());
      if (search) params.append("q", search);
      if (departmentFilter) params.append("departmentId", departmentFilter);
      if (designationFilter) params.append("designationId", designationFilter);
      if (branchFilter) params.append("branchId", branchFilter);
      if (statusFilter) params.append("employmentStatus", statusFilter);
      if (activeFilter) params.append("isActive", activeFilter);

      const res = await fetch(`/api/hcm/employees?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load employees");
      const data = await res.json();
      setEmployees(data.employees);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (e: any) {
      console.error("Fetch employees failed:", e);
      setFetchError(e.message || "Failed to load employees");
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.pageSize, search, departmentFilter, designationFilter, branchFilter, statusFilter, activeFilter]);

  const fetchReferenceData = async () => {
    try {
      const [deptRes, desigRes, branchRes, mgrRes] = await Promise.all([
        fetch("/api/hcm/departments?pageSize=100"),
        fetch("/api/hcm/designations?pageSize=100"),
        fetch("/api/hcm/branches?pageSize=100"),
        fetch("/api/hcm/employees?pageSize=200&isActive=true"),
      ]);

      if (deptRes.ok) { const data = await deptRes.json(); setDepartments(data.departments); }
      if (desigRes.ok) { const data = await desigRes.json(); setDesignations(data.designations); }
      if (branchRes.ok) { const data = await branchRes.json(); setBranches(data.branches); }
      if (mgrRes.ok) { const data = await mgrRes.json(); setPotentialManagers(data.employees.map((e: Employee) => ({ id: e.id, firstName: e.firstName, lastName: e.lastName, employeeId: e.employeeId }))); }
    } catch (e) {
      console.error("Fetch reference data failed:", e);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchReferenceData();
  }, [fetchEmployees]);

  const handleOpenAdd = () => {
    setEditingEmployee(null);
    setFormData({
      userId: "", employeeId: "", firstName: "", lastName: "", middleName: "", preferredName: "",
      email: "", personalEmail: "", phone: "", personalPhone: "", dateOfBirth: "", gender: "",
      maritalStatus: "", nationality: "", address: {}, emergencyContactName: "", emergencyContactPhone: "",
      emergencyContactRelation: "", departmentId: "", designationId: "", branchId: "", managerId: "",
      employmentType: "full_time", employmentStatus: "active", hireDate: new Date().toISOString().split("T")[0],
      terminationDate: "", terminationReason: "", salaryCurrency: "USD", salaryAmountCents: "", payGrade: "",
      workLocation: "", workEmail: "", workPhone: "", skills: [], certifications: {}, education: {},
      profileImageUrl: "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleOpenEdit = (e: Employee) => {
    setEditingEmployee(e);
    setFormData({
      userId: e.userId || "",
      employeeId: e.employeeId,
      firstName: e.firstName,
      lastName: e.lastName,
      middleName: e.middleName || "",
      preferredName: e.preferredName || "",
      email: e.email || "",
      personalEmail: e.personalEmail || "",
      phone: e.phone || "",
      personalPhone: e.personalPhone || "",
      dateOfBirth: e.dateOfBirth ? e.dateOfBirth.split("T")[0] : "",
      gender: e.gender || "",
      maritalStatus: e.maritalStatus || "",
      nationality: e.nationality || "",
      address: e.address || {},
      emergencyContactName: e.emergencyContactName || "",
      emergencyContactPhone: e.emergencyContactPhone || "",
      emergencyContactRelation: e.emergencyContactRelation || "",
      departmentId: e.departmentId || "",
      designationId: e.designationId || "",
      branchId: e.branchId || "",
      managerId: e.managerId || "",
      employmentType: e.employmentType,
      employmentStatus: e.employmentStatus,
      hireDate: e.hireDate ? e.hireDate.split("T")[0] : "",
      terminationDate: e.terminationDate ? e.terminationDate.split("T")[0] : "",
      terminationReason: e.terminationReason || "",
      salaryCurrency: e.salaryCurrency,
      salaryAmountCents: e.salaryAmountCents?.toString() || "",
      payGrade: e.payGrade || "",
      workLocation: e.workLocation || "",
      workEmail: e.workEmail || "",
      workPhone: e.workPhone || "",
      skills: e.skills || [],
      certifications: e.certifications || {},
      education: e.education || {},
      profileImageUrl: e.profileImageUrl || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.employeeId.trim() || !formData.hireDate) {
      setFormError("First Name, Last Name, Employee ID, and Hire Date are required.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingEmployee ? `/api/hcm/employees/${editingEmployee.id}` : "/api/hcm/employees";
      const method = editingEmployee ? "PUT" : "POST";

      // Prepare data for API
      const apiData: any = { ...formData };
      if (formData.salaryAmountCents) apiData.salaryAmountCents = parseInt(formData.salaryAmountCents);
      if (formData.dateOfBirth) apiData.dateOfBirth = new Date(formData.dateOfBirth).toISOString();
      if (formData.hireDate) apiData.hireDate = new Date(formData.hireDate).toISOString();
      if (formData.terminationDate) apiData.terminationDate = new Date(formData.terminationDate).toISOString();
      
      // Convert empty strings to undefined for optional fields
      Object.keys(apiData).forEach(key => {
        if (apiData[key] === "") apiData[key] = undefined;
      });

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(apiData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save employee");

      setModalOpen(false);
      fetchEmployees();
    } catch (err: any) {
      setFormError(err.message || "Failed to save");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await fetch(`/api/hcm/employees/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      fetchEmployees();
    } catch (err) {
      console.error("Delete employee error:", err);
    }
  };

  const handleViewEmployee = async (id: string) => {
    setViewLoading(true);
    try {
      const res = await fetch(`/api/hcm/employees/${id}`);
      if (res.ok) {
        const data = await res.json();
        setViewEmployee(data.employee);
      }
    } catch (err) {
      console.error("View employee details error:", err);
    } finally {
      setViewLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      setPagination(prev => ({ ...prev, page: newPage }));
    }
  };

  const displayName = (e: Employee) => {
    return e.preferredName || `${e.firstName} ${e.lastName}`;
  };

  return (
    <div className="flex flex-col">
      <Header
        title="Employee Directory"
        description="Manage employee profiles, organizational assignments, and employment details"
      />

      <div className="space-y-6 p-6">
        {/* Actions & Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-3 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, employee ID, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 h-9 text-xs">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="on_leave">On Leave</SelectItem>
                <SelectItem value="terminated">Terminated</SelectItem>
                <SelectItem value="resigned">Resigned</SelectItem>
              </SelectContent>
            </Select>

            <Select value={activeFilter} onValueChange={setActiveFilter}>
              <SelectTrigger className="w-28 h-9 text-xs">
                <SelectValue placeholder="Active" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="true">Active Only</SelectItem>
                <SelectItem value="false">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button onClick={handleOpenAdd} size="sm" className="gap-1.5 text-xs">
            <UserPlus className="h-3.5 w-3.5" />
            Add Employee
          </Button>
        </div>

        {/* Advanced Filters */}
        <div className="flex flex-wrap gap-3">
          <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
            <SelectTrigger className="w-48 h-9 text-xs">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={designationFilter} onValueChange={setDesignationFilter}>
            <SelectTrigger className="w-48 h-9 text-xs">
              <SelectValue placeholder="Designation" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Designations</SelectItem>
              {designations.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-48 h-9 text-xs">
              <SelectValue placeholder="Branch" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Branches</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Error Banner */}
        {fetchError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Employee Table */}
        <Card className="border-border/60 bg-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex h-48 items-center justify-center">
                <RefreshCw className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : employees.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-muted-foreground">
                <Users className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="font-semibold text-foreground">No employees found</p>
                <p>Try modifying your search or click 'Add Employee' above.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-secondary/30 text-muted-foreground font-medium">
                      <tr>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Employee ID</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Designation</th>
                        <th className="px-4 py-3">Branch</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Hire Date</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {employees.map((e) => (
                        <tr key={e.id} className="hover:bg-accent/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-foreground">{displayName(e)}</p>
                            {e.email && <p className="text-[11px] text-muted-foreground">{e.email}</p>}
                          </td>
                          <td className="px-4 py-3 font-mono">{e.employeeId}</td>
                          <td className="px-4 py-3 text-muted-foreground">{e.department?.name || "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground">{e.designation?.name || "—"}</td>
                          <td className="px-4 py-3 text-muted-foreground">{e.branch?.name || "—"}</td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className={statusColor(e.employmentStatus)}>
                              {e.employmentStatus.replace("_", " ").toUpperCase()}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">{e.hireDate ? new Date(e.hireDate).toLocaleDateString() : "—"}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => handleViewEmployee(e.id)}
                                title="View Employee"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => handleOpenEdit(e)}
                                title="Edit Employee"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => setDeleteTarget(e)}
                                title="Deactivate Employee"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
                    <p className="text-xs text-muted-foreground">
                      Page {pagination.page} of {pagination.totalPages} • {pagination.total} employees
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handlePageChange(pagination.page - 1)}
                        disabled={pagination.page === 1}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => handlePageChange(pagination.page + 1)}
                        disabled={pagination.page === pagination.totalPages}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add / Edit Employee Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingEmployee ? "Edit Employee" : "Add New Employee"}</DialogTitle>
            <DialogDescription className="text-xs">
              Fill in employee profile details for HCM record tracking.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
            {formError && (
              <div className="flex items-center gap-2 rounded bg-destructive/10 p-2.5 text-xs text-destructive">
                <AlertCircle className="h-4 w-4" />
                {formError}
              </div>
            )}

            {/* Personal Information */}
            <fieldset className="space-y-3.5">
              <legend className="text-sm font-semibold text-foreground">Personal Information</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">First Name *</Label>
                  <Input required placeholder="John" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Last Name *</Label>
                  <Input required placeholder="Doe" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Middle Name</Label>
                  <Input placeholder="Middle" value={formData.middleName} onChange={(e) => setFormData({ ...formData, middleName: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Preferred Name</Label>
                  <Input placeholder="Johnny" value={formData.preferredName} onChange={(e) => setFormData({ ...formData, preferredName: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Employee ID *</Label>
                  <Input required placeholder="EMP001" value={formData.employeeId} onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">User Account</Label>
                  <Select value={formData.userId} onValueChange={(val) => setFormData({ ...formData, userId: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Link to user account (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No user account linked</SelectItem>
                      {/* User options would be loaded here */}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Work Email</Label>
                  <Input type="email" placeholder="john@company.com" value={formData.workEmail} onChange={(e) => setFormData({ ...formData, workEmail: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Personal Email</Label>
                  <Input type="email" placeholder="john@gmail.com" value={formData.personalEmail} onChange={(e) => setFormData({ ...formData, personalEmail: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Work Phone</Label>
                  <Input placeholder="+12025550199" value={formData.workPhone} onChange={(e) => setFormData({ ...formData, workPhone: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Personal Phone</Label>
                  <Input placeholder="+12025550199" value={formData.personalPhone} onChange={(e) => setFormData({ ...formData, personalPhone: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Date of Birth</Label>
                  <Input type="date" value={formData.dateOfBirth} onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Gender</Label>
                  <Select value={formData.gender} onValueChange={(val) => setFormData({ ...formData, gender: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                      <SelectItem value="prefer_not_to_say">Prefer not to say</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Marital Status</Label>
                  <Select value={formData.maritalStatus} onValueChange={(val) => setFormData({ ...formData, maritalStatus: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single">Single</SelectItem>
                      <SelectItem value="married">Married</SelectItem>
                      <SelectItem value="divorced">Divorced</SelectItem>
                      <SelectItem value="widowed">Widowed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Nationality</Label>
                  <Input placeholder="American" value={formData.nationality} onChange={(e) => setFormData({ ...formData, nationality: e.target.value })} className="h-8 text-xs" />
                </div>
              </div>
            </fieldset>

            {/* Emergency Contact */}
            <fieldset className="space-y-3.5 border-t border-border/40 pt-4">
              <legend className="text-sm font-semibold text-foreground">Emergency Contact</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Contact Name</Label>
                  <Input placeholder="Jane Doe" value={formData.emergencyContactName} onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Contact Phone</Label>
                  <Input placeholder="+12025550199" value={formData.emergencyContactPhone} onChange={(e) => setFormData({ ...formData, emergencyContactPhone: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Relation</Label>
                  <Input placeholder="Spouse" value={formData.emergencyContactRelation} onChange={(e) => setFormData({ ...formData, emergencyContactRelation: e.target.value })} className="h-8 text-xs" />
                </div>
              </div>
            </fieldset>

            {/* Employment Details */}
            <fieldset className="space-y-3.5 border-t border-border/40 pt-4">
              <legend className="text-sm font-semibold text-foreground">Employment Details</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Department</Label>
                  <Select value={formData.departmentId} onValueChange={(val) => setFormData({ ...formData, departmentId: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No department</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Designation</Label>
                  <Select value={formData.designationId} onValueChange={(val) => setFormData({ ...formData, designationId: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select designation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No designation</SelectItem>
                      {designations.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Branch</Label>
                  <Select value={formData.branchId} onValueChange={(val) => setFormData({ ...formData, branchId: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No branch</SelectItem>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Manager</Label>
                  <Select value={formData.managerId} onValueChange={(val) => setFormData({ ...formData, managerId: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Select manager" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No manager</SelectItem>
                      {potentialManagers.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.firstName} {m.lastName} ({m.employeeId})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Employment Type</Label>
                  <Select value={formData.employmentType} onValueChange={(val) => setFormData({ ...formData, employmentType: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_time">Full Time</SelectItem>
                      <SelectItem value="part_time">Part Time</SelectItem>
                      <SelectItem value="contract">Contract</SelectItem>
                      <SelectItem value="intern">Intern</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Employment Status</Label>
                  <Select value={formData.employmentStatus} onValueChange={(val) => setFormData({ ...formData, employmentStatus: val })}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="on_leave">On Leave</SelectItem>
                      <SelectItem value="terminated">Terminated</SelectItem>
                      <SelectItem value="resigned">Resigned</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Hire Date *</Label>
                  <Input type="date" required value={formData.hireDate} onChange={(e) => setFormData({ ...formData, hireDate: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Termination Date</Label>
                  <Input type="date" value={formData.terminationDate} onChange={(e) => setFormData({ ...formData, terminationDate: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Termination Reason</Label>
                  <Input placeholder="Resignation" value={formData.terminationReason} onChange={(e) => setFormData({ ...formData, terminationReason: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Salary Currency</Label>
                  <Input placeholder="USD" value={formData.salaryCurrency} onChange={(e) => setFormData({ ...formData, salaryCurrency: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Salary Amount (Cents)</Label>
                  <Input type="number" placeholder="5000000" value={formData.salaryAmountCents} onChange={(e) => setFormData({ ...formData, salaryAmountCents: e.target.value })} className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pay Grade</Label>
                  <Input placeholder="Grade 5" value={formData.payGrade} onChange={(e) => setFormData({ ...formData, payGrade: e.target.value })} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Work Location</Label>
                  <Input placeholder="Office / Remote" value={formData.workLocation} onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })} className="h-8 text-xs" />
                </div>
              </div>
            </fieldset>

            {/* Skills */}
            <fieldset className="space-y-3.5 border-t border-border/40 pt-4">
              <legend className="text-sm font-semibold text-foreground">Skills (comma separated)</legend>
              <div className="space-y-1">
                <Input
                  placeholder="JavaScript, React, Node.js, TypeScript"
                  value={formData.skills.join(", ")}
                  onChange={(e) => setFormData({ ...formData, skills: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                  className="h-8 text-xs"
                />
              </div>
            </fieldset>

            <DialogFooter className="pt-2 border-t border-border/40">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Saving..." : editingEmployee ? "Save Changes" : "Create Employee"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm Deactivate Employee</DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to deactivate <strong>{deleteTarget ? displayName(deleteTarget) : ""}</strong>?
              This will set their status to terminated and they will no longer be active.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDelete}>
              Confirm Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Employee Details Modal */}
      <Dialog open={Boolean(viewEmployee)} onOpenChange={() => setViewEmployee(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>{viewEmployee ? displayName(viewEmployee) : ""}</span>
              {viewEmployee && (
                <Badge variant="outline" className={statusColor(viewEmployee.employmentStatus)}>
                  {viewEmployee.employmentStatus.replace("_", " ").toUpperCase()}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Employee Profile: ID {viewEmployee?.employeeId}
            </DialogDescription>
          </DialogHeader>

          {viewEmployee && (
            <div className="space-y-4 text-xs p-4">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/50 bg-secondary/20 p-3">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-mono">{viewEmployee.workPhone || viewEmployee.personalPhone || "No phone"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{viewEmployee.workEmail || viewEmployee.personalEmail || "No email"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{viewEmployee.department?.name || "No department"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{viewEmployee.designation?.name || "No designation"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{viewEmployee.branch?.name || "No branch"}</span>
                </div>
                <div className="text-muted-foreground">
                  Hired: {viewEmployee.hireDate ? new Date(viewEmployee.hireDate).toLocaleDateString() : "N/A"}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg border border-border/50 bg-secondary/20 p-3">
                <div>
                  <p className="text-muted-foreground">Employee ID</p>
                  <p className="font-mono font-semibold">{viewEmployee.employeeId}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <p className="font-semibold">{viewEmployee.isActive ? "Active" : "Inactive"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Direct Reports</p>
                  <p className="font-semibold">{viewEmployee._count?.directReports || 0}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}