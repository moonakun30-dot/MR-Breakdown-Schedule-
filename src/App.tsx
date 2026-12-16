import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ExternalLink,
  LogOut,
  Loader2,
  RefreshCw,
  BarChart2,
  FileSpreadsheet,
  CalendarClock,
  AlertTriangle,
  PackageCheck,
  Layers,
} from 'lucide-react';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/googleAuth';
import {
  appendMRRecord,
  ColumnIndexMap,
  deleteMRRecord,
  initializeSheetHeaders,
  readMRRecords,
  SheetsApiError,
  updateMRRecord,
} from './lib/sheetsApi';
import {
  getTodayISO,
  isSuppliedStatus,
  MRInput,
  MRRecord,
  SavedSpreadsheetConfig,
} from './types/mr';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SpreadsheetConnector } from './components/SpreadsheetConnector';
import { MRInputForm } from './components/MRInputForm';
import { MRMonitoringTable } from './components/MRMonitoringTable';
import { UnitAnalyticsView } from './components/UnitAnalyticsView';
import { OrderHistoryView } from './components/OrderHistoryView';
import { OrderHistoryPanel } from './components/OrderHistoryPanel';
import { DashboardChartsStrip } from './components/DashboardChartsStrip';
import { PendingSupplyPanel } from './components/PendingSupplyPanel';
import { ConfirmModal } from './components/ConfirmModal';

const STORAGE_ACTIVE_CONFIG_KEY = 'mr_monitor_active_sheet_v1';
const STORAGE_RECENT_CONFIGS_KEY = 'mr_monitor_recent_sheets_v1';

type ActiveTab = 'monitoring' | 'analytics' | 'history' | 'settings';

type PendingConfirm =
  | { type: 'update'; rowNumber: number; data: MRInput }
  | { type: 'delete'; record: MRRecord }
  | { type: 'toggleChecklist'; record: MRRecord }
  | { type: 'initHeader' }
  | null;

function loadSavedConfig(): SavedSpreadsheetConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_CONFIG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedSpreadsheetConfig;
  } catch {
    return null;
  }
}

