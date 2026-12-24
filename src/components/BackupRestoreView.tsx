import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { PageHero } from './PageHero';
import type {
  AppSettings,
  BackupSnapshot,
  EntryOverride,
  ExportedBackupFile,
  HistoryRecord,
} from '../types/progression';
import {
  buildExportedBackupFile,
  downloadBackupJson,
  estimateStorageUsage,
  validateBackupJson,
} from '../lib/db';

interface BackupRestoreViewProps {
  settings: AppSettings;
  overrides: EntryOverride[];
  history: HistoryRecord[];
  backups: BackupSnapshot[];
  totalEntries: number;
  completedCount: number;
  onCreateSnapshot: (name: string) => Promise<void>;
  onRestoreSnapshot: (snapshot: BackupSnapshot) => Promise<void>;
  onDeleteSnapshot: (id: number) => Promise<void>;
  onImportBackup: (data: ExportedBackupFile) => Promise<void>;
  onResetAllData: () => Promise<void>;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  settings,
  overrides,
  history,
  backups,
  totalEntries,
  completedCount,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportBackup,
  onResetAllData,
}) => {
  const [snapshotName, setSnapshotName] = useState('');
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );
  const [pendingImport, setPendingImport] = useState<ExportedBackupFile | null>(null);
  const [storageInfo, setStorageInfo] = useState<{ usedBytes: number; quotaBytes: number } | null>(
    null
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    estimateStorageUsage().then(setStorageInfo);
  }, [backups.length, history.length, overrides.length]);

  const notify = (type: 'ok' | 'error', text: string) => {
    setStatusNotice({ type, text });
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      snapshotName.trim() || `Manual Backup ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
    try {
      await onCreateSnapshot(label);
      setSnapshotName('');
      notify('ok', `Local snapshot "${label}" saved to IndexedDB.`);
    } catch {
      notify('error', 'Failed to save snapshot locally.');
    }
  };

  const handleExportJson = () => {
    const file = buildExportedBackupFile(settings, overrides, history);
    downloadBackupJson(file);
    notify('ok', 'JSON backup file exported successfully.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const result = validateBackupJson(content);
      if (!result.valid || !result.data) {
        notify('error', result.error ?? 'Invalid backup file.');
        setPendingImport(null);
      } else {
        setPendingImport(result.data);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    try {
      await onImportBackup(pendingImport);
      setPendingImport(null);
      notify('ok', 'Backup imported and restored successfully.');
    } catch {
      notify('error', 'Could not restore the imported backup.');
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6 animate-view-in max-w-5xl">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <PageHero
        compact
        title="Backup & Restore"
        statsLabel="BACKUP"
        actions={
          <>
            <button
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#DC2626] hover:bg-[#EF4444] text-xs font-semibold text-white transition-colors whitespace-nowrap shadow-lg shadow-black/25"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#1C1120]/75 hover:bg-[#2A192F] border border-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
          </>
        }
        stats={[
          {
            label: 'Storage',
            value: storageInfo ? formatBytes(storageInfo.usedBytes) : 'IndexedDB',
          },
          {
            label: 'Completed',
            value: `${completedCount}/${totalEntries}`,
            accent: 'violet',
          },
          {
            label: 'Snapshots',
            value: String(backups.length),
            accent: 'crimson',
          },
          {
            label: 'History Logs',
            value: String(history.length),
          },
        ]}
      />

      {statusNotice && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs ${
            statusNotice.type === 'ok'
              ? 'bg-[#10B981]/15 border-[#10B981]/30 text-[#6EE7B7]'
              : 'bg-[#EF4444]/15 border-[#EF4444]/30 text-[#FCA5A5]'
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* Pending Import Confirmation */}
      {pendingImport && (
        <div className="rounded-xl bg-[#151B2E] border border-[#EF4444]/40 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[#F1F5F9]">Confirm Backup Import</h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Exported on {new Date(pendingImport.exportedAt).toLocaleString()} · Initial Amount:{' '}
              <span className="font-mono text-[#E6EDF7]">{pendingImport.settings.initialAmount}</span> · Rate:{' '}
              <span className="font-mono text-[#E6EDF7]">{pendingImport.settings.percentageRate}%</span> ·{' '}
              {pendingImport.overrides.length} modified entries · {pendingImport.history.length} history logs
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleConfirmImport}
              className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-xs font-medium text-white transition-colors whitespace-nowrap"
            >
              Restore This Backup
            </button>
            <button
              onClick={() => setPendingImport(null)}
              className="px-4 py-2 rounded-lg bg-[#0F1526] hover:bg-[#241729] border border-[#2A2336] text-xs font-medium text-[#CBD5E1] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Manual Snapshot Creation & List */}
      <div className="surface-panel rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#2A2336]">
          <h2 className="text-sm font-semibold text-[#F1F5F9] mb-4">Local Snapshots</h2>
          <form onSubmit={handleCreateSnapshot} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              placeholder="Snapshot name"
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#0A0E1B] border border-[#2A2336] text-sm text-[#E6EDF7] placeholder:text-[#64748B] focus:outline-none focus:border-[#EF4444]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#EF4444] text-sm font-medium text-white transition-colors whitespace-nowrap"
            >
              Create Snapshot
            </button>
          </form>
        </div>

        <div className="divide-y divide-[#1D1B2E]">
          {backups.length === 0 ? (
            <div className="py-10 px-5 text-center text-xs text-[#94A3B8]">
              No snapshots yet.
            </div>
          ) : (
            backups.map((snap) => (
              <div
                key={snap.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#1A1B2E]/60"
              >
                <div>
                  <div className="text-sm font-medium text-[#F1F5F9]">{snap.name}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#64748B]">
                    <span className="whitespace-nowrap">{new Date(snap.createdAt).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">
                      Initial <span className="font-mono">{snap.settings.initialAmount}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{snap.settings.percentageRate}%</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{snap.completedCount}/{snap.entryCount} completed</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={async () => {
                      await onRestoreSnapshot(snap);
                      notify('ok', `Restored snapshot "${snap.name}".`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#151C2F] hover:bg-[#241729] border border-[#3B2434] text-xs font-medium text-[#FCA5A5] transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    Restore
                  </button>
                  {snap.id !== undefined && (
                    <button
                      onClick={async () => {
                        await onDeleteSnapshot(snap.id!);
                        notify('ok', `Deleted snapshot "${snap.name}".`);
                      }}
                      className="p-1.5 rounded-lg bg-[#151C2F] hover:bg-[#7F1D1D]/40 text-[#94A3B8] hover:text-[#FCA5A5] transition-colors"
                      aria-label={`Delete snapshot ${snap.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="surface-panel rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Reset Workspace</h2>
        <div className="flex items-center gap-2 shrink-0">
          {confirmReset ? (
            <>
              <button
                onClick={async () => {
                  await onResetAllData();
                  setConfirmReset(false);
                  notify('ok', 'Workspace reset to original workbook defaults.');
                }}
                className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                Confirm Reset
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 rounded-lg bg-[#1A1F33] hover:bg-[#241729] text-xs font-medium text-[#CBD5E1] transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-lg bg-[#151C2F] hover:bg-[#7F1D1D]/40 border border-[#3B2434] text-xs font-medium text-[#FCA5A5] transition-colors whitespace-nowrap"
            >
              Reset All Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
