// app/api/admin/auth/users/[id]/route.ts
// Individual admin user management (super_admin only)

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;
    
    // Prevent self-modification of role
    if (admin.id === id) {
      const body = await req.json();
      if (body.role && body.role !== admin.role) {
        return NextResponse.json(
          { error: "Cannot change your own role" },
          { status: 400 }
        );
      }
    }
    
    const body = await req.json();
    const { name, role, isActive } = body;
    
    const user = await prisma.adminUser.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(role && { role }),
        ...(typeof isActive === "boolean" && { isActive }),
      },
      select: {
        id: true,
        email: true,
        role: true,
        name: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    
    return NextResponse.json({ 
      user: { ...user, role: user.role as "admin" | "super_admin" } 
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Update user error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;
    
    // Prevent self-deletion
    if (admin.id === id) {
      return NextResponse.json(
        { error: "Cannot delete your own account" },
        { status: 400 }
      );
    }
    
    await prisma.adminUser.delete({ where: { id } });
    
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN: Super admin required") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Delete user error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
