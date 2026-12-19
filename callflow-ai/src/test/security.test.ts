import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('crypto password hashing', () => {
  it('hashes and verifies bcrypt passwords', async () => {
    const { hashPassword, verifyPassword } = await import('../../lib/crypto');
    const hash = await hashPassword('Str0ngPass!123');
    expect(hash.startsWith('$2')).toBe(true);
    expect(await verifyPassword('Str0ngPass!123', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('verifies legacy sha256 hex hashes for backward compatibility', async () => {
    const { verifyPassword } = await import('../../lib/crypto');
    const legacy = crypto.createHash('sha256').update('legacy-pass').digest('hex');
    expect(await verifyPassword('legacy-pass', legacy)).toBe(true);
    expect(await verifyPassword('legacy-pass-wrong', legacy)).toBe(false);
  });

  it('rejects unsupported hash formats', async () => {
    const { verifyPassword } = await import('../../lib/crypto');
    expect(await verifyPassword('anything', 'plain-text')).toBe(false);
    expect(await verifyPassword('anything', '')).toBe(false);
  });
});

describe('webhook signature verification helpers (behavioral)', () => {
  it('vapi webhook rejects invalid signature when secret configured', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    process.env.VAPI_WEBHOOK_SECRET = 'test-secret';

    const { POST } = await import('../../app/api/webhooks/vapi/route');
    const req = new Request('http://localhost/api/webhooks/vapi', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-vapi-signature': 'bad' },
      body: JSON.stringify({ message: { type: 'status-update', status: 'in-progress', call: { id: 'c1' } } }),
    });
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it('vapi webhook accepts valid hmac signature when secret configured', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    process.env.VAPI_WEBHOOK_SECRET = 'test-secret';

    // mock registry/db/prisma used by route
    vi.doMock('../../lib/voice-providers/registry', () => ({
      getVoiceProviderRegistry: () => ({ getActiveProvider: () => ({ id: 'vp1', type: 'vapi', organizationId: 'org_test_a', webhooks: [] }) }),
    }));
    vi.doMock('../../lib/voice-providers/db', () => ({
      VoiceProviderDB: { getActiveProvider: vi.fn().mockResolvedValue(null) },
    }));
    vi.doMock('../../lib/prisma', () => ({
      prisma: {
        webhookEvent: { create: vi.fn().mockResolvedValue({}) },
        call: { upsert: vi.fn().mockResolvedValue({}) },
      },
    }));

    const raw = JSON.stringify({ message: { type: 'status-update', status: 'in-progress', call: { id: 'c1' } } });
    const sig = crypto.createHmac('sha256', 'test-secret').update(raw, 'utf8').digest('hex');
    const { POST } = await import('../../app/api/webhooks/vapi/route');
    const req = new Request('http://localhost/api/webhooks/vapi', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-vapi-signature': sig },
      body: raw,
    });
    const res = await POST(req as any);
    expect(res.status).toBe(200);
  });

  it('livekit webhook rejects invalid signature when secret configured', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    process.env.LIVEKIT_WEBHOOK_SECRET = 'lk-secret';
    const { POST } = await import('../../app/api/webhooks/livekit/route');
    const req = new Request('http://localhost/api/webhooks/livekit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-livekit-signature': 'bad', 'x-livekit-timestamp': '123' },
      body: JSON.stringify({ event: 'room_started' }),
    });
    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it('livekit tool_call requires worker secret and organizationId', async () => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    process.env.LIVEKIT_WEBHOOK_SECRET = 'lk-secret';
    process.env.LIVEKIT_AGENT_WORKER_SECRET = 'worker-secret';
    const raw = JSON.stringify({ event: 'tool_call', tool: 'lookup_customer', arguments: { phone: '+1' } });
    const sig = crypto.createHmac('sha256', 'lk-secret').update(raw, 'utf8').digest('hex');
    const { POST } = await import('../../app/api/webhooks/livekit/route');

    const reqMissingWorker = new Request('http://localhost/api/webhooks/livekit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-livekit-signature': sig },
      body: raw,
    });
    const resMissingWorker = await POST(reqMissingWorker as any);
    expect(resMissingWorker.status).toBe(401);

    const reqMissingOrg = new Request('http://localhost/api/webhooks/livekit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-livekit-signature': sig, 'x-livekit-worker-secret': 'worker-secret' },
      body: raw,
    });
    const resMissingOrg = await POST(reqMissingOrg as any);
    expect(resMissingOrg.status).toBe(400);
  });
});
