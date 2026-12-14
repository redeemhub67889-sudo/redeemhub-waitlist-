import React from 'react';
import { Megaphone } from 'lucide-react';

interface NewsTickerProps {
  text: string;
}

export const NewsTicker: React.FC<NewsTickerProps> = ({ text }) => {
  const displayText =
    text.trim() ||
    'We provide the download link and early access code once the app launches. Thank you.';

  return (
    <div
      role="region"
      aria-label="Launch notice ticker"
      className="nb-ticker-wrapper relative z-30 border-b-2 border-[#111827] bg-[#111827] text-[#F6F6F1] overflow-hidden"
    >
      <div className="mx-auto max-w-6xl flex items-stretch">
        <div className="flex items-center gap-1.5 bg-[#FF5701] text-[#111827] px-3 sm:px-4 py-2 border-r-2 border-[#111827] shrink-0 z-10">
          <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-wider whitespace-nowrap">
            Notice
          </span>
        </div>

        <div className="flex-1 overflow-hidden py-2 px-3 sm:px-4 flex items-center">
          <div className="nb-ticker-track items-center text-xs sm:text-sm font-semibold tracking-wide text-[#F6F6F1]">
            <span className="inline-flex items-center gap-6 pr-10 whitespace-nowrap">
              <span>{displayText}</span>
              <span aria-hidden="true" className="text-[#FF5701] font-mono font-bold">
                ✦
              </span>
            </span>
            <span
              aria-hidden="true"
              className="nb-ticker-duplicate inline-flex items-center gap-6 pr-10 whitespace-nowrap"
            >
              <span>{displayText}</span>
              <span className="text-[#FF5701] font-mono font-bold">✦</span>
            </span>
            <span
              aria-hidden="true"
              className="nb-ticker-duplicate inline-flex items-center gap-6 pr-10 whitespace-nowrap"
            >
              <span>{displayText}</span>
              <span className="text-[#FF5701] font-mono font-bold">✦</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
