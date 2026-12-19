// app/api/documents/download/route.ts
// Secure tenant-scoped file download endpoint for local storage

import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { getCurrentAdmin } from "@/lib/auth";
import { resolveTenantContext } from "@/lib/tenant";
import { getFileStream, getMimeType } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: "UNAUTHENTICATED", message: "Not authenticated" }, { status: 401 });
    }

    const tenantContext = await resolveTenantContext(admin.id);
    if (!tenantContext.organizationId) {
      return NextResponse.json({ error: "FORBIDDEN", message: "No organization context" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const bucket = searchParams.get("bucket") || "local";
    const key = searchParams.get("key") || "";

    const expectedPrefix = `orgs/${tenantContext.organizationId}/`;
    if (!key || key.includes("..") || key.includes("\\") || !key.startsWith(expectedPrefix)) {
      return NextResponse.json({ error: "FORBIDDEN", message: "Access denied to requested file" }, { status: 403 });
    }

    const stream = await getFileStream(bucket, key);
    if (!stream) {
      return NextResponse.json({ error: "NOT_FOUND", message: "File not found" }, { status: 404 });
    }

    const fileName = path.basename(key);
    const contentType = getMimeType(fileName);

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message || "Download failed" }, { status: 500 });
  }
}
