import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { sanitizeExternalUrl } from './security.ts';

export interface SocialLinks {
  x: string;
  discord: string;
  instagram: string;
  telegram: string;
}

export interface WaitlistUserRecord {
  id: number;
  email: string;
  queue_number: number;
  verification_status: 'verified';
  created_at: string;
  verified_at: string;
  status: 'active' | 'waitlisted' | 'invited' | 'suspended';
}

export interface AdminSettingsRecord {
  id: number;
  launch_date: string | null;
  launch_status: string;
  website_title: string;
  announcement_text: string;
  ticker_text: string;
  early_access_code: string;
  download_url: string;
  early_access_enabled: boolean;
  waitlist_enabled: boolean;
  social_links: SocialLinks;
  contact_email: string;
  has_admin_password_hash: boolean;
  updated_at: string;
}

export const DEFAULT_TICKER_TEXT =
  'We provide the download link and early access code once the app launches. Thank you.';

const DEFAULT_SOCIAL_LINKS: SocialLinks = {
  x: 'https://x.com',
  discord: 'https://discord.com',
  instagram: 'https://instagram.com',
  telegram: 'https://t.me',
};

const resolvedDbPath = process.env.SQLITE_DB_PATH?.trim()
  ? path.resolve(process.env.SQLITE_DB_PATH.trim())
  : path.resolve(process.cwd(), 'data', 'redeemhub.db');

fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

const db = new DatabaseSync(resolvedDbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA foreign_keys = ON;');

const migrationPath = path.resolve(process.cwd(), 'src', 'db', 'migrations', '001_initial_schema.sql');
const migrationSql = fs.readFileSync(migrationPath, 'utf8');
db.exec(migrationSql);

// Safe column migration for existing SQLite databases on disk
const existingCols = (
  db.prepare(`PRAGMA table_info(admin_settings)`).all() as unknown as Array<{ name: string }>
).map((c) => c.name);

if (!existingCols.includes('ticker_text')) {
  db.exec(
    `ALTER TABLE admin_settings ADD COLUMN ticker_text TEXT NOT NULL DEFAULT 'We provide the download link and early access code once the app launches. Thank you.';`
  );
}
if (!existingCols.includes('early_access_code')) {
  db.exec(`ALTER TABLE admin_settings ADD COLUMN early_access_code TEXT NOT NULL DEFAULT '';`);
}
if (!existingCols.includes('download_url')) {
  db.exec(`ALTER TABLE admin_settings ADD COLUMN download_url TEXT NOT NULL DEFAULT '';`);
}
if (!existingCols.includes('early_access_enabled')) {
  db.exec(`ALTER TABLE admin_settings ADD COLUMN early_access_enabled INTEGER NOT NULL DEFAULT 0;`);
}

function detectEmailProviderStatus(): 'smtp' | 'resend' | 'not_configured' {
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
    return 'smtp';
  }
  return 'not_configured';
}

// Seed default admin_settings row if missing
const nowIso = new Date().toISOString();
db.prepare(`
  INSERT OR IGNORE INTO admin_settings (
    id, launch_date, launch_status, website_title, announcement_text, ticker_text,
    early_access_code, download_url, early_access_enabled,
    waitlist_enabled, social_links, contact_email, email_configuration_status, updated_at
  ) VALUES (1, NULL, 'COMING SOON', 'REDEEMHUB VIP ACCESS',
    'Early VIP registration is open. Enter your email to reserve your sequential queue position.',
    ?, '', '', 0,
    1, ?, 'redeemhub67889@gmail.com', ?, ?)
`).run(DEFAULT_TICKER_TEXT, JSON.stringify(DEFAULT_SOCIAL_LINKS), detectEmailProviderStatus(), nowIso);

// Migrate legacy defaults when unchanged
db.prepare(`UPDATE admin_settings SET contact_email = 'redeemhub67889@gmail.com' WHERE id = 1 AND contact_email = 'vip@redeemhub.io'`).run();
db.prepare(`UPDATE admin_settings SET launch_status = 'COMING SOON' WHERE id = 1 AND launch_status = 'upcoming'`).run();

