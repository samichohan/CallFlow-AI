// lib/auth.ts
// Admin authentication with session-based auth and HttpOnly cookies
// Updated with centralized error handling and tenant context support

import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword, generateToken } from "@/lib/crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  AppError,
  UnauthenticatedError,
  ForbiddenError,
  NotFoundError,
  DuplicateRecordError,
  isAppError,
  serializeError,
} from "@/lib/errors";

export interface AdminUser {
  id: string;
  email: string;
  role: "admin" | "super_admin";
  name: string;
  isActive: boolean;
  activeOrganizationId?: string | null;
  sessionType?: "admin" | "user";
}

export interface SessionData {
  adminUserId: string;
  token: string;
  expiresAt: Date;
}

const SESSION_COOKIE_NAME = "callflow_admin_session";
const SESSION_DURATION_DAYS = 30;

/**
 * Create admin user (only for initial setup)
 */
export async function createAdminUser(
  email: string,
  password: string,
  name: string,
  role: "admin" | "super_admin" = "super_admin"
): Promise<AdminUser> {
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) {
    throw new DuplicateRecordError("Admin user", "email", email);
  }

  const passwordHash = await hashPassword(password);

  const adminUser = await prisma.adminUser.create({
    data: {
      email,
      passwordHash,
      name,
      role,
      isActive: true,
    },
  });

  return {
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role as "admin" | "super_admin",
    name: adminUser.name,
    isActive: adminUser.isActive,
  };
}

/**
 * Verify admin credentials and create session
 */
export async function authenticateAdmin(
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ adminUser: AdminUser; sessionToken: string } | null> {
  const adminUser = await prisma.adminUser.findUnique({ where: { email } });

  if (!adminUser || !adminUser.isActive) {
    return null;
  }

  const isValid = await verifyPassword(password, adminUser.passwordHash);
  if (!isValid) {
    return null;
  }

  // Create session
  const token = generateToken(32);
  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.adminSession.create({
    data: {
      adminUserId: adminUser.id,
      token,
      expiresAt,
      ipAddress,
      userAgent,
    },
  });

  // Update last login
  await prisma.adminUser.update({
    where: { id: adminUser.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    adminUser: {
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role as "admin" | "super_admin",
      name: adminUser.name,
      isActive: adminUser.isActive,
    },
    sessionToken: token,
  };
}

/**
 * Authenticate either a public SaaS User (UserSession) or Platform Admin (AdminSession)
 */
export async function authenticateAnyUser(
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ user: AdminUser; sessionToken: string } | null> {
  const normalized = email.trim().toLowerCase();

  // Check AdminUser first (for platform super_admin / legacy admins)
  const adminAuth = await authenticateAdmin(normalized, password, ipAddress, userAgent);
  if (adminAuth) {
    return { user: adminAuth.adminUser, sessionToken: adminAuth.sessionToken };
  }

  // Check SaaS User account
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    include: {
      memberships: {
        where: { status: "active" },
        include: { role: true },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!user || !user.isActive) return null;
  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) return null;

  const primaryMembership = user.memberships[0] || null;
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.userSession.create({
    data: {
      userId: user.id,
      token,
      activeOrganizationId: primaryMembership?.organizationId || null,
      expiresAt,
      ipAddress,
      userAgent,
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    user: {
      id: user.id,
      email: user.email,
      role: "admin",
      name: user.name,
      isActive: user.isActive,
      activeOrganizationId: primaryMembership?.organizationId || null,
      sessionType: "user",
    },
    sessionToken: token,
  };
}

/**
 * Get current admin or SaaS user from session cookie
 */
export async function getCurrentAdmin(req?: NextRequest): Promise<AdminUser | null> {
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  }
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }

  if (!token) return null;

  const session = await prisma.adminSession.findUnique({
    where: { token },
    include: { adminUser: true },
  });

  if (session) {
    if (session.expiresAt < new Date()) {
      await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }
    if (!session.adminUser.isActive) return null;

    return {
      id: session.adminUser.id,
      email: session.adminUser.email,
      role: session.adminUser.role as "admin" | "super_admin",
      name: session.adminUser.name,
      isActive: session.adminUser.isActive,
      activeOrganizationId: session.activeOrganizationId || null,
      sessionType: "admin",
    };
  }

  const userSession = await prisma.userSession.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!userSession) return null;
  if (userSession.expiresAt < new Date()) {
    await prisma.userSession.delete({ where: { id: userSession.id } }).catch(() => {});
    return null;
  }
  if (!userSession.user.isActive) return null;

  return {
    id: userSession.user.id,
    email: userSession.user.email,
    role: "admin",
    name: userSession.user.name,
    isActive: userSession.user.isActive,
    activeOrganizationId: userSession.activeOrganizationId || null,
    sessionType: "user",
  };
}

/**
 * Require admin authentication - throws UnauthenticatedError if not authenticated
 */
export async function requireAdmin(req?: NextRequest): Promise<AdminUser> {
  const admin = await getCurrentAdmin(req);
  if (!admin) {
    throw new UnauthenticatedError();
  }
  return admin;
}

/**
 * Require super_admin role - throws ForbiddenError if not super admin
 */
export async function requireSuperAdmin(): Promise<AdminUser> {
  const admin = await requireAdmin();
  if (admin.role !== "super_admin") {
    throw new ForbiddenError("Super admin access required");
  }
  return admin;
}

/**
 * Logout current admin (delete session)
 */
export async function logoutAdmin(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await prisma.adminSession.deleteMany({ where: { token } });
    await prisma.userSession.deleteMany({ where: { token } });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Set session cookie (HttpOnly, Secure, SameSite)
 */
export function setSessionCookie(token: string): void {
  const cookieStore = cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60,
    path: "/",
  });
}

