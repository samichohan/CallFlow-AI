// app/api/public/jobs/[orgSlug]/route.ts
// Secured public careers endpoint — only exposes published jobs for the specified org slug

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";

const publicApplySchema = z.object({
  jobPostingId: z.string().min(1),
  candidateName: z.string().min(2).max(150),
  candidateEmail: z.string().email(),
  candidatePhone: z.string().max(30).optional().nullable(),
  resumeUrl: z.string().url().optional().nullable(),
  coverLetter: z.string().max(5000).optional().nullable(),
  experience: z.number().min(0).max(70).optional().nullable(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ orgSlug: string }> }) {
  try {
    const { orgSlug } = await params;
    const org = await prisma.organization.findUnique({
      where: { slug: orgSlug },
      select: { id: true, name: true, slug: true, status: true },
    });

    if (!org || org.status !== "active") {
      return NextResponse.json({ error: "NOT_FOUND", message: "Organization not found" }, { status: 404 });
    }

    const now = new Date();
    const jobs = await prisma.jobPosting.findMany({
      where: {
        organizationId: org.id,
        status: "published",
        OR: [{ applicationDeadline: null }, { applicationDeadline: { gte: now } }],
      },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        requirements: true,
        responsibilities: true,
        employmentType: true,
        experienceLevel: true,
        location: true,
        isRemote: true,
        openings: true,
        applicationDeadline: true,
        publishedAt: true,
        department: { select: { name: true } },
        branch: { select: { name: true, city: true, country: true } },
      },
    });

    return NextResponse.json({ organization: { name: org.name, slug: org.slug }, jobs });
  } catch {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to load careers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ orgSlug: string }> }) {
  try {
    const { orgSlug } = await params;
    const org = await prisma.organization.findUnique({
      where: { slug: orgSlug },
      select: { id: true, status: true },
    });
    if (!org || org.status !== "active") {
      return NextResponse.json({ error: "NOT_FOUND", message: "Organization not found" }, { status: 404 });
    }

    const body = await req.json();
    const validation = publicApplySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Invalid application data", issues: validation.error.issues },
        { status: 400 }
      );
    }

    const data = validation.data;
    const job = await prisma.jobPosting.findFirst({
      where: { id: data.jobPostingId, organizationId: org.id, status: "published" },
    });
    if (!job) {
      return NextResponse.json({ error: "NOT_FOUND", message: "Job posting is not open" }, { status: 404 });
    }
    if (job.applicationDeadline && job.applicationDeadline < new Date()) {
      return NextResponse.json({ error: "DEADLINE_PASSED", message: "Application deadline has passed" }, { status: 400 });
    }

    const duplicate = await prisma.jobApplication.findFirst({
      where: {
        organizationId: org.id,
        jobPostingId: job.id,
        candidateEmail: data.candidateEmail.trim().toLowerCase(),
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "DUPLICATE_APPLICATION", message: "You have already applied for this position" },
        { status: 409 }
      );
    }

    const application = await prisma.jobApplication.create({
      data: {
        organizationId: org.id,
        jobPostingId: job.id,
        candidateName: data.candidateName.trim(),
        candidateEmail: data.candidateEmail.trim().toLowerCase(),
        candidatePhone: data.candidatePhone || null,
        resumeUrl: data.resumeUrl || null,
        coverLetter: data.coverLetter || null,
        experience: data.experience ?? null,
        source: "public_careers",
      },
      select: { id: true, status: true, appliedAt: true },
    });

    return NextResponse.json({ success: true, application }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Failed to submit application" }, { status: 500 });
  }
}
