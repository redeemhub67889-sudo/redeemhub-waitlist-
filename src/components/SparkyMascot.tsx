import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Zap } from 'lucide-react';

interface SparkyMascotProps {
  variant?: 'hero' | 'celebrate';
  className?: string;
}

const SPARKY_ASSET_PATH = `${import.meta.env.BASE_URL}assets/aistudio/sparky_mascot_ce3c8765.jpg`;

export const SparkyMascot: React.FC<SparkyMascotProps> = ({
  variant = 'hero',
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [imageFailed, setImageFailed] = useState(false);
  const isCelebrate = variant === 'celebrate';

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`}>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94, y: 10 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : {
                opacity: 1,
                scale: 1,
                y: isCelebrate ? [0, -6, 0] : [0, -4, 0],
              }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.2 }
            : {
                opacity: { duration: 0.35 },
                scale: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
                y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        className="relative z-10 w-full max-w-[320px] aspect-square rounded-xl border-2 border-[#111827] bg-[#0066FF] shadow-[5px_5px_0px_#111827] overflow-hidden"
      >
        {imageFailed ? (
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[#0066FF] text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-[#111827] bg-[#FF5701] text-[#111827] shadow-[3px_3px_0px_#111827]">
              <Zap className="h-8 w-8" />
            </div>
            <p className="font-display text-lg font-extrabold">Sparky Mascot</p>
          </div>
        ) : (
          <img
            src={SPARKY_ASSET_PATH}
            alt="Sparky, the REDEEMHUB lightning mascot giving a thumbs up"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        )}
      </motion.div>
    </div>
  );
};
