import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  currentPath: string;
  hasVipSession: boolean;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPath, hasVipSession, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string, hash?: string) => {
    e.preventDefault();
    setMobileOpen(false);
    if (currentPath !== path) {
      onNavigate(path);
      if (hash) {
        window.setTimeout(() => {
          document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
      return;
    }
    if (hash) {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isLanding = currentPath === '/';

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#111827] bg-[#F6F6F1]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 h-16">
        {/* Zone 1: Brand wordmark + logo */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] rounded-md"
        >
          <BrandMark size="md" tone="dark" />
        </a>

        {/* Zone 2: Minimal single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#111827]"
        >
          <a
            href="/#countdown"
            onClick={(e) => handleLinkClick(e, '/', 'countdown')}
            className="hover:text-[#FF5701] hover:underline decoration-2 underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] rounded"
          >
            Launch
          </a>
          <a
            href="/#benefits"
            onClick={(e) => handleLinkClick(e, '/', 'benefits')}
            className="hover:text-[#FF5701] hover:underline decoration-2 underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] rounded"
          >
            Benefits
          </a>
          <a
            href="/#how-it-works"
            onClick={(e) => handleLinkClick(e, '/', 'how-it-works')}
            className="hover:text-[#FF5701] hover:underline decoration-2 underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] rounded"
          >
            How It Works
          </a>
          {hasVipSession && (
            <a
              href="/vip"
              onClick={(e) => handleLinkClick(e, '/vip')}
              className="hover:text-[#FF5701] hover:underline decoration-2 underline-offset-4 transition-colors whitespace-nowrap shrink-0 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] rounded"
            >
              VIP Pass
            </a>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              if (isLanding && hasVipSession) {
                onNavigate('/vip');
              } else if (isLanding) {
                document.getElementById('waitlist-email')?.focus();
                document.getElementById('hero-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              } else {
                onNavigate('/');
              }
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-md nb-btn-primary px-4 py-2 text-xs font-bold uppercase tracking-wide whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] cursor-pointer"
          >
            {isLanding ? (hasVipSession ? 'My VIP Pass' : 'Join VIP Access') : 'Back to Waitlist'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-md border-2 border-[#111827] bg-white text-[#111827] shadow-[3px_3px_0px_#111827] hover:bg-[#F6F6F1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5701] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t-2 border-[#111827] bg-white px-4 py-4">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            <a
              href="/#countdown"
              onClick={(e) => handleLinkClick(e, '/', 'countdown')}
              className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-bold text-[#111827] hover:bg-[#F6F6F1]"
            >
              Launch Countdown
            </a>
            <a
              href="/#benefits"
              onClick={(e) => handleLinkClick(e, '/', 'benefits')}
              className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-bold text-[#111827] hover:bg-[#F6F6F1]"
            >
              VIP Benefits
            </a>
            <a
              href="/#how-it-works"
              onClick={(e) => handleLinkClick(e, '/', 'how-it-works')}
              className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-bold text-[#111827] hover:bg-[#F6F6F1]"
            >
              How It Works
            </a>
            {hasVipSession && (
              <a
                href="/vip"
                onClick={(e) => handleLinkClick(e, '/vip')}
                className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-bold text-[#111827] hover:bg-[#F6F6F1]"
              >
                VIP Pass
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                if (hasVipSession) {
                  onNavigate('/vip');
                } else {
                  onNavigate('/');
                  window.setTimeout(() => document.getElementById('waitlist-email')?.focus(), 100);
                }
              }}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-md nb-btn-primary px-4 text-sm font-bold uppercase tracking-wide cursor-pointer"
            >
              {hasVipSession ? 'My VIP Pass' : 'Join VIP Access'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
};