// Keep email_configuration_status synchronized with runtime env
db.prepare(`UPDATE admin_settings SET email_configuration_status = ? WHERE id = 1`)
  .run(detectEmailProviderStatus());

// Promote any legacy unverified registration attempts into confirmed waitlist members
const pendingLegacyAttempts = db
  .prepare(`SELECT email, created_at FROM registration_attempts WHERE verification_status = 'unverified' ORDER BY created_at ASC, id ASC`)
  .all() as unknown as Array<{ email: string; created_at: string }>;

if (pendingLegacyAttempts.length > 0) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const promotedAt = new Date().toISOString();
    for (const attempt of pendingLegacyAttempts) {
      const existing = db
        .prepare(`SELECT id FROM waitlist_users WHERE email = ?`)
        .get(attempt.email);
      if (!existing) {
        const counterRow = db
          .prepare(`UPDATE queue_counter SET current_value = current_value + 1 WHERE id = 1 RETURNING current_value`)
          .get() as unknown as { current_value: number };
        db.prepare(`
          INSERT INTO waitlist_users (email, queue_number, verification_status, created_at, verified_at, status)
          VALUES (?, ?, 'verified', ?, ?, 'active')
        `).run(attempt.email, counterRow.current_value, attempt.created_at || promotedAt, promotedAt);
      }
      db.prepare(`
        UPDATE registration_attempts
        SET verification_status = 'verified', updated_at = ?, verified_at = COALESCE(verified_at, ?)
        WHERE email = ?
      `).run(promotedAt, promotedAt, attempt.email);
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  }
}

export function withWriteTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  }
}

export function formatQueueNumber(num: number): string {
  return `#${String(num).padStart(4, '0')}`;
}

export function getWaitlistUserByEmail(email: string): WaitlistUserRecord | null {
  const row = db
    .prepare(`SELECT id, email, queue_number, verification_status, created_at, verified_at, status FROM waitlist_users WHERE email = ?`)
    .get(email) as unknown as WaitlistUserRecord | undefined;
  return row ?? null;
}

export function joinWaitlistDirectly(params: {
  email: string;
  ipAddress: string;
}): { user: WaitlistUserRecord; alreadyRegistered: boolean } {
  const now = new Date().toISOString();

  return withWriteTransaction(() => {
    const existing = db
      .prepare(`SELECT id, email, queue_number, verification_status, created_at, verified_at, status FROM waitlist_users WHERE email = ?`)
      .get(params.email) as unknown as WaitlistUserRecord | undefined;

    if (existing) {
      return { user: existing, alreadyRegistered: true };
    }

    const counterRow = db
      .prepare(`UPDATE queue_counter SET current_value = current_value + 1 WHERE id = 1 RETURNING current_value`)
      .get() as unknown as { current_value: number };

    const assignedQueueNumber = counterRow.current_value;

    db.prepare(`
      INSERT INTO waitlist_users (email, queue_number, verification_status, created_at, verified_at, status)
      VALUES (?, ?, 'verified', ?, ?, 'active')
    `).run(params.email, assignedQueueNumber, now, now);

    db.prepare(`
      INSERT INTO registration_attempts (email, verification_status, last_ip, attempt_count, created_at, updated_at, verified_at)
      VALUES (?, 'verified', ?, 1, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        verification_status = 'verified',
        last_ip = excluded.last_ip,
        updated_at = excluded.updated_at,
        verified_at = excluded.verified_at
    `).run(params.email, params.ipAddress, now, now, now);

    const createdUser = db
      .prepare(`SELECT id, email, queue_number, verification_status, created_at, verified_at, status FROM waitlist_users WHERE email = ?`)
      .get(params.email) as unknown as WaitlistUserRecord;

    return { user: createdUser, alreadyRegistered: false };
  });
}

