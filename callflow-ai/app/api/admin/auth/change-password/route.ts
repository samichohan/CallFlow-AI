// app/api/admin/auth/change-password/route.ts
// Change admin password

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, changeAdminPassword } from "@/lib/auth";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

export const dynamic = "force-dynamic";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();

    const body = await req.json();

    // Validate input inline
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Current password and new password are required" },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "New password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const adminUserId = body.adminUserId || admin.id;

    await changeAdminPassword(adminUserId, currentPassword, newPassword);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Change password error:", error);

    if (isAppError(error)) {
      return NextResponse.json(
        serializeError(error, process.env.NODE_ENV === "production"),
        { status: getStatusCode(error) }
      );
    }

    return NextResponse.json(
      { error: "INTERNAL_ERROR", message: "Internal server error" },
      { status: 500 }
    );
  }
}