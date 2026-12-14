import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  formatQueueNumber,
  getAdminMetrics,
  getAdminSettings,
  getPublicWaitlistSummary,
  getStoredAdminPasswordHash,
  getWaitlistUserByEmail,
  isLaunchActive,
  joinWaitlistDirectly,
  listAllWaitlistUsersForCsv,
  listWaitlistRegistrations,
  setAdminPasswordHashIfUnset,
  updateAdminSettings,
} from './src/server/db.ts';
import {
  escapeCsvCell,
  hashAdminPassword,
  isValidEmail,
  normalizeEmail,
  signToken,
  SlidingWindowLimiter,
  verifyAdminPasswordHash,
  verifyConstantTimeSecret,
  verifyToken,
} from './src/server/security.ts';

const PORT = Number(process.env.PORT || 3000);

const waitlistJoinIpLimiter = new SlidingWindowLimiter(20, 15 * 60 * 1000);
const adminLoginLimiter = new SlidingWindowLimiter(12, 15 * 60 * 1000);

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const verified = verifyToken(token, 'admin');
  if (!verified) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  next();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public site configuration and non-sensitive aggregate count
  app.get('/api/public/settings', (_req, res) => {
    try {
      const settings = getAdminSettings();
      const summary = getPublicWaitlistSummary();
      const isLaunched = isLaunchActive(settings);
      res.json({
        websiteTitle: settings.website_title,
        announcementText: settings.announcement_text,
        tickerText: settings.ticker_text,
        launchDate: settings.launch_date,
        launchStatus: settings.launch_status,
        isLaunched,
        earlyAccessCode: isLaunched ? settings.early_access_code : '',
        downloadUrl: isLaunched ? settings.download_url : '',
        waitlistEnabled: settings.waitlist_enabled,
        socialLinks: settings.social_links,
        contactEmail: settings.contact_email,
        verifiedCount: summary.verifiedCount,
      });
    } catch (err) {
      console.error('Error loading public settings:', err);
      res.status(500).json({ error: 'Unable to load launch settings.' });
    }
  });

  // Instant waitlist registration (no email verification required)
  app.post('/api/waitlist/join', (req, res) => {
    try {
      const clientIp = getClientIp(req);
      const { email: rawEmail, companyWebsite, formStartedAt } = req.body ?? {};

      if (typeof companyWebsite === 'string' && companyWebsite.trim().length > 0) {
        res.status(400).json({ error: 'Invalid submission detected.' });
        return;
      }
      if (typeof formStartedAt === 'number' && Date.now() - formStartedAt < 300) {
        res.status(429).json({ error: 'Please wait a moment before submitting.' });
        return;
      }

      const ipRate = waitlistJoinIpLimiter.checkAndConsume(clientIp);
      if (!ipRate.allowed) {
        res.status(429).json({
          error: `Too many requests from your network. Please try again in ${ipRate.retryAfterSeconds}s.`,
          retryAfterSeconds: ipRate.retryAfterSeconds,
        });
        return;
      }

      const email = normalizeEmail(rawEmail);
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const settings = getAdminSettings();
      const existing = getWaitlistUserByEmail(email);

      if (!existing && !settings.waitlist_enabled) {
        res.status(403).json({
          error: 'New VIP waitlist registrations are currently paused by the administrator.',
        });
        return;
      }

      const { user, alreadyRegistered } = joinWaitlistDirectly({
        email,
        ipAddress: clientIp,
      });

      const token = signToken(
        {
          sub: user.email,
          role: 'vip',
          queueNumber: user.queue_number,
          verifiedAt: user.verified_at,
        },
        24 * 60 * 60
      );

      res.json({
        success: true,
        alreadyRegistered,
        token,
        message: 'Thank you. You will get notified from us on app launch.',
        vip: {
          email: user.email,
          queueNumber: user.queue_number,
          formattedQueueNumber: formatQueueNumber(user.queue_number),
          verificationStatus: user.verification_status,
          status: user.status,
          createdAt: user.created_at,
          verifiedAt: user.verified_at,
        },
      });
    } catch (err) {
      console.error('Error in waitlist join:', err);
      res.status(500).json({ error: 'Unable to complete your waitlist registration right now.' });
    }
  });

  // Retrieve authenticated VIP pass details
  app.get('/api/vip/me', (req, res) => {
    const token = extractBearerToken(req);
    const payload = verifyToken(token, 'vip');
    if (!payload) {
      res.status(401).json({ error: 'Session expired. Verify your email to view your VIP position.' });
      return;
    }

    const user = getWaitlistUserByEmail(payload.sub);
    if (!user) {
      res.status(404).json({ error: 'VIP record not found.' });
      return;
    }

    const settings = getAdminSettings();
    const isLaunched = isLaunchActive(settings);
    res.json({
      vip: {
        email: user.email,
        queueNumber: user.queue_number,
        formattedQueueNumber: formatQueueNumber(user.queue_number),
        verificationStatus: user.verification_status,
        status: user.status,
        createdAt: user.created_at,
        verifiedAt: user.verified_at,
      },
      launchDate: settings.launch_date,
      launchStatus: settings.launch_status,
      isLaunched,
      earlyAccessCode: isLaunched ? settings.early_access_code : '',
      downloadUrl: isLaunched ? settings.download_url : '',
    });
  });

  // Admin auth status check (never exposes credentials)
  app.get('/api/admin/auth-status', (_req, res) => {
    const envPasscode = getEnvAdminPasscode();
    const storedHash = getStoredAdminPasswordHash();
    res.json({
      configuredViaEnv: Boolean(envPasscode),
      hasClaimedPassword: Boolean(storedHash),
      needsBootstrap: !envPasscode && !storedHash,
    });
  });

  // One-time admin bootstrap when ADMIN_PASSCODE env var is unset and no hash exists yet
  app.post('/api/admin/bootstrap', (req, res) => {
    try {
      if (getEnvAdminPasscode()) {
        res.status(403).json({ error: 'Admin passcode is configured via environment variables.' });
        return;
      }
      if (getStoredAdminPasswordHash()) {
        res.status(403).json({ error: 'Admin access has already been claimed.' });
        return;
      }

      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
        return;
      }

      const hash = hashAdminPassword(password);
      const saved = setAdminPasswordHashIfUnset(hash);
      if (!saved) {
        res.status(403).json({ error: 'Admin access has already been claimed.' });
        return;
      }

      const token = signToken({ sub: 'admin', role: 'admin' }, 8 * 60 * 60);
      res.json({ success: true, token });
    } catch (err) {
      console.error('Error in admin bootstrap:', err);
      res.status(500).json({ error: 'Failed to initialize admin credentials.' });
    }
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    try {
      const clientIp = getClientIp(req);
      const rate = adminLoginLimiter.checkAndConsume(clientIp);
      if (!rate.allowed) {
        res.status(429).json({
          error: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s.`,
          retryAfterSeconds: rate.retryAfterSeconds,
        });
        return;
      }

      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        res.status(400).json({ error: 'Please enter the administrator passcode.' });
        return;
      }

      const envPasscode = getEnvAdminPasscode();
      if (envPasscode) {
        if (!verifyConstantTimeSecret(password, envPasscode)) {
          res.status(401).json({ error: 'Invalid administrator passcode.' });
          return;
        }
        const token = signToken({ sub: 'admin', role: 'admin' }, 8 * 60 * 60);
        res.json({ success: true, token });
        return;
      }

      const storedHash = getStoredAdminPasswordHash();
      if (!storedHash) {
        res.status(409).json({ error: 'Administrator password has not been initialized yet.' });
        return;
      }

      if (!verifyAdminPasswordHash(password, storedHash)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }

      const token = signToken({ sub: 'admin', role: 'admin' }, 8 * 60 * 60);
      res.json({ success: true, token });
    } catch (err) {
      console.error('Error in admin login:', err);
      res.status(500).json({ error: 'Authentication failed.' });
    }
  });

  // Protected Admin Routes
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    try {
      const metrics = getAdminMetrics();
      const settings = getAdminSettings();
      res.json({
        metrics,
        settings: {
          launchDate: settings.launch_date,
          launchStatus: settings.launch_status,
          websiteTitle: settings.website_title,
          announcementText: settings.announcement_text,
          tickerText: settings.ticker_text,
          earlyAccessCode: settings.early_access_code,
          downloadUrl: settings.download_url,
          earlyAccessEnabled: settings.early_access_enabled,
          isLaunched: isLaunchActive(settings),
          waitlistEnabled: settings.waitlist_enabled,
          socialLinks: settings.social_links,
          contactEmail: settings.contact_email,
          updatedAt: settings.updated_at,
        },
      });
    } catch (err) {
      console.error('Error loading admin overview:', err);
      res.status(500).json({ error: 'Failed to load admin overview.' });
    }
  });

  app.get('/api/admin/registrations', requireAdmin, (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const rows = listWaitlistRegistrations({ search, limit: 300 }).map((row) => ({
        ...row,
        formatted_queue_number: formatQueueNumber(row.queue_number),
      }));
      res.json({ registrations: rows });
    } catch (err) {
      console.error('Error listing registrations:', err);
      res.status(500).json({ error: 'Failed to fetch registrations.' });
    }
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    try {
      const body = req.body ?? {};
      const updated = updateAdminSettings({
        launch_date: body.launchDate,
        launch_status: body.launchStatus,
        website_title: body.websiteTitle,
        announcement_text: body.announcementText,
        ticker_text: body.tickerText,
        early_access_code: body.earlyAccessCode,
        download_url: body.downloadUrl,
        early_access_enabled: body.earlyAccessEnabled,
        waitlist_enabled: body.waitlistEnabled,
        social_links: body.socialLinks,
        contact_email: body.contactEmail,
      });

      res.json({
        success: true,
        settings: {
          launchDate: updated.launch_date,
          launchStatus: updated.launch_status,
          websiteTitle: updated.website_title,
          announcementText: updated.announcement_text,
          tickerText: updated.ticker_text,
          earlyAccessCode: updated.early_access_code,
          downloadUrl: updated.download_url,
          earlyAccessEnabled: updated.early_access_enabled,
          isLaunched: isLaunchActive(updated),
          waitlistEnabled: updated.waitlist_enabled,
          socialLinks: updated.social_links,
          contactEmail: updated.contact_email,
          updatedAt: updated.updated_at,
        },
      });
    } catch (err) {
      console.error('Error updating settings:', err);
      res.status(500).json({ error: 'Failed to update launch settings.' });
    }
  });

  app.get('/api/admin/export-csv', requireAdmin, (_req, res) => {
    try {
      const users = listAllWaitlistUsersForCsv();
      const header = ['Queue Number', 'Email', 'Member Status', 'Registered At']
        .map(escapeCsvCell)
        .join(',');

      const lines = users.map((u) =>
        [
          formatQueueNumber(u.queue_number),
          u.email,
          u.status,
          u.created_at,
        ]
          .map(escapeCsvCell)
          .join(',')
      );

      const csv = [header, ...lines].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="redeemhub-vip-waitlist.csv"');
      res.send(csv);
    } catch (err) {
      console.error('Error exporting CSV:', err);
      res.status(500).json({ error: 'Failed to export waitlist CSV.' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REDEEMHUB VIP ACCESS server running on http://0.0.0.0:${PORT}`);
  });
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
