import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { PageHero } from './PageHero';
import type {
  AppSettings,
  BlockSummary,
  CalculatedEntry,
  EntryStatus,
} from '../types/progression';
import {
  formatAmount,
  formatBlockRange,
  formatCompactAmount,
  formatExactDecimal,
  hasConfiguredInitialAmount,
  isValidPositiveDecimal,
  snapToRoundingUnit,
} from '../lib/calculator';

interface EntriesTableViewProps {
  mode: 'block' | 'all';
  blockNumber?: number;
  settings: AppSettings;
  entries: CalculatedEntry[];
  blocks: BlockSummary[];
  initialSelectedSerial?: number | null;
  onClearInitialSelected?: () => void;
  onUpdateStatus: (serialNumber: number, status: EntryStatus) => void;
  onUpdateManualAmount: (serialNumber: number, amount: string | null) => void;
  onUpdateNote: (serialNumber: number, note: string) => void;
  onSetStartingAmount: (amount: string) => void;
}

const STATUS_OPTIONS: EntryStatus[] = ['Pending', 'Completed', 'Skipped'];

export const EntriesTableView: React.FC<EntriesTableViewProps> = ({
  mode,
  blockNumber,
  settings,
  entries,
  blocks,
  initialSelectedSerial,
  onClearInitialSelected,
  onUpdateStatus,
  onUpdateManualAmount,
  onUpdateNote,
  onSetStartingAmount,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<'All' | EntryStatus>('All');
  const [jumpInput, setJumpInput] = useState('');
  const [selectedSerial, setSelectedSerial] = useState<number | null>(null);
  const [overrideInput, setOverrideInput] = useState('');
  const [overrideError, setOverrideError] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [startPromptInput, setStartPromptInput] = useState(
    hasConfiguredInitialAmount(settings) ? snapToRoundingUnit(settings.initialAmount, settings.roundingUnit) : ''
  );
  const [startPromptError, setStartPromptError] = useState('');

  const rowRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const cur = settings.currencySymbol;
  const configured = hasConfiguredInitialAmount(settings) && entries.length > 0;

  useEffect(() => {
    if (initialSelectedSerial) return;
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
      tableContainerRef.current.scrollLeft = 0;
    }
  }, [mode, blockNumber, statusFilter, initialSelectedSerial]);

  useEffect(() => {
    setStartPromptInput(
      hasConfiguredInitialAmount(settings)
        ? snapToRoundingUnit(settings.initialAmount, settings.roundingUnit)
        : ''
    );
  }, [settings.initialAmount, settings.roundingUnit]);

  const activeTireSummary =
    mode === 'block' && blockNumber
      ? blocks.find((b) => b.blockNumber === blockNumber)
      : undefined;

  const baseEntries = useMemo(() => {
    if (mode === 'block' && blockNumber) {
      return entries.filter((e) => e.blockNumber === blockNumber);
    }
    return entries;
  }, [entries, mode, blockNumber]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseEntries.filter((e) => {
      if (mode === 'all' && blockFilter > 0 && e.blockNumber !== blockFilter) {
        return false;
      }
      if (statusFilter !== 'All' && e.status !== statusFilter) {
        return false;
      }
      if (q) {
        const serialMatch = String(e.serialNumber).includes(q);
        const noteMatch = e.note.toLowerCase().includes(q);
        const dateMatch = e.scheduledDate.includes(q);
        return serialMatch || noteMatch || dateMatch;
      }
      return true;
    });
  }, [baseEntries, mode, blockFilter, statusFilter, searchQuery]);

  const selectedEntry = useMemo(
    () => (selectedSerial ? entries.find((e) => e.serialNumber === selectedSerial) ?? null : null),
    [entries, selectedSerial]
  );

  const prevEntry = selectedEntry
    ? entries.find((e) => e.serialNumber === selectedEntry.serialNumber - 1) ?? null
    : null;
  const nextEntry = selectedEntry
    ? entries.find((e) => e.serialNumber === selectedEntry.serialNumber + 1) ?? null
    : null;

  useEffect(() => {
    if (initialSelectedSerial) {
      setSelectedSerial(initialSelectedSerial);
      setSearchQuery('');
      setStatusFilter('All');
      if (mode === 'all') setBlockFilter(0);
      setTimeout(() => {
        const el = rowRefs.current.get(initialSelectedSerial);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      onClearInitialSelected?.();
    }
  }, [initialSelectedSerial, mode, onClearInitialSelected]);

  useEffect(() => {
    if (selectedEntry) {
      setOverrideInput(selectedEntry.currentAmount);
      setOverrideError('');
      setNoteInput(selectedEntry.note);
    }
  }, [selectedEntry?.serialNumber, selectedEntry?.currentAmount, selectedEntry?.note]);

  const handleSetStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPositiveDecimal(startPromptInput, false)) {
      setStartPromptError('Enter a valid amount greater than 0.');
      return;
    }
    const snapped = snapToRoundingUnit(startPromptInput, settings.roundingUnit);
    if (Number(snapped) <= 0) {
      setStartPromptError(`Enter an amount that rounds to at least ${settings.roundingUnit}.`);
      return;
    }
    setStartPromptError('');
    setStartPromptInput(snapped);
    onSetStartingAmount(snapped);
  };

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpInput.trim());
    if (!Number.isInteger(num) || num < 1 || num > entries.length) return;
    const existsInView = baseEntries.some((item) => item.serialNumber === num);
    if (!existsInView) return;

    setSearchQuery('');
    setStatusFilter('All');
    if (mode === 'all') setBlockFilter(0);
    setSelectedSerial(num);
    setTimeout(() => {
      const el = rowRefs.current.get(num);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleApplyOverride = () => {
    if (!selectedEntry) return;
    if (!isValidPositiveDecimal(overrideInput, true)) {
      setOverrideError('Enter a valid non-negative number.');
      return;
    }
    setOverrideError('');
    const snapped = snapToRoundingUnit(overrideInput, settings.roundingUnit);
    setOverrideInput(snapped);
    onUpdateManualAmount(selectedEntry.serialNumber, snapped);
  };

  const handleSaveNote = () => {
    if (!selectedEntry) return;
    onUpdateNote(selectedEntry.serialNumber, noteInput.trim());
  };

  const getRowBgClass = (status: EntryStatus, isSelected: boolean) => {
    if (isSelected) return 'bg-[#DC2626]/20';
    if (status === 'Completed') return 'bg-[#4C1D95]/30 hover:bg-[#5B21B6]/35';
    if (status === 'Skipped') return 'bg-[#261B08]/55 hover:bg-[#31230B]/75';
    return 'hover:bg-[#1A1B2E]/80';
  };

  const getStatusCellClass = (status: EntryStatus) => {
    if (status === 'Completed') return 'bg-[#5B21B6] border-l border-[#A78BFA]/45';
    if (status === 'Skipped') return 'bg-[#3B290C] border-l border-[#F59E0B]/35';
    return '';
  };

  const getStatusSelectClass = (status: EntryStatus) => {
    if (status === 'Completed') {
      return 'bg-[#6D28D9] border-[#C4B5FD]/60 text-white font-semibold';
    }
    if (status === 'Skipped') {
      return 'bg-[#2B1D08] border-[#F59E0B]/60 text-[#FCD34D] font-semibold';
    }
    return 'bg-[#0A0E1B] border-[#2A2336] text-[#CBD5E1] font-medium';
  };

  const totalEntriesCount = entries.length;
  const allStartAmount = configured ? entries[0].currentAmount : '0';
  const allEndAmount = configured ? entries[entries.length - 1].newAmount : '0';
  const allCompletedCount = useMemo(
    () => entries.filter((e) => e.status === 'Completed').length,
    [entries]
  );
  const allProgressPercent =
    totalEntriesCount > 0 ? (allCompletedCount / totalEntriesCount) * 100 : 0;

  const heroTitle =
    mode === 'block' && activeTireSummary
      ? `${activeTireSummary.title} (${formatBlockRange(
          activeTireSummary.startSerial,
          activeTireSummary.endSerial
        )})`
      : `All Entries (1-${blocks.reduce((sum, b) => sum + b.totalEntries, 0)})`;

  const heroStats =
    mode === 'block' && activeTireSummary
      ? [
          {
            label: 'Starting Amount',
            value: configured ? formatAmount(activeTireSummary.startingAmount, cur, 0) : '—',
          },
          {
            label: 'Ending Amount',
            value: configured ? formatCompactAmount(activeTireSummary.endingAmount, cur) : '—',
            accent: 'crimson' as const,
            title: configured ? formatAmount(activeTireSummary.endingAmount, cur, 0) : undefined,
          },
          {
            label: 'Total Additional',
            value: configured ? formatCompactAmount(activeTireSummary.totalAdditional, cur) : '—',
            title: configured ? formatAmount(activeTireSummary.totalAdditional, cur, 0) : undefined,
          },
          {
            label: 'Progress',
            value: configured ? `${activeTireSummary.progressPercent.toFixed(1)}%` : '—',
            accent: 'violet' as const,
          },
        ]
      : [
          {
            label: 'Starting Amount',
            value: configured ? formatAmount(allStartAmount, cur, 0) : '—',
          },
          {
            label: 'Final Target',
            value: configured ? formatCompactAmount(allEndAmount, cur) : '—',
            accent: 'crimson' as const,
            title: configured ? formatAmount(allEndAmount, cur, 0) : undefined,
          },
          {
            label: 'Completed',
            value: configured ? `${allCompletedCount}/${totalEntriesCount}` : '—',
            accent: 'violet' as const,
          },
          {
            label: 'Progress',
            value: configured ? `${allProgressPercent.toFixed(1)}%` : '—',
          },
        ];

  return (
    <div className="space-y-5 animate-view-in">
      <PageHero
        compact
        title={heroTitle}
        statsLabel={mode === 'block' && blockNumber ? `TIRE ${blockNumber}` : 'ENTRIES'}
        rightContent={
          !configured || mode === 'all' || blockNumber === 1 ? (
            <form
              onSubmit={handleSetStart}
              className="flex flex-col items-start lg:items-end gap-1"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={startPromptInput}
                  onChange={(e) => {
                    setStartPromptInput(e.target.value);
                    if (startPromptError) setStartPromptError('');
                  }}
                  placeholder="Starting Amount"
                  className="w-40 px-3 py-2 rounded-md bg-[#120A18]/85 border border-white/25 text-xs font-mono tabular-nums text-white placeholder:text-white/55 focus:outline-none focus:border-[#FCA5A5]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  Apply
                </button>
              </div>
              {startPromptError && <span className="text-[11px] text-[#FECACA]">{startPromptError}</span>}
            </form>
          ) : undefined
        }
        stats={heroStats}
      />

      {!configured ? (
        <div className="surface-panel rounded-xl px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-[#F1F5F9]">No Starting Amount</h2>
        </div>
      ) : (
        <>
          {/* Search & Filter Toolbar */}
          <div className="surface-panel rounded-xl p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[190px] sm:flex-none sm:w-56">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search serial, date, note..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none focus:border-[#EF4444]"
                />
              </div>

              {mode === 'all' && (
                <select
                  value={blockFilter}
                  onChange={(e) => setBlockFilter(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm text-[#E6EDF7] focus:outline-none focus:border-[#EF4444]"
                  aria-label="Filter by tier"
                >
                  <option value={0}>All Tiers ({entries.length})</option>
                  {blocks.map((b) => (
                    <option key={b.blockNumber} value={b.blockNumber}>
                      {b.title} ({formatBlockRange(b.startSerial, b.endSerial)})
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] overflow-x-auto max-w-full">
                {(['All', ...STATUS_OPTIONS] as const).map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === status
                        ? status === 'Completed'
                          ? 'bg-[#6D28D9] text-white'
                          : 'bg-[#DC2626] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleJump} className="flex items-center gap-2 shrink-0">
              <input
                type="number"
                min={activeTireSummary?.startSerial ?? 1}
                max={activeTireSummary?.endSerial ?? entries.length}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder={`Jump (${activeTireSummary ? `${activeTireSummary.startSerial}-${activeTireSummary.endSerial}` : `1-${entries.length}`})`}
                className="w-36 px-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm font-mono tabular-nums text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none focus:border-[#EF4444]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#151C2F] hover:bg-[#241729] border border-[#3B2434] text-xs font-medium text-[#E6EDF7] transition-colors whitespace-nowrap"
              >
                Jump
              </button>
            </form>
          </div>

          {/* Data Table + Optional Side Inspector */}
          <div className={`grid gap-4 ${selectedEntry ? 'xl:grid-cols-[1fr_340px]' : 'grid-cols-1'}`}>
            <div className="surface-panel rounded-xl overflow-hidden">
              <div ref={tableContainerRef} className="overflow-x-auto max-h-[65vh]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#151B2E] border-b border-[#2A2336] text-[12px] font-medium text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">Serial</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Previous Amt</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Current Amt</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">{settings.percentageRate}% (Rounded)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Additional Amt</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">New Amount</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1B2E] text-[13px]">
                    {filteredEntries.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 px-4 text-center text-sm text-[#94A3B8]">
                          No entries match the current search or filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredEntries.map((entry) => {
                        const isSelected = selectedSerial === entry.serialNumber;
                        return (
                          <tr
                            key={entry.serialNumber}
                            ref={(el) => {
                              if (el) rowRefs.current.set(entry.serialNumber, el);
                              else rowRefs.current.delete(entry.serialNumber);
                            }}
                            onClick={() => setSelectedSerial(entry.serialNumber)}
                            className={`cursor-pointer transition-colors ${getRowBgClass(
                              entry.status,
                              isSelected
                            )}`}
                          >
                            <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={
                                  isSelected
                                    ? 'text-[#FCA5A5] font-semibold'
                                    : entry.status === 'Completed'
                                    ? 'text-[#DDD6FE] font-semibold'
                                    : 'text-[#E6EDF7]'
                                }
                              >
                                #{String(entry.serialNumber).padStart(2, '0')}
                              </span>
                              {mode === 'all' && (
                                <span className="ml-2 text-[11px] text-[#64748B]">
                                  T{entry.blockNumber}
                                </span>
                              )}
                              {entry.isOverridden && (
                                <span
                                  className="ml-1.5 text-[11px] text-[#F59E0B]"
                                  title="Custom starting amount override"
                                >
                                  *
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                              {entry.serialNumber === 1
                                ? '—'
                                : formatAmount(entry.previousAmount, cur, 0)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">
                              {formatAmount(entry.currentAmount, cur, 0)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">
                              {formatAmount(entry.roundedAmount, cur, 0)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">
                              +{formatAmount(entry.additionalAmount, cur, 0)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#F87171] whitespace-nowrap">
                              {formatAmount(entry.newAmount, cur, 0)}
                            </td>
                            <td
                              className={`py-1.5 px-3 whitespace-nowrap transition-colors ${getStatusCellClass(
                                entry.status
                              )}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                value={entry.status}
                                onChange={(e) =>
                                  onUpdateStatus(entry.serialNumber, e.target.value as EntryStatus)
                                }
                                aria-label={`Status for entry ${entry.serialNumber}`}
                                className={`w-full min-w-[112px] px-2.5 py-1 rounded-md border text-xs transition-colors focus:outline-none focus:ring-1 focus:ring-[#EF4444] ${getStatusSelectClass(
                                  entry.status
                                )}`}
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option
                                    key={opt}
                                    value={opt}
                                    className="bg-[#0F1526] text-[#E6EDF7]"
                                  >
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Entry Inspector Panel */}
            {selectedEntry && (
              <aside className="surface-panel rounded-xl p-5 space-y-5 self-start sticky top-20">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#F1F5F9]">
                    Entry #{String(selectedEntry.serialNumber).padStart(2, '0')}
                  </h2>
                  <button
                    onClick={() => setSelectedSerial(null)}
                    className="p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#241729]"
                    aria-label="Close entry inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Prev / Next Navigation */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!prevEntry}
                    onClick={() => prevEntry && setSelectedSerial(prevEntry.serialNumber)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-xs text-[#CBD5E1] hover:bg-[#1A1B2E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    {prevEntry ? `#${prevEntry.serialNumber}` : 'Start'}
                  </button>
                  <button
                    disabled={!nextEntry}
                    onClick={() => nextEntry && setSelectedSerial(nextEntry.serialNumber)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-xs text-[#CBD5E1] hover:bg-[#1A1B2E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {nextEntry ? `#${nextEntry.serialNumber}` : 'End'}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Status Selector */}
                <div>
                  <div className="text-xs font-medium text-[#94A3B8] mb-2">Entry Status</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => onUpdateStatus(selectedEntry.serialNumber, opt)}
                        className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                          selectedEntry.status === opt
                            ? opt === 'Completed'
                              ? 'bg-[#6D28D9] border-[#C4B5FD]/60 text-white'
                              : opt === 'Skipped'
                              ? 'bg-[#3B290C] border-[#F59E0B]/60 text-[#FCD34D]'
                              : 'bg-[#DC2626]/20 border-[#EF4444]/50 text-[#FCA5A5]'
                            : 'bg-[#0A0E1B] border-[#2A2336] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Exact Formula Breakdown */}
                <div className="pt-4 border-t border-[#2A2336] space-y-2 text-xs">
                  <div className="font-medium text-[#F1F5F9]">Formula Audit Breakdown</div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#94A3B8] whitespace-nowrap">Current Amount</span>
                    <span className="font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap shrink-0">
                      {formatAmount(selectedEntry.currentAmount, cur, 0)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#94A3B8] whitespace-nowrap">Raw {settings.percentageRate}% (pre-round)</span>
                    <span className="font-mono tabular-nums text-[#64748B] whitespace-nowrap shrink-0">
                      {formatExactDecimal(selectedEntry.percentageAmount, 2)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#94A3B8] whitespace-nowrap">ROUND(… ÷ {settings.roundingUnit}, 0)</span>
                    <span className="font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap shrink-0">
                      {selectedEntry.roundedMultiple}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#94A3B8] whitespace-nowrap">Additional Amount (× {settings.roundingUnit})</span>
                    <span className="font-mono tabular-nums text-[#34D399] whitespace-nowrap shrink-0">
                      +{formatAmount(selectedEntry.additionalAmount, cur, 0)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 pt-2 border-t border-[#2A2336]">
                    <span className="font-medium text-[#E6EDF7] whitespace-nowrap">New Ending Amount</span>
                    <span className="font-mono tabular-nums font-semibold text-[#F87171] whitespace-nowrap shrink-0">
                      {formatAmount(selectedEntry.newAmount, cur, 0)}
                    </span>
                  </div>
                </div>

                {/* Chain Relationships */}
                <div className="pt-4 border-t border-[#2A2336] space-y-2 text-xs">
                  <div className="font-medium text-[#F1F5F9]">Linked Relationships</div>
                  <div className="flex items-center justify-between gap-3 text-[#94A3B8]">
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                      {prevEntry ? `From Entry #${prevEntry.serialNumber}` : 'Starting Amount'}
                    </span>
                    <span className="font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap shrink-0">
                      {formatAmount(selectedEntry.linkedCurrentAmount, cur, 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[#94A3B8]">
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      {nextEntry ? `Feeds Entry #${nextEntry.serialNumber}` : 'Final Target'}
                    </span>
                    <span className="font-mono tabular-nums text-[#F87171] whitespace-nowrap shrink-0">
                      {formatAmount(selectedEntry.newAmount, cur, 0)}
                    </span>
                  </div>
                </div>

                {/* Starting Amount Override */}
                <div className="pt-4 border-t border-[#2A2336] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#F1F5F9]" htmlFor="override-input">
                      Starting Amount Override
                    </label>
                    {selectedEntry.isOverridden && (
                      <button
                        onClick={() => onUpdateManualAmount(selectedEntry.serialNumber, null)}
                        className="text-[11px] text-[#FCA5A5] hover:underline"
                      >
                        Restore Linked
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="override-input"
                      type="text"
                      value={overrideInput}
                      onChange={(e) => setOverrideInput(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-xs font-mono tabular-nums text-[#E6EDF7] focus:outline-none focus:border-[#EF4444]"
                    />
                    <button
                      onClick={handleApplyOverride}
                      className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-xs font-medium text-white transition-colors whitespace-nowrap"
                    >
                      Apply
                    </button>
                  </div>
                  {overrideError && <p className="text-[11px] text-[#F87171]">{overrideError}</p>}
                </div>

                {/* Note */}
                <div className="pt-4 border-t border-[#2A2336] space-y-2">
                  <label className="text-xs font-medium text-[#F1F5F9]" htmlFor="entry-note">
                    Entry Note
                  </label>
                  <textarea
                    id="entry-note"
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Note"
                    className="w-full px-3 py-2 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-xs text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none focus:border-[#EF4444] resize-none"
                  />
                  <button
                    onClick={handleSaveNote}
                    className="w-full py-1.5 rounded-lg bg-[#151C2F] hover:bg-[#241729] border border-[#3B2434] text-xs font-medium text-[#E6EDF7] transition-colors"
                  >
                    Save Note
                  </button>
                </div>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
};
