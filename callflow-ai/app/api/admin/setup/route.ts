export const dynamic = "force-dynamic";
// app/api/admin/setup/route.ts
// Initial admin setup - creates first super_admin user

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminSetupComplete, createAdminUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    // Check if setup is already complete
    const setupComplete = await isAdminSetupComplete();
    if (setupComplete) {
      return NextResponse.json(
        { error: "Admin setup already complete" },
        { status: 400 }
      );
    }
    
    const body = await req.json();
    const { email, password, name } = body;
    
    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Email, password, and name are required" },
        { status: 400 }
      );
    }
    
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }
    
    const adminUser = await createAdminUser(email, password, name, "super_admin");
    
    return NextResponse.json({ 
      success: true, 
      adminUser,
      message: "Super admin created successfully. You can now log in." 
    });
  } catch (error: any) {
    console.error("Admin setup error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
