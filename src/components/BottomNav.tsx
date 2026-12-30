import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  TableProperties,
  FileBarChart2,
  SlidersHorizontal,
  History,
  Settings,
  DatabaseBackup,
  Download,
  CircleDot,
} from 'lucide-react';
import type { BlockSummary, NavSection } from '../types/progression';
import { formatBlockRange } from '../lib/calculator';

interface BottomNavProps {
  activeNav: NavSection;
  onSelect: (nav: NavSection) => void;
  blocks: BlockSummary[];
}

const TIER_ACCENTS = ['#3B82F6', '#A855F7', '#22C55E', '#EF4444', '#F59E0B', '#14B8A6'];

const PanelWatermark: React.FC = () => (
  <div
    className="absolute inset-0 pointer-events-none select-none overflow-hidden"
    aria-hidden="true"
  >
    <div
      className="absolute inset-0"
      style={{
        background:
          'radial-gradient(ellipse 68% 58% at 88% 82%, rgba(185, 28, 28, 0.28), transparent 68%), radial-gradient(ellipse 52% 45% at 15% 18%, rgba(136, 19, 55, 0.16), transparent 68%)',
      }}
    />
    <svg
      viewBox="0 0 420 680"
      preserveAspectRatio="xMaxYMax slice"
      className="w-full h-full"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="panelWmCurve" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#9F1239" stopOpacity="0.06" />
          <stop offset="55%" stopColor="#DC2626" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#F87171" stopOpacity="0.34" />
        </linearGradient>
        <linearGradient id="panelWmArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#DC2626" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#881337" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="panelWmBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EF4444" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#881337" stopOpacity="0.02" />
        </linearGradient>
        <pattern id="panelWmGrid" width="52" height="52" patternUnits="userSpaceOnUse">
          <path
            d="M 52 0 L 0 0 0 52"
            stroke="#EF4444"
            strokeOpacity="0.055"
            strokeWidth="1"
          />
        </pattern>
      </defs>

      <rect width="420" height="680" fill="url(#panelWmGrid)" />

      <g stroke="#EF4444" strokeOpacity="0.12" strokeWidth="1.2">
        <circle cx="388" cy="510" r="132" />
        <circle cx="388" cy="510" r="200" strokeDasharray="6 10" />
        <circle cx="388" cy="510" r="275" strokeOpacity="0.07" />
      </g>

      <g fill="url(#panelWmBar)">
        <rect x="112" y="545" width="38" height="135" rx="5" />
        <rect x="166" y="485" width="38" height="195" rx="5" />
        <rect x="220" y="410" width="38" height="270" rx="5" />
        <rect x="274" y="330" width="38" height="350" rx="5" />
        <rect x="328" y="235" width="38" height="445" rx="5" />
        <rect x="382" y="135" width="38" height="545" rx="5" />
      </g>

      <path
        d="M -10 658 C 122 642, 240 558, 344 360 C 378 295, 405 225, 435 148 L 435 680 L -10 680 Z"
        fill="url(#panelWmArea)"
      />
      <path
        d="M -10 658 C 122 642, 240 558, 344 360 C 378 295, 405 225, 435 148"
        stroke="url(#panelWmCurve)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      <g fill="#0A0E1B" stroke="#F87171" strokeOpacity="0.26" strokeWidth="2.2">
        <circle cx="152" cy="612" r="6" />
        <circle cx="318" cy="408" r="6.5" />
      </g>

      {/* Oversized edge-cropped 90 entering majestically from the bottom-right side */}
      <text
        x="456"
        y="676"
        textAnchor="end"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontWeight="800"
        fontSize="305"
        letterSpacing="-14"
        fill="#DC2626"
        fillOpacity="0.08"
        stroke="#F87171"
        strokeOpacity="0.17"
        strokeWidth="1.5"
      >
        90
      </text>
    </svg>
  </div>
);

