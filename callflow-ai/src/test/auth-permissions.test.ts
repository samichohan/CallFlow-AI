// Auth & Permissions Tests
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';

const mockCookieSet = vi.fn();
const mockCookieDelete = vi.fn();
const mockCookieGet = vi.fn();

vi.mock('next/headers', () => ({
  cookies: () => ({
    set: mockCookieSet,
    delete: mockCookieDelete,
    get: mockCookieGet,
  }),
}));

import { 
  authenticateAdmin,
  getCurrentAdmin,
  requireAdmin,
  requireSuperAdmin,
  setSessionCookie,
  clearSessionCookie,
  createAdminUser,
} from '../../lib/auth';
import { hashPassword, verifyPassword } from '../../lib/crypto';

const prisma = new PrismaClient();

const TEST_ADMIN_EMAIL = 'test-admin@test.com';
const TEST_ADMIN_PASSWORD = 'TestPass123!';

beforeAll(async () => {
  // Clean up test admin
  await prisma.adminUser.deleteMany({ where: { email: TEST_ADMIN_EMAIL } });
  await prisma.adminSession.deleteMany({ where: { adminUser: { email: TEST_ADMIN_EMAIL } } });
});

afterAll(async () => {
  await prisma.adminUser.deleteMany({ where: { email: TEST_ADMIN_EMAIL } });
  await prisma.adminSession.deleteMany({ where: { adminUser: { email: TEST_ADMIN_EMAIL } } });
  await prisma.$disconnect();
});

describe('Password Hashing (bcrypt)', () => {
  it('should hash and verify passwords with bcrypt', async () => {
    const password = 'TestPassword123!';
    const hash = await hashPassword(password);
    
    expect(hash).toBeDefined();
    expect(hash.startsWith('$2')).toBe(true); // bcrypt prefix
    
    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
    
    const isInvalid = await verifyPassword('WrongPassword', hash);
    expect(isInvalid).toBe(false);
  });

  it('should verify legacy SHA-256 hashes', async () => {
    const password = 'legacyPassword';
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const legacyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    const isValid = await verifyPassword(password, legacyHash);
    expect(isValid).toBe(true);
  });
});

describe('Admin Authentication', () => {
  it('should create admin user with bcrypt hash', async () => {
    const admin = await createAdminUser(TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, 'Test Admin', 'admin');
    
    expect(admin.email).toBe(TEST_ADMIN_EMAIL);
    expect(admin.name).toBe('Test Admin');
    expect(admin.role).toBe('admin');
    
    // Verify password hash in DB is bcrypt
    const dbAdmin = await prisma.adminUser.findUnique({ where: { email: TEST_ADMIN_EMAIL } });
    expect(dbAdmin!.passwordHash.startsWith('$2')).toBe(true);
  });

  it('should authenticate admin with correct password', async () => {
    const result = await authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, '127.0.0.1', 'test-agent');
    
    expect(result).not.toBeNull();
    expect(result!.adminUser.email).toBe(TEST_ADMIN_EMAIL);
    expect(result!.sessionToken).toBeDefined();
  });

  it('should reject wrong password', async () => {
    const result = await authenticateAdmin(TEST_ADMIN_EMAIL, 'WrongPassword');
    expect(result).toBeNull();
  });

  it('should reject non-existent user', async () => {
    const result = await authenticateAdmin('nonexistent@test.com', 'anypassword');
    expect(result).toBeNull();
  });

  it('should reject inactive user', async () => {
    await prisma.adminUser.update({
      where: { email: TEST_ADMIN_EMAIL },
      data: { isActive: false },
    });
    
    const result = await authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD);
    expect(result).toBeNull();
    
    await prisma.adminUser.update({
      where: { email: TEST_ADMIN_EMAIL },
      data: { isActive: true },
    });
  });
});

describe('Session Management', () => {
  it('should create session cookie', () => {
    mockCookieSet.mockClear();
    mockCookieDelete.mockClear();
    setSessionCookie('test-token-123');
    expect(mockCookieSet).toHaveBeenCalledWith(
      'callflow_admin_session',
      'test-token-123',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
    );
    clearSessionCookie();
    expect(mockCookieDelete).toHaveBeenCalledWith('callflow_admin_session');
  });

  it('should track session in database', async () => {
    const result = await authenticateAdmin(TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, '127.0.0.1', 'test-agent');
    expect(result).not.toBeNull();
    
    const sessions = await prisma.adminSession.findMany({
      where: { adminUser: { email: TEST_ADMIN_EMAIL } },
    });
    expect(sessions.length).toBeGreaterThan(0);
  });
});