import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  CircleDot,
} from 'lucide-react';
import { PageHero } from './PageHero';
import type { AppSettings, CalculatedEntry } from '../types/progression';
import { hasConfiguredInitialAmount } from '../lib/calculator';
import {
  buildProgressionRouletteRows,
  buildRoulettePlan,
  formatTakaSigned,
  formatTakaWhole,
  normalizeChipUnit,
  solveBetForFixedBudget,
  floorToUnit,
  type DozenSelection,
  type InsuranceMode,
  type RouletteBetStep,
  type RouletteStrategyMode,
} from '../lib/rouletteCalculator';
import Decimal from 'decimal.js';

interface RouletteCalculatorViewProps {
  settings: AppSettings;
  entries: CalculatedEntry[];
  onSetStartingAmount: (amount: string) => void;
}

interface ViewStateSnapshot {
  depositInput: string;
  chipUnit: number;
  targetRateInput: string;
  strategyMode: RouletteStrategyMode;
  insuranceMode: InsuranceMode;
  customSpinCount: number;
  selectedDozens: DozenSelection;
  activeStepIndex: number;
}

const DOZENS_META: Array<{
  id: 1 | 2 | 3;
  label: string;
  range: string;
}> = [
  { id: 1, label: '1st Dozen', range: '1-12' },
  { id: 2, label: '2nd Dozen', range: '13-24' },
  { id: 3, label: '3rd Dozen', range: '25-36' },
];

const DEPOSIT_PRESETS = [500, 1000, 2000, 3000, 5000, 10000];
const CHIP_UNITS = [5, 10, 20, 25, 50, 100];
const FLAT_PRESET_SPINS = [2, 3, 4, 5, 7, 10];

function snapshotsEqual(a: ViewStateSnapshot, b: ViewStateSnapshot): boolean {
  return (
    a.depositInput === b.depositInput &&
    a.chipUnit === b.chipUnit &&
    a.targetRateInput === b.targetRateInput &&
    a.strategyMode === b.strategyMode &&
    a.insuranceMode === b.insuranceMode &&
    a.customSpinCount === b.customSpinCount &&
    a.selectedDozens[0] === b.selectedDozens[0] &&
    a.selectedDozens[1] === b.selectedDozens[1] &&
    a.activeStepIndex === b.activeStepIndex
  );
}

