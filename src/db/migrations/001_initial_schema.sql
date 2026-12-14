-- REDEEMHUB VIP ACCESS — Initial Relational Database Schema
-- Migration: 001_initial_schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS waitlist_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  queue_number INTEGER NOT NULL UNIQUE,
  verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('verified')),
  created_at TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'waitlisted', 'invited', 'suspended'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_users_email ON waitlist_users (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_waitlist_users_queue_number ON waitlist_users (queue_number);
CREATE INDEX IF NOT EXISTS idx_waitlist_users_verified_at ON waitlist_users (verified_at DESC);

CREATE TABLE IF NOT EXISTS registration_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'verified')),
  last_ip TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  verified_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_registration_attempts_email ON registration_attempts (email);
CREATE INDEX IF NOT EXISTS idx_registration_attempts_status ON registration_attempts (verification_status, updated_at DESC);

CREATE TABLE IF NOT EXISTS otp_verifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'join' CHECK (purpose IN ('join', 'lookup')),
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  resend_available_at INTEGER NOT NULL,
  consumed_at INTEGER,
  ip_address TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_otp_email_created ON otp_verifications (email, id DESC);
CREATE INDEX IF NOT EXISTS idx_otp_expires_at ON otp_verifications (expires_at);

CREATE TABLE IF NOT EXISTS queue_counter (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  current_value INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO queue_counter (id, current_value) VALUES (1, 0);

CREATE TABLE IF NOT EXISTS admin_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  launch_date TEXT,
  launch_status TEXT NOT NULL DEFAULT 'COMING SOON',
  website_title TEXT NOT NULL DEFAULT 'REDEEMHUB VIP ACCESS',
  announcement_text TEXT NOT NULL DEFAULT 'Early VIP registration is open. Enter your email to reserve your sequential queue position.',
  ticker_text TEXT NOT NULL DEFAULT 'We provide the download link and early access code once the app launches. Thank you.',
  early_access_code TEXT NOT NULL DEFAULT '',
  download_url TEXT NOT NULL DEFAULT '',
  early_access_enabled INTEGER NOT NULL DEFAULT 0,
  waitlist_enabled INTEGER NOT NULL DEFAULT 1,
  social_links TEXT NOT NULL DEFAULT '{"x":"https://x.com","discord":"https://discord.com","instagram":"https://instagram.com","telegram":"https://t.me"}',
  contact_email TEXT NOT NULL DEFAULT 'redeemhub67889@gmail.com',
  email_configuration_status TEXT NOT NULL DEFAULT 'not_configured',
  admin_password_hash TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_delivery_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_email TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'not_configured')),
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_delivery_logs (id DESC);
