// app/api/core/organizations/check-slug/route.ts
// Check organization slug availability

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");

    if (!slug || slug.length < 2) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Slug must be at least 2 characters" },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Slug must contain only lowercase letters, numbers, and hyphens" },
        { status: 400 }
      );
    }

    const existing = await prisma.organization.findUnique({ where: { slug } });

    return NextResponse.json({ available: !existing });
  } catch (error) {
    console.error("Slug check error:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}