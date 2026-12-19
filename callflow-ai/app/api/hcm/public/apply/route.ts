// app/api/hcm/public/apply/route.ts
// Public job application endpoint with validation + rate limiting

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

// In-memory rate limiter (per IP + jobPostingId)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 5; // max 5 applications per minute per IP per job

const publicApplySchema = z.object({
  jobPostingId: z.string().uuid("Invalid job posting ID"),
  candidateName: z.string().min(1, "Candidate name is required"),
  candidateEmail: z.string().email("Invalid email address"),
  candidatePhone: z.string().optional().nullable(),
  resumeUrl: z.string().url().optional().nullable(),
  coverLetter: z.string().optional().nullable(),
  experience: z.number().min(0).optional().nullable(),
  currentSalaryCents: z.number().int().min(0).optional().nullable(),
  expectedSalaryCents: z.number().int().min(0).optional().nullable(),
  source: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real;
  return "unknown";
}

function checkRateLimit(ip: string, jobPostingId: string): { allowed: boolean; retryAfter?: number } {
  const key = `${ip}:${jobPostingId}`;
  const now = Date.now();
  const record = rateLimitMap.get(key);
  if (!record || now > record.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return { allowed: true };
  }
  if (record.count >= RATE_LIMIT_MAX) {
    return { allowed: false, retryAfter: Math.ceil((record.resetTime - now) / 1000) };
  }
  record.count++;
  return { allowed: true };
}

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const validation = publicApplySchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Validation failed", issues: validation.error.issues },
        { status: 400 }
      );
    }
    const data = validation.data!;
    // Rate limit check
    const rateLimit = checkRateLimit(ip, data.jobPostingId);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "RATE_LIMITED", message: `Too many requests. Try again in ${rateLimit.retryAfter} seconds` },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter) } }
      );
    }
    // Find the job posting
    const jobPosting = await prisma.jobPosting.findFirst({
      where: {
        id: data.jobPostingId,
        status: "published",
      },
    });
    if (!jobPosting) {
      return NextResponse.json(
        { error: "NOT_FOUND", message: "Job posting not found or not open for applications" },
        { status: 404 }
      );
    }
    if (jobPosting.applicationDeadline && new Date(jobPosting.applicationDeadline) < new Date()) {
      return NextResponse.json(
        { error: "VALIDATION_ERROR", message: "Application deadline has passed" },
        { status: 400 }
      );
    }
    // Check for duplicate application
    const existing = await prisma.jobApplication.findFirst({
      where: {
        jobPostingId: data.jobPostingId,
        candidateEmail: data.candidateEmail,
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "DUPLICATE_RECORD", message: "Application with this email already exists for this job posting" },
        { status: 409 }
      );
    }
    const jobApplication = await prisma.jobApplication.create({
      data: {
        ...data,
        organizationId: jobPosting.organizationId,
      },
      select: {
        id: true,
        candidateName: true,
        candidateEmail: true,
        status: true,
        appliedAt: true,
      },
    });
    return NextResponse.json({ message: "Application submitted successfully", application: jobApplication }, { status: 201 });
  } catch (error: any) {
    console.error("Public apply error:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR", message: "Internal server error" }, { status: 500 });
  }
}