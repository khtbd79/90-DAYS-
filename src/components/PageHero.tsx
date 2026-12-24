import React from 'react';

export interface HeroStatItem {
  label: string;
  value: string;
  accent?: 'default' | 'crimson' | 'violet' | 'emerald' | 'blue';
  title?: string;
}

interface PageHeroProps {
  title: string;
  statsLabel?: string;
  stats: HeroStatItem[];
  actions?: React.ReactNode;
  rightContent?: React.ReactNode;
  compact?: boolean;
}

const VALUE_COLOR_MAP: Record<NonNullable<HeroStatItem['accent']>, string> = {
  default: 'text-[#0F172A]',
  crimson: 'text-[#DC2626]',
  violet: 'text-[#6D28D9]',
  emerald: 'text-[#059669]',
  blue: 'text-[#2563EB]',
};

export const PageHero: React.FC<PageHeroProps> = ({
  title,
  statsLabel = 'STATS',
  stats,
  actions,
  rightContent,
  compact = false,
}) => {
  const colGridClass =
    stats.length === 4
      ? 'grid-cols-2 lg:grid-cols-[148px_repeat(4,minmax(0,1fr))]'
      : stats.length === 3
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-[148px_repeat(3,minmax(0,1fr))]'
      : 'grid-cols-2 lg:grid-cols-[148px_repeat(4,minmax(0,1fr))]';

  return (
    <section className="rounded-xl overflow-hidden border border-[#5A1D30]/75 shadow-[0_18px_48px_-20px_rgba(0,0,0,0.85)]">
      {/* Crimson Gradient Banner with subtle architectural geometric texture */}
      <div
        className={`hero-crimson-banner relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          compact ? 'px-6 py-5' : 'px-6 py-7 sm:px-7 sm:py-8'
        }`}
      >
        <div className="hero-mesh-overlay pointer-events-none" aria-hidden="true" />
        <div className="hero-orb-accent pointer-events-none" aria-hidden="true" />

        <div className="relative z-10 flex flex-col gap-3.5 min-w-0">
          <h1
            className={`font-extrabold tracking-tight text-white whitespace-nowrap ${
              compact ? 'text-[21px] sm:text-[26px]' : 'text-3xl sm:text-[34px]'
            } leading-tight`}
          >
            {title}
          </h1>
          {actions && (
            <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
          )}
        </div>

        {rightContent && (
          <div className="relative z-10 shrink-0">{rightContent}</div>
        )}
      </div>

      {/* High-Contrast Signature White Stats Strip */}
      <div className={`bg-white text-[#0F172A] grid ${colGridClass} relative`}>
        <div className="hidden lg:flex relative items-center justify-center bg-[#0F172A] text-white overflow-hidden">
          <span className="relative z-10 text-[11px] font-bold tracking-[0.14em] pr-3">
            {statsLabel}
          </span>
          <div
            className="absolute right-[-18px] top-0 bottom-0 w-10 bg-white skew-x-[-16deg]"
            aria-hidden="true"
          />
        </div>

        {stats.map((item, idx) => {
          const isLast = idx === stats.length - 1;
          const isFirstRowMobile = stats.length === 4 && idx < 2;
          return (
            <div
              key={item.label}
              className={`px-3 sm:px-5 py-3.5 sm:py-4 text-center flex flex-col items-center justify-center min-w-0 ${
                !isLast ? 'lg:border-r lg:border-slate-200' : ''
              } ${
                idx % 2 === 0 ? 'border-r border-slate-200' : ''
              } ${
                isFirstRowMobile ? 'border-b border-slate-200 lg:border-b-0' : ''
              }`}
            >
              <div
                className={`text-lg sm:text-[22px] font-extrabold font-mono tabular-nums tracking-tight whitespace-nowrap ${
                  VALUE_COLOR_MAP[item.accent ?? 'default']
                }`}
                title={item.title ?? item.value}
              >
                {item.value}
              </div>
              <div className="mt-0.5 text-[10.5px] sm:text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                {item.label}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