function loadRecentConfigs(): SavedSpreadsheetConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_CONFIGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('monitoring');
  const [sheetConfig, setSheetConfig] = useState<SavedSpreadsheetConfig | null>(
    () => loadSavedConfig()
  );
  const [recentConfigs, setRecentConfigs] = useState<SavedSpreadsheetConfig[]>(
    () => loadRecentConfigs()
  );

  const [records, setRecords] = useState<MRRecord[]>([]);
  const [hasHeaderRow, setHasHeaderRow] = useState(true);
  const [columnMap, setColumnMap] = useState<ColumnIndexMap | undefined>(
    undefined
  );
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MRRecord | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showCharts, setShowCharts] = useState(true);
  const [tableSearchQuery, setTableSearchQuery] = useState('');

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const formSectionRef = useRef<HTMLDivElement | null>(null);
  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      'Sesi akses Google Sheets telah berakhir. Silakan masuk kembali untuk melanjutkan sinkronisasi.'
    );
  }, []);

  const fetchRecords = useCallback(
    async (accessToken: string, config: SavedSpreadsheetConfig) => {
      setIsLoadingSheet(true);
      setStatusMessage(null);
      try {
        const result = await readMRRecords(
          accessToken,
          config.spreadsheetId,
          config.sheetTitle
        );
        setRecords(result.records);
        setHasHeaderRow(result.hasHeaderRow);
        setColumnMap(result.columnMap);
        const now = new Date();
        setLastSyncedAt(
          now.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setStatusMessage({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Gagal memuat data dari Google Sheets.',
        });
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!needsAuth && token && sheetConfig) {
      fetchRecords(token, sheetConfig);
    }
  }, [needsAuth, token, sheetConfig, fetchRecords]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Login failed:', err);
      setAuthNotice(
        'Proses masuk dibatalkan atau pop-up diblokir browser. Izinkan pop-up lalu coba kembali.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setRecords([]);
    setEditingRecord(null);
  };

  const handleConnectSpreadsheet = (config: SavedSpreadsheetConfig) => {
    setSheetConfig(config);
    localStorage.setItem(STORAGE_ACTIVE_CONFIG_KEY, JSON.stringify(config));

    setRecentConfigs((prev) => {
      const filtered = prev.filter(
        (c) =>
          !(
            c.spreadsheetId === config.spreadsheetId &&
            c.sheetTitle === config.sheetTitle
          )
      );
      const next = [config, ...filtered].slice(0, 5);
      localStorage.setItem(STORAGE_RECENT_CONFIGS_KEY, JSON.stringify(next));
      return next;
    });

    setEditingRecord(null);
    setActiveTab('monitoring');
  };

  const handleSubmitNew = async (data: MRInput): Promise<boolean> => {
    if (!token || !sheetConfig) return false;
    setIsMutating(true);
    setStatusMessage(null);
    try {
      await appendMRRecord(
        token,
        sheetConfig.spreadsheetId,
        sheetConfig.sheetTitle,
        data,
        columnMap
      );
      await fetchRecords(token, sheetConfig);
      setStatusMessage({
        type: 'success',
        text: `MR ${data.noMR} (${data.codeUnit}) berhasil ditambahkan ke Google Sheets.`,
      });
      return true;
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        handleUnauthorized();
        return false;
      }
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan data MR ke Google Sheets.',
      });
      return false;
    } finally {
      setIsMutating(false);
    }
  };

  const handleStartEdit = (record: MRRecord) => {
    setEditingRecord(record);
    setActiveTab('monitoring');
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm || !token || !sheetConfig) return;
    setIsMutating(true);
    setStatusMessage(null);

    try {
      if (pendingConfirm.type === 'update') {
        await updateMRRecord(
          token,
          sheetConfig.spreadsheetId,
          sheetConfig.sheetTitle,
          pendingConfirm.rowNumber,
          pendingConfirm.data,
          columnMap
        );
        setEditingRecord(null);
        await fetchRecords(token, sheetConfig);
        setStatusMessage({
          type: 'success',
          text: `Baris ${pendingConfirm.rowNumber} (${pendingConfirm.data.noMR}) berhasil diperbarui di Google Sheets.`,
        });
      } else if (pendingConfirm.type === 'delete') {
        await deleteMRRecord(
          token,
          sheetConfig.spreadsheetId,
          sheetConfig.sheetId,
          pendingConfirm.record.rowNumber
        );
        if (editingRecord?.rowNumber === pendingConfirm.record.rowNumber) {
          setEditingRecord(null);
        }
        await fetchRecords(token, sheetConfig);
        setStatusMessage({
          type: 'success',
          text: `MR ${pendingConfirm.record.noMR} berhasil dihapus dari Google Sheets.`,
        });
      } else if (pendingConfirm.type === 'toggleChecklist') {
        const nextChecked = !pendingConfirm.record.ceklist;
        const nextStatusSupply = nextChecked ? 'Supply' : 'Waiting Part';
        const nextTanggalSupply = nextChecked
          ? pendingConfirm.record.tanggalSupply || getTodayISO()
          : '';
        await updateMRRecord(
          token,
          sheetConfig.spreadsheetId,
          sheetConfig.sheetTitle,
          pendingConfirm.record.rowNumber,
          {
            kategori: pendingConfirm.record.kategori,
            codeUnit: pendingConfirm.record.codeUnit,
            noMR: pendingConfirm.record.noMR,
            tanggalInput: pendingConfirm.record.tanggalInput,
            description: pendingConfirm.record.description,
            qty: pendingConfirm.record.qty,
            partNumber: pendingConfirm.record.partNumber,
            statusOrder: pendingConfirm.record.statusOrder,
            statusSupply: nextStatusSupply,
            tanggalSupply: nextTanggalSupply,
            ceklist: nextChecked,
          },
          columnMap
        );
        await fetchRecords(token, sheetConfig);
        setStatusMessage({
          type: 'success',
          text: nextChecked
            ? `Ceklist "${pendingConfirm.record.description}" diubah menjadi Sudah Dicek dan Status Supply otomatis menjadi Supply.`
            : `Ceklist "${pendingConfirm.record.description}" dihilangkan dan Status Supply otomatis menjadi Waiting Part.`,
        });
      } else if (pendingConfirm.type === 'initHeader') {
        await initializeSheetHeaders(
          token,
          sheetConfig.spreadsheetId,
          sheetConfig.sheetTitle,
          sheetConfig.sheetId
        );
        await fetchRecords(token, sheetConfig);
        setStatusMessage({
          type: 'success',
          text: `Header kolom standar berhasil ditulis pada baris 1 tab ${sheetConfig.sheetTitle}.`,
        });
      }
      setPendingConfirm(null);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        setPendingConfirm(null);
        handleUnauthorized();
        return;
      }
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengeksekusi perubahan di Google Sheets.',
      });
    } finally {
      setIsMutating(false);
    }
  };

  const kpi = useMemo(() => {
    let schedule = 0;
    let unschedule = 0;
    let supplied = 0;
    let checked = 0;
    for (const r of records) {
      if (r.kategori === 'Schedule') schedule += 1;
      else unschedule += 1;

      if (isSuppliedStatus(r.statusSupply)) {
        supplied += 1;
      }
      if (r.ceklist) {
        checked += 1;
      }
    }
    const total = records.length;
    const pendingSupply = total - supplied;
    return {
      total,
      schedule,
      unschedule,
      supplied,
      pendingSupply,
      checked,
      schedulePct: total > 0 ? Math.round((schedule / total) * 100) : 0,
      unschedulePct: total > 0 ? Math.round((unschedule / total) * 100) : 0,
      suppliedPct: total > 0 ? Math.round((supplied / total) * 100) : 0,
    };
  }, [records]);

  const knownUnits = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.codeUnit.trim()) set.add(r.codeUnit.trim());
    });
    return Array.from(set).sort();
  }, [records]);

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          <span>Memeriksa sesi Google...</span>
        </div>
      </div>
    );
  }

  if (needsAuth || !token) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('monitoring');
            }}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MR Breakdown Monitor
          </a>

          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('monitoring')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'monitoring'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Input & Monitoring
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'analytics'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Rekap per Unit
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'history'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              History Pengorderan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Pengaturan Sheet
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {user?.email && (
              <span className="hidden sm:inline text-xs text-slate-500 truncate max-w-[180px]">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-slate-200 px-4 flex items-center gap-4 overflow-x-auto">
          {(
            [
              { id: 'monitoring', label: 'Input & Monitoring' },
              { id: 'analytics', label: 'Rekap per Unit' },
              { id: 'history', label: 'History Pengorderan' },
              { id: 'settings', label: 'Pengaturan Sheet' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 text-xs font-medium border-b-2 whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {sheetConfig && (
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-blue-700 shrink-0" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-display font-semibold text-slate-900 truncate">
                    {sheetConfig.spreadsheetTitle}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="font-mono text-xs text-slate-600">
                    Tab: {sheetConfig.sheetTitle}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {lastSyncedAt
                    ? `Sinkron terakhir pukul ${lastSyncedAt} · ${knownUnits.length} unit tercatat`
                    : 'Siap disinkronkan dengan Google Sheets'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeTab === 'monitoring' && records.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCharts((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>{showCharts ? 'Sembunyikan Grafik' : 'Tampilkan Grafik'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchRecords(token, sheetConfig)}
                disabled={isLoadingSheet}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`}
                />
                <span>Sinkronkan</span>
              </button>
              <a
                href={sheetConfig.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buka Sheets</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-4 ${
              statusMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="font-medium underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {!sheetConfig || activeTab === 'settings' ? (
          <SpreadsheetConnector
            accessToken={token}
            activeConfig={sheetConfig}
            recentConfigs={recentConfigs}
            onConnect={handleConnectSpreadsheet}
            onUnauthorized={handleUnauthorized}
          />
        ) : (
          <>
            <section
              aria-label="Ringkasan Monitoring MR"
              className="bg-white border border-slate-200 rounded-xl shadow-xs grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
            >
              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total Item MR</span>
                  <Layers className="w-4 h-4 text-slate-400" />
                </div>
                <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                  {kpi.total}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {kpi.checked} item terceklist · {knownUnits.length} unit
                </p>
              </div>

              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Breakdown Schedule</span>
                  <CalendarClock className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono tabular-nums text-2xl font-bold text-blue-700">
                    {kpi.schedule}
                  </p>
                  <span className="font-mono tabular-nums text-xs font-medium text-blue-700">
                    {kpi.schedulePct}%
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all duration-200"
                    style={{ width: `${kpi.schedulePct}%` }}
                  />
                </div>
              </div>

              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Breakdown Unschedule</span>
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono tabular-nums text-2xl font-bold text-red-700">
                    {kpi.unschedule}
                  </p>
                  <span className="font-mono tabular-nums text-xs font-medium text-red-700">
                    {kpi.unschedulePct}%
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all duration-200"
                    style={{ width: `${kpi.unschedulePct}%` }}
                  />
                </div>
              </div>

              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Status Supply</span>
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-mono tabular-nums text-2xl font-bold text-amber-700">
                    {kpi.pendingSupply}
                  </p>
                  <span className="font-mono tabular-nums text-xs font-medium text-emerald-700">
                    {kpi.suppliedPct}% supply
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${kpi.suppliedPct}%` }}
                  />
                </div>
              </div>
            </section>

            {activeTab === 'monitoring' ? (
              <div className="space-y-6">
                <PendingSupplyPanel
                  records={records}
                  isLoading={isLoadingSheet}
                  onEdit={handleStartEdit}
                />

                {showCharts && (
                  <DashboardChartsStrip
                    records={records}
                    onSelectUnitFilter={(unit) => {
                      setTableSearchQuery(unit);
                      tableSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                  />
                )}

                <div ref={formSectionRef}>
                  <MRInputForm
                    editingRecord={editingRecord}
                    knownUnits={knownUnits}
                    records={records}
                    isSubmitting={isMutating}
                    onSubmitNew={handleSubmitNew}
                    onRequestUpdate={(rowNumber, data) =>
                      setPendingConfirm({ type: 'update', rowNumber, data })
                    }
                    onCancelEdit={() => setEditingRecord(null)}
                  />
                </div>

                <div ref={tableSectionRef}>
                  <MRMonitoringTable
                    records={records}
                    isLoading={isLoadingSheet}
                    hasHeaderRow={hasHeaderRow}
                    editingRowNumber={editingRecord?.rowNumber ?? null}
                    searchQuery={tableSearchQuery}
                    onSearchQueryChange={setTableSearchQuery}
                    onRefresh={() => fetchRecords(token, sheetConfig)}
                    onEdit={handleStartEdit}
                    onRequestDelete={(record) =>
                      setPendingConfirm({ type: 'delete', record })
                    }
                    onRequestToggleChecklist={(record) =>
                      setPendingConfirm({ type: 'toggleChecklist', record })
                    }
                    onRequestInitHeader={() =>
                      setPendingConfirm({ type: 'initHeader' })
                    }
                  />
                </div>

                <OrderHistoryPanel
                  records={records}
                  isLoading={isLoadingSheet}
                  onOpenFullHistory={() => {
                    setActiveTab('history');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onRequestToggleChecklist={(record) =>
                    setPendingConfirm({ type: 'toggleChecklist', record })
                  }
                />
              </div>
            ) : activeTab === 'analytics' ? (
              <UnitAnalyticsView
                records={records}
                knownUnits={knownUnits}
                isMutating={isMutating}
                onSubmitNew={handleSubmitNew}
                onRequestUpdate={(rowNumber, data) =>
                  setPendingConfirm({ type: 'update', rowNumber, data })
                }
                onRequestDelete={(record) =>
                  setPendingConfirm({ type: 'delete', record })
                }
                onRequestToggleChecklist={(record) =>
                  setPendingConfirm({ type: 'toggleChecklist', record })
                }
              />
            ) : (
              <OrderHistoryView
                records={records}
                isLoading={isLoadingSheet}
                onEdit={handleStartEdit}
                onRequestToggleChecklist={(record) =>
                  setPendingConfirm({ type: 'toggleChecklist', record })
                }
                onGoToInput={() => setActiveTab('monitoring')}
              />
            )}
          </>
        )}
      </main>

      <ConfirmModal
        isOpen={pendingConfirm !== null}
        title={
          pendingConfirm?.type === 'delete'
            ? 'Hapus Baris MR dari Google Sheets?'
            : pendingConfirm?.type === 'update'
              ? 'Perbarui Baris MR di Google Sheets?'
              : pendingConfirm?.type === 'toggleChecklist'
                ? 'Ubah Status Ceklist Item?'
                : 'Tulis Header Kolom Standar di Baris 1?'
        }
        description={
          pendingConfirm?.type === 'delete'
            ? `Baris ${pendingConfirm.record.rowNumber} akan dihapus secara permanen dari tab "${sheetConfig?.sheetTitle ?? ''}" pada Google Spreadsheet.`
            : pendingConfirm?.type === 'update'
              ? `Data pada baris ${pendingConfirm.rowNumber} di tab "${sheetConfig?.sheetTitle ?? ''}" akan diperbarui sesuai perubahan formulir.`
              : pendingConfirm?.type === 'toggleChecklist'
                ? !pendingConfirm.record.ceklist
                  ? `Status ceklist deskripsi pada baris ${pendingConfirm.record.rowNumber} di tab "${sheetConfig?.sheetTitle ?? ''}" akan diperbarui dan Status Supply otomatis diubah menjadi Supply.`
                  : `Status ceklist deskripsi pada baris ${pendingConfirm.record.rowNumber} di tab "${sheetConfig?.sheetTitle ?? ''}" akan dihilangkan dan Status Supply otomatis diubah menjadi Waiting Part.`
                : `Baris 1 pada tab "${sheetConfig?.sheetTitle ?? ''}" akan diisi dengan 11 header kolom standar MR Breakdown Monitor.`
        }
        details={
          pendingConfirm?.type === 'delete'
            ? [
                { label: 'Baris Sheet', value: `#${pendingConfirm.record.rowNumber}` },
                { label: 'Kategori', value: pendingConfirm.record.kategori },
                { label: 'Code Unit', value: pendingConfirm.record.codeUnit },
                { label: 'No MR', value: pendingConfirm.record.noMR },
                { label: 'Description', value: pendingConfirm.record.description },
              ]
            : pendingConfirm?.type === 'update'
              ? [
                  { label: 'Baris Sheet', value: `#${pendingConfirm.rowNumber}` },
                  { label: 'Kategori', value: pendingConfirm.data.kategori },
                  { label: 'Code Unit', value: pendingConfirm.data.codeUnit },
                  { label: 'No MR', value: pendingConfirm.data.noMR },
                  { label: 'Description', value: pendingConfirm.data.description },
                  {
                    label: 'Ceklist',
                    value: pendingConfirm.data.ceklist ? 'Sudah Dicek' : 'Belum Dicek',
                  },
                  { label: 'Status Order', value: pendingConfirm.data.statusOrder },
                  { label: 'Status Supply', value: pendingConfirm.data.statusSupply },
                ]
              : pendingConfirm?.type === 'toggleChecklist'
                ? [
                    { label: 'Baris Sheet', value: `#${pendingConfirm.record.rowNumber}` },
                    { label: 'Code Unit', value: pendingConfirm.record.codeUnit },
                    { label: 'No MR', value: pendingConfirm.record.noMR },
                    { label: 'Description', value: pendingConfirm.record.description },
                    {
                      label: 'Status Baru',
                      value: !pendingConfirm.record.ceklist
                        ? 'Sudah Dicek (TRUE)'
                        : 'Belum Dicek (FALSE)',
                    },
                    {
                      label: 'Status Supply',
                      value: !pendingConfirm.record.ceklist
                        ? 'Supply'
                        : 'Waiting Part',
                    },
                    {
                      label: 'Tanggal Supply',
                      value: !pendingConfirm.record.ceklist
                        ? pendingConfirm.record.tanggalSupply || getTodayISO()
                        : '— (Dikosongkan)',
                    },
                  ]
                : undefined
        }
        confirmLabel={
          pendingConfirm?.type === 'delete'
            ? 'Ya, Hapus Baris'
            : pendingConfirm?.type === 'update'
              ? 'Ya, Perbarui Data'
              : pendingConfirm?.type === 'toggleChecklist'
                ? 'Ya, Simpan Ceklist'
                : 'Ya, Tulis Header'
        }
        variant={pendingConfirm?.type === 'delete' ? 'danger' : 'primary'}
        isProcessing={isMutating}
        onConfirm={handleConfirmAction}
        onCancel={() => {
          if (!isMutating) setPendingConfirm(null);
        }}
      />
    </div>
  );
}
