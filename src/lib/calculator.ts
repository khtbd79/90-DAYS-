import Decimal from 'decimal.js';
import type {
  AppSettings,
  BlockSummary,
  CalculatedEntry,
  DailyProgressRow,
  EntryOverride,
  OverallSummary,
  WeeklyProgressRow,
} from '../types/progression';

// High-precision decimal arithmetic with Excel-matching ROUND half-away-from-zero
const ExcelDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
});

export function parseDecimalSafe(value: string | number | undefined, fallback = '0'): Decimal {
  if (value === undefined || value === null || value === '') {
    return new ExcelDecimal(fallback);
  }
  const cleaned = String(value).replace(/,/g, '').trim();
  if (!cleaned) return new ExcelDecimal(fallback);
  try {
    const d = new ExcelDecimal(cleaned);
    if (!d.isFinite()) return new ExcelDecimal(fallback);
    return d;
  } catch {
    return new ExcelDecimal(fallback);
  }
}

export function isValidPositiveDecimal(value: string, allowZero = false): boolean {
  const cleaned = value.replace(/,/g, '').trim();
  if (!cleaned) return false;
  try {
    const d = new ExcelDecimal(cleaned);
    if (!d.isFinite()) return false;
    return allowZero ? d.greaterThanOrEqualTo(0) : d.greaterThan(0);
  } catch {
    return false;
  }
}

export function hasConfiguredInitialAmount(settings: AppSettings): boolean {
  if (!settings.initialAmount || !settings.initialAmount.trim()) return false;
  return isValidPositiveDecimal(settings.initialAmount, false);
}

/**
 * Snaps ANY amount strictly to the nearest multiple of roundingUnit (default 5).
 * Ensures zero loose values like 1,2,3,4,6,7,8,9,11,12,13,14,16,17 or decimals.
 * Example (unit = 5): 503 -> 505, 502 -> 500, 27.5 -> 30, 26.25 -> 25.
 */
export function snapToRoundingUnit(
  valueStr: string | number,
  roundingUnitStr: string
): string {
  const value = parseDecimalSafe(valueStr, '0');
  const rawUnit = parseDecimalSafe(roundingUnitStr, '5');
  const unit = rawUnit.greaterThan(0) ? rawUnit : new ExcelDecimal(5);
  const multiple = value.dividedBy(unit).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return multiple.times(unit).toFixed();
}

/**
 * Exact Excel formula with strict multiple-of-unit enforcement:
 * Current Amount = ROUND(rawCurrent / roundingUnit, 0) * roundingUnit
 * Additional Amount = ROUND(Current Amount * (percentageRate / 100) / roundingUnit, 0) * roundingUnit
 * New Amount = Current Amount + Additional Amount
 */
export function computeSingleStep(
  currentAmountStr: string,
  percentageRateStr: string,
  roundingUnitStr: string
): {
  currentAmount: string;
  percentageAmount: string;
  unroundedMultiple: string;
  roundedMultiple: string;
  roundedAmount: string;
  additionalAmount: string;
  newAmount: string;
} {
  const rawUnit = parseDecimalSafe(roundingUnitStr, '5');
  const unit = rawUnit.greaterThan(0) ? rawUnit : new ExcelDecimal(5);
  const rate = parseDecimalSafe(percentageRateStr, '6');

  // Guarantee starting/current amount has no loose digits (strict multiple of unit)
  const current = parseDecimalSafe(snapToRoundingUnit(currentAmountStr, unit.toFixed()), '0');

  const percentageAmount = current.times(rate).dividedBy(100);
  const unroundedMultiple = percentageAmount.dividedBy(unit);
  const roundedMultiple = unroundedMultiple.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const roundedAmount = roundedMultiple.times(unit);
  const additionalAmount = roundedAmount;
  const newAmount = current.plus(additionalAmount);

  return {
    currentAmount: current.toFixed(),
    percentageAmount: percentageAmount.toFixed(),
    unroundedMultiple: unroundedMultiple.toFixed(),
    roundedMultiple: roundedMultiple.toFixed(),
    roundedAmount: roundedAmount.toFixed(),
    additionalAmount: additionalAmount.toFixed(),
    newAmount: newAmount.toFixed(),
  };
}

