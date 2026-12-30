import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CircleDot } from 'lucide-react';
import { PageHero } from './PageHero';
import type {
  AppSettings,
  CalculatedEntry,
  NavSection,
  OverallSummary,
} from '../types/progression';
import {
  formatAmount,
  formatBlockRange,
  formatCompactAmount,
  formatTireTitle,
  hasConfiguredInitialAmount,
  isValidPositiveDecimal,
  snapToRoundingUnit,
} from '../lib/calculator';

interface DashboardViewProps {
  settings: AppSettings;
  entries: CalculatedEntry[];
  summary: OverallSummary;
  onNavigate: (nav: NavSection) => void;
  onJumpToEntry: (serial: number) => void;
  onSetStartingAmount: (amount: string) => void;
}

const MULTI_BAR_COLORS = ['#3B82F6', '#A855F7', '#22C55E', '#EF4444', '#F59E0B', '#14B8A6'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  settings,
  entries,
  summary,
  onNavigate,
  onJumpToEntry,
  onSetStartingAmount,
}) => {
  const [chartScale, setChartScale] = useState<'log' | 'linear'>('log');
  const [chartScope, setChartScope] = useState<number>(0);
  const [startInput, setStartInput] = useState(
    hasConfiguredInitialAmount(settings) ? summary.initialAmount : ''
  );
  const [startError, setStartError] = useState('');

  useEffect(() => {
    setStartInput(hasConfiguredInitialAmount(settings) ? summary.initialAmount : '');
  }, [settings.initialAmount, summary.initialAmount]);

  const cur = settings.currencySymbol;
  const configured = hasConfiguredInitialAmount(settings) && entries.length > 0;

  const previewSnapped = useMemo(() => {
    if (!startInput.trim() || !isValidPositiveDecimal(startInput, false)) return null;
    const snapped = snapToRoundingUnit(startInput, settings.roundingUnit);
    const cleanedRaw = startInput.replace(/,/g, '').trim();
    return {
      snapped,
      changed: snapped !== cleanedRaw,
    };
  }, [startInput, settings.roundingUnit]);

  const handleApplyStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPositiveDecimal(startInput, false)) {
      setStartError('Enter a valid amount greater than 0.');
      return;
    }
    const snapped = snapToRoundingUnit(startInput, settings.roundingUnit);
    if (Number(snapped) <= 0) {
      setStartError(`Minimum ${settings.roundingUnit}.`);
      return;
    }
    setStartError('');
    setStartInput(snapped);
    onSetStartingAmount(snapped);
  };

  const chartData = useMemo(() => {
    const filtered =
      chartScope === 0
        ? entries
        : entries.filter((e) => e.blockNumber === chartScope);
    return filtered.map((e) => ({
      serial: e.serialNumber,
      tier: formatTireTitle(e.blockNumber),
      newAmount: e.newNumeric > 0 ? e.newNumeric : 1,
      displayAmount: e.newAmount,
      additional: e.additionalNumeric,
      status: e.status,
      date: e.scheduledDate,
    }));
  }, [entries, chartScope]);

  const statusChartData = [
    { name: 'Completed', count: summary.completedCount, color: '#A855F7' },
    { name: 'Pending', count: summary.pendingCount, color: '#3B82F6' },
    { name: 'Skipped', count: summary.skippedCount, color: '#F59E0B' },
  ];

  const transitionLinks = useMemo(() => {
    if (!configured) return [];
    const links: Array<{
      label: string;
      fromSerial: number;
      toSerial: number;
      amount: string;
    }> = [];
    for (let i = 0; i < summary.blocks.length - 1; i++) {
      const currentTire = summary.blocks[i];
      const nextTire = summary.blocks[i + 1];
      const fromEntry = entries.find((e) => e.serialNumber === currentTire.endSerial);
      const toEntry = entries.find((e) => e.serialNumber === nextTire.startSerial);
      if (fromEntry && toEntry) {
        links.push({
          label: `${currentTire.title} → ${nextTire.title}`,
          fromSerial: fromEntry.serialNumber,
          toSerial: toEntry.serialNumber,
          amount: fromEntry.newAmount,
        });
      }
    }
    return links;
  }, [configured, entries, summary.blocks]);

  const currentTask = useMemo(
    () => entries.find((e) => e.status !== 'Completed') ?? null,
    [entries]
  );

  const currentTaskBlock = useMemo(
    () =>
      currentTask
        ? summary.blocks.find((b) => b.blockNumber === currentTask.blockNumber) ?? null
        : null,
    [currentTask, summary.blocks]
  );

  return (
    <div className="space-y-6 animate-view-in">
      <PageHero
        title="90 DAYS"
        statsLabel="STATS"
        actions={
          <>
            {configured && (
              <button
                onClick={() => onNavigate({ type: 'all-entries' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-lg shadow-black/25"
              >
                All Entries
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => onNavigate({ type: 'reports' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] border border-white/15 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              Reports
            </button>
            <button
              onClick={() => onNavigate({ type: 'roulette' })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1C1120]/80 hover:bg-[#2D1628] border border-[#FCA5A5]/35 hover:border-[#FCA5A5]/60 text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-lg shadow-black/20"
            >
              <CircleDot className="w-3.5 h-3.5 text-[#FCA5A5]" />
              2 Dozen Strategy
            </button>
          </>
        }
        rightContent={
          <form
            onSubmit={handleApplyStart}
            className="flex flex-col items-start lg:items-end gap-1.5"
          >
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                id="dashboard-starting-amount"
                type="text"
                inputMode="decimal"
                value={startInput}
                onChange={(e) => {
                  setStartInput(e.target.value);
                  if (startError) setStartError('');
                }}
                placeholder="Starting Amount"
                className="w-full sm:w-48 px-3.5 py-2.5 rounded-md bg-[#120A18]/85 border border-white/25 text-sm font-mono tabular-nums text-white placeholder:text-white/55 focus:outline-none focus:border-[#FCA5A5]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 shadow-lg shadow-black/30"
              >
                Calculate
              </button>
            </div>
            {startError ? (
              <span className="text-[11px] text-[#FECACA]">{startError}</span>
            ) : previewSnapped?.changed ? (
              <span className="text-[11px] font-mono tabular-nums text-white/90">
                {formatAmount(previewSnapped.snapped, cur, 0)}
              </span>
            ) : null}
          </form>
        }
        stats={[
          {
            label: 'Starting Amount',
            value: configured ? formatAmount(summary.initialAmount, cur, 0) : '—',
          },
          {
            label: 'Current Amount',
            value: configured ? formatCompactAmount(summary.currentCalculatedAmount, cur) : '—',
            accent: 'crimson',
            title: configured ? formatAmount(summary.currentCalculatedAmount, cur, 0) : undefined,
          },
          {
            label: 'Total Additional',
            value: configured ? formatCompactAmount(summary.totalAdditionalAmount, cur) : '—',
            title: configured ? formatAmount(summary.totalAdditionalAmount, cur, 0) : undefined,
          },
          {
            label: 'Final Target',
            value: configured ? formatCompactAmount(summary.finalProjectedAmount, cur) : '—',
            title: configured ? formatAmount(summary.finalProjectedAmount, cur, 0) : undefined,
          },
        ]}
      />

      {!configured ? (
        <div className="surface-panel rounded-xl px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-[#F1F5F9]">No Starting Amount</h2>
        </div>
      ) : (
        <>
          {/* Current Task Display */}
          {currentTask ? (
            <div className="current-task-card rounded-xl px-5 sm:px-7 py-3.5 sm:py-4">
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/[0.07]">
                <h2 className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#FCA5A5] whitespace-nowrap">
                  Current Task
                </h2>
                <div className="flex items-center gap-3 min-w-0">
                  {currentTask.status === 'Skipped' && (
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FBBF24] whitespace-nowrap">
                      Skipped
                    </span>
                  )}
                  <span className="text-xs sm:text-[13px] font-mono tabular-nums font-semibold text-[#F87171] whitespace-nowrap">
                    #{String(currentTask.serialNumber).padStart(2, '0')} ·{' '}
                    {currentTaskBlock
                      ? `${currentTaskBlock.title} (${formatBlockRange(
                          currentTaskBlock.startSerial,
                          currentTaskBlock.endSerial
                        )})`
                      : formatTireTitle(currentTask.blockNumber)}
                  </span>
                </div>
              </div>

              <div className="current-task-stage py-3 sm:py-3.5">
                <div className="current-task-glide w-fit mx-auto flex items-center justify-center gap-2.5 sm:gap-7 whitespace-nowrap select-none">
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] sm:text-[9.5px] font-semibold tracking-[0.16em] sm:tracking-[0.2em] uppercase text-[#94A3B8]">
                      Current
                    </span>
                    <span className="mt-1 text-lg sm:text-[28px] lg:text-[32px] leading-none font-bold font-mono tabular-nums text-white tracking-tight">
                      {formatAmount(currentTask.currentAmount, cur, 0)}
                    </span>
                  </div>

                  <span className="text-base sm:text-xl font-light text-[#64748B] pt-3">+</span>

                  <div className="flex flex-col items-center">
                    <span className="text-[9px] sm:text-[9.5px] font-semibold tracking-[0.16em] sm:tracking-[0.2em] uppercase text-[#6EE7B7]">
                      Target ({settings.percentageRate}%)
                    </span>
                    <span className="mt-1 text-lg sm:text-[28px] lg:text-[32px] leading-none font-bold font-mono tabular-nums text-[#34D399] tracking-tight drop-shadow-[0_0_16px_rgba(52,211,153,0.26)]">
                      +{formatAmount(currentTask.additionalAmount, cur, 0)}
                    </span>
                  </div>

                  <span className="text-base sm:text-xl font-light text-[#64748B] pt-3">=</span>

                  <div className="flex flex-col items-center">
                    <span className="text-[9px] sm:text-[9.5px] font-semibold tracking-[0.16em] sm:tracking-[0.2em] uppercase text-[#FCA5A5]">
                      After Win
                    </span>
                    <span className="mt-1 text-lg sm:text-[28px] lg:text-[32px] leading-none font-bold font-mono tabular-nums text-[#F87171] tracking-tight drop-shadow-[0_0_18px_rgba(239,68,68,0.32)]">
                      {formatAmount(currentTask.newAmount, cur, 0)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="current-task-sheen" />
            </div>
          ) : (
            <div className="current-task-card current-task-card--complete rounded-xl px-5 sm:px-7 py-4">
              <div className="current-task-stage py-2">
                <div className="current-task-glide w-fit mx-auto flex items-center justify-center gap-5 sm:gap-7 whitespace-nowrap select-none">
                  <span className="text-sm sm:text-base font-bold tracking-[0.24em] uppercase text-[#C4B5FD]">
                    All Completed
                  </span>
                  <span className="text-2xl sm:text-[28px] lg:text-[30px] leading-none font-bold font-mono tabular-nums text-[#C084FC] drop-shadow-[0_0_18px_rgba(168,85,247,0.34)]">
                    {formatAmount(summary.finalProjectedAmount, cur, 0)}
                  </span>
                </div>
              </div>
              <div className="current-task-sheen" />
            </div>
          )}

          {/* Overall Progress Strip */}
          <div className="surface-panel rounded-xl p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <h2 className="text-sm font-semibold text-white">Overall Progress</h2>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#22C55E]">
                {summary.overallProgressPercent.toFixed(1)}%
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#1B2235] overflow-hidden flex">
              <div
                className="h-full bg-gradient-to-r from-[#7C3AED] to-[#A855F7] transition-all duration-300"
                style={{
                  width: `${entries.length > 0 ? (summary.completedCount / entries.length) * 100 : 0}%`,
                }}
              />
              <div
                className="h-full bg-[#F59E0B] transition-all duration-300"
                style={{
                  width: `${entries.length > 0 ? (summary.skippedCount / entries.length) * 100 : 0}%`,
                }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-[#232A3E]">
              <div>
                <div className="text-xs text-[#94A3B8]">Completed</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#C084FC]">
                  {summary.completedCount}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A3B8]">Pending</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#60A5FA]">
                  {summary.pendingCount}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A3B8]">Skipped</div>
                <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#FBBF24]">
                  {summary.skippedCount}
                </div>
              </div>
            </div>
          </div>

          {/* Main Charts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-stretch">
            <div className="xl:col-span-2 surface-panel rounded-xl p-5 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <h2 className="text-sm font-semibold text-white">
                  Progression <span className="text-[#F87171]">Curve</span>
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336]">
                    <button
                      onClick={() => setChartScope(0)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        chartScope === 0
                          ? 'bg-[#263149] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    {summary.blocks.map((b) => (
                      <button
                        key={b.blockNumber}
                        onClick={() => setChartScope(b.blockNumber)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          chartScope === b.blockNumber
                            ? 'bg-[#263149] text-white'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        T{b.blockNumber}
                      </button>
                    ))}
                  </div>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336]">
                    <button
                      onClick={() => setChartScale('log')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        chartScale === 'log'
                          ? 'bg-[#DC2626] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Log
                    </button>
                    <button
                      onClick={() => setChartScale('linear')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        chartScale === 'linear'
                          ? 'bg-[#DC2626] text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      Linear
                    </button>
                  </div>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id="progressionGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#DC2626" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#232A3E" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="serial"
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => `#${v}`}
                      minTickGap={24}
                    />
                    <YAxis
                      scale={chartScale === 'log' ? 'log' : 'auto'}
                      domain={chartScale === 'log' ? ['auto', 'auto'] : [0, 'auto']}
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) => formatCompactAmount(String(v), cur)}
                      width={76}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0F1D',
                        borderColor: '#4A2436',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                      formatter={(_value: unknown, _name: unknown, props: { payload?: { displayAmount?: string } }) => [
                        formatAmount(props?.payload?.displayAmount ?? '0', cur, 0),
                        'New Amount',
                      ]}
                      labelFormatter={(label) => {
                        const row = chartData.find((d) => d.serial === Number(label));
                        return `#${label} · ${row?.tier ?? ''}`;
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="newAmount"
                      stroke="#EF4444"
                      strokeWidth={2.2}
                      fill="url(#progressionGrad)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-panel rounded-xl p-5 flex flex-col">
              <h2 className="text-sm font-semibold text-white mb-4">Status Distribution</h2>

              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData} margin={{ top: 22, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="#232A3E" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#CBD5E1', fontSize: 12 }} />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#1E253A', opacity: 0.5 }}
                      contentStyle={{
                        backgroundColor: '#0B0F1D',
                        borderColor: '#4A2436',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={54} isAnimationActive={false}>
                      {statusChartData.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                      <LabelList
                        dataKey="count"
                        position="top"
                        fill="#F1F5F9"
                        fontSize={12}
                        fontFamily="JetBrains Mono"
                        fontWeight={700}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 pt-4 border-t border-[#232A3E] space-y-2.5">
                {transitionLinks.map((link) => (
                  <button
                    key={link.label}
                    onClick={() => onJumpToEntry(link.toSerial)}
                    className="w-full flex items-center justify-between gap-2 text-left px-3 py-2 rounded-lg bg-[#0A0E1B] hover:bg-[#1E182A] border border-[#2A2336] transition-colors"
                  >
                    <span className="text-xs text-[#CBD5E1] whitespace-nowrap">
                      {link.label}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#F87171] whitespace-nowrap shrink-0">
                      {formatCompactAmount(link.amount, cur)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* TIRE Cards */}
          <div>
            <h2 className="text-base font-semibold text-white mb-3">Tiers</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {summary.blocks.map((block, index) => {
                const accent = MULTI_BAR_COLORS[index % MULTI_BAR_COLORS.length];
                return (
                  <div
                    key={block.blockNumber}
                    className="surface-panel rounded-xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-white whitespace-nowrap">
                          {block.title}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                          ({formatBlockRange(block.startSerial, block.endSerial)})
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="text-[#64748B] whitespace-nowrap">Starting</div>
                          <div className="mt-0.5 font-mono tabular-nums font-semibold text-[#F1F5F9] whitespace-nowrap" title={formatAmount(block.startingAmount, cur, 0)}>
                            {formatCompactAmount(block.startingAmount, cur)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[#64748B] whitespace-nowrap">Ending</div>
                          <div className="mt-0.5 font-mono tabular-nums font-semibold whitespace-nowrap" style={{ color: accent }} title={formatAmount(block.endingAmount, cur, 0)}>
                            {formatCompactAmount(block.endingAmount, cur)}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[#94A3B8] whitespace-nowrap">
                            {block.completedCount} / {block.totalEntries}
                          </span>
                          <span className="font-mono tabular-nums text-white whitespace-nowrap">
                            {block.progressPercent.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#1B2235] overflow-hidden">
                          <div
                            className="h-full transition-all duration-300"
                            style={{ width: `${block.progressPercent}%`, backgroundColor: accent }}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => onNavigate({ type: 'block', blockNumber: block.blockNumber })}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1A1F33] hover:bg-[#DC2626] text-white text-xs font-medium transition-colors whitespace-nowrap"
                    >
                      {block.title} ({formatBlockRange(block.startSerial, block.endSerial)})
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
