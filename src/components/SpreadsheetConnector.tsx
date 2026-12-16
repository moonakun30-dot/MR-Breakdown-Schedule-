import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Link2,
  ExternalLink,
  Check,
  Loader2,
  History,
} from 'lucide-react';
import {
  SavedSpreadsheetConfig,
  SpreadsheetMetadata,
  STANDARD_HEADERS,
} from '../types/mr';
import {
  createMRSpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  SheetsApiError,
} from '../lib/sheetsApi';

interface SpreadsheetConnectorProps {
  accessToken: string;
  activeConfig: SavedSpreadsheetConfig | null;
  recentConfigs: SavedSpreadsheetConfig[];
  onConnect: (config: SavedSpreadsheetConfig) => void;
  onUnauthorized: () => void;
}

export const SpreadsheetConnector: React.FC<SpreadsheetConnectorProps> = ({
  accessToken,
  activeConfig,
  recentConfigs,
  onConnect,
  onUnauthorized,
}) => {
  const [newTitle, setNewTitle] = useState(
    'Monitoring MR Breakdown - Schedule & Unschedule'
  );
  const [urlOrId, setUrlOrId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectedMeta, setInspectedMeta] =
    useState<SpreadsheetMetadata | null>(null);
  const [selectedSheetId, setSelectedSheetId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsCreating(true);
    try {
      const meta = await createMRSpreadsheet(accessToken, newTitle);
      const firstSheet = meta.sheets[0];
      if (!firstSheet) {
        throw new Error('Tab sheet tidak ditemukan setelah pembuatan.');
      }
      onConnect({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.spreadsheetUrl,
        sheetTitle: firstSheet.title,
        sheetId: firstSheet.sheetId,
      });
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal membuat Google Spreadsheet baru.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleInspectExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInspectedMeta(null);

    const id = extractSpreadsheetId(urlOrId);
    if (!id) {
      setErrorMsg(
        'URL atau ID Google Sheets tidak valid. Tempel link lengkap dari browser atau Spreadsheet ID.'
      );
      return;
    }

    setIsInspecting(true);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, id);
      setInspectedMeta(meta);
      if (meta.sheets.length > 0) {
        setSelectedSheetId(meta.sheets[0].sheetId);
      }
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Spreadsheet tidak ditemukan atau Anda belum memiliki akses edit.'
      );
    } finally {
      setIsInspecting(false);
    }
  };

  const handleConfirmExistingTab = () => {
    if (!inspectedMeta || selectedSheetId === null) return;
    const targetSheet = inspectedMeta.sheets.find(
      (s) => s.sheetId === selectedSheetId
    );
    if (!targetSheet) return;

    onConnect({
      spreadsheetId: inspectedMeta.spreadsheetId,
      spreadsheetTitle: inspectedMeta.title,
      spreadsheetUrl: inspectedMeta.spreadsheetUrl,
      sheetTitle: targetSheet.title,
      sheetId: targetSheet.sheetId,
    });
    setInspectedMeta(null);
    setUrlOrId('');
  };

  return (
    <div className="space-y-6">
      {activeConfig && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>Spreadsheet Aktif Terhubung</span>
            </div>
            <h3 className="font-display text-base font-semibold text-slate-900 truncate">
              {activeConfig.spreadsheetTitle}
            </h3>
            <p className="text-xs text-slate-500 font-mono truncate">
              Tab: {activeConfig.sheetTitle} · ID: {activeConfig.spreadsheetId}
            </p>
          </div>
          <a
            href={activeConfig.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Buka di Google Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-sm text-red-700"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateNew}
          className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-blue-700 shrink-0" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Buat Google Spreadsheet Baru
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Otomatis membuat file Google Sheets baru dengan tab{' '}
              <span className="font-mono text-slate-800">MR_Monitoring</span>{' '}
              dan susunan kolom standar untuk Schedule & Unschedule.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="new-sheet-title"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Spreadsheet
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                placeholder="Contoh: Monitoring MR Breakdown Plant A"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isCreating || isInspecting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors disabled:opacity-60"
          >
            {isCreating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Membuat Spreadsheet...</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Buat & Hubungkan Sekarang</span>
              </>
            )}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5">
          <form onSubmit={handleInspectExisting} className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Link2 className="w-5 h-5 text-slate-700 shrink-0" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Hubungkan Spreadsheet yang Sudah Ada
              </h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tempel tautan (URL) atau Spreadsheet ID dari Google Sheets yang ingin digunakan untuk menyimpan dan membaca data MR.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="existing-sheet-url"
                className="block text-xs font-medium text-slate-700"
              >
                URL Google Sheets atau Spreadsheet ID
              </label>
              <div className="flex gap-2">
                <input
                  id="existing-sheet-url"
                  type="text"
                  value={urlOrId}
                  onChange={(e) => setUrlOrId(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 min-w-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={isInspecting || isCreating || !urlOrId.trim()}
                  className="px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isInspecting ? 'Memeriksa...' : 'Cek File'}
                </button>
              </div>
            </div>
          </form>

          {inspectedMeta ? (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="text-xs text-slate-600">
                File ditemukan:{' '}
                <span className="font-semibold text-slate-900">
                  {inspectedMeta.title}
                </span>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="select-tab"
                  className="block text-xs font-medium text-slate-700"
                >
                  Pilih Tab Sheet
                </label>
                <div className="flex gap-2">
                  <select
                    id="select-tab"
                    value={selectedSheetId ?? ''}
                    onChange={(e) => setSelectedSheetId(Number(e.target.value))}
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {inspectedMeta.sheets.map((sheet) => (
                      <option key={sheet.sheetId} value={sheet.sheetId}>
                        {sheet.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleConfirmExistingTab}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Gunakan Tab Ini
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-t border-slate-200 pt-4 text-xs text-slate-500 leading-relaxed">
              Format kolom standar:{' '}
              <span className="font-mono text-slate-700">
                {STANDARD_HEADERS.join(' · ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {recentConfigs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <History className="w-4 h-4 text-slate-500" />
            <span>Spreadsheet Terakhir Dihubungkan</span>
          </div>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {recentConfigs.map((cfg) => {
              const isCurrent =
                activeConfig?.spreadsheetId === cfg.spreadsheetId &&
                activeConfig?.sheetTitle === cfg.sheetTitle;
              return (
                <div
                  key={`${cfg.spreadsheetId}-${cfg.sheetTitle}`}
                  className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {cfg.spreadsheetTitle}
                    </p>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      Tab: {cfg.sheetTitle} · {cfg.spreadsheetId}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() => onConnect(cfg)}
                    className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 text-slate-700 bg-white hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {isCurrent ? 'Aktif' : 'Pilih'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
