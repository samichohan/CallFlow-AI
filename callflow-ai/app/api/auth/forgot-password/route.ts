// app/api/auth/forgot-password/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/crypto";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "RATE_LIMITED", message: `Too many reset requests. Retry in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email) {
      return NextResponse.json({ error: "EMAIL_REQUIRED", message: "Email is required" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    let devToken: string | undefined;

    if (user && user.isActive) {
      const token = generateToken(24);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          token,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      void sendEmail({
        to: email,
        subject: "CallFlow AI — Password Reset",
        html: `<p>Use this reset token within 1 hour: <code>${token}</code></p><p>Reset page: <a href="${appUrl}/forgot-password">${appUrl}/forgot-password</a></p>`,
        text: `Your CallFlow AI password reset token (valid 1 hour): ${token}`,
      });
      if (process.env.NODE_ENV !== "production") {
        devToken = token;
      }
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists for that email, password reset instructions have been issued.",
      resetToken: devToken,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "INTERNAL_ERROR", message: err?.message || "Request failed" }, { status: 500 });
  }
}
