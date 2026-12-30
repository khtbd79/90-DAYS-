import Decimal from 'decimal.js';
import type { CalculatedEntry } from '../types/progression';

const RDec = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
});

export type InsuranceMode = 'spin' | 'full';
export type RouletteStrategyMode = 'target' | 'max-steps' | 'flat';
export type DozenSelection = [1 | 2 | 3, 1 | 2 | 3];

export interface RouletteBetStep {
  stepNumber: number;
  dozenBet: string; // Stake on EACH selected dozen (strict multiple of unit)
  zeroBet: string; // Stake on 0 (strict multiple of unit)
  totalBet: string; // 2 * dozenBet + zeroBet
  cumulativeRisk: string; // Sum of totalBet from step 1..stepNumber
  remainingReserve: string; // deposit - cumulativeRisk
  dozenReturn: string; // 3 * dozenBet
  dozenNetThisSpin: string; // dozenReturn - totalBet
  dozenNetOverall: string; // dozenReturn - cumulativeRisk
  zeroReturn: string; // 36 * zeroBet
  zeroNetThisSpin: string; // zeroReturn - totalBet
  zeroNetOverall: string; // zeroReturn - cumulativeRisk
  isZeroCoveredThisSpin: boolean;
  isZeroCoveredOverall: boolean;
  fitsDeposit: boolean;
  // Numeric helpers for chart rendering only
  totalBetNum: number;
  cumulativeRiskNum: number;
  dozenNetOverallNum: number;
}

export interface RoulettePlanResult {
  deposit: string; // Snapped to unit (no fractional Taka)
  rawDeposit: string;
  depositRemainder: string; // Loose leftover below unit (if user typed e.g. 1003 with unit 5)
  unit: string;
  targetPercent: string;
  targetProfitPerWin: string; // Strict multiple of unit
  insuranceMode: InsuranceMode;
  steps: RouletteBetStep[]; // Steps that fit strictly inside deposit
  nextStepPreview: RouletteBetStep | null; // Next step that would require higher deposit
  totalUsedBySteps: string;
  remainingReserve: string;
  // Flat equal-spin calculations at the base target stake
  flatTargetBet: RouletteBetStep | null;
  flatBetsPossible: number;
  flatTotalUsed: string;
  flatRemainingReserve: string;
  // Fixed N equal spins splitter
  customFlatSplit: {
    spinCount: number;
    perSpinBudget: string;
    step: RouletteBetStep | null;
    totalUsed: string;
    remainingReserve: string;
  };
  // Wheel probability metrics (European single-zero roulette: 37 pockets)
  coveragePercent: string;
  dozenWinProbPercent: string;
  zeroProbPercent: string;
  lossProbPercent: string;
  houseEdgePercent: string;
}

export interface ProgressionRouletteRow {
  serialNumber: number;
  blockNumber: number;
  bankroll: string;
  targetAdditional: string;
  afterWin: string;
  dozenBet: string;
  zeroBet: string;
  totalBet: string;
  dozenNet: string;
  zeroNet: string;
  flatSpinsCount: number;
  recoveryStepsCount: number;
  status: CalculatedEntry['status'];
}

function toDec(value: string | number | undefined, fallback = '0'): Decimal {
  if (value === undefined || value === null || value === '') return new RDec(fallback);
  const cleaned = String(value).replace(/,/g, '').trim();
  if (!cleaned) return new RDec(fallback);
  try {
    const d = new RDec(cleaned);
    return d.isFinite() ? d : new RDec(fallback);
  } catch {
    return new RDec(fallback);
  }
}

export function normalizeChipUnit(unitVal: string | number): Decimal {
  const parsed = toDec(unitVal, '5');
  // Force strictly positive whole integer unit so loose/fractional Taka never appears
  if (parsed.lessThan(1)) return new RDec(5);
  return parsed.floor();
}

export function floorToUnit(val: Decimal, unit: Decimal): Decimal {
  if (val.lessThanOrEqualTo(0)) return new RDec(0);
  return val.dividedBy(unit).floor().times(unit);
}

export function ceilToUnit(val: Decimal, unit: Decimal): Decimal {
  if (val.lessThanOrEqualTo(0)) return new RDec(0);
  return val.dividedBy(unit).ceil().times(unit);
}

export function roundToUnit(val: Decimal, unit: Decimal): Decimal {
  if (val.lessThanOrEqualTo(0)) return new RDec(0);
  return val.dividedBy(unit).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).times(unit);
}