export function getAdminSettings(): AdminSettingsRecord {
  const row = db
    .prepare(`SELECT * FROM admin_settings WHERE id = 1`)
    .get() as unknown as {
      id: number;
      launch_date: string | null;
      launch_status: string;
      website_title: string;
      announcement_text: string;
      ticker_text: string;
      early_access_code: string;
      download_url: string;
      early_access_enabled: number;
      waitlist_enabled: number;
      social_links: string;
      contact_email: string;
      email_configuration_status: string;
      admin_password_hash: string | null;
      updated_at: string;
    };

  let parsedLinks = DEFAULT_SOCIAL_LINKS;
  try {
    const raw = JSON.parse(row.social_links) as Partial<SocialLinks>;
    parsedLinks = {
      x: sanitizeExternalUrl(raw.x) || '',
      discord: sanitizeExternalUrl(raw.discord) || '',
      instagram: sanitizeExternalUrl(raw.instagram) || '',
      telegram: sanitizeExternalUrl(raw.telegram) || '',
    };
  } catch {
    parsedLinks = DEFAULT_SOCIAL_LINKS;
  }

  return {
    id: row.id,
    launch_date: row.launch_date,
    launch_status: row.launch_status,
    website_title: row.website_title,
    announcement_text: row.announcement_text,
    ticker_text: row.ticker_text || DEFAULT_TICKER_TEXT,
    early_access_code: row.early_access_code || '',
    download_url: sanitizeExternalUrl(row.download_url) || '',
    early_access_enabled: Boolean(row.early_access_enabled),
    waitlist_enabled: Boolean(row.waitlist_enabled),
    social_links: parsedLinks,
    contact_email: row.contact_email,
    has_admin_password_hash: Boolean(row.admin_password_hash),
    updated_at: row.updated_at,
  };
}

export function isLaunchActive(settings: AdminSettingsRecord): boolean {
  if (settings.early_access_enabled) return true;
  const statusNorm = settings.launch_status.trim().toUpperCase();
  if (statusNorm === 'LAUNCH LIVE' || statusNorm === 'LIVE' || statusNorm === 'LAUNCHED') {
    return true;
  }
  if (settings.launch_date) {
    const target = new Date(settings.launch_date).getTime();
    if (!Number.isNaN(target) && target <= Date.now()) {
      return true;
    }
  }
  return false;
}

export function getStoredAdminPasswordHash(): string | null {
  const row = db
    .prepare(`SELECT admin_password_hash FROM admin_settings WHERE id = 1`)
    .get() as unknown as { admin_password_hash: string | null } | undefined;
  return row?.admin_password_hash ?? null;
}

export function setAdminPasswordHashIfUnset(passwordHash: string): boolean {
  return withWriteTransaction(() => {
    const res = db
      .prepare(`UPDATE admin_settings SET admin_password_hash = ?, updated_at = ? WHERE id = 1 AND admin_password_hash IS NULL`)
      .run(passwordHash, new Date().toISOString());
    return Number(res.changes) > 0;
  });
}