/**
 * Clear session cookie
 */
export function clearSessionCookie(): void {
  const cookieStore = cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Check if admin setup is complete
 */
export async function isAdminSetupComplete(): Promise<boolean> {
  const count = await prisma.adminUser.count();
  return count > 0;
}

/**
 * Get all admin users (super_admin only)
 */
export async function getAllAdminUsers(): Promise<AdminUser[]> {
  await requireSuperAdmin();

  const users = await prisma.adminUser.findMany({
    orderBy: { createdAt: "desc" },
  });

  return users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role as "admin" | "super_admin",
    name: u.name,
    isActive: u.isActive,
  }));
}

/**
 * Create new admin user (super_admin only)
 */
export async function createAdminUserBySuperAdmin(
  email: string,
  password: string,
  name: string,
  role: "admin" | "super_admin"
): Promise<AdminUser> {
  await requireSuperAdmin();

  const passwordHash = await hashPassword(password);

  const adminUser = await prisma.adminUser.create({
    data: {
      email,
      passwordHash,
      name,
      role,
      isActive: true,
    },
  });

  return {
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role as "admin" | "super_admin",
    name: adminUser.name,
    isActive: adminUser.isActive,
  };
}

/**
 * Update admin user (super_admin only)
 */
export async function updateAdminUser(
  adminUserId: string,
  data: { name?: string; role?: "admin" | "super_admin"; isActive?: boolean }
): Promise<AdminUser> {
  await requireSuperAdmin();

  const adminUser = await prisma.adminUser.update({
    where: { id: adminUserId },
    data,
  });

  return {
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role as "admin" | "super_admin",
    name: adminUser.name,
    isActive: adminUser.isActive,
  };
}

/**
 * Delete admin user (super_admin only, cannot delete self)
 */
export async function deleteAdminUser(adminUserId: string): Promise<void> {
  const currentAdmin = await requireSuperAdmin();

  if (currentAdmin.id === adminUserId) {
    throw new ForbiddenError("Cannot delete your own account");
  }

  await prisma.adminUser.delete({ where: { id: adminUserId } });
}

/**
 * Change admin password
 */
export async function changeAdminPassword(
  adminUserId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const admin = await requireAdmin();

  // Super admins can change any password, regular admins only their own
  if (admin.role !== "super_admin" && admin.id !== adminUserId) {
    throw new ForbiddenError("Cannot change another user's password");
  }

  const adminUser = await prisma.adminUser.findUnique({
    where: { id: adminUserId },
  });
  if (!adminUser) {
    throw new NotFoundError("Admin user", adminUserId);
  }

  const isValid = await verifyPassword(currentPassword, adminUser.passwordHash);
  if (!isValid) {
    throw new UnauthenticatedError("Current password is incorrect");
  }

  const newPasswordHash = await hashPassword(newPassword);
  await prisma.adminUser.update({
    where: { id: adminUserId },
    data: { passwordHash: newPasswordHash },
  });

  // Invalidate all other sessions for this user
  await prisma.adminSession.deleteMany({
    where: {
      adminUserId,
      token: { not: (await cookies()).get(SESSION_COOKIE_NAME)?.value },
    },
  });
}