function addDaysToIsoDate(isoDate: string, daysToAdd: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month, day));
  date.setUTCDate(date.getUTCDate() + daysToAdd);
  return date.toISOString().slice(0, 10);
}

export function padSerial(serial: number, totalEntries = 180): string {
  const width = Math.max(2, String(totalEntries).length);
  return String(serial).padStart(width, '0');
}

export function formatTireTitle(tireNumber: number): string {
  return `TIRE-${tireNumber}`;
}

export function formatBlockRange(start: number, end: number): string {
  return `${start}-${end}`;
}

export function calculateProgression(
  settings: AppSettings,
  overridesMap: Map<number, EntryOverride>
): CalculatedEntry[] {
  // No demo data: return empty list until user explicitly sets a positive starting amount
  if (!hasConfiguredInitialAmount(settings)) {
    return [];
  }

  const blocksCount = Math.max(1, Math.min(12, Math.floor(settings.numberOfBlocks || 3)));
  const perBlock = Math.max(1, Math.min(500, Math.floor(settings.entriesPerBlock || 60)));
  const totalEntries = blocksCount * perBlock;
  const durationDays = Math.max(1, Math.floor(settings.targetDurationDays || 90));

  const entries: CalculatedEntry[] = [];
  let runningPreviousEnding = snapToRoundingUnit(settings.initialAmount, settings.roundingUnit);

  for (let serial = 1; serial <= totalEntries; serial++) {
    const blockNumber = Math.ceil(serial / perBlock);
    const indexInBlock = ((serial - 1) % perBlock) + 1;
    const override = overridesMap.get(serial);

    const linkedCurrentAmount = runningPreviousEnding;
    const hasManualOverride =
      override?.manualAmount !== undefined &&
      override.manualAmount !== '' &&
      isValidPositiveDecimal(override.manualAmount, true);

    const activeCurrentAmount = hasManualOverride
      ? snapToRoundingUnit(override!.manualAmount!, settings.roundingUnit)
      : linkedCurrentAmount;

    const step = computeSingleStep(
      activeCurrentAmount,
      settings.percentageRate,
      settings.roundingUnit
    );

    const scheduledDay = Math.min(
      durationDays,
      Math.floor(((serial - 1) * durationDays) / totalEntries) + 1
    );
    const scheduledDate = addDaysToIsoDate(settings.startDate, scheduledDay - 1);

    const entry: CalculatedEntry = {
      serialNumber: serial,
      blockNumber,
      indexInBlock,
      previousAmount: serial === 1 ? '0' : runningPreviousEnding,
      linkedCurrentAmount,
      currentAmount: step.currentAmount,
      isOverridden: hasManualOverride,
      percentageAmount: step.percentageAmount,
      unroundedMultiple: step.unroundedMultiple,
      roundedMultiple: step.roundedMultiple,
      roundedAmount: step.roundedAmount,
      additionalAmount: step.additionalAmount,
      newAmount: step.newAmount,
      status: override?.status ?? 'Pending',
      note: override?.note ?? '',
      scheduledDay,
      scheduledDate,
      updatedAt: override?.updatedAt,
      currentNumeric: Number(step.currentAmount),
      additionalNumeric: Number(step.additionalAmount),
      newNumeric: Number(step.newAmount),
    };

    entries.push(entry);
    runningPreviousEnding = step.newAmount;
  }

  return entries;
}

