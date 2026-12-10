// app/api/admin/auth/signup/route.ts
// Admin signup endpoint (first admin becomes super_admin; subsequent signups require super_admin or setup mode)

import { NextRequest, NextResponse } from "next/server";
import {
  createAdminUser,
  authenticateAdmin,
  setSessionCookie,
  isAdminSetupComplete,
  getCurrentAdmin,
} from "@/lib/auth";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, password } = body;

    if (!name?.trim() || !email?.trim() || !password) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Password must be at least 8 characters long" },
        { status: 400 }
      );
    }

    const setupComplete = await isAdminSetupComplete();
    let assignedRole: "admin" | "super_admin" = "super_admin";

    if (setupComplete) {
      const currentAdmin = await getCurrentAdmin();
      if (!currentAdmin || currentAdmin.role !== "super_admin") {
        return NextResponse.json(
          { error: "FORBIDDEN", message: "Admin setup is already complete. Only a Super Admin can create new admin accounts." },
          { status: 403 }
        );
      }
      assignedRole = "admin";
    }

    const normalizedEmail = email.trim().toLowerCase();
    const adminUser = await createAdminUser(normalizedEmail, password, name.trim(), assignedRole);

    if (!setupComplete) {
      const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
      const userAgent = req.headers.get("user-agent") || "unknown";

      const authResult = await authenticateAdmin(normalizedEmail, password, ipAddress, userAgent);

      if (authResult) {
        setSessionCookie(authResult.sessionToken);
      }
    }

    return NextResponse.json(
      { success: true, adminUser, message: "Admin account created successfully" },
      { status: 201 }
    );
  } catch (error: any) {
    if (error.message === "Admin user already exists") {
      return NextResponse.json(
        { error: "EMAIL_ALREADY_EXISTS", message: "An admin account with this email already exists" },
        { status: 409 }
      );
    }
    if (error.message?.includes("does not exist") || error.code === "P2021") {
      return NextResponse.json(
        { error: "DATABASE_ERROR", message: "Database schema not initialized. Run: npx prisma migrate dev" },
        { status: 500 }
      );
    }
    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }
    console.error("Admin signup error:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}