import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  tone?: 'dark' | 'light';
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  showLabel = true,
  tone = 'dark',
  className = '',
}) => {
  const boxSize =
    size === 'sm'
      ? 'h-8 w-8 rounded-md p-1'
      : size === 'lg'
        ? 'h-12 w-12 rounded-lg p-1.5'
        : 'h-9 w-9 rounded-md p-1';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  const labelColor = tone === 'light' ? 'text-[#F6F6F1]' : 'text-[#111827]';
  const borderClass =
    tone === 'light'
      ? 'border-2 border-[#F6F6F1] shadow-[3px_3px_0px_#FF5701]'
      : 'border-2 border-[#111827] shadow-[3px_3px_0px_#111827]';

  return (
    <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 ${className}`}>
      <span
        className={`relative inline-flex items-center justify-center overflow-hidden bg-white shrink-0 ${borderClass} ${boxSize}`}
      >
        <img
          src={`${import.meta.env.BASE_URL}assets/aistudio/image_4f1751c2_80dde4da.jpg`}
          alt="REDEEMHUB logo"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </span>
      {showLabel && (
        <span className={`font-display font-extrabold tracking-tight ${labelColor} ${textSize}`}>
          REDEEMHUB
        </span>
      )}
    </span>
  );
};
