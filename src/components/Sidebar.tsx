import React from 'react';
import {
  LayoutDashboard,
  Layers,
  TableProperties,
  FileBarChart2,
  History,
  Settings,
  DatabaseBackup,
  Download,
  CircleDot,
} from 'lucide-react';
import type { BlockSummary, NavSection } from '../types/progression';
import { formatBlockRange } from '../lib/calculator';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeNav: NavSection;
  onSelect: (nav: NavSection) => void;
  blocks: BlockSummary[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeNav,
  onSelect,
  blocks,
}) => {
  const handlePick = (nav: NavSection) => {
    onSelect(nav);
  };

  const isNavActive = (candidate: NavSection) => {
    if (candidate.type !== activeNav.type) return false;
    if (candidate.type === 'block' && activeNav.type === 'block') {
      return candidate.blockNumber === activeNav.blockNumber;
    }
    return true;
  };

  const TIER_ACCENTS = ['#3B82F6', '#A855F7', '#22C55E', '#EF4444', '#F59E0B', '#14B8A6'];

  const navBtnClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-gradient-to-r from-[#DC2626]/26 to-[#881337]/18 text-white border border-[#EF4444]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
        : 'text-[#94A3B8] hover:text-white hover:bg-[#191B2E] border border-transparent'
    }`;

  const renderContent = () => (
    <div className="flex flex-col h-full bg-[#090D1A] border-r border-[#4A2030]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#3B1B29]/70 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo className="w-8 h-8" />
          <span className="font-extrabold tracking-tight text-[16px] text-white whitespace-nowrap truncate">
            90 DAYS
          </span>
        </div>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <button
          onClick={() => handlePick({ type: 'dashboard' })}
          className={navBtnClass(isNavActive({ type: 'dashboard' }))}
        >
          <span className="flex items-center gap-2.5">
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            Dashboard
          </span>
        </button>

        <button
          onClick={() => handlePick({ type: 'roulette' })}
          className={navBtnClass(isNavActive({ type: 'roulette' }))}
        >
          <span className="flex items-center gap-2.5">
            <CircleDot className="w-4 h-4 shrink-0 text-[#F87171]" />
            2 Dozen Strategy
          </span>
        </button>

        <div className="my-3 border-t border-[#1E1C2D]" />

        <div className="space-y-1">
          {blocks.map((block, idx) => {
            const active = isNavActive({ type: 'block', blockNumber: block.blockNumber });
            const barColor = TIER_ACCENTS[idx % TIER_ACCENTS.length];
            return (
              <button
                key={block.blockNumber}
                onClick={() => handlePick({ type: 'block', blockNumber: block.blockNumber })}
                className={`${navBtnClass(active)} flex-col items-stretch gap-1.5 py-2.5`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Layers className="w-4 h-4 shrink-0" style={{ color: active ? '#FCA5A5' : barColor }} />
                    <span className="truncate">
                      {block.title} ({formatBlockRange(block.startSerial, block.endSerial)})
                    </span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#94A3B8] shrink-0">
                    {Math.round(block.progressPercent)}%
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-[#1C2136] overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${block.progressPercent}%`, backgroundColor: barColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="my-3 border-t border-[#1E1C2D]" />

        <button
          onClick={() => handlePick({ type: 'all-entries' })}
          className={navBtnClass(isNavActive({ type: 'all-entries' }))}
        >
          <span className="flex items-center gap-2.5">
            <TableProperties className="w-4 h-4 shrink-0" />
            All Entries
          </span>
        </button>

        <button
          onClick={() => handlePick({ type: 'reports' })}
          className={navBtnClass(isNavActive({ type: 'reports' }))}
        >
          <span className="flex items-center gap-2.5">
            <FileBarChart2 className="w-4 h-4 shrink-0" />
            Reports
          </span>
        </button>

        <button
          onClick={() => handlePick({ type: 'history' })}
          className={navBtnClass(isNavActive({ type: 'history' }))}
        >
          <span className="flex items-center gap-2.5">
            <History className="w-4 h-4 shrink-0" />
            History
          </span>
        </button>

        <div className="my-3 border-t border-[#1E1C2D]" />

        <button
          onClick={() => handlePick({ type: 'settings' })}
          className={navBtnClass(isNavActive({ type: 'settings' }))}
        >
          <span className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 shrink-0" />
            Settings
          </span>
        </button>

        <button
          onClick={() => handlePick({ type: 'backup' })}
          className={navBtnClass(isNavActive({ type: 'backup' }))}
        >
          <span className="flex items-center gap-2.5">
            <DatabaseBackup className="w-4 h-4 shrink-0" />
            Backup & Restore
          </span>
        </button>

        <a
          href="./90-days-apk.zip"
          download="90-DAYS-APK.zip"
          className={navBtnClass(false)}
        >
          <span className="flex items-center gap-2.5">
            <Download className="w-4 h-4 shrink-0" />
            APK ZIP
          </span>
        </a>
      </nav>
    </div>
  );

  return (
    <aside className="hidden lg:block relative z-10 w-64 shrink-0 h-screen sticky top-0 no-print">
      {renderContent()}
    </aside>
  );
};
