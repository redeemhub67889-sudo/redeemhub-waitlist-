import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { LegalPage } from './components/LegalPages';
import { NewsTicker } from './components/NewsTicker';
import { ParticleBackdrop } from './components/ParticleBackdrop';
import { VipConfirmationPage } from './components/VipConfirmationPage';
import {
  fetchLaunchSettingsFromFirestore,
  fetchWaitlistCountFromFirestore,
} from './firebase';
import { fetchApiJson } from './lib/apiClient';
import type { PublicSettings, VipMemberData } from './types/waitlist';

const VIP_CACHE_KEY = 'redeemhub_vip_waitlist_v1';
const KNOWN_ROUTES = ['/vip', '/admin', '/privacy', '/terms'] as const;

const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  websiteTitle: 'REDEEMHUB VIP ACCESS',
  announcementText:
    'Early VIP registration is open. Enter your email to reserve your sequential queue position.',
  tickerText:
    'We provide the download link and early access code once the app launches. Thank you.',
  launchDate: null,
  launchStatus: 'COMING SOON',
  isLaunched: false,
  earlyAccessCode: '',
  downloadUrl: '',
  waitlistEnabled: true,
  socialLinks: {
    x: 'https://x.com',
    discord: 'https://discord.com',
    instagram: 'https://instagram.com',
    telegram: 'https://t.me',
  },
  contactEmail: 'redeemhub67889@gmail.com',
  verifiedCount: 0,
};

function resolveAppBasePrefix(): string {
  const configuredBase = import.meta.env.BASE_URL || '/';
  if (configuredBase.startsWith('/') && configuredBase !== '/') {
    return configuredBase.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    for (const route of KNOWN_ROUTES) {
      if (cleanPath === route) return '';
      if (cleanPath.endsWith(route)) {
        return cleanPath.slice(0, cleanPath.length - route.length);
      }
    }

    if (window.location.hostname.endsWith('.github.io') && cleanPath !== '/') {
      const firstSegment = cleanPath.split('/').filter(Boolean)[0];
      if (firstSegment) {
        return `/${firstSegment}`;
      }
    }
  }

  return '';
}

const APP_BASE_PREFIX = resolveAppBasePrefix();

function readCachedVip(): VipMemberData | null {
  try {
    const raw = window.localStorage.getItem(VIP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VipMemberData>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.queueNumber === 'number' &&
      typeof parsed.formattedQueueNumber === 'string'
    ) {
      return parsed as VipMemberData;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedVip(vip: VipMemberData | null): void {
  try {
    if (vip) {
      window.localStorage.setItem(VIP_CACHE_KEY, JSON.stringify(vip));
    } else {
      window.localStorage.removeItem(VIP_CACHE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function normalizeRoute(pathname: string, hash = ''): string {
  if (hash && hash.startsWith('#/')) {
    const hashRoute = hash.slice(1).split('?')[0].replace(/\/+$/, '') || '/';
    if ((KNOWN_ROUTES as readonly string[]).includes(hashRoute)) {
      return hashRoute;
    }
  }

  let clean = pathname.replace(/\/+$/, '') || '/';
  if (APP_BASE_PREFIX && clean.startsWith(APP_BASE_PREFIX)) {
    clean = clean.slice(APP_BASE_PREFIX.length) || '/';
  }
  if ((KNOWN_ROUTES as readonly string[]).includes(clean)) {
    return clean;
  }
  return '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizeRoute(window.location.pathname, window.location.hash)
  );
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);

  // Tokens stay strictly in React memory; non-sensitive waitlist display state is cached in localStorage
  const [vipToken, setVipToken] = useState<string | null>(null);
  const [vipMember, setVipMember] = useState<VipMemberData | null>(() => readCachedVip());
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const loadPublicSettings = useCallback(async () => {
    try {
      const [apiRes, firestoreSettings] = await Promise.all([
        fetchApiJson<PublicSettings>('/api/public/settings'),
        fetchLaunchSettingsFromFirestore().catch(() => null),
      ]);

      const serverSettings = apiRes.available && apiRes.ok ? apiRes.data : null;
      const cloudCount = serverSettings
        ? null
        : await fetchWaitlistCountFromFirestore().catch(() => 0);

      if (serverSettings || firestoreSettings || cloudCount !== null) {
        setSettings((prev) => {
          const merged: PublicSettings = {
            ...prev,
            ...(firestoreSettings ?? {}),
            ...(serverSettings ?? {}),
            verifiedCount:
              serverSettings?.verifiedCount ??
              (cloudCount !== null ? cloudCount : prev.verifiedCount),
          };
          if (merged.websiteTitle) {
            document.title = merged.websiteTitle;
          }
          return merged;
        });
      }
    } catch {
      // Retain current settings if offline
    }
  }, []);

  useEffect(() => {
    loadPublicSettings();
  }, [loadPublicSettings]);

  useEffect(() => {
    const onLocationChange = () => {
      setCurrentPath(normalizeRoute(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  const navigate = useCallback((path: string) => {
    const target = normalizeRoute(path);
    const fullUrl = `${APP_BASE_PREFIX}${target === '/' ? '/' : target}`;
    if (window.location.pathname !== fullUrl || window.location.hash) {
      window.history.pushState({}, '', fullUrl);
    }
    setCurrentPath(target);
  }, []);

  const handleVipConfirmed = useCallback(
    (result: { token?: string; vip: VipMemberData }) => {
      if (result.token) setVipToken(result.token);
      setVipMember(result.vip);
      writeCachedVip(result.vip);
      loadPublicSettings();
    },
    [loadPublicSettings]
  );

  const handleClearVip = useCallback(() => {
    setVipToken(null);
    setVipMember(null);
    writeCachedVip(null);
    if (normalizeRoute(window.location.pathname, window.location.hash) === '/vip') {
      navigate('/');
    }
  }, [navigate]);

  const hasVipSession = Boolean(vipMember);

  return (
    <div className="relative min-h-screen flex flex-col nb-grid-bg text-[#111827]">
      <ParticleBackdrop />
      <Header currentPath={currentPath} hasVipSession={hasVipSession} onNavigate={navigate} />
      {currentPath !== '/admin' && <NewsTicker text={settings.tickerText} />}

      <div className="flex-1">
        {currentPath === '/' && (
          <LandingPage
            settings={settings}
            cachedVip={vipMember}
            onVipConfirmed={handleVipConfirmed}
            onResetCachedVip={handleClearVip}
            onRefreshSettings={loadPublicSettings}
            onNavigate={navigate}
          />
        )}

        {currentPath === '/vip' && (
          <VipConfirmationPage
            vipToken={vipToken}
            vipMember={vipMember}
            settings={settings}
            onVipLoaded={(vip, token) => handleVipConfirmed({ vip, token })}
            onSignOutVip={handleClearVip}
            onRefreshSettings={loadPublicSettings}
            onNavigate={navigate}
          />
        )}

        {currentPath === '/admin' && (
          <AdminDashboardPage
            adminToken={adminToken}
            onAdminAuthenticated={setAdminToken}
            onAdminSignOut={() => setAdminToken(null)}
            onPublicSettingsChanged={loadPublicSettings}
          />
        )}

        {(currentPath === '/privacy' || currentPath === '/terms') && (
          <LegalPage
            page={currentPath === '/privacy' ? 'privacy' : 'terms'}
            contactEmail={settings.contactEmail}
            onNavigate={navigate}
          />
        )}
      </div>

      <Footer settings={settings} hasVipSession={hasVipSession} onNavigate={navigate} />
    </div>
  );
}