export function calculateSummary(
  entries: CalculatedEntry[],
  settings: AppSettings
): OverallSummary {
  const blocksCount = Math.max(1, Math.min(12, Math.floor(settings.numberOfBlocks || 3)));
  const perBlock = Math.max(1, Math.min(500, Math.floor(settings.entriesPerBlock || 60)));
  const configured = hasConfiguredInitialAmount(settings);
  const initialDec = configured
    ? parseDecimalSafe(snapToRoundingUnit(settings.initialAmount, settings.roundingUnit), '0')
    : new ExcelDecimal(0);

  let totalAdditional = new ExcelDecimal(0);
  let completedAdditional = new ExcelDecimal(0);
  let completedCount = 0;
  let pendingCount = 0;
  let skippedCount = 0;
  let latestCompleted: CalculatedEntry | null = null;

  const blockMap = new Map<number, CalculatedEntry[]>();
  for (let b = 1; b <= blocksCount; b++) {
    blockMap.set(b, []);
  }

  for (const entry of entries) {
    totalAdditional = totalAdditional.plus(parseDecimalSafe(entry.additionalAmount));
    if (entry.status === 'Completed') {
      completedCount++;
      completedAdditional = completedAdditional.plus(parseDecimalSafe(entry.additionalAmount));
      latestCompleted = entry;
    } else if (entry.status === 'Skipped') {
      skippedCount++;
    } else {
      pendingCount++;
    }
    const list = blockMap.get(entry.blockNumber);
    if (list) list.push(entry);
  }

  const blocks: BlockSummary[] = [];
  for (let b = 1; b <= blocksCount; b++) {
    const list = blockMap.get(b) ?? [];
    const startSerial = (b - 1) * perBlock + 1;
    const endSerial = b * perBlock;
    const bStart = list[0]?.currentAmount ?? initialDec.toFixed();
    const bEnd = list[list.length - 1]?.newAmount ?? bStart;

    let bAdd = new ExcelDecimal(0);
    let bCompleted = 0;
    let bPending = 0;
    let bSkipped = 0;

    for (const item of list) {
      bAdd = bAdd.plus(parseDecimalSafe(item.additionalAmount));
      if (item.status === 'Completed') bCompleted++;
      else if (item.status === 'Skipped') bSkipped++;
      else bPending++;
    }

    const total = perBlock;
    const progressPercent = total > 0 ? Math.round((bCompleted / total) * 1000) / 10 : 0;

    blocks.push({
      blockNumber: b,
      title: formatTireTitle(b),
      startSerial,
      endSerial,
      totalEntries: total,
      startingAmount: bStart,
      endingAmount: bEnd,
      totalAdditional: bAdd.toFixed(),
      completedCount: bCompleted,
      pendingCount: bPending,
      skippedCount: bSkipped,
      progressPercent,
      linkedFromBlock: b > 1 ? b - 1 : null,
      linkedToBlock: b < blocksCount ? b + 1 : null,
      startingNumeric: Number(bStart),
      endingNumeric: Number(bEnd),
      totalAdditionalNumeric: Number(bAdd.toFixed()),
    });
  }

  const totalEntries = configured ? entries.length : blocksCount * perBlock;
  const overallProgressPercent =
    totalEntries > 0 ? Math.round((completedCount / totalEntries) * 1000) / 10 : 0;

  const finalProjectedAmount = entries[entries.length - 1]?.newAmount ?? '0';
  const currentCalculatedAmount = latestCompleted
    ? latestCompleted.newAmount
    : entries[0]?.currentAmount ?? '0';
  const currentCalculatedSerial = latestCompleted ? latestCompleted.serialNumber : 0;

  const growthDec =
    configured && initialDec.greaterThan(0)
      ? parseDecimalSafe(finalProjectedAmount).minus(initialDec).dividedBy(initialDec).times(100)
      : new ExcelDecimal(0);

  return {
    initialAmount: initialDec.toFixed(),
    currentCalculatedAmount,
    currentCalculatedSerial,
    finalProjectedAmount,
    totalAdditionalAmount: totalAdditional.toFixed(),
    completedAdditionalAmount: completedAdditional.toFixed(),
    completedCount,
    pendingCount: configured ? pendingCount : 0,
    skippedCount,
    totalEntries,
    overallProgressPercent,
    totalGrowthPercent: growthDec.toFixed(1),
    blocks,
  };
}

