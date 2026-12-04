import React, { useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

export const PROMO_VIDEO_SRC = '/assets/aistudio/AadityaTG_Store_promo__1__8c2ec9c4.mp4';
export const BRAND_LOGO_SRC = '/assets/aistudio/AadityaTG_Store_logo_transparent_6c421597.png';

interface PromoVideoCardProps {
  className?: string;
}

export const PromoVideoCard: React.FC<PromoVideoCardProps> = ({ className = '' }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  const toggleSound = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const el = videoRef.current;
    if (el) {
      el.muted = nextMuted;
      if (!nextMuted) {
        el.volume = 1;
      }
      void el.play().catch(() => {
        // Ignore browser autoplay interruption
      });
    }
  };

  return (
    <div
      className={`relative w-full aspect-video rounded-3xl overflow-hidden bg-black border border-slate-200/90 dark:border-slate-800 shadow-[0_20px_48px_-22px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_56px_-20px_rgba(0,0,0,0.85)] ${className}`}
    >
      <video
        ref={videoRef}
        src={PROMO_VIDEO_SRC}
        autoPlay
        loop
        muted={isMuted}
        playsInline
        preload="auto"
        className="w-full h-full object-cover block"
      />

      {/* Subtle bottom scrim strictly under the sound control for guaranteed WCAG contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/20 to-transparent"
      />

      {/* Sound On / Off toggle — Sound is OFF by default */}
      <button
        type="button"
        onClick={toggleSound}
        aria-label={isMuted ? 'Turn video sound on' : 'Turn video sound off'}
        title={isMuted ? 'Sound Off — Click to unmute' : 'Sound On — Click to mute'}
        aria-pressed={!isMuted}
        className={`absolute bottom-3.5 right-3.5 z-10 min-h-[42px] px-3.5 py-2 rounded-full backdrop-blur-md border text-xs font-semibold inline-flex items-center gap-2 transition-all duration-150 active:scale-[0.95] cursor-pointer shadow-lg ${
          isMuted
            ? 'bg-black/75 hover:bg-black/90 text-white border-white/25'
            : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300/80'
        }`}
      >
        {isMuted ? (
          <>
            <VolumeX className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Sound Off</span>
          </>
        ) : (
          <>
            <Volume2 className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Sound On</span>
          </>
        )}
      </button>
    </div>
  );
};
