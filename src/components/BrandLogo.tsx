import React, { useId } from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `logo-bg-${uid}`;
  const sheenId = `logo-sheen-${uid}`;
  const rimId = `logo-rim-${uid}`;
  const strokeMainId = `logo-main-${uid}`;
  const strokeAccentId = `logo-accent-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      className={`${className} shrink-0 drop-shadow-[0_6px_14px_rgba(220,38,38,0.48)]`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="90 DAYS Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="3" y1="2" x2="37" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="48%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#580C24" />
        </linearGradient>

        <linearGradient id={sheenId} x1="0" y1="0" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={rimId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FECACA" stopOpacity="0.82" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#FCA5A5" stopOpacity="0.45" />
        </linearGradient>

        <linearGradient id={strokeMainId} x1="8" y1="10" x2="20" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFE4E6" />
        </linearGradient>

        <linearGradient id={strokeAccentId} x1="20" y1="10" x2="33" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="65%" stopColor="#FECACA" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#FDA4AF" stopOpacity="0.72" />
        </linearGradient>
      </defs>

      {/* Rounded squircle emblem base */}
      <rect x="1.5" y="1.5" width="37" height="37" rx="10" fill={`url(#${bgId})`} />

      {/* Subtle diagonal glass sheen */}
      <path
        d="M11.5 1.5H27.5L12.5 38.5H11.5C5.977 38.5 1.5 34.023 1.5 28.5V11.5C1.5 5.977 5.977 1.5 11.5 1.5Z"
        fill={`url(#${sheenId})`}
      />

      {/* Crisp inner framing rim */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        stroke={`url(#${rimId})`}
        strokeWidth="1.2"
      />

      {/* Abstract intertwined monogram subtly evoking "90" via shared forward slant & negative space */}
      <g>
        {/* Subtle echo track connecting the orbital geometry */}
        <ellipse
          cx="26.3"
          cy="20.1"
          rx="5.2"
          ry="8.1"
          transform="rotate(14 26.3 20.1)"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="2.8"
        />

        {/* Implied "9": open slanted crest flowing into a sharp velocity diagonal */}
        <path
          d="M11.4 20.5C9.2 19.6 8.3 16.9 9.5 14.5C10.7 12.1 13.7 11.1 16.1 12.1C18.2 13 19.2 15.2 18.6 17.5L14.3 27.6"
          stroke={`url(#${strokeMainId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Implied "0": dual split orbital arcs echoing the same diagonal momentum */}
        <path
          d="M21.4 18.3C22.2 14.2 25.1 11.7 28 12.2C29.9 12.6 31.3 14.2 31.6 16.5"
          stroke={`url(#${strokeAccentId})`}
          strokeWidth="3.1"
          strokeLinecap="round"
        />
        <path
          d="M31.2 21.8C30.4 25.9 27.5 28.4 24.6 27.9C22.7 27.5 21.3 25.8 21 23.5"
          stroke={`url(#${strokeMainId})`}
          strokeWidth="3.1"
          strokeLinecap="round"
        />

        {/* Delicate rising core slash tying the abstract 9 and 0 into one emblem */}
        <path
          d="M19.8 21.4L22.2 19"
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};