/**
 * Finds the minimal whole-multiple-of-`unit` pair (D, Z) for a single spin such that:
 * 1) Dozen hit yields at least `requiredNetProfit` over `cumulativeLoss`
 *    (i.e. 3D - (2D + Z) - cumulativeLoss >= requiredNetProfit  =>  D - Z >= cumulativeLoss + requiredNetProfit)
 * 2) Zero (0) insurance holds:
 *    - 'spin' mode: 36Z >= 2D + Z  =>  35Z >= 2D
 *    - 'full' mode: 36Z >= cumulativeLoss + 2D + Z  =>  35Z >= cumulativeLoss + 2D
 */
export function solveOptimalZeroInsuredBet(
  cumulativeLoss: Decimal,
  requiredNetProfit: Decimal,
  unit: Decimal,
  insuranceMode: InsuranceMode,
  stepNumber: number,
  deposit: Decimal
): RouletteBetStep {
  const minTargetGain = cumulativeLoss.plus(Decimal.max(requiredNetProfit, unit));
  let zeroBet = unit;
  let dozenBet = Decimal.max(unit, ceilToUnit(minTargetGain.plus(zeroBet), unit));

  // Bounded exact convergence (each +unit on Z gains +35*unit on 36Z vs at most +2*unit on 2D)
  for (let i = 0; i < 10000; i++) {
    const totalBet = dozenBet.times(2).plus(zeroBet);
    const zeroReturn = zeroBet.times(36);
    const requiredZeroReturn =
      insuranceMode === 'full' ? cumulativeLoss.plus(totalBet) : totalBet;

    if (zeroReturn.greaterThanOrEqualTo(requiredZeroReturn)) {
      break;
    }
    zeroBet = zeroBet.plus(unit);
    dozenBet = Decimal.max(unit, ceilToUnit(minTargetGain.plus(zeroBet), unit));
  }

  return buildStepObject(stepNumber, dozenBet, zeroBet, cumulativeLoss, deposit);
}

/**
 * Given a fixed per-spin budget (snapped to unit), finds the largest whole-unit
 * 2-Dozen + Zero-Insured bet fitting inside `perSpinBudget`.
 */
export function solveBetForFixedBudget(
  perSpinBudget: Decimal,
  unit: Decimal,
  stepNumber: number,
  totalDeposit: Decimal
): RouletteBetStep | null {
  const budget = floorToUnit(perSpinBudget, unit);
  // Minimum viable profitable bet with Zero insurance is D=2*unit, Z=unit => total=5*unit
  if (budget.lessThan(unit.times(5))) return null;

  // Classic break-even ratio: 35Z >= 2D and 2D + Z <= budget
  // Since total <= 36Z when 35Z >= 2D, exact starting Z is ceil(budget / 36) floored to unit
  let bestD = new RDec(0);
  let bestZ = new RDec(0);
  let bestTotal = new RDec(0);

  // Search Z values from minimum unit upward while total fits budget
  const maxPossibleZ = floorToUnit(budget.dividedBy(3), unit);
  for (let z = unit; z.lessThanOrEqualTo(maxPossibleZ); z = z.plus(unit)) {
    const remainingForDozens = budget.minus(z);
    if (remainingForDozens.lessThan(unit.times(2))) break;

    // Largest D that fits budget
    const maxDByBudget = floorToUnit(remainingForDozens.dividedBy(2), unit);
    // Largest D covered by Zero insurance (35Z >= 2D => D <= 17.5Z)
    const maxDByInsurance = floorToUnit(z.times(35).dividedBy(2), unit);
    const d = Decimal.min(maxDByBudget, maxDByInsurance);

    // Ensure hitting a dozen actually produces positive profit (D > Z)
    if (d.lessThanOrEqualTo(z)) continue;

    const total = d.times(2).plus(z);
    if (
      total.lessThanOrEqualTo(budget) &&
      (total.greaterThan(bestTotal) || (total.equals(bestTotal) && d.greaterThan(bestD)))
    ) {
      bestD = d;
      bestZ = z;
      bestTotal = total;
    }
  }

  if (bestTotal.isZero()) return null;
  return buildStepObject(stepNumber, bestD, bestZ, new RDec(0), totalDeposit);
}

