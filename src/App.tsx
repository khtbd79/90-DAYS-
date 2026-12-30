import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ORIGINAL_SETTINGS,
  type AppSettings,
  type BackupSnapshot,
  type EntryOverride,
  type EntryStatus,
  type ExportedBackupFile,
  type HistoryRecord,
  type NavSection,
} from './types/progression';
import {
  buildDailyProgress,
  buildWeeklyProgress,
  calculateProgression,
  calculateSummary,
  formatBlockRange,
  formatTireTitle,
  snapToRoundingUnit,
} from './lib/calculator';
import {
  addHistoryRecord,
  clearAllEntryOverrides,
  clearHistoryRecords,
  deleteLocalBackup,
  loadAllLocalData,
  restoreCompleteState,
  saveEntryOverride,
  saveLocalBackup,
  saveSettings,
} from './lib/db';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { BrandLogo } from './components/BrandLogo';
import { DashboardView } from './components/DashboardView';
import { EntriesTableView } from './components/EntriesTableView';
import { ReportsView } from './components/ReportsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { RouletteCalculatorView } from './components/RouletteCalculatorView';
import { RedWatermark } from './components/RedWatermark';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState('');

  const [settings, setSettings] = useState<AppSettings>(ORIGINAL_SETTINGS);
  const [overridesMap, setOverridesMap] = useState<Map<number, EntryOverride>>(new Map());
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [backups, setBackups] = useState<BackupSnapshot[]>([]);

  const [activeNav, setActiveNav] = useState<NavSection>({ type: 'dashboard' });
  const [jumpSerial, setJumpSerial] = useState<number | null>(null);

  // Hydrate offline IndexedDB state on startup
  useEffect(() => {
    let cancelled = false;
    loadAllLocalData()
      .then((data) => {
        if (cancelled) return;
        setSettings(data.settings);
        const map = new Map<number, EntryOverride>();
        for (const item of data.overrides) {
          map.set(item.serialNumber, item);
        }
        setOverridesMap(map);
        setHistory(data.history);
        setBackups(data.backups);
        setHydrated(true);
      })
      .catch(() => {
        if (cancelled) return;
        setStorageError(
          'Browser storage is restricted in this session. Changes remain active in memory until closed.'
        );
        setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Always start from the very top when switching tabs (unless jumping to a specific entry)
  useEffect(() => {
    if (jumpSerial !== null) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeNav, jumpSerial]);

  const handleSelectNav = useCallback((nav: NavSection) => {
    setActiveNav(nav);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  // Derived decimal-safe calculations (always interconnected across all blocks)
  const entries = useMemo(
    () => calculateProgression(settings, overridesMap),
    [settings, overridesMap]
  );

  const summary = useMemo(
    () => calculateSummary(entries, settings),
    [entries, settings]
  );

  const dailyRows = useMemo(() => buildDailyProgress(entries), [entries]);
  const weeklyRows = useMemo(() => buildWeeklyProgress(dailyRows), [dailyRows]);
  const overridesList = useMemo(() => Array.from(overridesMap.values()), [overridesMap]);

  const recordHistory = useCallback(async (entry: Omit<HistoryRecord, 'id' | 'timestamp'>) => {
    const record: Omit<HistoryRecord, 'id'> = {
      ...entry,
      timestamp: new Date().toISOString(),
    };
    try {
      const saved = await addHistoryRecord(record);
      setHistory((prev) => [saved, ...prev]);
    } catch {
      setHistory((prev) => [{ ...record, id: Date.now() }, ...prev]);
    }
  }, []);

  const handleUpdateStatus = useCallback(
    async (serialNumber: number, status: EntryStatus) => {
      const existing = overridesMap.get(serialNumber);
      const prevStatus = existing?.status ?? 'Pending';
      if (prevStatus === status) return;

      const updated: EntryOverride = {
        serialNumber,
        status,
        manualAmount: existing?.manualAmount,
        note: existing?.note,
        updatedAt: new Date().toISOString(),
      };

      setOverridesMap((prev) => {
        const next = new Map(prev);
        next.set(serialNumber, updated);
        return next;
      });

      try {
        await saveEntryOverride(updated);
      } catch {
        // Fallback keeps memory state active
      }

      await recordHistory({
        category: 'status',
        summary: `Updated Entry #${serialNumber} status`,
        serialNumber,
        field: 'Status',
        previousValue: prevStatus,
        newValue: status,
      });
    },
    [overridesMap, recordHistory]
  );

  const handleUpdateManualAmount = useCallback(
    async (serialNumber: number, amount: string | null) => {
      const existing = overridesMap.get(serialNumber);
      const currentEntry = entries.find((e) => e.serialNumber === serialNumber);
      const prevDisplay = currentEntry?.currentAmount ?? '';
      const snappedAmount =
        amount === null ? undefined : snapToRoundingUnit(amount, settings.roundingUnit);

      const updated: EntryOverride = {
        serialNumber,
        status: existing?.status ?? 'Pending',
        manualAmount: snappedAmount,
        note: existing?.note,
        updatedAt: new Date().toISOString(),
      };

      setOverridesMap((prev) => {
        const next = new Map(prev);
        next.set(serialNumber, updated);
        return next;
      });

      try {
        await saveEntryOverride(updated);
      } catch {
        // Memory fallback
      }

      await recordHistory({
        category: 'amount',
        summary:
          amount === null
            ? `Restored Entry #${serialNumber} to linked amount`
            : `Overrode Entry #${serialNumber} starting amount`,
        serialNumber,
        field: 'Current Amount',
        previousValue: prevDisplay,
        newValue: snappedAmount ?? currentEntry?.linkedCurrentAmount ?? 'Linked',
      });
    },
    [entries, overridesMap, recordHistory, settings.roundingUnit]
  );

  const handleUpdateNote = useCallback(
    async (serialNumber: number, note: string) => {
      const existing = overridesMap.get(serialNumber);
      const prevNote = existing?.note ?? '';
      if (prevNote === note) return;

      const updated: EntryOverride = {
        serialNumber,
        status: existing?.status ?? 'Pending',
        manualAmount: existing?.manualAmount,
        note,
        updatedAt: new Date().toISOString(),
      };

      setOverridesMap((prev) => {
        const next = new Map(prev);
        next.set(serialNumber, updated);
        return next;
      });

      try {
        await saveEntryOverride(updated);
      } catch {
        // Memory fallback
      }

      await recordHistory({
        category: 'note',
        summary: `Updated note on Entry #${serialNumber}`,
        serialNumber,
        field: 'Note',
        previousValue: prevNote || '(empty)',
        newValue: note || '(empty)',
      });
    },
    [overridesMap, recordHistory]
  );

  const handleSetStartingAmount = useCallback(
    async (rawAmount: string) => {
      const snapped = snapToRoundingUnit(rawAmount, settings.roundingUnit);
      const prevAmount = settings.initialAmount || '(empty)';
      const nextSettings: AppSettings = {
        ...settings,
        initialAmount: snapped,
      };
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
      } catch {
        // Memory fallback
      }
      await recordHistory({
        category: 'settings',
        summary: 'Set Starting Amount and recalculated all tiers',
        field: 'Starting Amount',
        previousValue: prevAmount,
        newValue: snapped,
      });
    },
    [recordHistory, settings]
  );

  const handleSaveSettings = useCallback(
    async (nextSettings: AppSettings) => {
      const prevSettings = settings;
      setSettings(nextSettings);

      try {
        await saveSettings(nextSettings);
      } catch {
        // Memory fallback
      }

      const changes: string[] = [];
      if (prevSettings.initialAmount !== nextSettings.initialAmount) {
        changes.push(`Initial ${prevSettings.initialAmount} → ${nextSettings.initialAmount}`);
      }
      if (prevSettings.percentageRate !== nextSettings.percentageRate) {
        changes.push(`Rate ${prevSettings.percentageRate}% → ${nextSettings.percentageRate}%`);
      }
      if (prevSettings.roundingUnit !== nextSettings.roundingUnit) {
        changes.push(`Unit ${prevSettings.roundingUnit} → ${nextSettings.roundingUnit}`);
      }
      if (
        prevSettings.numberOfBlocks !== nextSettings.numberOfBlocks ||
        prevSettings.entriesPerBlock !== nextSettings.entriesPerBlock
      ) {
        changes.push(
          `Structure ${prevSettings.numberOfBlocks}×${prevSettings.entriesPerBlock} → ${nextSettings.numberOfBlocks}×${nextSettings.entriesPerBlock}`
        );
      }
      if (prevSettings.startDate !== nextSettings.startDate) {
        changes.push(`Start ${prevSettings.startDate} → ${nextSettings.startDate}`);
      }
      if (prevSettings.targetDurationDays !== nextSettings.targetDurationDays) {
        changes.push(`Duration ${prevSettings.targetDurationDays}d → ${nextSettings.targetDurationDays}d`);
      }
      if (prevSettings.currencySymbol !== nextSettings.currencySymbol) {
        changes.push(
          `Currency "${prevSettings.currencySymbol}" → "${nextSettings.currencySymbol}"`
        );
      }

      await recordHistory({
        category: 'settings',
        summary: 'Updated calculation settings and recalculated progression',
        field: 'Settings',
        previousValue: `${prevSettings.initialAmount} · ${prevSettings.percentageRate}% · unit ${prevSettings.roundingUnit}`,
        newValue: changes.length > 0 ? changes.join('; ') : 'Saved',
      });

      // Keep active block view valid if block count shrank
      setActiveNav((prev) => {
        if (prev.type === 'block' && prev.blockNumber > nextSettings.numberOfBlocks) {
          return { type: 'dashboard' };
        }
        return prev;
      });
    },
    [recordHistory, settings]
  );

  const handleRestoreOriginalSettings = useCallback(async () => {
    const prev = settings;
    setSettings(ORIGINAL_SETTINGS);
    try {
      await saveSettings(ORIGINAL_SETTINGS);
    } catch {
      // Memory fallback
    }
    await recordHistory({
      category: 'reset',
      summary: 'Restored original workbook calculation settings',
      field: 'Settings',
      previousValue: `${prev.initialAmount} · ${prev.percentageRate}% · unit ${prev.roundingUnit}`,
      newValue: `${ORIGINAL_SETTINGS.initialAmount} · ${ORIGINAL_SETTINGS.percentageRate}% · unit ${ORIGINAL_SETTINGS.roundingUnit}`,
    });
  }, [recordHistory, settings]);

  const handleCreateSnapshot = useCallback(
    async (name: string) => {
      const snapshotData: Omit<BackupSnapshot, 'id'> = {
        name,
        createdAt: new Date().toISOString(),
        appVersion: '1.0',
        entryCount: summary.totalEntries,
        completedCount: summary.completedCount,
        settings,
        overrides: overridesList,
        history,
      };
      const saved = await saveLocalBackup(snapshotData);
      setBackups((prev) => [saved, ...prev]);

      await recordHistory({
        category: 'backup',
        summary: `Created local snapshot "${name}"`,
        field: 'Snapshot',
        previousValue: '—',
        newValue: `${summary.completedCount}/${summary.totalEntries} completed`,
      });
    },
    [history, overridesList, recordHistory, settings, summary.completedCount, summary.totalEntries]
  );

  const handleRestoreSnapshot = useCallback(
    async (snapshot: BackupSnapshot) => {
      await restoreCompleteState(snapshot.settings, snapshot.overrides, snapshot.history);
      setSettings(snapshot.settings);
      const map = new Map<number, EntryOverride>();
      for (const item of snapshot.overrides) {
        map.set(item.serialNumber, item);
      }
      setOverridesMap(map);
      setHistory(snapshot.history);
      await recordHistory({
        category: 'backup',
        summary: `Restored local snapshot "${snapshot.name}"`,
        field: 'Restore',
        previousValue: 'Current state',
        newValue: snapshot.name,
      });
    },
    [recordHistory]
  );

  const handleDeleteSnapshot = useCallback(async (id: number) => {
    await deleteLocalBackup(id);
    setBackups((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleImportBackup = useCallback(
    async (data: ExportedBackupFile) => {
      await restoreCompleteState(data.settings, data.overrides, data.history);
      setSettings(data.settings);
      const map = new Map<number, EntryOverride>();
      for (const item of data.overrides) {
        map.set(item.serialNumber, item);
      }
      setOverridesMap(map);
      setHistory(data.history);
      await recordHistory({
        category: 'backup',
        summary: 'Imported backup JSON file',
        field: 'Import',
        previousValue: 'Current state',
        newValue: `${data.overrides.length} entry records`,
      });
    },
    [recordHistory]
  );

  const handleClearHistory = useCallback(async () => {
    try {
      await clearHistoryRecords();
    } catch {
      // Memory fallback
    }
    setHistory([]);
  }, []);

  const handleResetAllData = useCallback(async () => {
    setSettings(ORIGINAL_SETTINGS);
    setOverridesMap(new Map());
    try {
      await saveSettings(ORIGINAL_SETTINGS);
      await clearAllEntryOverrides();
    } catch {
      // Memory fallback
    }
    setActiveNav({ type: 'dashboard' });
    await recordHistory({
      category: 'reset',
      summary: 'Reset workspace settings and all entry records to defaults',
      field: 'Workspace',
      previousValue: 'Modified workspace',
      newValue: 'Original defaults',
    });
  }, [recordHistory]);

  const handleJumpToEntry = useCallback(
    (serial: number) => {
      const target = entries.find((e) => e.serialNumber === serial);
      if (!target) return;
      setJumpSerial(serial);
      setActiveNav({ type: 'all-entries' });
    },
    [entries]
  );

  const breadcrumbTitle = useMemo(() => {
    switch (activeNav.type) {
      case 'dashboard':
        return 'Dashboard';
      case 'roulette':
        return '2 Dozen Strategy';
      case 'block': {
        const b = summary.blocks.find((item) => item.blockNumber === activeNav.blockNumber);
        return b
          ? `${b.title} (${formatBlockRange(b.startSerial, b.endSerial)})`
          : formatTireTitle(activeNav.blockNumber);
      }
      case 'all-entries':
        return 'All Entries';
      case 'reports':
        return 'Reports';
      case 'history':
        return 'History';
      case 'settings':
        return 'Settings';
      case 'backup':
        return 'Backup & Restore';
    }
  }, [activeNav, summary.blocks]);

  return (
    <div className="relative min-h-screen flex bg-transparent text-[#F1F5F9]">
      <RedWatermark />

      <Sidebar
        activeNav={activeNav}
        onSelect={handleSelectNav}
        blocks={summary.blocks}
      />

      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {/* Top Bar — solid opaque so scrolling content never bleeds through underneath */}
        <header className="sticky top-0 z-50 h-16 bg-[#090D1A] border-b border-[#4A2030] shadow-[0_6px_20px_rgba(0,0,0,0.65)] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0 w-full justify-between lg:justify-start">
            <div className="flex items-center gap-2.5 lg:hidden shrink-0">
              <BrandLogo className="w-8 h-8" />
              <span className="font-extrabold tracking-tight text-sm text-white whitespace-nowrap">
                90 DAYS
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#94A3B8] hidden lg:inline whitespace-nowrap font-medium">
                90 DAYS
              </span>
              <span className="text-[#475569] hidden lg:inline">/</span>
              <span className="font-semibold text-white whitespace-nowrap truncate">{breadcrumbTitle}</span>
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-8 max-w-[1440px] w-full mx-auto">
          {storageError && (
            <div className="mb-5 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-4 py-2.5 text-xs text-[#FDE68A]">
              {storageError}
            </div>
          )}

          {!hydrated ? (
            <div className="space-y-4">
              <div className="h-8 w-56 rounded-lg bg-[#0F1526] animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 rounded-xl bg-[#0F1526] border border-[#2A2336] animate-pulse" />
                ))}
              </div>
              <div className="h-80 rounded-xl bg-[#0F1526] border border-[#2A2336] animate-pulse" />
            </div>
          ) : activeNav.type === 'dashboard' ? (
            <DashboardView
              settings={settings}
              entries={entries}
              summary={summary}
              onNavigate={setActiveNav}
              onJumpToEntry={handleJumpToEntry}
              onSetStartingAmount={handleSetStartingAmount}
            />
          ) : activeNav.type === 'roulette' ? (
            <RouletteCalculatorView
              settings={settings}
              entries={entries}
              onSetStartingAmount={handleSetStartingAmount}
            />
          ) : activeNav.type === 'block' ? (
            <EntriesTableView
              key={`block-${activeNav.blockNumber}`}
              mode="block"
              blockNumber={activeNav.blockNumber}
              settings={settings}
              entries={entries}
              blocks={summary.blocks}
              onUpdateStatus={handleUpdateStatus}
              onUpdateManualAmount={handleUpdateManualAmount}
              onUpdateNote={handleUpdateNote}
              onSetStartingAmount={handleSetStartingAmount}
            />
          ) : activeNav.type === 'all-entries' ? (
            <EntriesTableView
              key="all-entries"
              mode="all"
              settings={settings}
              entries={entries}
              blocks={summary.blocks}
              initialSelectedSerial={jumpSerial}
              onClearInitialSelected={() => setJumpSerial(null)}
              onUpdateStatus={handleUpdateStatus}
              onUpdateManualAmount={handleUpdateManualAmount}
              onUpdateNote={handleUpdateNote}
              onSetStartingAmount={handleSetStartingAmount}
            />
          ) : activeNav.type === 'reports' ? (
            <ReportsView
              settings={settings}
              entries={entries}
              summary={summary}
              dailyRows={dailyRows}
              weeklyRows={weeklyRows}
            />
          ) : activeNav.type === 'history' ? (
            <HistoryView history={history} onClearHistory={handleClearHistory} />
          ) : activeNav.type === 'settings' ? (
            <SettingsView
              settings={settings}
              entries={entries}
              onSaveSettings={handleSaveSettings}
              onRestoreOriginal={handleRestoreOriginalSettings}
            />
          ) : (
            <BackupRestoreView
              settings={settings}
              overrides={overridesList}
              history={history}
              backups={backups}
              totalEntries={summary.totalEntries}
              completedCount={summary.completedCount}
              onCreateSnapshot={handleCreateSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onImportBackup={handleImportBackup}
              onResetAllData={handleResetAllData}
            />
          )}
        </main>
      </div>

      <BottomNav
        activeNav={activeNav}
        onSelect={handleSelectNav}
        blocks={summary.blocks}
      />
    </div>
  );
}
