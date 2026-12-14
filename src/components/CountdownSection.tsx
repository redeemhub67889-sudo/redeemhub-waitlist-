import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Clock, Copy, Download, KeyRound } from 'lucide-react';

interface CountdownSectionProps {
  launchDate: string | null;
  launchStatus?: string;
  isLaunched?: boolean;
  earlyAccessCode?: string;
  downloadUrl?: string;
  onCountdownComplete?: () => void;
  compact?: boolean;
}

interface TimeParts {
  state: 'coming_soon' | 'counting' | 'live';
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeTimeParts(
  launchDate: string | null,
  launchStatus?: string,
  isLaunchedFlag?: boolean
): TimeParts {
  const statusNorm = (launchStatus || '').trim().toUpperCase();
  if (
    isLaunchedFlag ||
    statusNorm === 'LAUNCH LIVE' ||
    statusNorm === 'LIVE' ||
    statusNorm === 'LAUNCHED'
  ) {
    return { state: 'live', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  if (!launchDate) {
    return { state: 'coming_soon', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const target = new Date(launchDate).getTime();
  if (Number.isNaN(target)) {
    return { state: 'coming_soon', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const diff = target - Date.now();
  if (diff <= 0) {
    return { state: 'live', days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { state: 'counting', days, hours, minutes, seconds };
}

function padTwo(val: number): string {
  return String(val).padStart(2, '0');
}

function getDisplayStatusLabel(launchStatus?: string): string {
  const clean = (launchStatus || '').trim();
  if (!clean || clean.toLowerCase() === 'upcoming') {
    return 'COMING SOON';
  }
  return clean.toUpperCase();
}

interface InteractiveComingSoonProps {
  statusText: string;
  compact?: boolean;
}

const InteractiveComingSoon: React.FC<InteractiveComingSoonProps> = ({
  statusText,
  compact = false,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const arenaRef = useRef<HTMLDivElement>(null);
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const maxOffsetX = compact ? 52 : 130;
  const maxOffsetY = compact ? 18 : 34;

  const updatePointerTarget = (clientX: number, clientY: number) => {
    if (shouldReduceMotion || isDragging || !arenaRef.current) return;
    const rect = arenaRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const normX = ((clientX - rect.left) / rect.width - 0.5) * 2;
    const normY = ((clientY - rect.top) / rect.height - 0.5) * 2;
    setPointerOffset({
      x: Math.max(-1, Math.min(1, normX)) * maxOffsetX,
      y: Math.max(-1, Math.min(1, normY)) * maxOffsetY,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updatePointerTarget(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    setPointerOffset(null);
  };

  const handleArenaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    updatePointerTarget(e.clientX, e.clientY);
  };

  const animateProps = shouldReduceMotion
    ? { x: 0, y: 0, rotate: 0 }
    : pointerOffset
      ? {
          x: pointerOffset.x,
          y: pointerOffset.y,
          rotate: (pointerOffset.x / maxOffsetX) * 5,
        }
      : {
          x: [maxOffsetX * 0.72, 0, -maxOffsetX * 0.72, 0, maxOffsetX * 0.52, -maxOffsetX * 0.52, maxOffsetX * 0.72],
          y: [0, -maxOffsetY * 0.85, 0, maxOffsetY * 0.85, -maxOffsetY * 0.55, maxOffsetY * 0.55, 0],
          rotate: [2, 0, -2, 0, 1.5, -1.5, 2],
        };

  const transitionProps = pointerOffset
    ? { type: 'spring' as const, stiffness: 220, damping: 18 }
    : {
        duration: compact ? 8 : 10,
        repeat: Infinity,
        ease: 'easeInOut' as const,
      };

  return (
    <div
      ref={arenaRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={handleArenaClick}
      className={`relative overflow-hidden rounded-xl border-2 border-[#111827] bg-[#F6F6F1] nb-grid-bg select-none flex items-center justify-center ${
        compact ? 'mt-1 h-32 px-3' : 'mt-8 h-44 sm:h-52 px-4'
      }`}
      aria-label={`${statusText} — drag or move pointer in any direction`}
    >
      {/* Continuous right-to-left background status marquee */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden opacity-15"
      >
        <div className="nb-ticker-track items-center font-display font-black uppercase tracking-widest text-[#111827] text-2xl sm:text-4xl">
          <span className="pr-10 whitespace-nowrap">{statusText} ✦ {statusText} ✦ {statusText} ✦</span>
          <span className="nb-ticker-duplicate pr-10 whitespace-nowrap">
            {statusText} ✦ {statusText} ✦ {statusText} ✦
          </span>
        </div>
      </div>

      {/* Interactive multi-directional Neo-Brutalist COMING SOON badge */}
      <motion.div
        drag={!shouldReduceMotion}
        dragConstraints={arenaRef}
        dragElastic={0.22}
        dragMomentum={true}
        onDragStart={() => setIsDragging(true)}
        onDragEnd={() => setIsDragging(false)}
        animate={isDragging ? undefined : animateProps}
        transition={transitionProps}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.04 }}
        whileDrag={{ scale: 1.07 }}
        className={`relative z-10 inline-flex items-center justify-center rounded-xl border-2 border-[#111827] bg-[#FF5701] cursor-grab active:cursor-grabbing ${
          compact
            ? 'px-5 py-2.5 shadow-[4px_4px_0px_#111827]'
            : 'px-8 sm:px-10 py-4 sm:py-5 shadow-[5px_5px_0px_#111827]'
        }`}
      >
        <span
          className={`font-display font-black tracking-tight text-[#111827] whitespace-nowrap ${
            compact ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-5xl'
          }`}
        >
          {statusText}
        </span>
      </motion.div>
    </div>
  );
};

export const CountdownSection: React.FC<CountdownSectionProps> = ({
  launchDate,
  launchStatus,
  isLaunched = false,
  earlyAccessCode = '',
  downloadUrl = '',
  onCountdownComplete,
  compact = false,
}) => {
  const [time, setTime] = useState<TimeParts>(() =>
    computeTimeParts(launchDate, launchStatus, isLaunched)
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const completedNotifiedRef = useRef(false);

  useEffect(() => {
    const next = computeTimeParts(launchDate, launchStatus, isLaunched);
    setTime(next);
    if (next.state !== 'live') {
      completedNotifiedRef.current = false;
    }

    if (!launchDate || next.state !== 'counting') return;
    const timer = window.setInterval(() => {
      const updated = computeTimeParts(launchDate, launchStatus, isLaunched);
      setTime(updated);
      if (updated.state === 'live' && !completedNotifiedRef.current) {
        completedNotifiedRef.current = true;
        onCountdownComplete?.();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [launchDate, launchStatus, isLaunched, onCountdownComplete]);

  const formattedDate =
    launchDate && !Number.isNaN(new Date(launchDate).getTime())
      ? new Intl.DateTimeFormat(undefined, {
          dateStyle: 'long',
          timeStyle: 'short',
        }).format(new Date(launchDate))
      : null;

  const statusText = getDisplayStatusLabel(launchStatus);
  const hasDownloadLink = Boolean(downloadUrl && /^https?:\/\//i.test(downloadUrl));

  const handleCopyCode = async () => {
    if (!earlyAccessCode) return;
    try {
      await navigator.clipboard.writeText(earlyAccessCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  if (compact) {
    return (
      <div className="nb-card rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b-2 border-[#111827]/12">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#111827]">
            <Clock className="h-4 w-4 text-[#FF5701] shrink-0" />
            <span>{time.state === 'live' ? 'App Launch Live' : 'Launch Countdown'}</span>
          </div>
          {formattedDate && (
            <span className="text-xs font-medium text-[#111827]/70 truncate">{formattedDate}</span>
          )}
        </div>

        {time.state === 'coming_soon' ? (
          <InteractiveComingSoon statusText={statusText} compact />
        ) : time.state === 'live' ? (
          <div className="py-2 space-y-3 text-center">
            {hasDownloadLink ? (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#111827] bg-[#16A34A] px-5 py-3 text-sm font-extrabold uppercase tracking-wide text-white shadow-[4px_4px_0px_#111827] hover:bg-[#15803D] transition-colors"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Download REDEEMHUB App</span>
              </a>
            ) : (
              <div className="inline-flex items-center justify-center rounded-xl border-2 border-[#111827] bg-[#16A34A] px-6 py-3 shadow-[4px_4px_0px_#111827]">
                <p className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  LAUNCH LIVE
                </p>
              </div>
            )}

            {earlyAccessCode && (
              <div className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] p-3 text-left">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#111827]/70">
                      <KeyRound className="h-3 w-3 text-[#FF5701]" />
                      <span>Early Access Code</span>
                    </div>
                    <div className="mt-0.5 font-mono text-base font-extrabold text-[#111827] tracking-wider">
                      {earlyAccessCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md nb-btn-secondary px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
            {[
              { label: 'Days', value: padTwo(time.days) },
              { label: 'Hours', value: padTwo(time.hours) },
              { label: 'Minutes', value: padTwo(time.minutes) },
              { label: 'Seconds', value: padTwo(time.seconds) },
            ].map((unit) => (
              <div
                key={unit.label}
                className="rounded-lg border-2 border-[#111827] bg-[#F6F6F1] px-2 py-3 text-center"
              >
                <div className="font-mono tabular-nums text-xl sm:text-2xl font-extrabold text-[#111827]">
                  {unit.value}
                </div>
                <div className="mt-0.5 text-[11px] font-bold text-[#111827]/70">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <section id="countdown" className="relative z-10 py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="nb-card rounded-2xl p-6 sm:p-10 text-center">
          <p className="text-xs font-mono font-bold tracking-[0.2em] uppercase text-[#FF5701]">
            Launch Schedule
          </p>
          <h2 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111827]">
            {time.state === 'coming_soon'
              ? 'Official Launch Status'
              : time.state === 'live'
                ? 'REDEEMHUB Is Now Live'
                : 'Countdown to Launch & Download'}
          </h2>
          {formattedDate ? (
            <p className="mt-2 text-sm font-medium text-[#111827]/75">
              Scheduled for {formattedDate}
            </p>
          ) : (
            <p className="mt-2 text-sm font-medium text-[#111827]/75">
              Lock in your VIP queue number now before the countdown begins.
            </p>
          )}

          {/* Unified Launch Slot: COMING SOON -> LIVE COUNTDOWN -> DOWNLOAD BUTTON + EARLY ACCESS CODE */}
          {time.state === 'coming_soon' ? (
            <InteractiveComingSoon statusText={statusText} />
          ) : time.state === 'live' ? (
            <div className="mt-8 flex flex-col items-center gap-5">
              {hasDownloadLink ? (
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[56px] items-center justify-center gap-3 rounded-xl border-2 border-[#111827] bg-[#16A34A] px-8 sm:px-10 py-4 text-base sm:text-xl font-extrabold uppercase tracking-wide text-white shadow-[5px_5px_0px_#111827] hover:-translate-y-0.5 hover:bg-[#15803D] transition-all"
                >
                  <Download className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                  <span>DOWNLOAD REDEEMHUB NOW</span>
                </a>
              ) : (
                <div className="inline-flex items-center justify-center rounded-xl border-2 border-[#111827] bg-[#16A34A] px-10 py-6 shadow-[5px_5px_0px_#111827]">
                  <span className="font-display text-3xl sm:text-5xl font-black tracking-tight text-white">
                    LAUNCH LIVE
                  </span>
                </div>
              )}

              {earlyAccessCode && (
                <div className="w-full max-w-md rounded-xl border-2 border-[#111827] bg-[#F6F6F1] p-4 sm:p-5 shadow-[4px_4px_0px_#111827]">
                  <div className="flex items-center justify-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-[#FF5701]">
                    <KeyRound className="h-4 w-4" />
                    <span>Official Early Access Code</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                    <code className="rounded-lg border-2 border-[#111827] bg-white px-4 py-2 font-mono text-xl sm:text-2xl font-black tracking-widest text-[#111827]">
                      {earlyAccessCode}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg nb-btn-primary px-4 py-2 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
                    >
                      {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 max-w-3xl mx-auto">
                {[
                  { label: 'Days', value: padTwo(time.days) },
                  { label: 'Hours', value: padTwo(time.hours) },
                  { label: 'Minutes', value: padTwo(time.minutes) },
                  { label: 'Seconds', value: padTwo(time.seconds) },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border-2 border-[#111827] bg-[#111827] px-4 py-6 shadow-[4px_4px_0px_#FF5701] transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <div className="font-mono tabular-nums text-4xl sm:text-5xl font-extrabold tracking-tight text-[#F6F6F1]">
                      {unit.value}
                    </div>
                    <div className="mt-2 text-xs font-bold tracking-wider uppercase text-[#FF5701]">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
              {hasDownloadLink && (
                <p className="mt-5 text-xs font-semibold text-[#111827]/75">
                  The app download button &amp; early access code will unlock here automatically when the countdown ends.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
