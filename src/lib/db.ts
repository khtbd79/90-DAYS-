import {
  ORIGINAL_SETTINGS,
  type AppSettings,
  type BackupSnapshot,
  type EntryOverride,
  type ExportedBackupFile,
  type HistoryRecord,
} from '../types/progression';

const DB_NAME = 'target_90_days_db';
const DB_VERSION = 3;

const STORE_SETTINGS = 'settings';
const STORE_ENTRIES = 'entries';
const STORE_HISTORY = 'history';
const STORE_BACKUPS = 'backups';

const SETTINGS_KEY = 'app_settings';

// Mandatory localStorage keys (works reliably on file:// and Android WebView)
const LS_PREFIX = 'target_90_days_ls_v1:';
const LS_SETTINGS_KEY = `${LS_PREFIX}settings`;
const LS_OVERRIDES_KEY = `${LS_PREFIX}overrides`;
const LS_HISTORY_KEY = `${LS_PREFIX}history`;
const LS_BACKUPS_KEY = `${LS_PREFIX}backups`;
const LS_NEXT_HISTORY_ID = `${LS_PREFIX}next_history_id`;
const LS_NEXT_BACKUP_ID = `${LS_PREFIX}next_backup_id`;

let dbPromise: Promise<IDBDatabase> | null = null;

function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const testKey = `${LS_PREFIX}__probe__`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

function lsReadJson<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function lsWriteJson(key: string, value: unknown): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function lsNextId(counterKey: string, existingIds: number[]): number {
  const stored = lsReadJson<number>(counterKey);
  const maxExisting = existingIds.length > 0 ? Math.max(...existingIds) : 0;
  const next = Math.max(stored ?? 0, maxExisting) + 1;
  lsWriteJson(counterKey, next);
  return next;
}

function loadFromLocalStorage(): {
  hasAny: boolean;
  settings: AppSettings;
  overrides: EntryOverride[];
  history: HistoryRecord[];
  backups: BackupSnapshot[];
} {
  const savedSettings = lsReadJson<AppSettings>(LS_SETTINGS_KEY);
  const overrides = lsReadJson<EntryOverride[]>(LS_OVERRIDES_KEY) ?? [];
  const history = lsReadJson<HistoryRecord[]>(LS_HISTORY_KEY) ?? [];
  const backups = lsReadJson<BackupSnapshot[]>(LS_BACKUPS_KEY) ?? [];

  history.sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  backups.sort((a, b) => (b.id ?? 0) - (a.id ?? 0));

  const mergedSettings: AppSettings = {
    ...ORIGINAL_SETTINGS,
    ...(savedSettings ?? {}),
  };

  return {
    hasAny: Boolean(savedSettings) || overrides.length > 0 || history.length > 0 || backups.length > 0,
    settings: mergedSettings,
    overrides,
    history,
    backups,
  };
}