export function buildDailyProgress(entries: CalculatedEntry[]): DailyProgressRow[] {
  const byDay = new Map<number, CalculatedEntry[]>();
  for (const e of entries) {
    const arr = byDay.get(e.scheduledDay);
    if (arr) arr.push(e);
    else byDay.set(e.scheduledDay, [e]);
  }

  const rows: DailyProgressRow[] = [];
  const days = Array.from(byDay.keys()).sort((a, b) => a - b);

  for (const day of days) {
    const list = byDay.get(day)!;
    let completedCount = 0;
    let pendingCount = 0;
    let skippedCount = 0;
    let totalAdd = new ExcelDecimal(0);

    for (const item of list) {
      totalAdd = totalAdd.plus(parseDecimalSafe(item.additionalAmount));
      if (item.status === 'Completed') completedCount++;
      else if (item.status === 'Skipped') skippedCount++;
      else pendingCount++;
    }

    rows.push({
      dayNumber: day,
      date: list[0].scheduledDate,
      startSerial: list[0].serialNumber,
      endSerial: list[list.length - 1].serialNumber,
      entryCount: list.length,
      completedCount,
      pendingCount,
      skippedCount,
      startAmount: list[0].currentAmount,
      endAmount: list[list.length - 1].newAmount,
      totalAdditional: totalAdd.toFixed(),
      completionPercent: list.length > 0 ? Math.round((completedCount / list.length) * 100) : 0,
    });
  }

  return rows;
}

export function buildWeeklyProgress(dailyRows: DailyProgressRow[]): WeeklyProgressRow[] {
  const byWeek = new Map<number, DailyProgressRow[]>();
  for (const d of dailyRows) {
    const week = Math.ceil(d.dayNumber / 7);
    const arr = byWeek.get(week);
    if (arr) arr.push(d);
    else byWeek.set(week, [d]);
  }

  const rows: WeeklyProgressRow[] = [];
  const weeks = Array.from(byWeek.keys()).sort((a, b) => a - b);

  for (const week of weeks) {
    const list = byWeek.get(week)!;
    let entryCount = 0;
    let completedCount = 0;
    let pendingCount = 0;
    let skippedCount = 0;
    let totalAdd = new ExcelDecimal(0);

    for (const day of list) {
      entryCount += day.entryCount;
      completedCount += day.completedCount;
      pendingCount += day.pendingCount;
      skippedCount += day.skippedCount;
      totalAdd = totalAdd.plus(parseDecimalSafe(day.totalAdditional));
    }

    rows.push({
      weekNumber: week,
      startDay: list[0].dayNumber,
      endDay: list[list.length - 1].dayNumber,
      startDate: list[0].date,
      endDate: list[list.length - 1].date,
      entryCount,
      completedCount,
      pendingCount,
      skippedCount,
      startAmount: list[0].startAmount,
      endAmount: list[list.length - 1].endAmount,
      totalAdditional: totalAdd.toFixed(),
      completionPercent: entryCount > 0 ? Math.round((completedCount / entryCount) * 100) : 0,
    });
  }

  return rows;
}

/**
 * Formats integer / decimal string cleanly with grouping separators.
 * Rounded amounts are strictly whole multiples of roundingUnit (no decimals/loose digits).
 */
export function formatAmount(
  value: string,
  currencySymbol = '৳',
  maxDecimals = 2
): string {
  const d = parseDecimalSafe(value, '0');
  const abs = d.abs();
  const isNeg = d.isNegative();

  let formatted: string;
  if (abs.isInteger()) {
    formatted = addCommas(abs.toFixed(0));
  } else {
    const fixed = abs.toDecimalPlaces(maxDecimals, Decimal.ROUND_HALF_UP).toFixed(maxDecimals);
    const trimmed = fixed.replace(/\.?0+$/, '');
    const [intPart, fracPart] = trimmed.split('.');
    formatted = fracPart ? `${addCommas(intPart)}.${fracPart}` : addCommas(intPart);
  }

  if (abs.greaterThanOrEqualTo(1e15)) {
    formatted = `${abs.toExponential(3)}`;
  }

  const sign = isNeg ? '-' : '';
  const sym = currencySymbol ? `${currencySymbol}` : '';
  return `${sign}${sym}${formatted}`;
}

