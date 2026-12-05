import React, { useId } from 'react';

interface BrandLogoProps {
  /** Use on always-dark surfaces such as the admin sidebar */
  inverted?: boolean;
  /** Compact sizing for tight containers like the admin sidebar */
  size?: 'sm' | 'md';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  inverted = false,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const goldGradId = `ats-gold-${uid}`;
  const ringGradId = `ats-ring-${uid}`;

  const iconSizeClass = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10';
  const wordmarkClass =
    size === 'sm'
      ? 'text-[15px] leading-none'
      : 'text-[15.5px] sm:text-[19px] leading-none';

  return (
    <span
      className={`inline-flex items-center gap-2 sm:gap-2.5 bg-transparent select-none whitespace-nowrap shrink-0 ${className}`}
    >
      {/* 100% Transparent Custom ATS Monogram Crest */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSizeClass} shrink-0 transition-transform duration-200 ease-out group-hover:scale-[1.06]`}
      >
        <defs>
          <linearGradient id={goldGradId} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? '#FDE68A' : '#D97706'} />
            <stop offset="48%" stopColor={inverted ? '#F59E0B' : '#B45309'} />
            <stop offset="100%" stopColor={inverted ? '#FDE047' : '#92400E'} />
          </linearGradient>
          <linearGradient id={ringGradId} x1="4" y1="24" x2="44" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCD34D" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#D97706" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* Outer architectural split gold ring (transparent center) */}
        <path
          d="M 10.2 12.6 A 19 19 0 0 1 37.8 12.6"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M 37.8 35.4 A 19 19 0 0 1 10.2 35.4"
          stroke={`url(#${ringGradId})`}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M 5.4 20.5 A 19 19 0 0 0 5.4 27.5"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        <path
          d="M 42.6 20.5 A 19 19 0 0 1 42.6 27.5"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />

        {/* Subtle inner hairline circle */}
        <circle
          cx="24"
          cy="24"
          r="15.2"
          stroke={`url(#${goldGradId})`}
          strokeWidth="0.9"
          strokeOpacity={inverted ? '0.45' : '0.35'}
        />

        {/* Top & bottom precision diamond pins */}
        <polygon points="24,3.4 25.6,5.2 24,7 22.4,5.2" fill={`url(#${goldGradId})`} />
        <polygon points="24,41 25.6,42.8 24,44.6 22.4,42.8" fill={`url(#${goldGradId})`} />

        {/* Crisp custom ATS geometric monogram */}
        <text
          x="24"
          y="28.3"
          textAnchor="middle"
          fontSize="12.5"
          fontWeight="800"
          letterSpacing="0.8"
          className={`font-display ${inverted ? 'fill-white' : 'fill-slate-950 dark:fill-white'}`}
        >
          ATS
        </text>
      </svg>

      {/* Transparent Wordmark: AadityaTg.Store */}
      <span className={`font-display font-extrabold tracking-[-0.03em] ${wordmarkClass}`}>
        <span className={inverted ? 'text-white' : 'text-slate-950 dark:text-white'}>
          AadityaTg
        </span>
        <span
          className={
            inverted
              ? 'bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent'
              : 'bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-600 dark:from-amber-200 dark:via-yellow-300 dark:to-amber-400 bg-clip-text text-transparent'
          }
        >
          .Store
        </span>
      </span>
    </span>
  );
};