function syncAllToLocalStorage(
  settings: AppSettings,
  overrides: EntryOverride[],
  history: HistoryRecord[],
  backups?: BackupSnapshot[]
): void {
  lsWriteJson(LS_SETTINGS_KEY, settings);
  lsWriteJson(LS_OVERRIDES_KEY, overrides);
  lsWriteJson(LS_HISTORY_KEY, history);
  if (backups !== undefined) {
    lsWriteJson(LS_BACKUPS_KEY, backups);
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      dbPromise = null;
      reject(err instanceof Error ? err : new Error('Failed to open local IndexedDB database.'));
      return;
    }

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      const tx = (event.target as IDBOpenDBRequest).transaction;
      const oldVersion = event.oldVersion;

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        db.createObjectStore(STORE_ENTRIES, { keyPath: 'serialNumber' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        const historyStore = db.createObjectStore(STORE_HISTORY, {
          keyPath: 'id',
          autoIncrement: true,
        });
        historyStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
        db.createObjectStore(STORE_BACKUPS, {
          keyPath: 'id',
          autoIncrement: true,
        });
      }

      if (oldVersion < 3 && tx && db.objectStoreNames.contains(STORE_SETTINGS)) {
        const settingsStore = tx.objectStore(STORE_SETTINGS);
        const getReq = settingsStore.get(SETTINGS_KEY);
        getReq.onsuccess = () => {
          const existing = getReq.result as AppSettings | undefined;
          if (!existing) return;
          const nextPercentage =
            oldVersion < 2 && existing.percentageRate === '5'
              ? '6'
              : existing.percentageRate;
          const nextCurrency =
            existing.currencySymbol === '$' ? '৳' : existing.currencySymbol;
          if (
            nextPercentage !== existing.percentageRate ||
            nextCurrency !== existing.currencySymbol
          ) {
            settingsStore.put(
              {
                ...existing,
                percentageRate: nextPercentage,
                currencySymbol: nextCurrency,
              },
              SETTINGS_KEY
            );
          }
        };
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local IndexedDB database.'));
    };
  });

  return dbPromise;
}

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadAllLocalData(): Promise<{
  settings: AppSettings;
  overrides: EntryOverride[];
  history: HistoryRecord[];
  backups: BackupSnapshot[];
}> {
  const lsData = loadFromLocalStorage();
  const lsOk = isLocalStorageAvailable();

  try {
    const db = await openDatabase();
    const tx = db.transaction(
      [STORE_SETTINGS, STORE_ENTRIES, STORE_HISTORY, STORE_BACKUPS],
      'readonly'
    );

    const [savedSettings, overrides, history, backups] = await Promise.all([
      wrapRequest<AppSettings | undefined>(tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY)),
      wrapRequest<EntryOverride[]>(tx.objectStore(STORE_ENTRIES).getAll()),
      wrapRequest<HistoryRecord[]>(tx.objectStore(STORE_HISTORY).getAll()),
      wrapRequest<BackupSnapshot[]>(tx.objectStore(STORE_BACKUPS).getAll()),
    ]);

    const idbHasAny =
      Boolean(savedSettings) ||
      (overrides?.length ?? 0) > 0 ||
      (history?.length ?? 0) > 0 ||
      (backups?.length ?? 0) > 0;

    if (!idbHasAny && lsData.hasAny) {
      return {
        settings: lsData.settings,
        overrides: lsData.overrides,
        history: lsData.history,
        backups: lsData.backups,
      };
    }

    const mergedSettings: AppSettings = {
      ...ORIGINAL_SETTINGS,
      ...(savedSettings ?? {}),
    };

    const sortedHistory = [...(history ?? [])].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
    const sortedBackups = [...(backups ?? [])].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));

    if (idbHasAny && !lsData.hasAny && lsOk) {
      syncAllToLocalStorage(mergedSettings, overrides ?? [], sortedHistory, sortedBackups);
    }

    return {
      settings: mergedSettings,
      overrides: overrides ?? [],
      history: sortedHistory,
      backups: sortedBackups,
    };
  } catch {
    if (lsOk) {
      return {
        settings: lsData.settings,
        overrides: lsData.overrides,
        history: lsData.history,
        backups: lsData.backups,
      };
    }
    throw new Error('Local browser storage is unavailable.');
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const lsSaved = lsWriteJson(LS_SETTINGS_KEY, settings);
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_SETTINGS).put(settings, SETTINGS_KEY));
  } catch {
    if (!lsSaved) throw new Error('Failed to save settings.');
  }
}

export async function saveEntryOverride(override: EntryOverride): Promise<void> {
  const current = lsReadJson<EntryOverride[]>(LS_OVERRIDES_KEY) ?? [];
  const next = current.filter((item) => item.serialNumber !== override.serialNumber);
  next.push(override);
  const lsSaved = lsWriteJson(LS_OVERRIDES_KEY, next);

  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_ENTRIES).put(override));
  } catch {
    if (!lsSaved) throw new Error('Failed to save entry.');
  }
}

export async function bulkSaveEntryOverrides(overrides: EntryOverride[]): Promise<void> {
  const map = new Map<number, EntryOverride>();
  for (const item of lsReadJson<EntryOverride[]>(LS_OVERRIDES_KEY) ?? []) {
    map.set(item.serialNumber, item);
  }
  for (const item of overrides) {
    map.set(item.serialNumber, item);
  }
  const lsSaved = lsWriteJson(LS_OVERRIDES_KEY, Array.from(map.values()));

  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    await Promise.all(overrides.map((item) => wrapRequest(store.put(item))));
  } catch {
    if (!lsSaved) throw new Error('Failed to save entries.');
  }
}

export async function clearAllEntryOverrides(): Promise<void> {
  const lsSaved = lsWriteJson(LS_OVERRIDES_KEY, []);
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_ENTRIES).clear());
  } catch {
    if (!lsSaved) throw new Error('Failed to clear entries.');
  }
}

export async function addHistoryRecord(record: Omit<HistoryRecord, 'id'>): Promise<HistoryRecord> {
  const existing = lsReadJson<HistoryRecord[]>(LS_HISTORY_KEY) ?? [];
  const fallbackId = lsNextId(
    LS_NEXT_HISTORY_ID,
    existing.map((item) => item.id ?? 0)
  );
  let savedRecord: HistoryRecord = { ...record, id: fallbackId };

  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_HISTORY, 'readwrite');
    const id = await wrapRequest(tx.objectStore(STORE_HISTORY).add(record));
    savedRecord = { ...record, id: Number(id) };
  } catch {
    // Keep localStorage fallback record
  }

  lsWriteJson(LS_HISTORY_KEY, [savedRecord, ...existing]);
  return savedRecord;
}

export async function clearHistoryRecords(): Promise<void> {
  const lsSaved = lsWriteJson(LS_HISTORY_KEY, []);
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_HISTORY, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_HISTORY).clear());
  } catch {
    if (!lsSaved) throw new Error('Failed to clear history.');
  }
}

