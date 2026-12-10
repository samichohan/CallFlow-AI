// app/api/admin/security/route.ts
// Admin users, active sessions, and encryption settings management

export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import {
  requireAdmin,
  requireSuperAdmin,
  createAdminUserBySuperAdmin,
  updateAdminUser,
  deleteAdminUser,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const currentAdmin = await requireAdmin();

    const users = await prisma.adminUser.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    const sessions = await prisma.adminSession.findMany({
      where: { expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        adminUserId: true,
        ipAddress: true,
        userAgent: true,
        expiresAt: true,
        createdAt: true,
        adminUser: {
          select: { email: true, name: true, role: true },
        },
      },
    });

    return NextResponse.json({
      currentAdmin,
      users,
      sessions,
      securityStatus: {
        encryptionAlgorithm: "AES-256-GCM",
        encryptionKeyConfigured: Boolean(process.env.VOICE_PROVIDER_ENCRYPTION_KEY),
        httpOnlyCookies: true,
        sessionDurationDays: 30,
      },
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Get security error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireSuperAdmin();
    const body = await req.json();
    const { action, email, password, name, role, sessionId } = body;

    if (action === "revoke_session" && sessionId) {
      await prisma.adminSession.delete({ where: { id: sessionId } });
      return NextResponse.json({ success: true, message: "Session revoked" });
    }

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    const newAdmin = await createAdminUserBySuperAdmin(
      email.trim().toLowerCase(),
      password,
      name.trim(),
      role === "super_admin" ? "super_admin" : "admin"
    );

    return NextResponse.json({ success: true, user: newAdmin }, { status: 201 });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message.startsWith("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireSuperAdmin();
    const body = await req.json();
    const { userId, isActive, role, name } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const updated = await updateAdminUser(userId, { isActive, role, name });
    return NextResponse.json({ success: true, user: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message.startsWith("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    await deleteAdminUser(userId);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message.startsWith("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 });
  }
}