function buildStepObject(
  stepNumber: number,
  dozenBet: Decimal,
  zeroBet: Decimal,
  previousCumulative: Decimal,
  deposit: Decimal
): RouletteBetStep {
  const totalBet = dozenBet.times(2).plus(zeroBet);
  const cumulativeRisk = previousCumulative.plus(totalBet);
  const remainingReserve = deposit.minus(cumulativeRisk);

  const dozenReturn = dozenBet.times(3);
  const dozenNetThisSpin = dozenReturn.minus(totalBet);
  const dozenNetOverall = dozenReturn.minus(cumulativeRisk);

  const zeroReturn = zeroBet.times(36);
  const zeroNetThisSpin = zeroReturn.minus(totalBet);
  const zeroNetOverall = zeroReturn.minus(cumulativeRisk);

  return {
    stepNumber,
    dozenBet: dozenBet.toFixed(0),
    zeroBet: zeroBet.toFixed(0),
    totalBet: totalBet.toFixed(0),
    cumulativeRisk: cumulativeRisk.toFixed(0),
    remainingReserve: remainingReserve.toFixed(0),
    dozenReturn: dozenReturn.toFixed(0),
    dozenNetThisSpin: dozenNetThisSpin.toFixed(0),
    dozenNetOverall: dozenNetOverall.toFixed(0),
    zeroReturn: zeroReturn.toFixed(0),
    zeroNetThisSpin: zeroNetThisSpin.toFixed(0),
    zeroNetOverall: zeroNetOverall.toFixed(0),
    isZeroCoveredThisSpin: zeroNetThisSpin.greaterThanOrEqualTo(0),
    isZeroCoveredOverall: zeroNetOverall.greaterThanOrEqualTo(0),
    fitsDeposit: cumulativeRisk.lessThanOrEqualTo(deposit),
    totalBetNum: totalBet.toNumber(),
    cumulativeRiskNum: cumulativeRisk.toNumber(),
    dozenNetOverallNum: dozenNetOverall.toNumber(),
  };
}

/**
 * Generates the complete Roulette 2-Dozen + Zero Insurance plan strictly in whole multiples of `unit`.
 */
export function buildRoulettePlan(params: {
  rawDeposit: string | number;
  unit: string | number;
  targetPercent: string | number;
  insuranceMode: InsuranceMode;
  strategyMode: RouletteStrategyMode;
  customSpinCount?: number;
}): RoulettePlanResult {
  const unit = normalizeChipUnit(params.unit);
  const rawDepositDec = Decimal.max(0, toDec(params.rawDeposit, '1000'));
  const deposit = floorToUnit(rawDepositDec, unit);
  const depositRemainder = rawDepositDec.minus(deposit);

  const rawRate = toDec(params.targetPercent, '6');
  const safeRate = rawRate.greaterThan(0) ? rawRate : new RDec(6);

  // Target profit per win: in 'max-steps' mode use smallest unit (maximum recovery steps!)
  const rawTargetProfit = deposit.times(safeRate).dividedBy(100);
  const targetProfit =
    params.strategyMode === 'max-steps'
      ? unit
      : Decimal.max(unit, roundToUnit(rawTargetProfit, unit));

  const steps: RouletteBetStep[] = [];
  let nextStepPreview: RouletteBetStep | null = null;
  let cumulative = new RDec(0);

  // Generate recovery steps strictly fitting within deposit + 1 preview step
  const maxStepsCap = 12;
  for (let s = 1; s <= maxStepsCap; s++) {
    if (deposit.lessThan(unit.times(5))) break;
    const candidate = solveOptimalZeroInsuredBet(
      cumulative,
      targetProfit,
      unit,
      params.insuranceMode,
      s,
      deposit
    );
    if (candidate.fitsDeposit) {
      steps.push(candidate);
      cumulative = cumulative.plus(toDec(candidate.totalBet));
    } else {
      nextStepPreview = candidate;
      break;
    }
  }

  // Flat target bet (equal stake for hitting the target profit on each win)
  const flatTargetBet =
    deposit.greaterThanOrEqualTo(unit.times(5))
      ? solveOptimalZeroInsuredBet(
          new RDec(0),
          Decimal.max(unit, roundToUnit(rawTargetProfit, unit)),
          unit,
          params.insuranceMode,
          1,
          deposit
        )
      : null;

  const flatTargetTotal = flatTargetBet ? toDec(flatTargetBet.totalBet) : new RDec(0);
  const flatBetsPossible =
    flatTargetBet && flatTargetTotal.greaterThan(0)
      ? deposit.dividedBy(flatTargetTotal).floor().toNumber()
      : 0;
  const flatTotalUsed = flatTargetTotal.times(flatBetsPossible);
  const flatRemainingReserve = deposit.minus(flatTotalUsed);

  // Custom N equal spins split
  const desiredSpins = Math.max(1, Math.min(50, Math.floor(params.customSpinCount || 5)));
  const maxAffordableFlatSpins = deposit.dividedBy(unit.times(5)).floor().toNumber();
  const safeSpins = maxAffordableFlatSpins >= 1 ? Math.min(desiredSpins, maxAffordableFlatSpins) : desiredSpins;
  const perSpinBudget =
    safeSpins > 0 ? floorToUnit(deposit.dividedBy(safeSpins), unit) : new RDec(0);
  const customStep = solveBetForFixedBudget(perSpinBudget, unit, 1, deposit);
  const customUsed = customStep ? toDec(customStep.totalBet).times(safeSpins) : new RDec(0);
  const customReserve = deposit.minus(customUsed);

  return {
    deposit: deposit.toFixed(0),
    rawDeposit: rawDepositDec.toFixed(0),
    depositRemainder: depositRemainder.toDecimalPlaces(2).toFixed(),
    unit: unit.toFixed(0),
    targetPercent: safeRate.toFixed(),
    targetProfitPerWin: targetProfit.toFixed(0),
    insuranceMode: params.insuranceMode,
    steps,
    nextStepPreview,
    totalUsedBySteps: cumulative.toFixed(0),
    remainingReserve: deposit.minus(cumulative).toFixed(0),
    flatTargetBet,
    flatBetsPossible,
    flatTotalUsed: flatTotalUsed.toFixed(0),
    flatRemainingReserve: flatRemainingReserve.toFixed(0),
    customFlatSplit: {
      spinCount: safeSpins,
      perSpinBudget: perSpinBudget.toFixed(0),
      step: customStep,
      totalUsed: customUsed.toFixed(0),
      remainingReserve: customReserve.toFixed(0),
    },
    coveragePercent: ((25 / 37) * 100).toFixed(2),
    dozenWinProbPercent: ((24 / 37) * 100).toFixed(2),
    zeroProbPercent: ((1 / 37) * 100).toFixed(2),
    lossProbPercent: ((12 / 37) * 100).toFixed(2),
    houseEdgePercent: ((1 / 37) * 100).toFixed(2),
  };
}