export async function saveLocalBackup(
  snapshot: Omit<BackupSnapshot, 'id'>
): Promise<BackupSnapshot> {
  const existing = lsReadJson<BackupSnapshot[]>(LS_BACKUPS_KEY) ?? [];
  const fallbackId = lsNextId(
    LS_NEXT_BACKUP_ID,
    existing.map((item) => item.id ?? 0)
  );
  let savedSnapshot: BackupSnapshot = { ...snapshot, id: fallbackId };

  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_BACKUPS, 'readwrite');
    const id = await wrapRequest(tx.objectStore(STORE_BACKUPS).add(snapshot));
    savedSnapshot = { ...snapshot, id: Number(id) };
  } catch {
    // Keep localStorage fallback snapshot
  }

  lsWriteJson(LS_BACKUPS_KEY, [savedSnapshot, ...existing]);
  return savedSnapshot;
}

export async function deleteLocalBackup(id: number): Promise<void> {
  const existing = lsReadJson<BackupSnapshot[]>(LS_BACKUPS_KEY) ?? [];
  const lsSaved = lsWriteJson(
    LS_BACKUPS_KEY,
    existing.filter((item) => item.id !== id)
  );

  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_BACKUPS, 'readwrite');
    await wrapRequest(tx.objectStore(STORE_BACKUPS).delete(id));
  } catch {
    if (!lsSaved) throw new Error('Failed to delete backup.');
  }
}

export async function restoreCompleteState(
  settings: AppSettings,
  overrides: EntryOverride[],
  history: HistoryRecord[]
): Promise<void> {
  const chronological = [...history].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp)
  );
  const normalizedHistory = chronological.map((rec, idx) => ({
    ...rec,
    id: idx + 1,
  }));
  lsWriteJson(LS_NEXT_HISTORY_ID, normalizedHistory.length);
  syncAllToLocalStorage(
    settings,
    overrides,
    [...normalizedHistory].reverse()
  );

  try {
    const db = await openDatabase();
    const tx = db.transaction(
      [STORE_SETTINGS, STORE_ENTRIES, STORE_HISTORY],
      'readwrite'
    );

    const settingsStore = tx.objectStore(STORE_SETTINGS);
    const entriesStore = tx.objectStore(STORE_ENTRIES);
    const historyStore = tx.objectStore(STORE_HISTORY);

    await wrapRequest(settingsStore.put(settings, SETTINGS_KEY));
    await wrapRequest(entriesStore.clear());
    for (const item of overrides) {
      await wrapRequest(entriesStore.put(item));
    }
    await wrapRequest(historyStore.clear());
    for (const rec of chronological) {
      const { id: _ignored, ...rest } = rec;
      await wrapRequest(historyStore.add(rest));
    }
  } catch {
    // localStorage already persisted the complete restored state
  }
}

export function buildExportedBackupFile(
  settings: AppSettings,
  overrides: EntryOverride[],
  history: HistoryRecord[]
): ExportedBackupFile {
  return {
    format: 'TARGET_90_DAYS_BACKUP',
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: '90 DAYS',
    settings,
    overrides,
    history,
  };
}

export function downloadBackupJson(backup: ExportedBackupFile): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  anchor.href = url;
  anchor.download = `90-DAYS-backup-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function validateBackupJson(rawText: string): {
  valid: boolean;
  data?: ExportedBackupFile;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<ExportedBackupFile>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'File does not contain a valid JSON object.' };
    }
    if (parsed.format !== 'TARGET_90_DAYS_BACKUP') {
      return {
        valid: false,
        error: 'Unrecognized backup format. Please select a 90 DAYS backup JSON file.',
      };
    }
    if (!parsed.settings || typeof parsed.settings !== 'object') {
      return { valid: false, error: 'Backup file is missing settings configuration.' };
    }
    if (!Array.isArray(parsed.overrides)) {
      return { valid: false, error: 'Backup file is missing entry records.' };
    }
    if (!Array.isArray(parsed.history)) {
      return { valid: false, error: 'Backup file is missing history records.' };
    }
    const mergedSettings: AppSettings = {
      ...ORIGINAL_SETTINGS,
      ...parsed.settings,
    };
    return {
      valid: true,
      data: {
        format: 'TARGET_90_DAYS_BACKUP',
        version: 1,
        exportedAt: parsed.exportedAt ?? new Date().toISOString(),
        appName: '90 DAYS',
        settings: mergedSettings,
        overrides: parsed.overrides,
        history: parsed.history,
      },
    };
  } catch {
    return { valid: false, error: 'Could not parse JSON file. Ensure the file is intact.' };
  }
}

export async function estimateStorageUsage(): Promise<{ usedBytes: number; quotaBytes: number } | null> {
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      if ((estimate.usage ?? 0) > 0) {
        return {
          usedBytes: estimate.usage ?? 0,
          quotaBytes: estimate.quota ?? 0,
        };
      }
    }
  } catch {
    // Fallback to localStorage byte count below
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      let total = 0;
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith(LS_PREFIX)) continue;
        const val = window.localStorage.getItem(key) ?? '';
        total += (key.length + val.length) * 2;
      }
      return { usedBytes: total, quotaBytes: 5 * 1024 * 1024 };
    }
  } catch {
    // Ignore unsupported environments
  }

  return null;
}
