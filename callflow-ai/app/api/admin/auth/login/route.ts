// app/api/admin/auth/login/route.ts
// Admin login endpoint with validation and error handling

import { NextRequest, NextResponse } from "next/server";
import { authenticateAdmin, setSessionCookie } from "@/lib/auth";
import { z } from "zod";
import { serializeError, isAppError, getStatusCode } from "@/lib/errors";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Validate input
    const result = loginSchema.safeParse(body);
    if (!result.success) {
      const issues = result.error.issues.map((issue: any) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      return NextResponse.json(
        {
          error: "VALIDATION_ERROR",
          message: "Validation failed",
          issues,
        },
        { status: 400 }
      );
    }

    const { email, password } = result.data;

    const ipAddress =
      req.headers.get("x-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = req.headers.get("user-agent") || "unknown";

    const authResult = await authenticateAdmin(
      email.trim().toLowerCase(),
      password,
      ipAddress,
      userAgent
    );

    if (!authResult) {
      return NextResponse.json(
        {
          error: "INVALID_CREDENTIALS",
          message: "Invalid email or password",
        },
        { status: 401 }
      );
    }

    // Set HttpOnly cookie
    setSessionCookie(authResult.sessionToken);

    return NextResponse.json({
      success: true,
      adminUser: authResult.adminUser,
    });
  } catch (error: any) {
    console.error("Admin login error:", error);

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