export const BottomNav: React.FC<BottomNavProps> = ({ activeNav, onSelect, blocks }) => {
  const [openSheet, setOpenSheet] = useState<'tiers' | 'more' | null>(null);

  useEffect(() => {
    setOpenSheet(null);
  }, [activeNav]);

  const handleNavigate = (nav: NavSection) => {
    setOpenSheet(null);
    onSelect(nav);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  const isHomeActive = activeNav.type === 'dashboard';
  const isTiersActive = activeNav.type === 'block';
  const isEntriesActive = activeNav.type === 'all-entries';
  const isReportsActive = activeNav.type === 'reports';
  const isMoreActive =
    activeNav.type === 'roulette' ||
    activeNav.type === 'history' ||
    activeNav.type === 'settings' ||
    activeNav.type === 'backup';

  const tabClass = (active: boolean) =>
    `relative flex-1 flex flex-col items-center justify-center gap-1 h-full min-w-0 px-1 transition-colors select-none whitespace-nowrap ${
      active ? 'text-white' : 'text-[#94A3B8] active:text-white'
    }`;

  return (
    <>
      {/* Full Top-Aligned Tiers Panel (flush between top header and bottom nav) */}
      {openSheet === 'tiers' && (
        <div
          className="fixed inset-x-0 top-16 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] z-40 lg:hidden no-print bg-[#0A0E1B] overflow-hidden"
          role="dialog"
          aria-label="Tiers navigation"
        >
          <PanelWatermark />
          <div className="relative z-10 h-full overflow-y-auto overscroll-contain px-4 pt-5 pb-6 space-y-3">
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#FCA5A5] px-1">
              Tiers
            </div>
            {blocks.map((block, idx) => {
              const active =
                activeNav.type === 'block' && activeNav.blockNumber === block.blockNumber;
              const barColor = TIER_ACCENTS[idx % TIER_ACCENTS.length];
              return (
                <button
                  key={block.blockNumber}
                  onClick={() => handleNavigate({ type: 'block', blockNumber: block.blockNumber })}
                  className={`w-full flex flex-col gap-2.5 px-4 py-4 rounded-xl border backdrop-blur-sm transition-colors ${
                    active
                      ? 'bg-[#DC2626]/20 border-[#EF4444]/45 text-white'
                      : 'bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Layers
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? '#FCA5A5' : barColor }}
                      />
                      <span className="text-sm font-semibold whitespace-nowrap">
                        {block.title} ({formatBlockRange(block.startSerial, block.endSerial)})
                      </span>
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap shrink-0">
                      {Math.round(block.progressPercent)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#1C2136] overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${block.progressPercent}%`, backgroundColor: barColor }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Top-Aligned More Panel (History, Settings, Backup & Restore) */}
      {openSheet === 'more' && (
        <div
          className="fixed inset-x-0 top-16 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] z-40 lg:hidden no-print bg-[#0A0E1B] overflow-hidden"
          role="dialog"
          aria-label="More navigation"
        >
          <PanelWatermark />
          <div className="relative z-10 h-full overflow-y-auto overscroll-contain px-4 pt-5 pb-6 space-y-3">
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#FCA5A5] px-1">
              More
            </div>
            <button
              onClick={() => handleNavigate({ type: 'roulette' })}
              className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl border backdrop-blur-sm text-sm font-semibold transition-colors whitespace-nowrap ${
                activeNav.type === 'roulette'
                  ? 'bg-[#DC2626]/20 border-[#EF4444]/45 text-white'
                  : 'bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]'
              }`}
            >
              <CircleDot className="w-4 h-4 shrink-0 text-[#F87171]" />
              2 Dozen Strategy
            </button>
            <button
              onClick={() => handleNavigate({ type: 'history' })}
              className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl border backdrop-blur-sm text-sm font-semibold transition-colors whitespace-nowrap ${
                activeNav.type === 'history'
                  ? 'bg-[#DC2626]/20 border-[#EF4444]/45 text-white'
                  : 'bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]'
              }`}
            >
              <History className="w-4 h-4 shrink-0 text-[#F87171]" />
              History
            </button>
            <button
              onClick={() => handleNavigate({ type: 'settings' })}
              className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl border backdrop-blur-sm text-sm font-semibold transition-colors whitespace-nowrap ${
                activeNav.type === 'settings'
                  ? 'bg-[#DC2626]/20 border-[#EF4444]/45 text-white'
                  : 'bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0 text-[#60A5FA]" />
              Settings
            </button>
            <button
              onClick={() => handleNavigate({ type: 'backup' })}
              className={`w-full flex items-center gap-3 px-4 py-4 rounded-xl border backdrop-blur-sm text-sm font-semibold transition-colors whitespace-nowrap ${
                activeNav.type === 'backup'
                  ? 'bg-[#DC2626]/20 border-[#EF4444]/45 text-white'
                  : 'bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]'
              }`}
            >
              <DatabaseBackup className="w-4 h-4 shrink-0 text-[#C084FC]" />
              Backup & Restore
            </button>
            <a
              href="./90-days-apk.zip"
              download="90-DAYS-APK.zip"
              onClick={() => setOpenSheet(null)}
              className="w-full flex items-center gap-3 px-4 py-4 rounded-xl border backdrop-blur-sm text-sm font-semibold transition-colors whitespace-nowrap bg-[#12182B]/80 border-[#3B2434]/80 text-[#E2E8F0] active:bg-[#1B2238]"
            >
              <Download className="w-4 h-4 shrink-0 text-[#34D399]" />
              APK ZIP
            </a>
          </div>
        </div>
      )}

      {/* Solid Opaque Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-50 lg:hidden no-print bg-[#090D1A] border-t border-[#4A2030] shadow-[0_-10px_30px_rgba(0,0,0,0.95)] pb-[calc(12px+env(safe-area-inset-bottom,0px))]"
      >
        <div className="h-14 flex items-stretch justify-around px-1">
          <button
            onClick={() => handleNavigate({ type: 'dashboard' })}
            className={tabClass(isHomeActive && !openSheet)}
          >
            {isHomeActive && !openSheet && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#EF4444]" />
            )}
            <LayoutDashboard
              className={`w-5 h-5 shrink-0 ${
                isHomeActive && !openSheet ? 'text-[#F87171]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
              Home
            </span>
          </button>

          <button
            onClick={() => setOpenSheet((prev) => (prev === 'tiers' ? null : 'tiers'))}
            className={tabClass(isTiersActive || openSheet === 'tiers')}
          >
            {(isTiersActive || openSheet === 'tiers') && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#EF4444]" />
            )}
            <Layers
              className={`w-5 h-5 shrink-0 ${
                isTiersActive || openSheet === 'tiers' ? 'text-[#F87171]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
              Tiers
            </span>
          </button>

          <button
            onClick={() => handleNavigate({ type: 'all-entries' })}
            className={tabClass(isEntriesActive && !openSheet)}
          >
            {isEntriesActive && !openSheet && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#EF4444]" />
            )}
            <TableProperties
              className={`w-5 h-5 shrink-0 ${
                isEntriesActive && !openSheet ? 'text-[#F87171]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
              Entries
            </span>
          </button>

          <button
            onClick={() => handleNavigate({ type: 'reports' })}
            className={tabClass(isReportsActive && !openSheet)}
          >
            {isReportsActive && !openSheet && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#EF4444]" />
            )}
            <FileBarChart2
              className={`w-5 h-5 shrink-0 ${
                isReportsActive && !openSheet ? 'text-[#F87171]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
              Reports
            </span>
          </button>

          <button
            onClick={() => setOpenSheet((prev) => (prev === 'more' ? null : 'more'))}
            className={tabClass(isMoreActive || openSheet === 'more')}
          >
            {(isMoreActive || openSheet === 'more') && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-[#EF4444]" />
            )}
            <SlidersHorizontal
              className={`w-5 h-5 shrink-0 ${
                isMoreActive || openSheet === 'more' ? 'text-[#F87171]' : 'text-[#94A3B8]'
              }`}
            />
            <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
