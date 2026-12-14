import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'redeemhub-test-'));
const testDbPath = path.join(tempDir, 'test-waitlist.db');
process.env.SQLITE_DB_PATH = testDbPath;
process.env.NODE_ENV = 'development';
delete process.env.ADMIN_PASSCODE;

const { createApp } = await import('../server.ts');

const app = createApp();
const server = await new Promise<import('node:http').Server>((resolve) => {
  const s = app.listen(0, '127.0.0.1', () => resolve(s));
});

const address = server.address();
assert(address && typeof address === 'object');
const baseUrl = `http://127.0.0.1:${address.port}`;

async function api(pathName: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${baseUrl}${pathName}`, { ...init, headers });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

try {
  // 1. Help email, default status, and news ticker defaults
  const initialPublic = await api('/api/public/settings');
  assert.equal(initialPublic.status, 200);
  assert.equal(initialPublic.json?.contactEmail, 'redeemhub67889@gmail.com');
  assert.equal(initialPublic.json?.launchStatus, 'COMING SOON');
  assert.equal(
    initialPublic.json?.tickerText,
    'We provide the download link and early access code once the app launches. Thank you.'
  );
  assert.equal(initialPublic.json?.isLaunched, false);
  assert.equal(initialPublic.json?.earlyAccessCode, '');
  assert.equal(initialPublic.json?.downloadUrl, '');

  // 2. Invalid email handling on instant join
  const invalidJoin = await api('/api/waitlist/join', {
    method: 'POST',
    body: JSON.stringify({ email: 'not-an-email', formStartedAt: Date.now() - 2000 }),
  });
  assert.equal(invalidJoin.status, 400);

  // 3. Instant waitlist join (no email verification) -> returns thank-you message & #0001
  const join1 = await api('/api/waitlist/join', {
    method: 'POST',
    body: JSON.stringify({ email: 'vip1@example.com', formStartedAt: Date.now() - 2000 }),
  });
  assert.equal(join1.status, 200);
  assert.equal(join1.json?.success, true);
  assert.equal(join1.json?.message, 'Thank you. You will get notified from us on app launch.');
  const vip1 = join1.json?.vip as Record<string, unknown>;
  assert.equal(vip1.queueNumber, 1);
  assert.equal(vip1.formattedQueueNumber, '#0001');
  const vipToken1 = String(join1.json?.token);

  // 4. Duplicate email re-submission returns original queue number (#0001) without creating a duplicate
  const dupJoin = await api('/api/waitlist/join', {
    method: 'POST',
    body: JSON.stringify({ email: 'VIP1@example.com', formStartedAt: Date.now() - 2000 }),
  });
  assert.equal(dupJoin.status, 200);
  assert.equal(dupJoin.json?.alreadyRegistered, true);
  assert.equal((dupJoin.json?.vip as Record<string, unknown>).queueNumber, 1);

  // 5. VIP status retrieval endpoint is removed; re-entering email via /api/waitlist/join restores pass & token
  const removedLookup = await api('/api/waitlist/lookup', {
    method: 'POST',
    body: JSON.stringify({ email: 'vip1@example.com' }),
  });
  assert.equal(removedLookup.status, 404);
  assert.equal(typeof dupJoin.json?.token, 'string');
  assert.equal((dupJoin.json?.vip as Record<string, unknown>).formattedQueueNumber, '#0001');

  // 6. Simultaneous concurrent registrations yield unique sequential queue numbers (#0002, #0003, #0004)
  const concurrentEmails = ['c1@example.com', 'c2@example.com', 'c3@example.com'];
  const concurrentJoins = await Promise.all(
    concurrentEmails.map((em) =>
      api('/api/waitlist/join', {
        method: 'POST',
        body: JSON.stringify({ email: em, formStartedAt: Date.now() - 2000 }),
      })
    )
  );
  const assignedNumbers = concurrentJoins
    .map((r) => Number((r.json?.vip as Record<string, unknown>).queueNumber))
    .sort((a, b) => a - b);
  assert.deepEqual(assignedNumbers, [2, 3, 4], 'Concurrent joins must yield unique sequential positions');

  // 7. Admin bootstrap + login + settings + launch gating + CSV export
  const authStatus = await api('/api/admin/auth-status');
  assert.equal(authStatus.status, 200);
  assert.equal(authStatus.json?.needsBootstrap, true);

  const bootstrap = await api('/api/admin/bootstrap', {
    method: 'POST',
    body: JSON.stringify({ password: 'SuperSecretAdminPass123' }),
  });
  assert.equal(bootstrap.status, 200);
  const adminToken = String(bootstrap.json?.token);

  const unauthAdmin = await api('/api/admin/overview');
  assert.equal(unauthAdmin.status, 401);

  // Future launch date keeps earlyAccessCode & downloadUrl hidden publicly
  const futureLaunch = new Date(Date.now() + 5 * 86400_000).toISOString();
  const updateFuture = await api('/api/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      launchDate: futureLaunch,
      launchStatus: 'COMING SOON',
      earlyAccessCode: 'REDEEM-VIP-2026',
      downloadUrl: 'https://redeemhub.app/download',
      earlyAccessEnabled: false,
      announcementText: 'Launch countdown active',
      waitlistEnabled: true,
      socialLinks: { x: 'https://x.com/redeemhub', discord: 'javascript:alert(1)' },
    }),
  });
  assert.equal(updateFuture.status, 200);

  const publicBeforeLaunch = await api('/api/public/settings');
  assert.equal(publicBeforeLaunch.json?.isLaunched, false);
  assert.equal(publicBeforeLaunch.json?.earlyAccessCode, '');
  assert.equal(publicBeforeLaunch.json?.downloadUrl, '');

  // Reject unsafe downloadUrl schemes
  const unsafeDownload = await api('/api/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      downloadUrl: 'javascript:alert(1)',
    }),
  });
  assert.equal(unsafeDownload.status, 200);
  assert.equal((unsafeDownload.json?.settings as Record<string, unknown>).downloadUrl, '');

  // When launch date arrives (or admin enables live launch), code & download link unlock
  const pastLaunch = new Date(Date.now() - 60_000).toISOString();
  const updateLive = await api('/api/admin/settings', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      launchDate: pastLaunch,
      launchStatus: 'LAUNCH LIVE',
      earlyAccessCode: 'REDEEM-VIP-2026',
      downloadUrl: 'https://redeemhub.app/download',
    }),
  });
  assert.equal(updateLive.status, 200);

  const publicAfterLaunch = await api('/api/public/settings');
  assert.equal(publicAfterLaunch.json?.isLaunched, true);
  assert.equal(publicAfterLaunch.json?.earlyAccessCode, 'REDEEM-VIP-2026');
  assert.equal(publicAfterLaunch.json?.downloadUrl, 'https://redeemhub.app/download');

  const vipMeAfterLaunch = await api('/api/vip/me', {
    headers: { Authorization: `Bearer ${vipToken1}` },
  });
  assert.equal(vipMeAfterLaunch.status, 200);
  assert.equal(vipMeAfterLaunch.json?.isLaunched, true);
  assert.equal(vipMeAfterLaunch.json?.earlyAccessCode, 'REDEEM-VIP-2026');
  assert.equal(vipMeAfterLaunch.json?.downloadUrl, 'https://redeemhub.app/download');

  const removedOtpRequest = await api('/api/waitlist/request-otp', {
    method: 'POST',
    body: JSON.stringify({ email: 'vip1@example.com' }),
  });
  assert.equal(removedOtpRequest.status, 404);

  const adminOverview = await api('/api/admin/overview', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminOverview.status, 200);
  assert.equal((adminOverview.json?.metrics as Record<string, unknown>).totalRegisteredUsers, 4);

  const adminRegs = await api('/api/admin/registrations', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminRegs.status, 200);
  const regs = adminRegs.json?.registrations as Array<Record<string, unknown>>;
  assert.equal(regs.length, 4);
  assert(regs.every((r) => r.status === 'active' && typeof r.formatted_queue_number === 'string'));

  const csvRes = await api('/api/admin/export-csv', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(csvRes.status, 200);
  assert(csvRes.text.includes('"#0001","vip1@example.com"'));
  assert(csvRes.text.includes('"#0004"'));

  console.log('All instant waitlist, launch gating, early access code, download link, concurrency, and admin tests PASSED.');
} finally {
  server.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
