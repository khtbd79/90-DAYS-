import React, { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { PageHero } from './PageHero';
import type { HistoryCategory, HistoryRecord } from '../types/progression';

interface HistoryViewProps {
  history: HistoryRecord[];
  onClearHistory: () => void;
}

const CATEGORY_LABELS: Record<HistoryCategory, string> = {
  status: 'Status',
  amount: 'Amount',
  settings: 'Settings',
  backup: 'Backup',
  note: 'Note',
  reset: 'Reset',
};

export const HistoryView: React.FC<HistoryViewProps> = ({ history, onClearHistory }) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HistoryCategory>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.summary.toLowerCase().includes(q) ||
        item.field.toLowerCase().includes(q) ||
        item.previousValue.toLowerCase().includes(q) ||
        item.newValue.toLowerCase().includes(q) ||
        (item.serialNumber ? `#${item.serialNumber}`.includes(q) : false)
      );
    });
  }, [history, search, categoryFilter]);

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const statusCount = useMemo(
    () => history.filter((h) => h.category === 'status').length,
    [history]
  );
  const amountCount = useMemo(
    () => history.filter((h) => h.category === 'amount').length,
    [history]
  );
  const settingsCount = useMemo(
    () => history.filter((h) => h.category === 'settings' || h.category === 'reset').length,
    [history]
  );

  return (
    <div className="space-y-6 animate-view-in">
      <PageHero
        compact
        title="History"
        statsLabel="AUDIT"
        actions={
          history.length > 0 ? (
            confirmClear ? (
              <>
                <button
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="px-4 py-2 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  Confirm Clear
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-4 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Log
              </button>
            )
          ) : undefined
        }
        stats={[
          { label: 'Total Logs', value: String(history.length) },
          { label: 'Status Changes', value: String(statusCount), accent: 'violet' },
          { label: 'Amount Updates', value: String(amountCount), accent: 'crimson' },
          { label: 'Settings & Reset', value: String(settingsCount) },
        ]}
      />

      {/* Filters */}
      <div className="surface-panel rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search history..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none focus:border-[#EF4444]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336]">
          {(['all', 'status', 'amount', 'settings', 'note', 'backup', 'reset'] as const).map(
            (cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All' : CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="surface-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[65vh]">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead className="sticky top-0 bg-[#151B2E] border-b border-[#2A2336] text-xs font-medium text-[#94A3B8]">
              <tr>
                <th className="py-2.5 px-4 whitespace-nowrap">Date & Time</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Description</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Field</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Previous Value</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Updated Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D1B2E]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 px-4 text-center text-sm text-[#94A3B8]">
                    {history.length === 0 ? 'No history yet.' : 'No matching records.'}
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={item.id ?? `${item.timestamp}-${idx}`} className="hover:bg-[#1A1B2E]/80">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#94A3B8] whitespace-nowrap">
                      {formatTime(item.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#CBD5E1] whitespace-nowrap">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="py-2.5 px-4 text-[#E6EDF7] whitespace-nowrap">{item.summary}</td>
                    <td className="py-2.5 px-4 text-xs text-[#94A3B8] whitespace-nowrap">{item.field}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#94A3B8] whitespace-nowrap">
                      {item.previousValue || '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#FCA5A5] whitespace-nowrap">
                      {item.newValue || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
