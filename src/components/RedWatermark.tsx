import React from 'react';

export const RedWatermark: React.FC = () => {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none no-print"
      aria-hidden="true"
    >
      {/* Atmospheric crimson/wine radial glows */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 58% 48% at 18% 14%, rgba(185, 28, 28, 0.28), transparent 68%), radial-gradient(ellipse 52% 48% at 88% 76%, rgba(159, 18, 57, 0.28), transparent 66%), radial-gradient(ellipse 40% 38% at 58% 42%, rgba(136, 19, 55, 0.14), transparent 70%)',
        }}
      />

      {/* Desktop wide geometric 90 DAYS red watermark */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="hidden lg:block absolute inset-0 w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="wmCurveGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#9F1239" stopOpacity="0.06" />
            <stop offset="55%" stopColor="#DC2626" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#F87171" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id="wmAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DC2626" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#881337" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wmBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#881337" stopOpacity="0.02" />
          </linearGradient>
          <pattern id="wmGrid" width="72" height="72" patternUnits="userSpaceOnUse">
            <path
              d="M 72 0 L 0 0 0 72"
              stroke="#EF4444"
              strokeOpacity="0.055"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="1440" height="900" fill="url(#wmGrid)" />

        <g stroke="#EF4444" strokeOpacity="0.12" strokeWidth="1.2">
          <circle cx="1220" cy="640" r="190" />
          <circle cx="1220" cy="640" r="290" strokeDasharray="6 10" />
          <circle cx="1220" cy="640" r="395" strokeOpacity="0.075" />
        </g>

        <g fill="url(#wmBarGrad)">
          <rect x="860" y="690" width="52" height="210" rx="6" />
          <rect x="932" y="620" width="52" height="280" rx="6" />
          <rect x="1004" y="545" width="52" height="355" rx="6" />
          <rect x="1076" y="455" width="52" height="445" rx="6" />
          <rect x="1148" y="345" width="52" height="555" rx="6" />
          <rect x="1220" y="215" width="52" height="685" rx="6" />
        </g>

        <path
          d="M 140 855 C 460 845, 760 760, 980 560 C 1150 405, 1275 245, 1385 68 L 1385 900 L 140 900 Z"
          fill="url(#wmAreaGrad)"
        />
        <path
          d="M 140 855 C 460 845, 760 760, 980 560 C 1150 405, 1275 245, 1385 68"
          stroke="url(#wmCurveGrad)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 1345 78 L 1388 64 L 1380 108"
          stroke="#F87171"
          strokeOpacity="0.28"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <g fill="#0A0E1B" stroke="#F87171" strokeOpacity="0.26" strokeWidth="2.5">
          <circle cx="520" cy="805" r="7" />
          <circle cx="980" cy="560" r="8" />
          <circle cx="1225" cy="300" r="8" />
        </g>

        <g opacity="0.09" stroke="#F87171" strokeWidth="1.5">
          <line x1="-80" y1="300" x2="360" y2="-40" />
          <line x1="-80" y1="348" x2="408" y2="-40" />
          <line x1="-80" y1="396" x2="456" y2="-40" />
        </g>

        <text
          x="1365"
          y="838"
          textAnchor="end"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="360"
          letterSpacing="-14"
          fill="#DC2626"
          fillOpacity="0.08"
          stroke="#F87171"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        >
          90
        </text>
      </svg>

      {/* Mobile portrait architectural crimson 90 watermark emerging from bottom-right edge */}
      <svg
        viewBox="0 0 420 840"
        preserveAspectRatio="xMaxYMax slice"
        className="lg:hidden absolute inset-0 w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="wmMobCurve" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#9F1239" stopOpacity="0.06" />
            <stop offset="55%" stopColor="#DC2626" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#F87171" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="wmMobArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DC2626" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#881337" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wmMobBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.17" />
            <stop offset="100%" stopColor="#881337" stopOpacity="0.02" />
          </linearGradient>
          <pattern id="wmMobGrid" width="52" height="52" patternUnits="userSpaceOnUse">
            <path
              d="M 52 0 L 0 0 0 52"
              stroke="#EF4444"
              strokeOpacity="0.055"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="420" height="840" fill="url(#wmMobGrid)" />

        <g stroke="#EF4444" strokeOpacity="0.12" strokeWidth="1.2">
          <circle cx="385" cy="650" r="135" />
          <circle cx="385" cy="650" r="205" strokeDasharray="6 10" />
          <circle cx="385" cy="650" r="285" strokeOpacity="0.075" />
        </g>

        <g fill="url(#wmMobBar)">
          <rect x="112" y="695" width="38" height="145" rx="5" />
          <rect x="166" y="635" width="38" height="205" rx="5" />
          <rect x="220" y="560" width="38" height="280" rx="5" />
          <rect x="274" y="475" width="38" height="365" rx="5" />
          <rect x="328" y="370" width="38" height="470" rx="5" />
          <rect x="382" y="255" width="38" height="585" rx="5" />
        </g>

        <path
          d="M -10 810 C 120 795, 240 705, 345 500 C 378 430, 405 350, 435 265 L 435 840 L -10 840 Z"
          fill="url(#wmMobArea)"
        />
        <path
          d="M -10 810 C 120 795, 240 705, 345 500 C 378 430, 405 350, 435 265"
          stroke="url(#wmMobCurve)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <g fill="#0A0E1B" stroke="#F87171" strokeOpacity="0.26" strokeWidth="2.2">
          <circle cx="152" cy="762" r="6" />
          <circle cx="318" cy="548" r="6.5" />
        </g>

        {/* Monumental edge-cropped 90 entering from the bottom-right side */}
        <text
          x="456"
          y="835"
          textAnchor="end"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="305"
          letterSpacing="-14"
          fill="#DC2626"
          fillOpacity="0.08"
          stroke="#F87171"
          strokeOpacity="0.16"
          strokeWidth="1.5"
        >
          90
        </text>
      </svg>
    </div>
  );
};