export function formatCompactAmount(value: string, currencySymbol = '৳'): string {
  const d = parseDecimalSafe(value, '0');
  const abs = d.abs();
  const sym = currencySymbol || '';
  const sign = d.isNegative() ? '-' : '';

  if (abs.greaterThanOrEqualTo(1e12)) {
    return `${sign}${sym}${abs.dividedBy(1e12).toFixed(2)}T`;
  }
  if (abs.greaterThanOrEqualTo(1e9)) {
    return `${sign}${sym}${abs.dividedBy(1e9).toFixed(2)}B`;
  }
  if (abs.greaterThanOrEqualTo(1e6)) {
    return `${sign}${sym}${abs.dividedBy(1e6).toFixed(2)}M`;
  }
  if (abs.greaterThanOrEqualTo(1e4)) {
    return `${sign}${sym}${abs.dividedBy(1e3).toFixed(1)}K`;
  }
  return formatAmount(value, currencySymbol, 0);
}

export function formatExactDecimal(value: string, maxDecimals = 4): string {
  const d = parseDecimalSafe(value, '0');
  if (d.isInteger()) return addCommas(d.toFixed(0));
  const rounded = d.toDecimalPlaces(maxDecimals, Decimal.ROUND_HALF_UP).toFixed(maxDecimals);
  const trimmed = rounded.replace(/\.?0+$/, '');
  const [intPart, fracPart] = trimmed.split('.');
  return fracPart ? `${addCommas(intPart)}.${fracPart}` : addCommas(intPart);
}

function addCommas(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface VerificationResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}

/**
 * Live invariant verification against the user's ACTUAL active progression (no demo data).
 */
export function runLiveInvariantChecks(
  settings: AppSettings,
  entries: CalculatedEntry[]
): VerificationResult[] {
  if (entries.length === 0) {
    return [];
  }

  const unit = parseDecimalSafe(settings.roundingUnit, '5');
  const safeUnit = unit.greaterThan(0) ? unit : new ExcelDecimal(5);
  const perBlock = Math.max(1, Math.floor(settings.entriesPerBlock || 60));

  const allMultipleOfUnit = entries.every((e) => {
    const curOk = parseDecimalSafe(e.currentAmount).mod(safeUnit).isZero();
    const addOk = parseDecimalSafe(e.additionalAmount).mod(safeUnit).isZero();
    const newOk = parseDecimalSafe(e.newAmount).mod(safeUnit).isZero();
    return curOk && addOk && newOk;
  });

  const allChainLinked = entries.every((e, idx) => {
    if (idx === 0) return true;
    const prev = entries[idx - 1];
    return e.previousAmount === prev.newAmount && (e.isOverridden || e.currentAmount === prev.newAmount);
  });

  const results: VerificationResult[] = [
    {
      name: `All entries strictly multiples of ${safeUnit.toFixed()} (no loose digits)`,
      passed: allMultipleOfUnit,
      expected: `Every value divisible by ${safeUnit.toFixed()}`,
      actual: allMultipleOfUnit ? 'All valid' : 'Mismatch detected',
    },
    {
      name: 'Sequential entry-to-entry chain integrity',
      passed: allChainLinked,
      expected: 'Every entry links from previous ending amount',
      actual: allChainLinked ? `${entries.length} linked entries` : 'Link gap detected',
    },
  ];

  // Check every TIRE boundary (e.g. 60 -> 61, 120 -> 121)
  const blocksCount = Math.max(1, Math.floor(settings.numberOfBlocks || 3));
  for (let b = 1; b < blocksCount; b++) {
    const endIdx = b * perBlock - 1;
    const startIdx = b * perBlock;
    const endEntry = entries[endIdx];
    const startEntry = entries[startIdx];
    if (endEntry && startEntry) {
      const ok = endEntry.newAmount === startEntry.previousAmount;
      results.push({
        name: `TIRE-${b} (#${endEntry.serialNumber}) → TIRE-${b + 1} (#${startEntry.serialNumber}) link`,
        passed: ok,
        expected: formatAmount(endEntry.newAmount, settings.currencySymbol, 0),
        actual: formatAmount(startEntry.previousAmount, settings.currencySymbol, 0),
      });
    }
  }

  return results;
}