/**
 * Maps each `90 DAYS` entry directly to its corresponding whole-unit 2-Dozen + Zero bet.
 */
export function buildProgressionRouletteRows(
  entries: CalculatedEntry[],
  unitVal: string | number,
  insuranceMode: InsuranceMode,
  limit = 60
): ProgressionRouletteRow[] {
  const unit = normalizeChipUnit(unitVal);
  const subset = entries.slice(0, limit);

  return subset.map((entry) => {
    const bankroll = floorToUnit(toDec(entry.currentAmount), unit);
    const targetAdd = Decimal.max(unit, roundToUnit(toDec(entry.additionalAmount), unit));
    const step = solveOptimalZeroInsuredBet(
      new RDec(0),
      targetAdd,
      unit,
      insuranceMode,
      1,
      bankroll
    );
    const totalBet = toDec(step.totalBet);
    const flatSpinsCount = totalBet.greaterThan(0)
      ? bankroll.dividedBy(totalBet).floor().toNumber()
      : 0;

    // Count how many recovery steps fit at this bankroll for this target
    let cum = new RDec(0);
    let recCount = 0;
    for (let s = 1; s <= 12; s++) {
      const cand = solveOptimalZeroInsuredBet(cum, targetAdd, unit, insuranceMode, s, bankroll);
      if (cand.fitsDeposit) {
        recCount++;
        cum = cum.plus(toDec(cand.totalBet));
      } else {
        break;
      }
    }

    return {
      serialNumber: entry.serialNumber,
      blockNumber: entry.blockNumber,
      bankroll: bankroll.toFixed(0),
      targetAdditional: targetAdd.toFixed(0),
      afterWin: entry.newAmount,
      dozenBet: step.dozenBet,
      zeroBet: step.zeroBet,
      totalBet: step.totalBet,
      dozenNet: step.dozenNetThisSpin,
      zeroNet: step.zeroNetThisSpin,
      flatSpinsCount,
      recoveryStepsCount: recCount,
      status: entry.status,
    };
  });
}

export function formatTakaSigned(value: string | number, currencySymbol = '৳'): string {
  const d = toDec(value, '0');
  const abs = d.abs().toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (d.greaterThan(0)) return `+${currencySymbol}${abs}`;
  if (d.lessThan(0)) return `-${currencySymbol}${abs}`;
  return `${currencySymbol}${abs}`;
}

export function formatTakaWhole(value: string | number, currencySymbol = '৳'): string {
  const d = toDec(value, '0');
  const abs = d.abs().toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return d.isNegative() ? `-${currencySymbol}${abs}` : `${currencySymbol}${abs}`;
}
