export type EntryStatus = 'Pending' | 'Completed' | 'Skipped';

export interface AppSettings {
  initialAmount: string; // Stored as decimal string to prevent float drift
  percentageRate: string; // e.g. "5" for 5%
  roundingUnit: string; // e.g. "5"
  numberOfBlocks: number; // default 3
  entriesPerBlock: number; // default 60
  currencySymbol: string; // e.g. "" or "$" or "₹"
  startDate: string; // YYYY-MM-DD
  targetDurationDays: number; // default 90
}

export const ORIGINAL_SETTINGS: AppSettings = {
  initialAmount: '',
  percentageRate: '6',
  roundingUnit: '5',
  numberOfBlocks: 3,
  entriesPerBlock: 60,
  currencySymbol: '৳',
  startDate: new Date().toISOString().slice(0, 10),
  targetDurationDays: 90,
};

export interface EntryOverride {
  serialNumber: number;
  status: EntryStatus;
  manualAmount?: string; // Optional override string for Current Amount
  note?: string;
  updatedAt: string;
}

export interface CalculatedEntry {
  serialNumber: number;
  blockNumber: number;
  indexInBlock: number; // 1..entriesPerBlock
  previousAmount: string; // Previous entry's New Amount (or "0" / initial for #1)
  linkedCurrentAmount: string; // Strictly inherited from previous entry's New Amount
  currentAmount: string; // Active starting amount (equals linkedCurrentAmount unless manually overridden)
  isOverridden: boolean;
  percentageAmount: string; // currentAmount * (rate / 100)
  unroundedMultiple: string; // percentageAmount / roundingUnit
  roundedMultiple: string; // ROUND(percentageAmount / roundingUnit, 0)
  roundedAmount: string; // roundedMultiple * roundingUnit
  additionalAmount: string; // Same exact Excel result: ROUND(Current * rate% / unit, 0) * unit
  newAmount: string; // currentAmount + additionalAmount
  status: EntryStatus;
  note: string;
  scheduledDay: number; // 1..targetDurationDays
  scheduledDate: string; // YYYY-MM-DD
  updatedAt?: string;
  // Numeric helpers strictly for chart rendering (never used for formula math!)
  currentNumeric: number;
  additionalNumeric: number;
  newNumeric: number;
}

export interface BlockSummary {
  blockNumber: number;
  title: string;
  startSerial: number;
  endSerial: number;
  totalEntries: number;
  startingAmount: string;
  endingAmount: string;
  totalAdditional: string;
  completedCount: number;
  pendingCount: number;
  skippedCount: number;
  progressPercent: number;
  linkedFromBlock: number | null;
  linkedToBlock: number | null;
  startingNumeric: number;
  endingNumeric: number;
  totalAdditionalNumeric: number;
}

export interface OverallSummary {
  initialAmount: string;
  currentCalculatedAmount: string; // Latest completed entry's New Amount, or initialAmount if none completed
  currentCalculatedSerial: number; // Serial number corresponding to currentCalculatedAmount
  finalProjectedAmount: string; // Entry 180 New Amount
  totalAdditionalAmount: string; // Sum of additional across all entries
  completedAdditionalAmount: string; // Sum of additional across completed entries
  completedCount: number;
  pendingCount: number;
  skippedCount: number;
  totalEntries: number;
  overallProgressPercent: number;
  totalGrowthPercent: string;
  blocks: BlockSummary[];
}

export type HistoryCategory = 'status' | 'amount' | 'settings' | 'backup' | 'note' | 'reset';

export interface HistoryRecord {
  id?: number;
  timestamp: string;
  category: HistoryCategory;
  summary: string;
  serialNumber?: number;
  field: string;
  previousValue: string;
  newValue: string;
}

export interface BackupSnapshot {
  id?: number;
  name: string;
  createdAt: string;
  appVersion: string;
  entryCount: number;
  completedCount: number;
  settings: AppSettings;
  overrides: EntryOverride[];
  history: HistoryRecord[];
}

export interface ExportedBackupFile {
  format: 'TARGET_90_DAYS_BACKUP';
  version: 1;
  exportedAt: string;
  appName: '90 DAYS' | 'TARGET 90 DAYS';
  settings: AppSettings;
  overrides: EntryOverride[];
  history: HistoryRecord[];
}

export interface DailyProgressRow {
  dayNumber: number;
  date: string;
  startSerial: number;
  endSerial: number;
  entryCount: number;
  completedCount: number;
  pendingCount: number;
  skippedCount: number;
  startAmount: string;
  endAmount: string;
  totalAdditional: string;
  completionPercent: number;
}

export interface WeeklyProgressRow {
  weekNumber: number;
  startDay: number;
  endDay: number;
  startDate: string;
  endDate: string;
  entryCount: number;
  completedCount: number;
  pendingCount: number;
  skippedCount: number;
  startAmount: string;
  endAmount: string;
  totalAdditional: string;
  completionPercent: number;
}

export type NavSection =
  | { type: 'dashboard' }
  | { type: 'roulette' }
  | { type: 'block'; blockNumber: number }
  | { type: 'all-entries' }
  | { type: 'reports' }
  | { type: 'history' }
  | { type: 'settings' }
  | { type: 'backup' };

export type ReportTab =
  | 'overall'
  | 'blocks'
  | 'all-entries'
  | 'daily'
  | 'weekly'
  | 'completion';
