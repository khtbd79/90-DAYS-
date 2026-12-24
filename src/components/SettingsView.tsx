import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Save, XCircle } from 'lucide-react';
import { PageHero } from './PageHero';
import {
  ORIGINAL_SETTINGS,
  type AppSettings,
  type CalculatedEntry,
} from '../types/progression';
import {
  computeSingleStep,
  formatAmount,
  isValidPositiveDecimal,
  runLiveInvariantChecks,
  snapToRoundingUnit,
} from '../lib/calculator';

interface SettingsViewProps {
  settings: AppSettings;
  entries: CalculatedEntry[];
  onSaveSettings: (newSettings: AppSettings) => void;
  onRestoreOriginal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  entries,
  onSaveSettings,
  onRestoreOriginal,
}) => {
  const [form, setForm] = useState<AppSettings>(settings);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const hasValidPreviewAmount =
    form.initialAmount.trim() !== '' && isValidPositiveDecimal(form.initialAmount, false);

  const previewSnappedStart = useMemo(() => {
    if (!hasValidPreviewAmount) return null;
    return snapToRoundingUnit(form.initialAmount, form.roundingUnit || '5');
  }, [form.initialAmount, form.roundingUnit, hasValidPreviewAmount]);

  const previewStep1 = useMemo(() => {
    if (!previewSnappedStart || Number(previewSnappedStart) <= 0) return null;
    return computeSingleStep(
      previewSnappedStart,
      isValidPositiveDecimal(form.percentageRate, true) ? form.percentageRate : '6',
      isValidPositiveDecimal(form.roundingUnit, false) ? form.roundingUnit : '5'
    );
  }, [previewSnappedStart, form.percentageRate, form.roundingUnit]);

  const previewStep2 = useMemo(() => {
    if (!previewStep1) return null;
    return computeSingleStep(
      previewStep1.newAmount,
      isValidPositiveDecimal(form.percentageRate, true) ? form.percentageRate : '6',
      isValidPositiveDecimal(form.roundingUnit, false) ? form.roundingUnit : '5'
    );
  }, [previewStep1, form.percentageRate, form.roundingUnit]);

  const liveChecks = useMemo(
    () => runLiveInvariantChecks(settings, entries),
    [settings, entries]
  );

  const totalEntriesPreview =
    Math.max(1, Math.min(12, Math.floor(form.numberOfBlocks || 1))) *
    Math.max(1, Math.min(500, Math.floor(form.entriesPerBlock || 1)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.initialAmount.trim() !== '' && !isValidPositiveDecimal(form.initialAmount, false)) {
      setError('Starting Amount must be a valid number greater than 0 (or leave empty to clear).');
      return;
    }
    if (!isValidPositiveDecimal(form.percentageRate, true)) {
      setError('Percentage Rate must be a valid number of 0 or higher.');
      return;
    }
    if (!isValidPositiveDecimal(form.roundingUnit, false)) {
      setError('Rounding Unit must be greater than 0.');
      return;
    }
    if (form.numberOfBlocks < 1 || form.numberOfBlocks > 12) {
      setError('Number of Tiers must be between 1 and 12.');
      return;
    }
    if (form.entriesPerBlock < 1 || form.entriesPerBlock > 500) {
      setError('Entries Per Tier must be between 1 and 500.');
      return;
    }
    if (form.targetDurationDays < 1 || form.targetDurationDays > 3650) {
      setError('Target Duration must be between 1 and 3650 days.');
      return;
    }

    const snappedInitial =
      form.initialAmount.trim() !== ''
        ? snapToRoundingUnit(form.initialAmount, form.roundingUnit)
        : '';

    if (snappedInitial !== '' && Number(snappedInitial) <= 0) {
      setError(`Starting Amount must round to at least ${form.roundingUnit}.`);
      return;
    }

    setError('');
    const nextSettings: AppSettings = {
      ...form,
      initialAmount: snappedInitial,
      numberOfBlocks: Math.floor(form.numberOfBlocks),
      entriesPerBlock: Math.floor(form.entriesPerBlock),
      targetDurationDays: Math.floor(form.targetDurationDays),
    };
    setForm(nextSettings);
    onSaveSettings(nextSettings);
    setSavedNotice(
      snappedInitial
        ? `Settings saved with Starting Amount ${formatAmount(snappedInitial, form.currencySymbol, 0)}. All tiers recalculated.`
        : 'Settings saved. Enter a Starting Amount to calculate tiers.'
    );
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleRestore = () => {
    onRestoreOriginal();
    setForm(ORIGINAL_SETTINGS);
    setError('');
    setSavedNotice('Settings reset (6% · unit 5 · 3×60).');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const inputClass =
    'w-full px-3.5 py-2 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm font-mono tabular-nums text-[#E6EDF7] focus:outline-none focus:border-[#EF4444]';

  return (
    <div className="space-y-6 animate-view-in max-w-5xl">
      <PageHero
        compact
        title="Settings"
        statsLabel="RULES"
        actions={
          <button
            type="button"
            onClick={handleRestore}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Defaults
          </button>
        }
        stats={[
          { label: 'Percentage Rate', value: `${form.percentageRate || 0}%`, accent: 'crimson' },
          { label: 'Rounding Unit', value: form.roundingUnit || '5' },
          { label: 'Total Entries', value: String(totalEntriesPreview) },
          { label: 'Duration', value: `${form.targetDurationDays || 90}d` },
        ]}
      />

      {savedNotice && (
        <div className="rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 px-4 py-2.5 text-xs text-[#6EE7B7]">
          {savedNotice}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 px-4 py-2.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 surface-panel rounded-xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="initialAmount" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Starting Amount
              </label>
              <input
                id="initialAmount"
                type="text"
                inputMode="decimal"
                value={form.initialAmount}
                onChange={(e) => setForm({ ...form, initialAmount: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="percentageRate" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Percentage Rate (%)
              </label>
              <input
                id="percentageRate"
                type="text"
                value={form.percentageRate}
                onChange={(e) => setForm({ ...form, percentageRate: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="roundingUnit" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Rounding Unit
              </label>
              <input
                id="roundingUnit"
                type="text"
                value={form.roundingUnit}
                onChange={(e) => setForm({ ...form, roundingUnit: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="currencySymbol" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Currency Symbol
              </label>
              <input
                id="currencySymbol"
                type="text"
                maxLength={6}
                value={form.currencySymbol}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="numberOfBlocks" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Number of Tiers
              </label>
              <input
                id="numberOfBlocks"
                type="number"
                min={1}
                max={12}
                value={form.numberOfBlocks}
                onChange={(e) => setForm({ ...form, numberOfBlocks: Number(e.target.value) })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="entriesPerBlock" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Entries Per Tier
              </label>
              <input
                id="entriesPerBlock"
                type="number"
                min={1}
                max={500}
                value={form.entriesPerBlock}
                onChange={(e) => setForm({ ...form, entriesPerBlock: Number(e.target.value) })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="startDate" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Start Date
              </label>
              <input
                id="startDate"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="targetDurationDays" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Target Duration (Days)
              </label>
              <input
                id="targetDurationDays"
                type="number"
                min={1}
                max={3650}
                value={form.targetDurationDays}
                onChange={(e) => setForm({ ...form, targetDurationDays: Number(e.target.value) })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#2A2336] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleRestore}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#151C2F] hover:bg-[#241729] border border-[#3B2434] text-xs font-medium text-[#CBD5E1] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              Restore Default Rules
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-sm font-medium text-white transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4 shrink-0" />
              Save & Recalculate
            </button>
          </div>
        </form>

        <div className="surface-panel rounded-xl p-5 space-y-4 self-start">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-[#F1F5F9]">Formula Preview</h2>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {totalEntriesPreview}
            </span>
          </div>

          <div className="rounded-lg bg-[#0A0E1B] border border-[#3A1B27] p-3 text-xs font-mono text-[#FCA5A5] overflow-x-auto whitespace-nowrap">
            ROUND(Current × {form.percentageRate || 0}% ÷ {form.roundingUnit || 5}, 0) × {form.roundingUnit || 5}
          </div>

          {!previewStep1 || !previewStep2 ? (
            <p className="text-xs text-[#64748B]">—</p>
          ) : (
            <>
              <div className="space-y-2 text-xs">
                <div className="font-medium text-[#CBD5E1]">Entry #1</div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Start (snapped)</span>
                  <span className="font-mono tabular-nums text-[#E6EDF7]">{formatAmount(previewStep1.currentAmount, form.currencySymbol, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Additional</span>
                  <span className="font-mono tabular-nums text-[#34D399]">+{formatAmount(previewStep1.additionalAmount, form.currencySymbol, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">New Amount</span>
                  <span className="font-mono tabular-nums text-[#F87171]">{formatAmount(previewStep1.newAmount, form.currencySymbol, 0)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#2A2336] space-y-2 text-xs">
                <div className="font-medium text-[#CBD5E1]">Entry #2 (Linked)</div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Start</span>
                  <span className="font-mono tabular-nums text-[#E6EDF7]">{formatAmount(previewStep2.currentAmount, form.currencySymbol, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Additional</span>
                  <span className="font-mono tabular-nums text-[#34D399]">+{formatAmount(previewStep2.additionalAmount, form.currencySymbol, 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">New Amount</span>
                  <span className="font-mono tabular-nums text-[#F87171]">{formatAmount(previewStep2.newAmount, form.currencySymbol, 0)}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="surface-panel rounded-xl p-5">
        <h2 className="text-sm font-semibold text-[#F1F5F9] mb-3">Integrity Checks</h2>
        {liveChecks.length === 0 ? (
          <p className="text-xs text-[#64748B]">—</p>
        ) : (
          <div className="divide-y divide-[#1D1B2E]">
            {liveChecks.map((t) => (
              <div key={t.name} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {t.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
                  )}
                  <span className="text-[#E6EDF7]">{t.name}</span>
                </div>
                <div className="font-mono tabular-nums text-[#94A3B8] whitespace-nowrap shrink-0">{t.actual}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
