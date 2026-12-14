import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Cloud, Copy, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { saveVipPassToFirestore } from '../firebase';
import { fetchApiJson } from '../lib/apiClient';
import type { PublicSettings, VipMemberData } from '../types/waitlist';
import { BrandMark } from './BrandMark';
import { CountdownSection } from './CountdownSection';
import { useFirebase } from './FirebaseProvider';
import { SparkyMascot } from './SparkyMascot';

interface VipConfirmationPageProps {
  vipToken: string | null;
  vipMember: VipMemberData | null;
  settings: PublicSettings;
  onVipLoaded: (vip: VipMemberData, token?: string) => void;
  onSignOutVip: () => void;
  onRefreshSettings: () => void;
  onNavigate: (path: string) => void;
}

export const VipConfirmationPage: React.FC<VipConfirmationPageProps> = ({
  vipToken,
  vipMember,
  settings,
  onVipLoaded,
  onSignOutVip,
  onRefreshSettings,
  onNavigate,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const { firebaseUser, signInGoogle } = useFirebase();
  const [loadingMe, setLoadingMe] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!vipToken || vipMember) return;
    let active = true;
    setLoadingMe(true);
    fetchApiJson<{ vip?: VipMemberData }>('/api/vip/me', {
      headers: { Authorization: `Bearer ${vipToken}` },
    })
      .then((res) => {
        if (!active) return;
        if (res.available && res.ok && res.data?.vip) {
          onVipLoaded(res.data.vip);
        } else {
          onSignOutVip();
        }
      })
      .catch(() => {
        if (active) onSignOutVip();
      })
      .finally(() => {
        if (active) setLoadingMe(false);
      });
    return () => {
      active = false;
    };
  }, [vipToken, vipMember, onVipLoaded, onSignOutVip]);

  useEffect(() => {
    if (!vipMember && !vipToken && !loadingMe) {
      onNavigate('/');
    }
  }, [vipMember, vipToken, loadingMe, onNavigate]);

  const handleCopySummary = async () => {
    if (!vipMember) return;
    const summary = `REDEEMHUB VIP ACCESS · Position ${vipMember.formattedQueueNumber} · Email: ${vipMember.email}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const handleSyncToGoogle = async () => {
    if (!vipMember) return;
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const user = firebaseUser ?? (await signInGoogle());
      await saveVipPassToFirestore(user, vipMember);
      setCloudSynced(true);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Unable to sync VIP pass to Firebase.');
    } finally {
      setCloudSyncing(false);
    }
  };

  if (loadingMe) {
    return (
      <main className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 py-20 flex flex-col items-center justify-center text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF5701]" />
        <p className="mt-4 text-sm font-semibold text-[#111827]">
          Loading your VIP confirmation pass...
        </p>
      </main>
    );
  }

  if (!vipMember) {
    return null;
  }

  const formattedRegisteredDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(vipMember.verifiedAt || vipMember.createdAt));

  return (
    <main className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-16">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="nb-card rounded-2xl p-6 sm:p-10"
      >
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b-2 border-[#111827]/15">
          <BrandMark size="md" tone="dark" />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSyncToGoogle}
              disabled={cloudSyncing}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Cloud className={`h-3.5 w-3.5 ${cloudSynced ? 'text-[#16A34A]' : 'text-[#7C3AED]'}`} />
              <span>
                {cloudSyncing
                  ? 'Syncing...'
                  : cloudSynced
                    ? 'Synced to Google'
                    : 'Save to Google Cloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied Pass' : 'Copy Position'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOutVip}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Switch Email</span>
            </button>
          </div>
          {cloudError && (
            <div role="alert" className="w-full rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]">
              {cloudError}
            </div>
          )}
        </div>

        {/* Main Hero Confirmation Split */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-[0.2em] uppercase text-[#16A34A]">
              <ShieldCheck className="h-4 w-4" />
              <span>VIP Spot Confirmed</span>
            </div>

            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black tracking-tight text-[#111827]">
              YOU&apos;RE OFFICIALLY IN!
            </h1>

            <p className="mt-2 text-base font-bold text-[#111827]">
              Thank you. You will get notified from us on app launch.
            </p>

            {/* Animated Queue Number Reveal */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 nb-card-dark rounded-xl p-6 sm:p-7"
            >
              <p className="font-mono text-xs font-bold tracking-[0.22em] uppercase text-[#FF5701]">
                YOUR VIP POSITION
              </p>
              <div className="mt-2 font-mono tabular-nums text-5xl sm:text-7xl font-extrabold tracking-tight text-[#F6F6F1]">
                {vipMember.formattedQueueNumber}
              </div>
              <p className="mt-2 text-xs text-[#F6F6F1]/75">
                This position is reserved for your email and saved in your browser.
              </p>
            </motion.div>

            {/* Member Metadata Grid */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/65">Registered Email</div>
                <div className="mt-1 text-sm font-bold text-[#111827] break-all">
                  {vipMember.email}
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/65">VIP Member Status</div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#16A34A]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Confirmed VIP ({vipMember.status})</span>
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/65">Registration Date</div>
                <div className="mt-1 font-mono tabular-nums text-sm font-bold text-[#111827]">
                  {formattedRegisteredDate}
                </div>
              </div>
              <div className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#111827]/65">Unique Queue Number</div>
                <div className="mt-1 font-mono tabular-nums text-sm font-extrabold text-[#FF5701]">
                  {vipMember.formattedQueueNumber}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="nb-card rounded-xl p-6 flex flex-col items-center">
              <SparkyMascot variant="celebrate" className="w-full max-w-[260px]" />
              <p className="mt-3 text-center text-xs font-bold text-[#111827]/80">
                Sparky has reserved your spot for launch day.
              </p>
            </div>

            <CountdownSection
              launchDate={settings.launchDate}
              launchStatus={settings.launchStatus}
              isLaunched={settings.isLaunched}
              earlyAccessCode={settings.earlyAccessCode}
              downloadUrl={settings.downloadUrl}
              onCountdownComplete={onRefreshSettings}
              compact
            />
          </div>
        </div>
      </motion.div>
    </main>
  );
};
