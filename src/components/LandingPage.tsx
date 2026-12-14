import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, CheckCircle2, Copy, Download, KeyRound, Loader2 } from 'lucide-react';
import { joinWaitlistViaFirestore } from '../firebase';
import { fetchApiJson } from '../lib/apiClient';
import type { PublicSettings, VipMemberData } from '../types/waitlist';
import { CountdownSection } from './CountdownSection';
import { SparkyMascot } from './SparkyMascot';

interface LandingPageProps {
  settings: PublicSettings;
  cachedVip: VipMemberData | null;
  onVipConfirmed: (result: { token?: string; vip: VipMemberData }) => void;
  onResetCachedVip: () => void;
  onRefreshSettings: () => void;
  onNavigate: (path: string) => void;
}

const BENEFITS = [
  {
    number: '01',
    title: 'VIP Early Access',
    description:
      'Be among the first to enter REDEEMHUB before public doors open and explore curated gift-card listings ahead of the crowd.',
  },
  {
    number: '02',
    title: 'Exclusive Launch Offers',
    description:
      'Get priority access to special launch promotions, featured brand drops, and limited-window member pricing.',
  },
  {
    number: '03',
    title: 'First Member Privileges',
    description:
      'Receive permanent recognition as an early REDEEMHUB community member tied directly to your VIP queue number.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Enter your email.',
    description:
      'Submit your email address on the waitlist form to reserve your priority spot.',
  },
  {
    step: '02',
    title: 'Instant confirmation.',
    description:
      'Your waitlist spot is saved immediately with no extra verification steps required.',
  },
  {
    step: '03',
    title: 'Get notified at launch.',
    description:
      'Receive your VIP queue position and get notified as soon as REDEEMHUB opens.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  settings,
  cachedVip,
  onVipConfirmed,
  onResetCachedVip,
  onRefreshSettings,
  onNavigate,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const formStartedAtRef = useRef<number>(Date.now());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (honeypot.trim().length > 0) {
      setError('Invalid submission detected.');
      return;
    }
    if (Date.now() - formStartedAtRef.current < 300) {
      setError('Please wait a moment before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const apiResult = await fetchApiJson<{
        token?: string;
        vip?: VipMemberData;
        error?: string;
      }>('/api/waitlist/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleaned,
          companyWebsite: honeypot,
          formStartedAt: formStartedAtRef.current,
        }),
      });

      if (apiResult.available) {
        if (!apiResult.ok || !apiResult.data?.vip) {
          setError(apiResult.data?.error || 'Unable to process your waitlist request.');
          return;
        }
        onVipConfirmed({
          token: apiResult.data.token,
          vip: apiResult.data.vip,
        });
        setEmail('');
        return;
      }

      // Static hosting fallback (GitHub Pages / Netlify / Vercel without Express)
      const cloudResult = await joinWaitlistViaFirestore(cleaned);
      onVipConfirmed({
        vip: cloudResult.vip,
      });
      setEmail('');
    } catch (err) {
      setError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'Connection error while joining the waitlist. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyEarlyAccess = async () => {
    if (!settings.earlyAccessCode) return;
    try {
      await navigator.clipboard.writeText(settings.earlyAccessCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const hasDownloadLink = Boolean(settings.downloadUrl && /^https?:\/\//i.test(settings.downloadUrl));

  const countdownNode = (
    <CountdownSection
      launchDate={settings.launchDate}
      launchStatus={settings.launchStatus}
      isLaunched={settings.isLaunched}
      earlyAccessCode={settings.earlyAccessCode}
      downloadUrl={settings.downloadUrl}
      onCountdownComplete={onRefreshSettings}
    />
  );

  return (
    <main className="relative z-10">
      {/* When user has joined the waitlist, show COMING SOON / Countdown / Download at the very top */}
      {cachedVip && countdownNode}

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-18">
        {settings.announcementText && (
          <div className="mb-8 nb-card-sm rounded-lg px-4 py-3 text-xs sm:text-sm font-medium text-[#111827] flex flex-wrap items-center justify-between gap-2">
            <span>{settings.announcementText}</span>
            <span className="font-mono tabular-nums text-xs font-bold text-[#111827]">
              {settings.verifiedCount > 0
                ? `${settings.verifiedCount.toLocaleString()} VIP Members`
                : 'Early VIP Wave Open'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7"
          >
            <p className="font-mono text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-[#111827]">
              REDEEMHUB VIP ACCESS
            </p>

            <h1 className="mt-3 font-display text-[clamp(2.35rem,4.5vw,3.85rem)] font-black leading-[1.06] tracking-tight text-[#111827] [text-wrap:balance]">
              THE NEXT LEVEL OF{' '}
              <span className="inline-block bg-[#FF5701] px-2.5 py-0.5 border-2 border-[#111827] shadow-[4px_4px_0px_#111827]">
                REWARDS
              </span>{' '}
              IS COMING.
            </h1>

            <p className="mt-5 font-display text-lg sm:text-2xl font-bold italic text-[#111827]">
              &ldquo;Don&apos;t Just Wait. Get Rewarded for Waiting.&rdquo;
            </p>

            <p className="mt-3 max-w-xl text-base text-[#111827]/80 leading-relaxed">
              Be among the first to experience REDEEMHUB. Join our exclusive VIP waitlist and get early access to amazing gift-card deals.
            </p>

            {cachedVip ? (
              <div
                id="hero-form"
                role="status"
                className="mt-8 max-w-xl nb-card rounded-xl p-6 sm:p-7"
              >
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Waitlist Confirmed</span>
                </div>

                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#111827]">
                  Thank you. You will get notified from us on app launch.
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium text-[#111827]/80">
                  <span>
                    Email: <strong className="text-[#111827] break-all">{cachedVip.email}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    VIP Position:{' '}
                    <strong className="font-mono tabular-nums font-extrabold text-[#FF5701]">
                      {cachedVip.formattedQueueNumber}
                    </strong>
                  </span>
                </div>

                {settings.isLaunched && (settings.earlyAccessCode || hasDownloadLink) && (
                  <div className="mt-5 rounded-xl border-2 border-[#111827] bg-[#F6F6F1] p-4 space-y-3">
                    {settings.earlyAccessCode && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#FF5701]">
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Early Access Code</span>
                          </div>
                          <div className="mt-0.5 font-mono text-lg font-black tracking-wider text-[#111827]">
                            {settings.earlyAccessCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyEarlyAccess}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg nb-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          {copiedCode ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                        </button>
                      </div>
                    )}

                    {hasDownloadLink && (
                      <a
                        href={settings.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-2 border-[#111827] bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white shadow-[3px_3px_0px_#111827] hover:bg-[#15803D] transition-colors"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download REDEEMHUB App</span>
                      </a>
                    )}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/vip')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg nb-btn-primary px-5 py-2.5 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
                  >
                    <span>View VIP Pass</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onResetCachedVip}
                    className="inline-flex min-h-[44px] items-center rounded-lg nb-btn-secondary px-4 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Register Another Email
                  </button>
                </div>
              </div>
            ) : (
              <form
                id="hero-form"
                onSubmit={handleSubmit}
                noValidate
                className="mt-8 max-w-xl"
              >
                {/* Honeypot anti-spam trap */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="company-website">Company Website</label>
                  <input
                    id="company-website"
                    name="companyWebsite"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {!settings.waitlistEnabled && (
                  <div className="mb-4 rounded-lg border-2 border-[#111827] bg-[#FEF3C7] px-4 py-3 text-sm font-semibold text-[#111827]">
                    VIP waitlist registrations are currently paused.
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label htmlFor="waitlist-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="waitlist-email"
                      type="email"
                      required
                      disabled={!settings.waitlistEnabled || submitting}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                      placeholder="Enter your email address"
                      className="h-12 sm:h-13 w-full rounded-lg nb-input px-4 text-sm sm:text-base font-medium placeholder:text-[#111827]/45 disabled:opacity-60"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!settings.waitlistEnabled || submitting}
                    className="inline-flex h-12 sm:h-13 items-center justify-center gap-2 rounded-lg nb-btn-primary px-6 text-sm font-extrabold uppercase tracking-wide disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Joining...</span>
                      </>
                    ) : (
                      <>
                        <span>JOIN THE WAITLIST</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-3 rounded-lg border-2 border-[#111827] bg-[#FEE2E2] px-4 py-3 text-xs sm:text-sm font-semibold text-[#991B1B] shadow-[3px_3px_0px_#111827]"
                  >
                    {error}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#111827]/75">
                  <span>Instant priority queue reservation</span>
                </div>
              </form>
            )}
          </motion.div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="relative w-full max-w-[380px] nb-card rounded-2xl p-6 sm:p-8 flex flex-col items-center">
              <SparkyMascot variant="hero" className="w-full" />
              <div className="mt-4 w-full border-t-2 border-[#111827]/15 pt-4 text-center">
                <p className="font-display text-base font-bold text-[#111827]">
                  Meet Sparky
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#111827]/70">
                  Your REDEEMHUB VIP concierge &amp; launch guardian
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Countdown Section (shown below hero before waitlist sign-up) */}
      {!cachedVip && countdownNode}

      {/* Benefits Section */}
      <section id="benefits" className="py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold tracking-[0.2em] uppercase text-[#FF5701]">
              Member Privileges
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111827] [text-wrap:balance]">
              Built for Early REDEEMHUB Members
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {BENEFITS.map((benefit) => (
              <article
                key={benefit.number}
                className="nb-card rounded-xl p-6 sm:p-7 transition-transform duration-150 hover:-translate-y-1"
              >
                <span className="font-mono tabular-nums text-sm font-extrabold text-[#FF5701]">
                  {benefit.number}
                </span>
                <h3 className="mt-3 font-display text-xl font-extrabold text-[#111827]">
                  {benefit.title}
                </h3>
                <p className="mt-2.5 text-sm text-[#111827]/80 leading-relaxed">
                  {benefit.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="nb-card rounded-2xl p-6 sm:p-10">
            <div className="max-w-xl">
              <p className="font-mono text-xs font-bold tracking-[0.2em] uppercase text-[#7C3AED]">
                How It Works
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]">
                Three Steps to Your VIP Position
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {STEPS.map((item) => (
                <div
                  key={item.step}
                  className="border-t-2 border-[#111827] pt-5"
                >
                  <div className="font-mono tabular-nums text-sm font-extrabold text-[#FF5701]">
                    Step {item.step}
                  </div>
                  <h3 className="mt-2 font-display text-lg font-extrabold text-[#111827]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#111827]/80 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
