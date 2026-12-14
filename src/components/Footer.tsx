import React from 'react';
import { BrandMark } from './BrandMark';
import type { PublicSettings } from '../types/waitlist';

interface FooterProps {
  settings: PublicSettings;
  hasVipSession: boolean;
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, hasVipSession, onNavigate }) => {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const socialItems = [
    { label: 'X / Twitter', url: settings.socialLinks.x },
    { label: 'Discord', url: settings.socialLinks.discord },
    { label: 'Instagram', url: settings.socialLinks.instagram },
    { label: 'Telegram', url: settings.socialLinks.telegram },
  ].filter((item) => item.url && /^https?:\/\//i.test(item.url));

  return (
    <footer className="relative z-10 border-t-2 border-[#111827] bg-[#111827] text-[#F6F6F1]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div>
            <BrandMark size="md" tone="light" />
            <p className="mt-3 max-w-xs text-sm text-[#F6F6F1]/75 leading-relaxed">
              Don&apos;t Just Wait. Get Rewarded for Waiting. Exclusive early access to the REDEEMHUB gift-card marketplace.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF5701] mb-3">
                Legal &amp; Access
              </h3>
              <ul className="space-y-2.5 text-[#F6F6F1]/85">
                {hasVipSession && (
                  <li>
                    <a
                      href="/vip"
                      onClick={(e) => handleNav(e, '/vip')}
                      className="hover:text-[#FF5701] hover:underline underline-offset-4 transition-colors"
                    >
                      VIP Pass
                    </a>
                  </li>
                )}
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleNav(e, '/privacy')}
                    className="hover:text-[#FF5701] hover:underline underline-offset-4 transition-colors"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => handleNav(e, '/terms')}
                    className="hover:text-[#FF5701] hover:underline underline-offset-4 transition-colors"
                  >
                    Terms &amp; Conditions
                  </a>
                </li>
                <li>
                  <a
                    href="/admin"
                    onClick={(e) => handleNav(e, '/admin')}
                    className="hover:text-[#FF5701] hover:underline underline-offset-4 transition-colors"
                  >
                    Admin Console
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF5701] mb-3">
                Community
              </h3>
              {socialItems.length > 0 ? (
                <ul className="space-y-2.5 text-[#F6F6F1]/85">
                  {socialItems.map((social) => (
                    <li key={social.label}>
                      <a
                        href={social.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-[#FF5701] hover:underline underline-offset-4 transition-colors"
                      >
                        {social.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#F6F6F1]/55">Social channels updating soon.</p>
              )}
            </div>
          </div>

          <div className="md:text-right">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#FF5701] mb-2">
              Contact
            </h3>
            <a
              href={`mailto:${settings.contactEmail}`}
              className="text-sm font-semibold text-[#F6F6F1] hover:text-[#FF5701] underline underline-offset-4 transition-colors break-all"
            >
              {settings.contactEmail}
            </a>
            <p className="mt-4 text-xs text-[#F6F6F1]/60">
              &copy; {new Date().getFullYear()} REDEEMHUB. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
