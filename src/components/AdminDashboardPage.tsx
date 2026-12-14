import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  FileText,
  KeyRound,
  Link as LinkIcon,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  RefreshCw,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import {
  fetchAdminLaunchSettingsFromFirestore,
  fetchWaitlistCountFromFirestore,
  isAdminGoogleUser,
  listWaitlistEntriesFromFirestore,
  PRIMARY_ADMIN_EMAIL,
  saveLaunchSettingsToFirestore,
} from '../firebase';
import { buildCsvContent, fetchApiJson } from '../lib/apiClient';
import type {
  AdminMetrics,
  AdminRegistrationRow,
  AdminSettings,
} from '../types/waitlist';
import { BrandMark } from './BrandMark';
import { useFirebase } from './FirebaseProvider';

interface AdminDashboardPageProps {
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onAdminSignOut: () => void;
  onPublicSettingsChanged: () => void;
}

interface AuthStatus {
  configuredViaEnv: boolean;
  hasClaimedPassword: boolean;
  needsBootstrap: boolean;
}

type AdminTab = 'registrations' | 'settings';
type BackendMode = 'checking' | 'express' | 'cloud';

function toLocalDatetimeInputValue(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const tzOffsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function buildDefaultAdminSettings(): AdminSettings {
  return {
    launchDate: null,
    launchStatus: 'COMING SOON',
    websiteTitle: 'REDEEMHUB VIP ACCESS',
    announcementText:
      'Early VIP registration is open. Enter your email to reserve your sequential queue position.',
    tickerText:
      'We provide the download link and early access code once the app launches. Thank you.',
    earlyAccessCode: '',
    downloadUrl: '',
    earlyAccessEnabled: false,
    isLaunched: false,
    waitlistEnabled: true,
    socialLinks: {
      x: 'https://x.com',
      discord: 'https://discord.com',
      instagram: 'https://instagram.com',
      telegram: 'https://t.me',
    },
    contactEmail: PRIMARY_ADMIN_EMAIL,
    updatedAt: new Date().toISOString(),
  };
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  adminToken,
  onAdminAuthenticated,
  onAdminSignOut,
  onPublicSettingsChanged,
}) => {
  const { authReady, firebaseUser, signInGoogle, signOutGoogle } = useFirebase();
  const [backendMode, setBackendMode] = useState<BackendMode>(() =>
    adminToken ? 'express' : 'checking'
  );
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [checkingCloudAdmin, setCheckingCloudAdmin] = useState(false);

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [cloudAllRegistrations, setCloudAllRegistrations] = useState<AdminRegistrationRow[]>([]);
  const [registrations, setRegistrations] = useState<AdminRegistrationRow[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');

  const [launchDateInput, setLaunchDateInput] = useState('');
  const [launchStatusInput, setLaunchStatusInput] = useState('COMING SOON');
  const [websiteTitleInput, setWebsiteTitleInput] = useState('REDEEMHUB VIP ACCESS');
  const [announcementInput, setAnnouncementInput] = useState('');
  const [tickerTextInput, setTickerTextInput] = useState(
    'We provide the download link and early access code once the app launches. Thank you.'
  );
  const [earlyAccessCodeInput, setEarlyAccessCodeInput] = useState('');
  const [downloadUrlInput, setDownloadUrlInput] = useState('');
  const [earlyAccessEnabledInput, setEarlyAccessEnabledInput] = useState(false);
  const [waitlistEnabledInput, setWaitlistEnabledInput] = useState(true);
  const [contactEmailInput, setContactEmailInput] = useState('');
  const [socialX, setSocialX] = useState('');
  const [socialDiscord, setSocialDiscord] = useState('');
  const [socialInstagram, setSocialInstagram] = useState('');
  const [socialTelegram, setSocialTelegram] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [copiedEmailsCount, setCopiedEmailsCount] = useState<number | null>(null);

  const applySettingsToForm = useCallback((loaded: AdminSettings) => {
    setSettings(loaded);
    setLaunchDateInput(toLocalDatetimeInputValue(loaded.launchDate));
    setLaunchStatusInput(
      loaded.launchStatus && loaded.launchStatus !== 'upcoming'
        ? loaded.launchStatus
        : 'COMING SOON'
    );
    setWebsiteTitleInput(loaded.websiteTitle || 'REDEEMHUB VIP ACCESS');
    setAnnouncementInput(loaded.announcementText || '');
    setTickerTextInput(
      loaded.tickerText ||
        'We provide the download link and early access code once the app launches. Thank you.'
    );
    setEarlyAccessCodeInput(loaded.earlyAccessCode || '');
    setDownloadUrlInput(loaded.downloadUrl || '');
    setEarlyAccessEnabledInput(Boolean(loaded.earlyAccessEnabled));
    setWaitlistEnabledInput(Boolean(loaded.waitlistEnabled));
    setContactEmailInput(loaded.contactEmail || '');
    setSocialX(loaded.socialLinks?.x || '');
    setSocialDiscord(loaded.socialLinks?.discord || '');
    setSocialInstagram(loaded.socialLinks?.instagram || '');
    setSocialTelegram(loaded.socialLinks?.telegram || '');
  }, []);

  useEffect(() => {
    if (adminToken) {
      setBackendMode('express');
      return;
    }

    let active = true;
    fetchApiJson<AuthStatus>('/api/admin/auth-status').then((res) => {
      if (!active) return;
      if (res.available && res.ok && res.data) {
        setBackendMode('express');
        setAuthStatus(res.data);
      } else if (!res.available) {
        setBackendMode('cloud');
      } else {
        setAuthError('Unable to check administrator configuration.');
        setBackendMode('express');
      }
    });

    return () => {
      active = false;
    };
  }, [adminToken]);

  useEffect(() => {
    if (backendMode !== 'cloud' || !authReady) return;
    if (!firebaseUser) {
      setIsCloudAdmin(false);
      return;
    }

    let active = true;
    setCheckingCloudAdmin(true);
    isAdminGoogleUser(firebaseUser)
      .then((allowed) => {
        if (!active) return;
        setIsCloudAdmin(allowed);
        if (!allowed) {
          setAuthError(
            `Signed in as ${firebaseUser.email || 'unknown account'}. Only ${PRIMARY_ADMIN_EMAIL} can access this admin console.`
          );
        } else {
          setAuthError(null);
        }
      })
      .finally(() => {
        if (active) setCheckingCloudAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [backendMode, authReady, firebaseUser]);

  const loadOverview = useCallback(async () => {
    if (backendMode === 'express') {
      if (!adminToken) return;
      setLoadingData(true);
      setDataError(null);
      try {
        const res = await fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.status === 401) {
          onAdminSignOut();
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load admin overview');

        setMetrics(data.metrics);
        applySettingsToForm(data.settings);
      } catch (err) {
        setDataError(err instanceof Error ? err.message : 'Unable to load admin metrics.');
      } finally {
        setLoadingData(false);
      }
      return;
    }

    if (backendMode === 'cloud' && isCloudAdmin) {
      setLoadingData(true);
      setDataError(null);
      try {
        const [cloudSettings, metaCount, entries] = await Promise.all([
          fetchAdminLaunchSettingsFromFirestore(),
          fetchWaitlistCountFromFirestore(),
          listWaitlistEntriesFromFirestore(),
        ]);

        const effectiveSettings = cloudSettings ?? buildDefaultAdminSettings();
        applySettingsToForm(effectiveSettings);

        const maxEntryQueue = entries.reduce(
          (max, row) => (row.queue_number > max ? row.queue_number : max),
          0
        );
        const totalUsers = Math.max(metaCount, entries.length);
        setMetrics({
          totalRegisteredUsers: totalUsers,
          latestQueueNumber: Math.max(maxEntryQueue, metaCount),
        });
        setCloudAllRegistrations(entries);
      } catch (err) {
        setDataError(
          err instanceof Error ? err.message : 'Unable to load Firestore admin data.'
        );
      } finally {
        setLoadingData(false);
      }
    }
  }, [backendMode, adminToken, isCloudAdmin, onAdminSignOut, applySettingsToForm]);

  const loadRegistrations = useCallback(async () => {
    if (backendMode === 'express') {
      if (!adminToken) return;
      try {
        const params = new URLSearchParams({
          search: searchQuery.trim(),
        });
        const res = await fetch(`/api/admin/registrations?${params.toString()}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.status === 401) {
          onAdminSignOut();
          return;
        }
        const data = await res.json();
        if (res.ok) {
          setRegistrations(data.registrations || []);
        }
      } catch {
        // Non-fatal
      }
      return;
    }

    if (backendMode === 'cloud' && isCloudAdmin) {
      const needle = searchQuery.trim().toLowerCase();
      if (!needle) {
        setRegistrations(cloudAllRegistrations);
      } else {
        setRegistrations(
          cloudAllRegistrations.filter((row) => row.email.toLowerCase().includes(needle))
        );
      }
    }
  }, [backendMode, adminToken, searchQuery, onAdminSignOut, isCloudAdmin, cloudAllRegistrations]);

  useEffect(() => {
    if ((backendMode === 'express' && adminToken) || (backendMode === 'cloud' && isCloudAdmin)) {
      loadOverview();
    }
  }, [backendMode, adminToken, isCloudAdmin, loadOverview]);

  useEffect(() => {
    if ((backendMode === 'express' && adminToken) || (backendMode === 'cloud' && isCloudAdmin)) {
      const id = window.setTimeout(() => {
        loadRegistrations();
      }, 150);
      return () => window.clearTimeout(id);
    }
  }, [backendMode, adminToken, isCloudAdmin, loadRegistrations]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        setAuthLoading(false);
        return;
      }
      setPassword('');
      onAdminAuthenticated(data.token);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setAuthError('Please choose an admin password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to initialize admin credentials.');
        setAuthLoading(false);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAdminAuthenticated(data.token);
    } catch {
      setAuthError('Network error while initializing admin credentials.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCloudGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const user = await signInGoogle();
      const allowed = await isAdminGoogleUser(user);
      if (!allowed) {
        setAuthError(
          `Signed in as ${user.email || 'unknown account'}. Only ${PRIMARY_ADMIN_EMAIL} can access this admin console.`
        );
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const isExpressAuthed = backendMode === 'express' && Boolean(adminToken);
    const isCloudAuthed = backendMode === 'cloud' && isCloudAdmin;
    if (!isExpressAuthed && !isCloudAuthed) return;

    setSaveFeedback(null);

    const cleanedDownloadUrl = downloadUrlInput.trim();
    const statusNorm = launchStatusInput.trim().toUpperCase();
    const countdownOrLiveRequested =
      Boolean(launchDateInput.trim()) ||
      earlyAccessEnabledInput ||
      statusNorm === 'LAUNCH LIVE' ||
      statusNorm === 'LIVE' ||
      statusNorm === 'LAUNCHED';

    if (countdownOrLiveRequested && !/^https?:\/\/\S+$/i.test(cleanedDownloadUrl)) {
      setSaveFeedback({
        type: 'error',
        text: 'Please provide a valid http:// or https:// App Download Link when activating the launch countdown or live launch.',
      });
      return;
    }

    if (cleanedDownloadUrl && !/^https?:\/\/\S+$/i.test(cleanedDownloadUrl)) {
      setSaveFeedback({
        type: 'error',
        text: 'App Download Link must begin with https:// or http://.',
      });
      return;
    }

    setSavingSettings(true);

    try {
      const isoLaunchDate = launchDateInput ? new Date(launchDateInput).toISOString() : null;
      const dateArrived = isoLaunchDate
        ? !Number.isNaN(new Date(isoLaunchDate).getTime()) &&
          new Date(isoLaunchDate).getTime() <= Date.now()
        : false;
      const computedLaunched =
        earlyAccessEnabledInput ||
        statusNorm === 'LAUNCH LIVE' ||
        statusNorm === 'LIVE' ||
        statusNorm === 'LAUNCHED' ||
        dateArrived;

      if (backendMode === 'cloud') {
        await saveLaunchSettingsToFirestore({
          websiteTitle: websiteTitleInput,
          announcementText: announcementInput,
          tickerText: tickerTextInput,
          earlyAccessCode: earlyAccessCodeInput,
          downloadUrl: cleanedDownloadUrl,
          earlyAccessEnabled: earlyAccessEnabledInput,
          isLaunched: computedLaunched,
          launchDate: isoLaunchDate,
          launchStatus: launchStatusInput,
          waitlistEnabled: waitlistEnabledInput,
          contactEmail: contactEmailInput,
          socialLinks: {
            x: socialX,
            discord: socialDiscord,
            instagram: socialInstagram,
            telegram: socialTelegram,
          },
        });

        setSettings({
          launchDate: isoLaunchDate,
          launchStatus: launchStatusInput.trim() || 'COMING SOON',
          websiteTitle: websiteTitleInput.trim() || 'REDEEMHUB VIP ACCESS',
          announcementText: announcementInput.trim(),
          tickerText:
            tickerTextInput.trim() ||
            'We provide the download link and early access code once the app launches. Thank you.',
          earlyAccessCode: earlyAccessCodeInput.trim(),
          downloadUrl: cleanedDownloadUrl,
          earlyAccessEnabled: earlyAccessEnabledInput,
          isLaunched: computedLaunched,
          waitlistEnabled: waitlistEnabledInput,
          socialLinks: {
            x: socialX.trim(),
            discord: socialDiscord.trim(),
            instagram: socialInstagram.trim(),
            telegram: socialTelegram.trim(),
          },
          contactEmail: contactEmailInput.trim() || PRIMARY_ADMIN_EMAIL,
          updatedAt: new Date().toISOString(),
        });

        onPublicSettingsChanged();
        setSaveFeedback({
          type: 'success',
          text: 'Launch and site settings published live to Cloud Firestore.',
        });
        return;
      }

      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          launchDate: isoLaunchDate,
          launchStatus: launchStatusInput,
          websiteTitle: websiteTitleInput,
          announcementText: announcementInput,
          tickerText: tickerTextInput,
          earlyAccessCode: earlyAccessCodeInput,
          downloadUrl: cleanedDownloadUrl,
          earlyAccessEnabled: earlyAccessEnabledInput,
          waitlistEnabled: waitlistEnabledInput,
          contactEmail: contactEmailInput,
          socialLinks: {
            x: socialX,
            discord: socialDiscord,
            instagram: socialInstagram,
            telegram: socialTelegram,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveFeedback({ type: 'error', text: data.error || 'Failed to save settings.' });
        return;
      }
      setSettings(data.settings);

      let firestoreNote = '';
      if (firebaseUser?.emailVerified) {
        try {
          await saveLaunchSettingsToFirestore({
            websiteTitle: websiteTitleInput,
            announcementText: announcementInput,
            tickerText: tickerTextInput,
            earlyAccessCode: earlyAccessCodeInput,
            downloadUrl: cleanedDownloadUrl,
            earlyAccessEnabled: earlyAccessEnabledInput,
            isLaunched: Boolean(data.settings?.isLaunched),
            launchDate: isoLaunchDate,
            launchStatus: launchStatusInput,
            waitlistEnabled: waitlistEnabledInput,
            contactEmail: contactEmailInput,
            socialLinks: {
              x: socialX,
              discord: socialDiscord,
              instagram: socialInstagram,
              telegram: socialTelegram,
            },
          });
          firestoreNote = ' Synced to Cloud Firestore.';
        } catch {
          firestoreNote = ' Local settings saved; Firestore sync requires the admin Google account.';
        }
      }

      onPublicSettingsChanged();
      setSaveFeedback({ type: 'success', text: `Launch and site settings saved.${firestoreNote}` });
    } catch {
      setSaveFeedback({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      if (backendMode === 'cloud') {
        const csv = buildCsvContent(
          ['Queue Number', 'Email', 'Member Status', 'Registered At'],
          cloudAllRegistrations.map((u) => [
            u.formatted_queue_number,
            u.email,
            u.status,
            u.created_at,
          ])
        );
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'redeemhub-vip-waitlist-emails.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return;
      }

      if (!adminToken) return;
      const res = await fetch('/api/admin/export-csv', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'redeemhub-vip-waitlist-emails.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDataError('Failed to export waitlist CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleCopyWaitlistEmails = async () => {
    const emails = Array.from(new Set(registrations.map((r) => r.email).filter(Boolean)));
    if (emails.length === 0) return;
    try {
      await navigator.clipboard.writeText(emails.join('\n'));
      setCopiedEmailsCount(emails.length);
      window.setTimeout(() => setCopiedEmailsCount(null), 2500);
    } catch {
      setDataError('Unable to copy emails to clipboard.');
    }
  };

  const handleDownloadEmailsTxt = () => {
    const emails = Array.from(new Set(registrations.map((r) => r.email).filter(Boolean)));
    if (emails.length === 0) return;
    const blob = new Blob([emails.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'redeemhub-waitlist-emails.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSignOut = async () => {
    if (backendMode === 'cloud') {
      await signOutGoogle();
      setIsCloudAdmin(false);
      return;
    }
    onAdminSignOut();
  };

  if (backendMode === 'checking' || (backendMode === 'cloud' && (!authReady || checkingCloudAdmin))) {
    return (
      <main className="relative z-10 mx-auto max-w-md px-4 sm:px-6 py-20 flex flex-col items-center text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF5701]" />
        <p className="mt-4 text-sm font-semibold text-[#111827]">
          Initializing REDEEMHUB Admin Console...
        </p>
      </main>
    );
  }

  const isAuthenticated =
    (backendMode === 'express' && Boolean(adminToken)) ||
    (backendMode === 'cloud' && isCloudAdmin);

  if (!isAuthenticated) {
    if (backendMode === 'cloud') {
      return (
        <main className="relative z-10 mx-auto max-w-md px-4 sm:px-6 py-14 sm:py-20">
          <div className="nb-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-6 pb-4 border-b-2 border-[#111827]/12">
              <BrandMark size="sm" tone="dark" />
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-[#FF5701]">
                <Cloud className="h-3.5 w-3.5" />
                <span>Cloud Admin</span>
              </span>
            </div>

            <h1 className="font-display text-2xl font-extrabold text-[#111827]">
              Administrator Sign In
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#111827]/80 leading-relaxed">
              Sign in with the authorized REDEEMHUB Google account (
              <strong className="font-mono text-[#111827]">{PRIMARY_ADMIN_EMAIL}</strong>) to extract waitlist emails, toggle COMING SOON status, and publish launch countdown links.
            </p>

            {authError && (
              <div role="alert" className="mt-5 rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
                {authError}
              </div>
            )}

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleCloudGoogleSignIn}
                disabled={authLoading}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg nb-btn-primary px-4 py-2.5 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                <span>{firebaseUser ? 'Switch Google Account' : 'Sign In with Admin Google'}</span>
              </button>

              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => signOutGoogle()}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg nb-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <span>Sign Out ({firebaseUser.email})</span>
                </button>
              )}
            </div>
          </div>
        </main>
      );
    }

    const needsBootstrap = authStatus?.needsBootstrap;
    return (
      <main className="relative z-10 mx-auto max-w-md px-4 sm:px-6 py-14 sm:py-20">
        <div className="nb-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-6 pb-4 border-b-2 border-[#111827]/12">
            <BrandMark size="sm" tone="dark" />
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-[#FF5701]">
              <Lock className="h-3.5 w-3.5" />
              <span>Admin Access</span>
            </span>
          </div>

          {needsBootstrap ? (
            <>
              <h1 className="font-display text-2xl font-extrabold text-[#111827]">
                Claim Administrator Access
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#111827]/80 leading-relaxed">
                No <code className="font-mono font-bold bg-[#F6F6F1] px-1 border border-[#111827]">ADMIN_PASSCODE</code> environment secret is configured yet. Create your administrator password once to secure this console.
              </p>

              <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-setup-pass" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    Create Admin Password (min 8 chars)
                  </label>
                  <input
                    id="admin-setup-pass"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="admin-setup-confirm" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    Confirm Admin Password
                  </label>
                  <input
                    id="admin-setup-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
                  />
                </div>

                {authError && (
                  <div role="alert" className="rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg nb-btn-primary px-4 py-2.5 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
                >
                  {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>Initialize Admin Access</span>
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-extrabold text-[#111827]">
                Administrator Sign In
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#111827]/80">
                Sign in with your REDEEMHUB administrator passcode to manage the VIP waitlist and launch settings.
              </p>

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="admin-login-pass" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    Administrator Passcode
                  </label>
                  <input
                    id="admin-login-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin passcode"
                    className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium placeholder:text-[#111827]/45"
                  />
                </div>

                {authError && (
                  <div role="alert" className="rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg nb-btn-primary px-4 py-2.5 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
                >
                  {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  <span>Sign In to Console</span>
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-[#111827]">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF5701]">
            REDEEMHUB / VIP Admin Console {backendMode === 'cloud' ? '(Cloud Mode)' : ''}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-[#111827]">
            Waitlist Operations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              loadOverview();
              loadRegistrations();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportingCsv}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-primary px-4 py-2 text-xs font-extrabold uppercase tracking-wide disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportingCsv ? 'Exporting...' : 'Export Waitlist CSV'}</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {dataError && (
        <div role="alert" className="mt-6 rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-4 py-3 text-sm font-semibold text-[#991B1B]">
          {dataError}
        </div>
      )}

      {/* KPI Strip */}
      <section aria-label="Waitlist metrics" className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nb-card-sm rounded-xl p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/70">
            Total VIP Members
          </div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-extrabold text-[#111827]">
            {metrics ? metrics.totalRegisteredUsers.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#111827]/65">
            Confirmed waitlist registrations
          </div>
        </div>

        <div className="nb-card-sm rounded-xl p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/70">
            Latest Queue #
          </div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-extrabold text-[#FF5701]">
            {metrics ? `#${String(metrics.latestQueueNumber).padStart(4, '0')}` : '—'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#111827]/65">
            Sequential priority position
          </div>
        </div>

        <div className="nb-card-sm rounded-xl p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/70">
            Launch Status
          </div>
          <div className="mt-2 font-display text-xl font-extrabold text-[#111827]">
            {settings?.isLaunched ? 'LAUNCH LIVE' : settings?.launchStatus || 'COMING SOON'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#111827]/65">
            {settings?.isLaunched
              ? 'Early access code & download active'
              : settings?.launchDate
                ? 'Countdown scheduled'
                : 'Awaiting launch schedule'}
          </div>
        </div>

        <div className="nb-card-sm rounded-xl p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/70">
            Waitlist Sign-Ups
          </div>
          <div
            className={`mt-2 font-display text-xl font-extrabold ${
              settings?.waitlistEnabled ? 'text-[#16A34A]' : 'text-[#D97706]'
            }`}
          >
            {settings ? (settings.waitlistEnabled ? 'OPEN' : 'PAUSED') : '—'}
          </div>
          <div className="mt-1 text-xs font-medium text-[#111827]/65">
            Instant registration without OTP
          </div>
        </div>
      </section>

      {/* Segmented Console Tabs */}
      <div className="mt-8 flex flex-wrap items-center gap-1.5 rounded-xl border-2 border-[#111827] bg-white p-1.5 w-fit shadow-[4px_4px_0px_#111827]">
        <button
          type="button"
          onClick={() => setActiveTab('registrations')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'registrations'
              ? 'bg-[#FF5701] text-[#111827] border-2 border-[#111827]'
              : 'text-[#111827]/75 hover:text-[#111827]'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Registrations</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'settings'
              ? 'bg-[#FF5701] text-[#111827] border-2 border-[#111827]'
              : 'text-[#111827]/75 hover:text-[#111827]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" />
          <span>Launch &amp; Site Settings</span>
        </button>
      </div>

      {/* Tab 1: Registrations */}
      {activeTab === 'registrations' && (
        <section className="mt-6 nb-card rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b-2 border-[#111827] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F6F6F1]">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#111827]/55" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by email..."
                aria-label="Search waitlist by email"
                className="h-10 w-full rounded-lg nb-input pl-10 pr-4 text-sm font-medium placeholder:text-[#111827]/45"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyWaitlistEmails}
                disabled={registrations.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {copiedEmailsCount !== null ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedEmailsCount !== null
                    ? `Copied ${copiedEmailsCount} Emails`
                    : 'Copy Emails'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadEmailsTxt}
                disabled={registrations.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Extract Emails (.txt)</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-[#111827] text-xs font-mono font-bold uppercase text-[#111827] bg-[#F6F6F1]">
                  <th className="py-3 px-4">Queue #</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111827]/15">
                {registrations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-4 text-center text-sm font-medium text-[#111827]/65">
                      No waitlist records match your current search.
                    </td>
                  </tr>
                ) : (
                  registrations.map((row) => (
                    <tr key={row.email} className="hover:bg-[#F6F6F1] transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums font-extrabold text-[#FF5701] whitespace-nowrap">
                        {row.formatted_queue_number}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#111827] break-all">{row.email}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16A34A] capitalize">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{row.status === 'active' ? 'Confirmed' : row.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#111827]/70 text-right whitespace-nowrap">
                        {new Date(row.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Launch & Site Settings */}
      {activeTab === 'settings' && (
        <section className="mt-6 nb-card rounded-2xl p-6 sm:p-8">
          <div className="mb-6 rounded-xl border-2 border-[#111827] bg-[#F6F6F1] p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#111827]">
                <Cloud className="h-4 w-4 text-[#7C3AED]" />
                <span>Firebase Cloud Sync</span>
              </div>
              <p className="mt-1 text-xs text-[#111827]/75">
                {firebaseUser
                  ? `Connected as ${firebaseUser.email}. Saving settings updates Firestore live.`
                  : 'Connect your admin Google account (redeemhub67889@gmail.com) to publish launch settings to Cloud Firestore.'}
              </p>
            </div>
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => signOutGoogle()}
                className="rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                Disconnect Google
              </button>
            ) : (
              <button
                type="button"
                onClick={() => signInGoogle().catch(() => {})}
                className="rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                Connect Admin Google
              </button>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-6 max-w-3xl">
            <div className="rounded-xl border-2 border-[#111827] bg-[#F6F6F1] p-5 space-y-5">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#111827]">
                  Launch Status, Countdown &amp; Download Control
                </h3>
                <p className="mt-1 text-xs font-medium text-[#111827]/75">
                  The public launch slot starts as <strong>COMING SOON</strong>, becomes a live countdown when you set a launch time, and turns into the <strong>Download Button + Early Access Code</strong> as soon as the countdown ends.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="launch-status-input" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    Status Label (COMING SOON / LAUNCH LIVE)
                  </label>
                  <input
                    id="launch-status-input"
                    type="text"
                    value={launchStatusInput}
                    onChange={(e) => setLaunchStatusInput(e.target.value)}
                    placeholder="COMING SOON"
                    className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-bold uppercase"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {['COMING SOON', 'LAUNCHING SOON', 'LAUNCH LIVE'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setLaunchStatusInput(preset);
                          if (preset === 'COMING SOON') {
                            setEarlyAccessEnabledInput(false);
                          }
                        }}
                        className={`rounded-md border-2 border-[#111827] px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                          launchStatusInput.trim().toUpperCase() === preset
                            ? 'bg-[#FF5701] text-[#111827]'
                            : 'bg-white text-[#111827] hover:bg-[#F6F6F1]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="launch-date-input" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    Launch Date &amp; Time (Activates Countdown)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="launch-date-input"
                      type="datetime-local"
                      value={launchDateInput}
                      onChange={(e) => setLaunchDateInput(e.target.value)}
                      className="h-11 flex-1 rounded-lg nb-input px-3 text-sm font-medium"
                    />
                    {launchDateInput && (
                      <button
                        type="button"
                        onClick={() => setLaunchDateInput('')}
                        className="rounded-lg nb-btn-secondary px-3 text-xs font-bold cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="download-url-input" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    <LinkIcon className="h-3.5 w-3.5 text-[#FF5701]" />
                    <span>App Download Link (Required for Countdown)</span>
                  </label>
                  <input
                    id="download-url-input"
                    type="url"
                    value={downloadUrlInput}
                    onChange={(e) => setDownloadUrlInput(e.target.value)}
                    placeholder="https://redeemhub.app/download"
                    className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
                  />
                </div>

                <div>
                  <label htmlFor="early-access-code-input" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-[#FF5701]" />
                    <span>Early Access Code (Revealed at Launch)</span>
                  </label>
                  <input
                    id="early-access-code-input"
                    type="text"
                    value={earlyAccessCodeInput}
                    onChange={(e) => setEarlyAccessCodeInput(e.target.value)}
                    placeholder="REDEEM-VIP-2026"
                    className="h-11 w-full rounded-lg nb-input px-3.5 font-mono text-sm font-bold tracking-wider"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border-2 border-[#111827] bg-white p-4">
                <div>
                  <div className="text-sm font-bold text-[#111827]">
                    Publish Early Access Code &amp; Download Now
                  </div>
                  <div className="text-xs font-medium text-[#111827]/70">
                    Turns the launch slot into the Download button and reveals the Early Access Code immediately (otherwise unlocks automatically when the countdown ends).
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={earlyAccessEnabledInput}
                  onClick={() => setEarlyAccessEnabledInput((prev) => !prev)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-md border-2 border-[#111827] transition-colors cursor-pointer ${
                    earlyAccessEnabledInput ? 'bg-[#16A34A]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-sm bg-[#111827] transition-transform ${
                      earlyAccessEnabledInput ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="ticker-text-input" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                <Megaphone className="h-3.5 w-3.5 text-[#FF5701]" />
                <span>News Ticker Text</span>
              </label>
              <input
                id="ticker-text-input"
                type="text"
                value={tickerTextInput}
                onChange={(e) => setTickerTextInput(e.target.value)}
                className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="website-title-input" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                  Website Title
                </label>
                <input
                  id="website-title-input"
                  type="text"
                  value={websiteTitleInput}
                  onChange={(e) => setWebsiteTitleInput(e.target.value)}
                  className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
                />
              </div>

              <div>
                <label htmlFor="contact-email-input" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                  Footer Contact Email
                </label>
                <input
                  id="contact-email-input"
                  type="email"
                  value={contactEmailInput}
                  onChange={(e) => setContactEmailInput(e.target.value)}
                  className="h-11 w-full rounded-lg nb-input px-3.5 text-sm font-medium"
                />
              </div>
            </div>

            <div>
              <label htmlFor="announcement-input" className="block text-xs font-bold uppercase tracking-wide text-[#111827] mb-1.5">
                Hero Announcement Text
              </label>
              <textarea
                id="announcement-input"
                rows={2}
                value={announcementInput}
                onChange={(e) => setAnnouncementInput(e.target.value)}
                className="w-full rounded-lg nb-input p-3.5 text-sm font-medium"
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border-2 border-[#111827] bg-[#F6F6F1] p-4">
              <div>
                <div className="text-sm font-bold text-[#111827]">Enable New Waitlist Registrations</div>
                <div className="text-xs font-medium text-[#111827]/70">
                  Toggle off to pause new waitlist sign-ups.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={waitlistEnabledInput}
                onClick={() => setWaitlistEnabledInput((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-md border-2 border-[#111827] transition-colors cursor-pointer ${
                  waitlistEnabledInput ? 'bg-[#FF5701]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-sm bg-[#111827] transition-transform ${
                    waitlistEnabledInput ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#111827] mb-3">
                Social Media Links
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="social-x" className="block text-xs font-semibold text-[#111827]/75 mb-1">X / Twitter URL</label>
                  <input
                    id="social-x"
                    type="url"
                    value={socialX}
                    onChange={(e) => setSocialX(e.target.value)}
                    placeholder="https://x.com/redeemhub"
                    className="h-10 w-full rounded-lg nb-input px-3 text-sm font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="social-discord" className="block text-xs font-semibold text-[#111827]/75 mb-1">Discord URL</label>
                  <input
                    id="social-discord"
                    type="url"
                    value={socialDiscord}
                    onChange={(e) => setSocialDiscord(e.target.value)}
                    placeholder="https://discord.gg/redeemhub"
                    className="h-10 w-full rounded-lg nb-input px-3 text-sm font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="social-instagram" className="block text-xs font-semibold text-[#111827]/75 mb-1">Instagram URL</label>
                  <input
                    id="social-instagram"
                    type="url"
                    value={socialInstagram}
                    onChange={(e) => setSocialInstagram(e.target.value)}
                    placeholder="https://instagram.com/redeemhub"
                    className="h-10 w-full rounded-lg nb-input px-3 text-sm font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="social-telegram" className="block text-xs font-semibold text-[#111827]/75 mb-1">Telegram URL</label>
                  <input
                    id="social-telegram"
                    type="url"
                    value={socialTelegram}
                    onChange={(e) => setSocialTelegram(e.target.value)}
                    placeholder="https://t.me/redeemhub"
                    className="h-10 w-full rounded-lg nb-input px-3 text-sm font-medium"
                  />
                </div>
              </div>
            </div>

            {saveFeedback && (
              <div
                role="status"
                className={`rounded-lg border-2 border-[#111827] px-4 py-3 text-xs font-bold ${
                  saveFeedback.type === 'success'
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-[#FEE2E2] text-[#991B1B]'
                }`}
              >
                {saveFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg nb-btn-primary px-6 py-2.5 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50 cursor-pointer"
            >
              {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Save Settings</span>
            </button>
          </form>
        </section>
      )}
    </main>
  );
};