export const RouletteCalculatorView: React.FC<RouletteCalculatorViewProps> = ({
  settings,
  entries,
  onSetStartingAmount,
}) => {
  const cur = settings.currencySymbol || '৳';
  const configured = hasConfiguredInitialAmount(settings);

  const initialSnapshotRef = useRef<ViewStateSnapshot>({
    depositInput: configured
      ? String(Math.max(5, Math.floor(Number(settings.initialAmount) || 1000)))
      : '1000',
    chipUnit: (() => {
      const parsed = Math.floor(Number(settings.roundingUnit) || 5);
      return CHIP_UNITS.includes(parsed) ? parsed : 5;
    })(),
    targetRateInput: settings.percentageRate || '6',
    strategyMode: 'target',
    insuranceMode: 'spin',
    customSpinCount: 5,
    selectedDozens: [1, 2],
    activeStepIndex: 0,
  });

  const previousBeforeResetRef = useRef<ViewStateSnapshot | null>(null);
  const previousSyncedAmountRef = useRef<string | null>(
    configured ? settings.initialAmount : null
  );

  const [depositInput, setDepositInput] = useState<string>(
    initialSnapshotRef.current.depositInput
  );
  const [chipUnit, setChipUnit] = useState<number>(initialSnapshotRef.current.chipUnit);
  const [targetRateInput, setTargetRateInput] = useState<string>(
    initialSnapshotRef.current.targetRateInput
  );
  const [strategyMode, setStrategyMode] = useState<RouletteStrategyMode>(
    initialSnapshotRef.current.strategyMode
  );
  const [insuranceMode, setInsuranceMode] = useState<InsuranceMode>(
    initialSnapshotRef.current.insuranceMode
  );
  const [customSpinCount, setCustomSpinCount] = useState<number>(
    initialSnapshotRef.current.customSpinCount
  );
  const [selectedDozens, setSelectedDozens] = useState<DozenSelection>(
    initialSnapshotRef.current.selectedDozens
  );
  const [activeStepIndex, setActiveStepIndex] = useState<number>(
    initialSnapshotRef.current.activeStepIndex
  );
  const [progressionSlice, setProgressionSlice] = useState<'tier1' | 'all'>('tier1');
  const [syncedToast, setSyncedToast] = useState(false);

  const currentSnapshot: ViewStateSnapshot = {
    depositInput,
    chipUnit,
    targetRateInput,
    strategyMode,
    insuranceMode,
    customSpinCount,
    selectedDozens,
    activeStepIndex,
  };

  const applySnapshot = (snap: ViewStateSnapshot) => {
    setDepositInput(snap.depositInput);
    setChipUnit(snap.chipUnit);
    setTargetRateInput(snap.targetRateInput);
    setStrategyMode(snap.strategyMode);
    setInsuranceMode(snap.insuranceMode);
    setCustomSpinCount(snap.customSpinCount);
    setSelectedDozens(snap.selectedDozens);
    setActiveStepIndex(snap.activeStepIndex);
  };

  const numericDeposit = useMemo(() => {
    const cleaned = depositInput.replace(/,/g, '').trim();
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num < 0) return 0;
    return num;
  }, [depositInput]);

  const plan = useMemo(
    () =>
      buildRoulettePlan({
        rawDeposit: numericDeposit,
        unit: chipUnit,
        targetPercent: targetRateInput,
        insuranceMode,
        strategyMode,
        customSpinCount,
      }),
    [numericDeposit, chipUnit, targetRateInput, insuranceMode, strategyMode, customSpinCount]
  );

  const displayedStep: RouletteBetStep | null = useMemo(() => {
    if (strategyMode === 'flat') {
      return plan.customFlatSplit.step;
    }
    if (plan.steps.length === 0) return null;
    const safeIdx = Math.min(activeStepIndex, plan.steps.length - 1);
    return plan.steps[safeIdx] ?? plan.steps[0];
  }, [strategyMode, plan.customFlatSplit.step, plan.steps, activeStepIndex]);

  useEffect(() => {
    if (activeStepIndex >= plan.steps.length && plan.steps.length > 0) {
      setActiveStepIndex(0);
    }
  }, [plan.steps.length, activeStepIndex]);

  const flatComparisonCards = useMemo(() => {
    const unitDec = normalizeChipUnit(chipUnit);
    const depositDec = floorToUnit(new Decimal(plan.deposit || '0'), unitDec);
    if (depositDec.lessThan(unitDec.times(5))) return [];

    return FLAT_PRESET_SPINS.map((spinCount) => {
      const perSpin = floorToUnit(depositDec.dividedBy(spinCount), unitDec);
      const step = solveBetForFixedBudget(perSpin, unitDec, 1, depositDec);
      if (!step) return null;
      const used = new Decimal(step.totalBet).times(spinCount);
      const reserve = depositDec.minus(used);
      return {
        spinCount,
        step,
        used: used.toFixed(0),
        reserve: reserve.toFixed(0),
      };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
  }, [plan.deposit, chipUnit]);

  const chartData = useMemo(
    () =>
      plan.steps.map((s) => ({
        name: `#${s.stepNumber}`,
        bet: s.totalBetNum,
        cumulative: s.cumulativeRiskNum,
      })),
    [plan.steps]
  );

  const progressionRows = useMemo(() => {
    if (entries.length === 0) return [];
    const limit = progressionSlice === 'tier1' ? 60 : entries.length;
    return buildProgressionRouletteRows(entries, chipUnit, insuranceMode, limit);
  }, [entries, chipUnit, insuranceMode, progressionSlice]);

  const handleToggleDozen = (id: 1 | 2 | 3) => {
    setSelectedDozens((prev) => {
      if (prev.includes(id)) return prev;
      return [prev[1], id] as DozenSelection;
    });
  };

  const handleSyncToMainApp = () => {
    if (Number(plan.deposit) <= 0) return;
    previousSyncedAmountRef.current = settings.initialAmount || null;
    onSetStartingAmount(plan.deposit);
    setSyncedToast(true);
    setTimeout(() => setSyncedToast(false), 1800);
  };

  const handleResetToggle = () => {
    const initial = initialSnapshotRef.current;
    const isAtInitial = snapshotsEqual(currentSnapshot, initial);

    if (!isAtInitial) {
      previousBeforeResetRef.current = { ...currentSnapshot };
      applySnapshot(initial);
      if (
        previousSyncedAmountRef.current &&
        previousSyncedAmountRef.current !== settings.initialAmount
      ) {
        onSetStartingAmount(previousSyncedAmountRef.current);
      }
      return;
    }

    if (previousBeforeResetRef.current) {
      const restoreTarget = previousBeforeResetRef.current;
      previousBeforeResetRef.current = null;
      applySnapshot(restoreTarget);
    }
  };

  const hasRemainder = Number(plan.depositRemainder) > 0;
  const isModified = !snapshotsEqual(currentSnapshot, initialSnapshotRef.current);
  const canToggleReset = isModified || previousBeforeResetRef.current !== null;
  const effectiveBetsHeadline =
    strategyMode === 'flat'
      ? `${plan.customFlatSplit.spinCount}`
      : `${plan.steps.length}`;

  return (
    <div className="space-y-5 animate-view-in">
      <PageHero
        title="2 DOZEN STRATEGY"
        statsLabel="STRATEGY"
        compact
        actions={
          <>
            <button
              type="button"
              onClick={handleSyncToMainApp}
              disabled={Number(plan.deposit) <= 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-lg shadow-black/25"
            >
              {syncedToast ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Saved
                </>
              ) : (
                <>
                  Save
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleResetToggle}
              disabled={!canToggleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] disabled:opacity-45 border border-white/15 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </>
        }
        rightContent={
          <div className="flex flex-col items-start lg:items-end gap-1">
            <div className="relative flex items-center w-full sm:w-52">
              <span className="absolute left-3.5 text-sm font-mono font-bold text-[#FCA5A5] select-none">
                {cur}
              </span>
              <input
                id="strategy-deposit-input"
                type="text"
                inputMode="numeric"
                value={depositInput}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                  setDepositInput(cleaned);
                }}
                placeholder="1000"
                className="w-full pl-8 pr-3.5 py-2.5 rounded-md bg-[#120A18]/90 border border-white/30 text-base font-bold font-mono tabular-nums text-white placeholder:text-white/40 focus:outline-none focus:border-[#FCA5A5]"
              />
            </div>
            {hasRemainder && (
              <span className="text-[11px] font-mono tabular-nums text-[#FDE68A]">
                {formatTakaWhole(plan.deposit, cur)} (+{cur}
                {plan.depositRemainder})
              </span>
            )}
          </div>
        }
        stats={[
          {
            label: 'Deposit',
            value: formatTakaWhole(plan.deposit, cur),
          },
          {
            label: strategyMode === 'flat' ? 'Equal Bets' : 'Recovery Steps',
            value: effectiveBetsHeadline,
            accent: 'crimson',
          },
          {
            label: `Flat Bets (${plan.targetPercent}%)`,
            value: `${plan.flatBetsPossible}`,
            accent: 'violet',
            title: plan.flatTargetBet
              ? formatTakaWhole(plan.flatTargetBet.totalBet, cur)
              : undefined,
          },
          {
            label: 'Coverage',
            value: `${plan.coveragePercent}%`,
            accent: 'emerald',
          },
        ]}
      />

      {/* Controls */}
      <section className="surface-panel rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Deposit
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {DEPOSIT_PRESETS.map((amt) => {
                const isActive = Math.floor(numericDeposit) === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setDepositInput(String(amt))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold tabular-nums border transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#DC2626] border-[#EF4444] text-white'
                        : 'bg-[#0A0E1B] border-[#2A2336] text-[#CBD5E1] hover:border-[#EF4444]/60 hover:text-white'
                    }`}
                  >
                    {cur}
                    {amt.toLocaleString()}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Chip Unit
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {CHIP_UNITS.map((u) => {
                const isActive = chipUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setChipUnit(u)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold tabular-nums border transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#059669] border-[#34D399] text-white'
                        : 'bg-[#0A0E1B] border-[#2A2336] text-[#CBD5E1] hover:border-[#34D399]/60 hover:text-white'
                    }`}
                  >
                    {cur}
                    {u}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#232A3E] flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Mode
            </div>
            <div className="inline-flex flex-wrap p-1 rounded-lg bg-[#0A0E1B] border border-[#2A2336] gap-1">
              <button
                type="button"
                onClick={() => {
                  setStrategyMode('target');
                  setActiveStepIndex(0);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  strategyMode === 'target'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Target ({targetRateInput}%)
              </button>
              <button
                type="button"
                onClick={() => {
                  setStrategyMode('max-steps');
                  setActiveStepIndex(0);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  strategyMode === 'max-steps'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Max Steps
              </button>
              <button
                type="button"
                onClick={() => setStrategyMode('flat')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  strategyMode === 'flat'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Equal Bets
              </button>
            </div>
          </div>

          {strategyMode === 'target' && (
            <div className="space-y-1.5">
              <label
                htmlFor="strategy-target-pct"
                className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]"
              >
                Target %
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="strategy-target-pct"
                  type="text"
                  inputMode="decimal"
                  value={targetRateInput}
                  onChange={(e) =>
                    setTargetRateInput(e.target.value.replace(/[^0-9.]/g, ''))
                  }
                  className="w-20 px-3 py-1.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm font-mono font-bold tabular-nums text-white focus:outline-none focus:border-[#EF4444]"
                />
                <span className="text-xs font-mono font-semibold text-[#34D399] whitespace-nowrap">
                  +{formatTakaWhole(plan.targetProfitPerWin, cur)}
                </span>
              </div>
            </div>
          )}

          {strategyMode === 'flat' && (
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Bets: {plan.customFlatSplit.spinCount}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={2}
                  max={20}
                  step={1}
                  value={customSpinCount}
                  onChange={(e) => setCustomSpinCount(Number(e.target.value))}
                  className="w-36 accent-[#DC2626]"
                />
                <span className="text-xs font-mono text-[#CBD5E1] whitespace-nowrap">
                  {formatTakaWhole(plan.customFlatSplit.perSpinBudget, cur)}/spin
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Zero Insurance
            </div>
            <div className="inline-flex p-1 rounded-lg bg-[#0A0E1B] border border-[#2A2336] gap-1">
              <button
                type="button"
                onClick={() => setInsuranceMode('spin')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  insuranceMode === 'spin'
                    ? 'bg-[#059669] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Spin
              </button>
              <button
                type="button"
                onClick={() => setInsuranceMode('full')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  insuranceMode === 'full'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Full
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Allocation Boxes & Outcomes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="xl:col-span-7 surface-panel rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2 whitespace-nowrap">
              <CircleDot className="w-4 h-4 text-[#F87171] shrink-0" />
              Bet Allocation
            </h2>
            {displayedStep && (
              <span className="px-2.5 py-1 rounded-md bg-[#DC2626]/20 border border-[#EF4444]/40 text-xs font-mono font-bold text-[#FCA5A5] whitespace-nowrap">
                {strategyMode === 'flat'
                  ? formatTakaWhole(displayedStep.totalBet, cur)
                  : `#${String(displayedStep.stepNumber).padStart(2, '0')} · ${formatTakaWhole(displayedStep.totalBet, cur)}`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 flex-1 items-stretch">
            {/* Zero Insurance Box */}
            <div className="rounded-xl p-3.5 sm:p-4 bg-gradient-to-b from-[#1E1635] to-[#0E1122] border border-[#8B5CF6]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col justify-between min-h-[128px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-[#C4B5FD] whitespace-nowrap">
                  Zero
                </span>
                <span className="text-[10px] sm:text-[10.5px] font-mono font-semibold text-[#A78BFA] whitespace-nowrap">
                  0
                </span>
              </div>

              <div className="my-2.5 text-center">
                <div className="text-2xl sm:text-[30px] font-extrabold font-mono tabular-nums text-[#FDE68A] tracking-tight leading-none whitespace-nowrap">
                  {displayedStep ? formatTakaWhole(displayedStep.zeroBet, cur) : '—'}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-white/10 text-[10px] font-mono whitespace-nowrap">
                <span className="text-[#C4B5FD] font-semibold">1/37</span>
                <span className="text-[#94A3B8]">36×</span>
              </div>
            </div>

            {/* 3 Clean Dozen Boxes */}
            {DOZENS_META.map((dz) => {
              const isCovered = selectedDozens.includes(dz.id);
              return (
                <button
                  key={dz.id}
                  type="button"
                  onClick={() => handleToggleDozen(dz.id)}
                  className={`rounded-xl p-3.5 sm:p-4 text-left transition-all flex flex-col justify-between min-h-[128px] border ${
                    isCovered
                      ? 'bg-gradient-to-b from-[#3A1222] to-[#140D1E] border-[#EF4444]/65 shadow-[0_10px_24px_-14px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.07)] hover:border-[#F87171]'
                      : 'bg-[#0B0F1D]/70 border-[#263149] opacity-55 hover:opacity-90 hover:border-[#475569]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                        isCovered ? 'text-[#FCA5A5]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {dz.label}
                    </span>
                    <span className="text-[9.5px] sm:text-[10.5px] font-mono text-[#CBD5E1]/75 whitespace-nowrap">
                      {dz.range}
                    </span>
                  </div>

                  <div className="my-2.5 text-center">
                    <div
                      className={`text-2xl sm:text-[30px] font-extrabold font-mono tabular-nums tracking-tight leading-none whitespace-nowrap ${
                        isCovered ? 'text-white' : 'text-[#64748B]'
                      }`}
                    >
                      {isCovered && displayedStep
                        ? formatTakaWhole(displayedStep.dozenBet, cur)
                        : '—'}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-white/10 text-[10px] font-mono whitespace-nowrap">
                    <span className={isCovered ? 'text-[#FCA5A5] font-semibold' : 'text-[#64748B]'}>
                      {isCovered ? 'Active' : 'Open'}
                    </span>
                    <span className={isCovered ? 'text-[#CBD5E1]' : 'text-[#475569]'}>
                      12/37
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#1B2235]">
              <div
                className="h-full bg-[#DC2626]"
                style={{ width: `${plan.dozenWinProbPercent}%` }}
              />
              <div
                className="h-full bg-[#8B5CF6]"
                style={{ width: `${plan.zeroProbPercent}%` }}
              />
              <div
                className="h-full bg-[#334155]"
                style={{ width: `${plan.lossProbPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-[#FCA5A5] whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" />
                24/37 ({plan.dozenWinProbPercent}%)
              </span>
              <span className="flex items-center gap-1.5 text-[#C4B5FD] whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#8B5CF6] shrink-0" />
                1/37 ({plan.zeroProbPercent}%)
              </span>
              <span className="flex items-center gap-1.5 text-[#94A3B8] whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#475569] shrink-0" />
                12/37 ({plan.lossProbPercent}%)
              </span>
            </div>
          </div>
        </section>

        <section className="xl:col-span-5 surface-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-white whitespace-nowrap">
              Outcomes {strategyMode === 'flat' ? '' : `#${String(displayedStep?.stepNumber ?? 1).padStart(2, '0')}`}
            </h2>

            {displayedStep ? (
              <div className="space-y-2.5">
                <div className="rounded-lg p-3.5 bg-[#052E16]/45 border border-[#22C55E]/35 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#86EFAC] whitespace-nowrap">
                      Dozen (24/37)
                    </div>
                    <div className="text-[11px] font-mono text-[#CBD5E1] mt-0.5 whitespace-nowrap">
                      {formatTakaWhole(displayedStep.dozenReturn, cur)}
                    </div>
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#34D399] whitespace-nowrap shrink-0">
                    {formatTakaSigned(
                      strategyMode === 'flat'
                        ? displayedStep.dozenNetThisSpin
                        : displayedStep.dozenNetOverall,
                      cur
                    )}
                  </div>
                </div>

                <div className="rounded-lg p-3.5 bg-[#083344]/45 border border-[#06B6D4]/35 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#67E8F9] flex items-center gap-1.5 whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      Zero (1/37)
                    </div>
                    <div className="text-[11px] font-mono text-[#CBD5E1] mt-0.5 whitespace-nowrap">
                      {formatTakaWhole(displayedStep.zeroReturn, cur)}
                    </div>
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#22D3EE] whitespace-nowrap shrink-0">
                    {formatTakaSigned(
                      strategyMode === 'flat'
                        ? displayedStep.zeroNetThisSpin
                        : displayedStep.zeroNetOverall,
                      cur
                    )}
                  </div>
                </div>

                <div className="rounded-lg p-3.5 bg-[#450A0A]/40 border border-[#EF4444]/35 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#FCA5A5] whitespace-nowrap">
                      Miss (12/37)
                    </div>
                    <div className="text-[11px] font-mono text-[#CBD5E1] mt-0.5 whitespace-nowrap">
                      {cur}0
                    </div>
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#F87171] whitespace-nowrap shrink-0">
                    -{formatTakaWhole(displayedStep.totalBet, cur)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg p-6 bg-[#0A0E1B] border border-[#2A2336] text-center text-xs font-mono text-[#94A3B8] whitespace-nowrap">
                Min {formatTakaWhole(chipUnit * 5, cur)}
              </div>
            )}
          </div>

          {strategyMode !== 'flat' && chartData.length > 0 && (
            <div className="pt-3 border-t border-[#232A3E]">
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                    <CartesianGrid stroke="#232A3E" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="#64748B"
                      tick={{ fill: '#CBD5E1', fontSize: 10.5, fontFamily: 'JetBrains Mono' }}
                    />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fill: '#94A3B8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B0F1D',
                        borderColor: '#4A2436',
                        borderRadius: '8px',
                        color: '#F1F5F9',
                        fontSize: '12px',
                      }}
                      formatter={(value: unknown, name: unknown) => [
                        formatTakaWhole(Number(value) || 0, cur),
                        name === 'bet' ? 'Total Bet' : 'Cumulative',
                      ]}
                    />
                    <Bar dataKey="bet" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                    <Bar dataKey="cumulative" fill="#7C3AED" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Recovery Steps Table */}
      {strategyMode !== 'flat' && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#232A3E] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white whitespace-nowrap">
              Recovery Steps ({plan.steps.length})
            </h2>
            <span className="text-xs font-mono font-semibold text-[#34D399] whitespace-nowrap">
              {formatTakaWhole(plan.totalUsedBySteps, cur)} / {formatTakaWhole(plan.deposit, cur)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
              <thead>
                <tr className="bg-[#0B101E] text-[#94A3B8] border-b border-[#2A2336] whitespace-nowrap">
                  <th className="py-3 px-4 font-semibold">Step</th>
                  <th className="py-3 px-4 font-semibold text-right">Dozen 1</th>
                  <th className="py-3 px-4 font-semibold text-right">Dozen 2</th>
                  <th className="py-3 px-4 font-semibold text-right">Zero (0)</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Cumulative</th>
                  <th className="py-3 px-4 font-semibold text-right">Reserve</th>
                  <th className="py-3 px-4 font-semibold text-right">Dozen Net</th>
                  <th className="py-3 px-4 font-semibold text-right">Zero Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2438]">
                {plan.steps.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center font-mono text-[#94A3B8]">
                      Min {formatTakaWhole(chipUnit * 5, cur)}
                    </td>
                  </tr>
                ) : (
                  plan.steps.map((step, idx) => {
                    const isSelected = idx === activeStepIndex;
                    return (
                      <tr
                        key={step.stepNumber}
                        onClick={() => setActiveStepIndex(idx)}
                        className={`cursor-pointer transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#DC2626]/20 text-white'
                            : 'hover:bg-[#1A1F33]/80 text-[#E2E8F0]'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-[#FCA5A5]">
                          #{String(step.stepNumber).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right">
                          {formatTakaWhole(step.dozenBet, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right">
                          {formatTakaWhole(step.dozenBet, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-[#FCD34D] font-semibold">
                          {formatTakaWhole(step.zeroBet, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right font-bold text-white">
                          {formatTakaWhole(step.totalBet, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-[#C084FC]">
                          {formatTakaWhole(step.cumulativeRisk, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-[#CBD5E1]">
                          {formatTakaWhole(step.remainingReserve, cur)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right font-bold text-[#34D399]">
                          {formatTakaSigned(step.dozenNetOverall, cur)}
                        </td>
                        <td
                          className={`py-3 px-4 font-mono tabular-nums text-right font-semibold ${
                            step.isZeroCoveredOverall ? 'text-[#22D3EE]' : 'text-[#FBBF24]'
                          }`}
                        >
                          {formatTakaSigned(step.zeroNetOverall, cur)}
                        </td>
                      </tr>
                    );
                  })
                )}

                {plan.nextStepPreview && (
                  <tr className="bg-[#161224]/70 text-[#94A3B8] border-t border-dashed border-[#4A2030] whitespace-nowrap">
                    <td className="py-3 px-4 font-mono">
                      #{String(plan.nextStepPreview.stepNumber).padStart(2, '0')}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">
                      {formatTakaWhole(plan.nextStepPreview.dozenBet, cur)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">
                      {formatTakaWhole(plan.nextStepPreview.dozenBet, cur)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">
                      {formatTakaWhole(plan.nextStepPreview.zeroBet, cur)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">
                      {formatTakaWhole(plan.nextStepPreview.totalBet, cur)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-[#FDE68A] font-semibold">
                      {formatTakaWhole(plan.nextStepPreview.cumulativeRisk, cur)}
                    </td>
                    <td colSpan={3} className="py-3 px-4 text-right text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => setDepositInput(plan.nextStepPreview!.cumulativeRisk)}
                        className="px-2.5 py-1 rounded bg-[#263149] hover:bg-[#DC2626] text-white font-mono font-semibold transition-colors"
                      >
                        {formatTakaWhole(plan.nextStepPreview.cumulativeRisk, cur)}
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Equal Bet Splits */}
      {flatComparisonCards.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-white whitespace-nowrap">Equal Bets</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {flatComparisonCards.map((opt) => {
              const isActive =
                strategyMode === 'flat' && customSpinCount === opt.spinCount;
              return (
                <button
                  key={opt.spinCount}
                  type="button"
                  onClick={() => {
                    setStrategyMode('flat');
                    setCustomSpinCount(opt.spinCount);
                  }}
                  className={`text-left rounded-xl p-4 border transition-all ${
                    isActive
                      ? 'bg-[#DC2626]/20 border-[#EF4444]'
                      : 'surface-panel hover:border-[#EF4444]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-extrabold font-mono text-white whitespace-nowrap">
                      {opt.spinCount} Bets
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#059669]/25 border border-[#34D399]/35 text-[11px] font-mono font-bold text-[#6EE7B7] whitespace-nowrap">
                      {formatTakaWhole(opt.step.totalBet, cur)}/spin
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center bg-[#0A0E1B]/80 rounded-lg p-2.5 border border-[#232A3E]">
                    <div>
                      <div className="text-[10px] text-[#94A3B8] whitespace-nowrap">D1</div>
                      <div className="font-mono font-bold text-xs text-white mt-0.5 whitespace-nowrap">
                        {formatTakaWhole(opt.step.dozenBet, cur)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#94A3B8] whitespace-nowrap">D2</div>
                      <div className="font-mono font-bold text-xs text-white mt-0.5 whitespace-nowrap">
                        {formatTakaWhole(opt.step.dozenBet, cur)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#FCD34D] whitespace-nowrap">0</div>
                      <div className="font-mono font-bold text-xs text-[#FCD34D] mt-0.5 whitespace-nowrap">
                        {formatTakaWhole(opt.step.zeroBet, cur)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#34D399] whitespace-nowrap">
                      {formatTakaSigned(opt.step.dozenNetThisSpin, cur)}
                    </span>
                    <span className="text-[#FDE68A] whitespace-nowrap">
                      {formatTakaWhole(opt.reserve, cur)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 90 DAYS Table */}
      {entries.length > 0 && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#232A3E] flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-white whitespace-nowrap">90 DAYS Matrix</h2>
            <div className="inline-flex p-0.5 rounded-lg bg-[#0A0E1B] border border-[#2A2336]">
              <button
                type="button"
                onClick={() => setProgressionSlice('tier1')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  progressionSlice === 'tier1'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                TIRE-1 (1-60)
              </button>
              <button
                type="button"
                onClick={() => setProgressionSlice('all')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  progressionSlice === 'all'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                All ({entries.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[#0B101E] text-[#94A3B8] border-b border-[#2A2336] whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Serial</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Balance</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Target</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Dozens</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Zero (0)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Equal Bets</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Steps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2438] whitespace-nowrap">
                {progressionRows.map((row) => (
                  <tr
                    key={row.serialNumber}
                    onClick={() => {
                      setDepositInput(row.bankroll);
                      setStrategyMode('target');
                      setActiveStepIndex(0);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`cursor-pointer transition-colors ${
                      row.status === 'Completed'
                        ? 'bg-[#4C1D95]/25 hover:bg-[#5B21B6]/35'
                        : 'hover:bg-[#1A1F33]/80'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono font-bold text-[#FCA5A5]">
                      #{String(row.serialNumber).padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-white font-semibold">
                      {formatTakaWhole(row.bankroll, cur)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#34D399] font-semibold">
                      +{formatTakaWhole(row.targetAdditional, cur)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#E2E8F0]">
                      {formatTakaWhole(row.dozenBet, cur)} × 2
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#FCD34D] font-semibold">
                      {formatTakaWhole(row.zeroBet, cur)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-bold text-white">
                      {formatTakaWhole(row.totalBet, cur)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#C084FC] font-semibold">
                      {row.flatSpinsCount}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#67E8F9] font-semibold">
                      {row.recoveryStepsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
