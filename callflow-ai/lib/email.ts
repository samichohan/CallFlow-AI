// lib/email.ts
// SMTP email integration using Nodemailer
// Supports both real SMTP (production) and local logging (development)

import nodemailer from "nodemailer";
import type { Transporter, SendMailOptions } from "nodemailer";
import { render } from "./email-templates";

interface EmailOptions {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    // SMTP not configured — log emails instead of sending
    console.log("[EMAIL] SMTP not configured. Email delivery disabled.");
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
}

/**
 * Send an email via SMTP. Falls back to logging if SMTP not configured.
 */
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const transporter = getTransporter();

  if (!transporter) {
    // Development mode: log email content instead of sending
    console.log("┌─────────────────────────────────────────────────────────────");
    console.log("│ [EMAIL] SMTP not configured — logging email instead:");
    console.log("│   To:      %s", options.to);
    console.log("│   Subject: %s", options.subject);
    console.log("│   HTML:    %s", options.html?.substring(0, 200) || "(none)");
    console.log("│   Text:    %s", options.text?.substring(0, 200) || "(none)");
    console.log("└─────────────────────────────────────────────────────────────");
    return { success: true, messageId: "local-log-" + Date.now() };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${process.env.FROM_NAME || "CallFlow AI"}" <${process.env.FROM_EMAIL || "noreply@example.com"}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error("[EMAIL] Send error:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Send an invitation email to a new team member.
 */
export async function sendInvitationEmail({
  to,
  inviterName,
  inviterEmail,
  organizationName,
  organizationSlug,
  invitationUrl,
  roleName,
  expiresAt,
}: {
  to: string;
  inviterName: string;
  inviterEmail: string;
  organizationName: string;
  organizationSlug: string;
  invitationUrl: string;
  roleName: string;
  expiresAt: Date;
}) {
  const html = render("invitation", {
    inviterName,
    inviterEmail,
    organizationName,
    organizationSlug,
    invitationUrl,
    roleName,
    expiresAt: expiresAt.toLocaleDateString(),
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  });

  const text = `You've been invited to join ${organizationName} on CallFlow AI as a ${roleName}.
Accept your invitation: ${invitationUrl}
Invitation expires: ${expiresAt.toLocaleDateString()}`;

  return sendEmail({
    to,
    subject: `You're invited to join ${organizationName} on CallFlow AI`,
    html,
    text,
  });
}

/**
 * Send a welcome email to a new organization owner.
 */
export async function sendWelcomeEmail({
  to,
  ownerName,
  organizationName,
  organizationSlug,
}: {
  to: string;
  ownerName: string;
  organizationName: string;
  organizationSlug: string;
}) {
  const html = render("welcome", {
    ownerName,
    organizationName,
    organizationSlug,
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  });

  const text = `Welcome to CallFlow AI, ${ownerName}! Your organization "${organizationName}" is ready.
Get started at ${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}`;

  return sendEmail({
    to,
    subject: `Welcome to CallFlow AI — ${organizationName}`,
    html,
    text,
  });
}
