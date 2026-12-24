import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileText } from 'lucide-react';
import { PageHero } from './PageHero';
import type {
  AppSettings,
  CalculatedEntry,
  DailyProgressRow,
  OverallSummary,
  ReportTab,
  WeeklyProgressRow,
} from '../types/progression';
import {
  formatAmount,
  formatBlockRange,
  formatCompactAmount,
  formatTireTitle,
  hasConfiguredInitialAmount,
} from '../lib/calculator';
import { exportReportToPdf } from '../lib/exporters';

interface ReportsViewProps {
  settings: AppSettings;
  entries: CalculatedEntry[];
  summary: OverallSummary;
  dailyRows: DailyProgressRow[];
  weeklyRows: WeeklyProgressRow[];
}

const REPORT_TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'overall', label: 'Overall Progression' },
  { id: 'blocks', label: 'Individual Tiers' },
  { id: 'all-entries', label: 'All Entries' },
  { id: 'daily', label: 'Daily Progress' },
  { id: 'weekly', label: 'Weekly Progress' },
  { id: 'completion', label: 'Target Completion' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  settings,
  entries,
  summary,
  dailyRows,
  weeklyRows,
}) => {
  const [activeTab, setActiveTab] = useState<ReportTab>('overall');
  const [selectedTire, setSelectedTire] = useState<number>(0);
  const [exportMessage, setExportMessage] = useState<string>('');

  const cur = settings.currencySymbol;
  const configured = hasConfiguredInitialAmount(settings) && entries.length > 0;

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab, selectedTire]);

  const tireEntries = useMemo(
    () =>
      selectedTire > 0
        ? entries.filter((e) => e.blockNumber === selectedTire)
        : [],
    [entries, selectedTire]
  );

  const weeklyChartData = useMemo(
    () =>
      weeklyRows.map((w) => ({
        name: `W${w.weekNumber}`,
        completed: w.completedCount,
        pending: w.pendingCount,
        skipped: w.skippedCount,
        percent: w.completionPercent,
      })),
    [weeklyRows]
  );

  const showToast = (msg: string) => {
    setExportMessage(msg);
    setTimeout(() => setExportMessage(''), 3000);
  };

  const handleExportPdf = () => {
    exportReportToPdf(
      activeTab,
      settings,
      entries,
      summary,
      dailyRows,
      weeklyRows,
      selectedTire > 0 ? selectedTire : undefined
    );
    showToast('PDF report downloaded locally.');
  };

  if (!configured) {
    return (
      <div className="space-y-6 animate-view-in">
        <PageHero
          compact
          title="Reports"
          statsLabel="SUMMARY"
          stats={[
            { label: 'Starting Amount', value: '—' },
            { label: 'Final Target', value: '—', accent: 'crimson' },
            { label: 'Total Additional', value: '—' },
            { label: 'Completion', value: '—', accent: 'violet' },
          ]}
        />
        <div className="surface-panel rounded-xl px-6 py-12 text-center">
          <h2 className="text-base font-semibold text-[#F1F5F9]">No Data</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-view-in">
      <PageHero
        compact
        title="Reports"
        statsLabel="SUMMARY"
        actions={
          <button
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-white transition-colors whitespace-nowrap shadow-lg shadow-black/25"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </button>
        }
        stats={[
          {
            label: 'Starting Amount',
            value: formatAmount(summary.initialAmount, cur, 0),
          },
          {
            label: 'Final Target',
            value: formatCompactAmount(summary.finalProjectedAmount, cur),
            accent: 'crimson',
            title: formatAmount(summary.finalProjectedAmount, cur, 0),
          },
          {
            label: 'Total Additional',
            value: formatCompactAmount(summary.totalAdditionalAmount, cur),
            title: formatAmount(summary.totalAdditionalAmount, cur, 0),
          },
          {
            label: 'Completion',
            value: `${summary.overallProgressPercent.toFixed(1)}%`,
            accent: 'violet',
          },
        ]}
      />

      {exportMessage && (
        <div className="rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 px-4 py-2.5 text-xs text-[#6EE7B7]">
          {exportMessage}
        </div>
      )}

      {/* Report Tabs */}
      <div className="surface-panel flex items-center gap-1 p-1 rounded-xl overflow-x-auto">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-[#DC2626] text-white'
                : 'text-[#94A3B8] hover:text-white hover:bg-[#241729]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overall' && (
        <div className="space-y-4">
          <div className="surface-panel rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2A2336]">
              <h2 className="text-sm font-semibold text-[#F1F5F9]">Tier-by-Tier Summary</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
                  <tr>
                    <th className="py-2.5 px-4 whitespace-nowrap">Tier</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Range</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Starting Amount</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Ending Amount</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Total Additional</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Done</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Pending</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Skipped</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D1B2E]">
                  {summary.blocks.map((b) => (
                    <tr key={b.blockNumber} className="hover:bg-[#1A1B2E]/70">
                      <td className="py-2.5 px-4 font-medium text-[#F1F5F9] whitespace-nowrap">{b.title}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                        ({formatBlockRange(b.startSerial, b.endSerial)})
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">
                        {formatAmount(b.startingAmount, cur, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F87171] whitespace-nowrap">
                        {formatAmount(b.endingAmount, cur, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">
                        {formatAmount(b.totalAdditional, cur, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#C4B5FD] whitespace-nowrap">
                        {b.completedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">
                        {b.pendingCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#FBBF24] whitespace-nowrap">
                        {b.skippedCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap">
                        {b.progressPercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'blocks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedTire(0)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                selectedTire === 0
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-[#0F1526] border-[#2A2336] text-[#94A3B8] hover:text-white'
              }`}
            >
              All Tiers Comparison
            </button>
            {summary.blocks.map((b) => (
              <button
                key={b.blockNumber}
                onClick={() => setSelectedTire(b.blockNumber)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  selectedTire === b.blockNumber
                    ? 'bg-[#DC2626] border-[#DC2626] text-white'
                    : 'bg-[#0F1526] border-[#2A2336] text-[#94A3B8] hover:text-white'
                }`}
              >
                {b.title} ({formatBlockRange(b.startSerial, b.endSerial)})
              </button>
            ))}
          </div>

          <div className="surface-panel rounded-xl overflow-hidden">
            {selectedTire === 0 ? (
              <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                {summary.blocks.map((b) => (
                  <div key={b.blockNumber} className="rounded-lg bg-[#0A0E1B] border border-[#2A2336] p-4 space-y-3">
                    <div className="flex justify-between items-baseline gap-2">
                      <span className="font-semibold text-[#F1F5F9] whitespace-nowrap">{b.title}</span>
                      <span className="text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
                        ({formatBlockRange(b.startSerial, b.endSerial)})
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#94A3B8] whitespace-nowrap">Linked From</span>
                        <span className="text-[#E6EDF7] whitespace-nowrap">
                          {b.linkedFromBlock ? formatTireTitle(b.linkedFromBlock) : 'Starting Amount'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#94A3B8] whitespace-nowrap">Starting</span>
                        <span className="font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">{formatAmount(b.startingAmount, cur, 0)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#94A3B8] whitespace-nowrap">Ending</span>
                        <span className="font-mono tabular-nums text-[#F87171] whitespace-nowrap">{formatAmount(b.endingAmount, cur, 0)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#94A3B8] whitespace-nowrap">Total Additional</span>
                        <span className="font-mono tabular-nums text-[#34D399] whitespace-nowrap">{formatAmount(b.totalAdditional, cur, 0)}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#94A3B8] whitespace-nowrap">Completion</span>
                        <span className="font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap">{b.progressPercent.toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[60vh]">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead className="sticky top-0 bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">#</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Previous</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Current</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">{settings.percentageRate}% (Rounded)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Additional</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">New Amount</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1B2E]">
                    {tireEntries.map((e) => (
                      <tr
                        key={e.serialNumber}
                        className={
                          e.status === 'Completed'
                            ? 'bg-[#4C1D95]/30'
                            : e.status === 'Skipped'
                            ? 'bg-[#261B08]/45'
                            : 'hover:bg-[#1A1B2E]/70'
                        }
                      >
                        <td className="py-2 px-3 font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">#{e.serialNumber}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">
                          {e.serialNumber === 1 ? '—' : formatAmount(e.previousAmount, cur, 0)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">{formatAmount(e.currentAmount, cur, 0)}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">{formatAmount(e.roundedAmount, cur, 0)}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">+{formatAmount(e.additionalAmount, cur, 0)}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#F87171] whitespace-nowrap">{formatAmount(e.newAmount, cur, 0)}</td>
                        <td
                          className={`py-2 px-3 text-xs font-semibold whitespace-nowrap ${
                            e.status === 'Completed'
                              ? 'bg-[#5B21B6] text-white'
                              : e.status === 'Skipped'
                              ? 'bg-[#3B290C] text-[#FCD34D]'
                              : 'text-[#CBD5E1]'
                          }`}
                        >
                          {e.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'all-entries' && (
        <div className="surface-panel rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">#</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Tier</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Current</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">{settings.percentageRate}% (Rounded)</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Additional</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">New Amount</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1B2E]">
                {entries.map((e) => (
                  <tr
                    key={e.serialNumber}
                    className={
                      e.status === 'Completed'
                        ? 'bg-[#4C1D95]/30'
                        : e.status === 'Skipped'
                        ? 'bg-[#261B08]/45'
                        : 'hover:bg-[#1A1B2E]/70'
                    }
                  >
                    <td className="py-1.5 px-3 font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">#{e.serialNumber}</td>
                    <td className="py-1.5 px-3 text-[#94A3B8] whitespace-nowrap">{formatTireTitle(e.blockNumber)}</td>
                    <td className="py-1.5 px-3 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">{e.scheduledDate}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">{formatAmount(e.currentAmount, cur, 0)}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">{formatAmount(e.roundedAmount, cur, 0)}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">+{formatAmount(e.additionalAmount, cur, 0)}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-[#F87171] whitespace-nowrap">{formatAmount(e.newAmount, cur, 0)}</td>
                    <td
                      className={`py-1.5 px-3 text-xs font-semibold whitespace-nowrap ${
                        e.status === 'Completed'
                          ? 'bg-[#5B21B6] text-white'
                          : e.status === 'Skipped'
                          ? 'bg-[#3B290C] text-[#FCD34D]'
                          : 'text-[#CBD5E1]'
                      }`}
                    >
                      {e.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'daily' && (
        <div className="surface-panel rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#2A2336] text-sm font-semibold text-[#F1F5F9]">
            Daily Progress Schedule ({dailyRows.length} Days)
          </div>
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="sticky top-0 bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="py-2.5 px-4 whitespace-nowrap">Day</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Entries</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Start Amount</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">End Amount</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Additional</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Completed</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1B2E]">
                {dailyRows.map((d) => (
                  <tr key={d.dayNumber} className="hover:bg-[#1A1B2E]/70">
                    <td className="py-2 px-4 font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">Day {d.dayNumber}</td>
                    <td className="py-2 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">{d.date}</td>
                    <td className="py-2 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">#{d.startSerial}-#{d.endSerial}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">{formatAmount(d.startAmount, cur, 0)}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#F87171] whitespace-nowrap">{formatAmount(d.endAmount, cur, 0)}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">+{formatAmount(d.totalAdditional, cur, 0)}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">{d.completedCount}/{d.entryCount}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap">{d.completionPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'weekly' && (
        <div className="space-y-4">
          <div className="surface-panel rounded-xl p-5">
            <h2 className="text-sm font-semibold text-[#F1F5F9] mb-4">Weekly Status Distribution</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 18, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#2A2336" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                  <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0F1D',
                      borderColor: '#3B2434',
                      borderRadius: '8px',
                      color: '#E6EDF7',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" stackId="a" fill="#A855F7" name="Completed" isAnimationActive={false} />
                  <Bar dataKey="pending" stackId="a" fill="#3B82F6" name="Pending" isAnimationActive={false} />
                  <Bar dataKey="skipped" stackId="a" fill="#F59E0B" name="Skipped" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    <LabelList
                      dataKey="percent"
                      position="top"
                      formatter={(v: unknown) => `${v}%`}
                      fill="#E2E8F0"
                      fontSize={10}
                      fontFamily="JetBrains Mono"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="surface-panel rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
                  <tr>
                    <th className="py-2.5 px-4 whitespace-nowrap">Week</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Day Range</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Dates</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Start Amount</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">End Amount</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Additional</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Completed</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D1B2E]">
                  {weeklyRows.map((w) => (
                    <tr key={w.weekNumber} className="hover:bg-[#1A1B2E]/70">
                      <td className="py-2.5 px-4 font-medium text-[#F1F5F9] whitespace-nowrap">Week {w.weekNumber}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">Day {w.startDay}-{w.endDay}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-[#94A3B8] whitespace-nowrap">{w.startDate} to {w.endDate}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#E6EDF7] whitespace-nowrap">{formatAmount(w.startAmount, cur, 0)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F87171] whitespace-nowrap">{formatAmount(w.endAmount, cur, 0)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#34D399] whitespace-nowrap">+{formatAmount(w.totalAdditional, cur, 0)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#CBD5E1] whitespace-nowrap">{w.completedCount}/{w.entryCount}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap">{w.completionPercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'completion' && (
        <div className="surface-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#F1F5F9]">Target Completion</h2>
            <div className="text-3xl font-mono tabular-nums font-bold text-[#F87171]">
              {summary.overallProgressPercent.toFixed(1)}%
            </div>
          </div>

          <div className="h-3 w-full rounded-full bg-[#1A1F33] overflow-hidden flex">
            <div
              className="h-full bg-[#A855F7]"
              style={{
                width: `${entries.length > 0 ? (summary.completedCount / entries.length) * 100 : 0}%`,
              }}
            />
            <div
              className="h-full bg-[#F59E0B]"
              style={{
                width: `${entries.length > 0 ? (summary.skippedCount / entries.length) * 100 : 0}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {summary.blocks.map((b, idx) => {
              const barColors = ['#3B82F6', '#A855F7', '#22C55E', '#EF4444', '#F59E0B', '#14B8A6'];
              const barColor = barColors[idx % barColors.length];
              return (
                <div key={b.blockNumber} className="rounded-lg bg-[#0A0E1B] border border-[#2A2336] p-4">
                  <div className="flex justify-between gap-2 text-sm font-medium text-[#F1F5F9]">
                    <span className="whitespace-nowrap">{b.title} ({formatBlockRange(b.startSerial, b.endSerial)})</span>
                    <span className="font-mono tabular-nums whitespace-nowrap shrink-0">{b.progressPercent.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-[#1A1F33] overflow-hidden">
                    <div className="h-full" style={{ width: `${b.progressPercent}%`, backgroundColor: barColor }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#94A3B8]">
                    <span className="whitespace-nowrap">{b.completedCount} done</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{b.pendingCount} remaining</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{b.skippedCount} skipped</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#2A2336] grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex justify-between gap-3 py-1">
              <span className="text-[#94A3B8]">Remaining Entries to Complete</span>
              <span className="font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap shrink-0">{summary.pendingCount + summary.skippedCount}</span>
            </div>
            <div className="flex justify-between gap-3 py-1">
              <span className="text-[#94A3B8]">Current Milestone Entry</span>
              <span className="font-mono tabular-nums text-[#F87171] whitespace-nowrap shrink-0">
                {summary.currentCalculatedSerial > 0 ? `#${summary.currentCalculatedSerial}` : 'Not started'}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1">
              <span className="text-[#94A3B8]">Realized Additional Amount</span>
              <span className="font-mono tabular-nums text-[#34D399] whitespace-nowrap shrink-0">{formatAmount(summary.completedAdditionalAmount, cur, 0)}</span>
            </div>
            <div className="flex justify-between gap-3 py-1">
              <span className="text-[#94A3B8]">Projected Final Target</span>
              <span className="font-mono tabular-nums text-[#F1F5F9] whitespace-nowrap shrink-0">{formatAmount(summary.finalProjectedAmount, cur, 0)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