export function updateAdminSettings(patch: {
  launch_date?: string | null;
  launch_status?: string;
  website_title?: string;
  announcement_text?: string;
  ticker_text?: string;
  early_access_code?: string;
  download_url?: string;
  early_access_enabled?: boolean;
  waitlist_enabled?: boolean;
  social_links?: Partial<SocialLinks>;
  contact_email?: string;
}): AdminSettingsRecord {
  const current = getAdminSettings();
  const nextSocial: SocialLinks = {
    x: patch.social_links?.x !== undefined ? sanitizeExternalUrl(patch.social_links.x) : current.social_links.x,
    discord:
      patch.social_links?.discord !== undefined
        ? sanitizeExternalUrl(patch.social_links.discord)
        : current.social_links.discord,
    instagram:
      patch.social_links?.instagram !== undefined
        ? sanitizeExternalUrl(patch.social_links.instagram)
        : current.social_links.instagram,
    telegram:
      patch.social_links?.telegram !== undefined
        ? sanitizeExternalUrl(patch.social_links.telegram)
        : current.social_links.telegram,
  };

  let nextLaunchDate = current.launch_date;
  if (patch.launch_date !== undefined) {
    if (patch.launch_date === null || patch.launch_date === '') {
      nextLaunchDate = null;
    } else {
      const parsedDate = new Date(patch.launch_date);
      if (!Number.isNaN(parsedDate.getTime())) {
        nextLaunchDate = parsedDate.toISOString();
      }
    }
  }

  const nextLaunchStatus =
    typeof patch.launch_status === 'string' && patch.launch_status.trim()
      ? patch.launch_status.trim().slice(0, 40)
      : current.launch_status;

  const nextTitle =
    typeof patch.website_title === 'string' && patch.website_title.trim()
      ? patch.website_title.trim().slice(0, 100)
      : current.website_title;

  const nextAnnouncement =
    typeof patch.announcement_text === 'string'
      ? patch.announcement_text.trim().slice(0, 320)
      : current.announcement_text;

  const nextTickerText =
    typeof patch.ticker_text === 'string'
      ? patch.ticker_text.trim().slice(0, 320) || DEFAULT_TICKER_TEXT
      : current.ticker_text;

  const nextEarlyAccessCode =
    typeof patch.early_access_code === 'string'
      ? patch.early_access_code.trim().slice(0, 80)
      : current.early_access_code;

  const nextDownloadUrl =
    typeof patch.download_url === 'string'
      ? sanitizeExternalUrl(patch.download_url)
      : current.download_url;

  const nextEarlyAccessEnabled =
    typeof patch.early_access_enabled === 'boolean'
      ? patch.early_access_enabled
        ? 1
        : 0
      : current.early_access_enabled
        ? 1
        : 0;

  const nextWaitlistEnabled =
    typeof patch.waitlist_enabled === 'boolean' ? (patch.waitlist_enabled ? 1 : 0) : current.waitlist_enabled ? 1 : 0;

  const nextContactEmail =
    typeof patch.contact_email === 'string' && patch.contact_email.trim()
      ? patch.contact_email.trim().slice(0, 120)
      : current.contact_email;

  db.prepare(`
    UPDATE admin_settings
    SET launch_date = ?, launch_status = ?, website_title = ?, announcement_text = ?,
        ticker_text = ?, early_access_code = ?, download_url = ?, early_access_enabled = ?,
        waitlist_enabled = ?, social_links = ?, contact_email = ?, updated_at = ?
    WHERE id = 1
  `).run(
    nextLaunchDate,
    nextLaunchStatus,
    nextTitle,
    nextAnnouncement,
    nextTickerText,
    nextEarlyAccessCode,
    nextDownloadUrl,
    nextEarlyAccessEnabled,
    nextWaitlistEnabled,
    JSON.stringify(nextSocial),
    nextContactEmail,
    new Date().toISOString()
  );

  return getAdminSettings();
}

export interface AdminDashboardMetrics {
  totalRegisteredUsers: number;
  latestQueueNumber: number;
}

export function getAdminMetrics(): AdminDashboardMetrics {
  const usersRow = db
    .prepare(`SELECT COUNT(*) AS count FROM waitlist_users`)
    .get() as unknown as { count: number };
  const counterRow = db
    .prepare(`SELECT current_value FROM queue_counter WHERE id = 1`)
    .get() as unknown as { current_value: number };

  return {
    totalRegisteredUsers: Number(usersRow?.count ?? 0),
    latestQueueNumber: Number(counterRow?.current_value ?? 0),
  };
}

export interface AdminWaitlistRow {
  email: string;
  queue_number: number;
  status: string;
  created_at: string;
}

export function listWaitlistRegistrations(params: {
  search?: string;
  limit?: number;
}): AdminWaitlistRow[] {
  const searchPattern = params.search ? `%${params.search.trim().toLowerCase()}%` : '%';
  const limit = Math.min(Math.max(params.limit ?? 200, 1), 1000);

  return db
    .prepare(`
      SELECT email, queue_number, status, created_at
      FROM waitlist_users
      WHERE email LIKE ?
      ORDER BY queue_number DESC
      LIMIT ?
    `)
    .all(searchPattern, limit) as unknown as AdminWaitlistRow[];
}

export function listAllWaitlistUsersForCsv(): WaitlistUserRecord[] {
  return db
    .prepare(`
      SELECT id, email, queue_number, verification_status, created_at, verified_at, status
      FROM waitlist_users
      ORDER BY queue_number ASC
    `)
    .all() as unknown as WaitlistUserRecord[];
}

export function getPublicWaitlistSummary(): { verifiedCount: number } {
  const row = db
    .prepare(`SELECT COUNT(*) AS count FROM waitlist_users`)
    .get() as unknown as { count: number };
  return { verifiedCount: Number(row?.count ?? 0) };
}
