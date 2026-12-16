import React, { Fragment, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import {
  BreakdownCategory,
  createEmptyMRInput,
  getTodayISO,
  isSuppliedStatus,
  MRInput,
  MRRecord,
  STATUS_ORDER_OPTIONS,
  STATUS_SUPPLY_OPTIONS,
} from '../types/mr';
import { buildPartHistoryCatalog } from '../lib/partHistory';

interface UnitAnalyticsViewProps {
  records: MRRecord[];
  knownUnits: string[];
  isMutating: boolean;
  onSubmitNew: (data: MRInput) => Promise<boolean>;
  onRequestUpdate: (rowNumber: number, data: MRInput) => void;
  onRequestDelete: (record: MRRecord) => void;
  onRequestToggleChecklist: (record: MRRecord) => void;
}

interface UnitSummary {
  codeUnit: string;
  mrNumbers: string[];
  items: MRRecord[];
  totalMR: number;
  scheduleCount: number;
  unscheduleCount: number;
  totalQty: number;
  suppliedCount: number;
  outstandingCount: number;
  checkedCount: number;
  completionRate: number;
}

export const UnitAnalyticsView: React.FC<UnitAnalyticsViewProps> = ({
  records,
  knownUnits,
  isMutating,
  onSubmitNew,
  onRequestUpdate,
  onRequestDelete,
  onRequestToggleChecklist,
}) => {
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [addingForUnit, setAddingForUnit] = useState<string | null>(null);
  const [unitAddDraft, setUnitAddDraft] = useState<MRInput>(() =>
    createEmptyMRInput('Unschedule')
  );
  const [unitAddError, setUnitAddError] = useState<string | null>(null);

  const [showGlobalAdd, setShowGlobalAdd] = useState(false);
  const [globalAddDraft, setGlobalAddDraft] = useState<MRInput>(() =>
    createEmptyMRInput('Unschedule')
  );
  const [globalAddError, setGlobalAddError] = useState<string | null>(null);

  const [editingRowNumber, setEditingRowNumber] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<MRInput | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const autoFilledGlobalDescRef = useRef(false);
  const autoFilledUnitDescRef = useRef(false);
  const autoFilledEditDescRef = useRef(false);

  const partCatalog = useMemo(
    () => buildPartHistoryCatalog(records),
    [records]
  );

  const applyPartNumberChange = (
    prev: MRInput,
    rawPart: string,
    autoFilledRef: React.MutableRefObject<boolean>
  ): MRInput => {
    const upperPart = rawPart.toUpperCase();
    const normPart = upperPart.trim();
    const match = normPart ? partCatalog.byPartNumber.get(normPart) : undefined;
    let nextDesc = prev.description;
    if (match) {
      if (!prev.description.trim() || autoFilledRef.current) {
        nextDesc = match.latestDescription;
        autoFilledRef.current = true;
      }
    } else if (autoFilledRef.current) {
      nextDesc = '';
      autoFilledRef.current = false;
    }
    return {
      ...prev,
      partNumber: upperPart,
      description: nextDesc,
    };
  };

  const toggleUnitExpand = (codeUnit: string) => {
    setExpandedUnits((prev) => ({
      ...prev,
      [codeUnit]: !prev[codeUnit],
    }));
  };

  const openUnitInlineAdd = (unitSummary: UnitSummary) => {
    setExpandedUnits((prev) => ({ ...prev, [unitSummary.codeUnit]: true }));
    setAddingForUnit(unitSummary.codeUnit);
    autoFilledUnitDescRef.current = false;
    setUnitAddDraft({
      ...createEmptyMRInput('Unschedule', unitSummary.codeUnit),
      noMR: unitSummary.mrNumbers[unitSummary.mrNumbers.length - 1] || '',
    });
    setUnitAddError(null);
  };

  const handleSaveUnitInlineAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateDraft(unitAddDraft);
    if (err) {
      setUnitAddError(err);
      return;
    }
    const ok = await onSubmitNew(unitAddDraft);
    if (ok) {
      autoFilledUnitDescRef.current = false;
      setAddingForUnit(null);
      setUnitAddError(null);
    }
  };

  const handleSaveGlobalAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateDraft(globalAddDraft);
    if (err) {
      setGlobalAddError(err);
      return;
    }
    const targetUnit = globalAddDraft.codeUnit.trim().toUpperCase();
    const ok = await onSubmitNew({
      ...globalAddDraft,
      codeUnit: targetUnit,
    });
    if (ok) {
      autoFilledGlobalDescRef.current = false;
      setExpandedUnits((prev) => ({ ...prev, [targetUnit]: true }));
      setGlobalAddDraft(createEmptyMRInput(globalAddDraft.kategori));
      setGlobalAddError(null);
      setShowGlobalAdd(false);
    }
  };

  const startInlineEdit = (item: MRRecord) => {
    autoFilledEditDescRef.current = false;
    setEditingRowNumber(item.rowNumber);
    setEditDraft({
      kategori: item.kategori,
      codeUnit: item.codeUnit,
      noMR: item.noMR,
      tanggalInput: item.tanggalInput || getTodayISO(),
      description: item.description,
      qty: item.qty,
      partNumber: item.partNumber,
      statusOrder: item.statusOrder === 'Backlog' ? 'Backlog' : 'P1',
      statusSupply: isSuppliedStatus(item.statusSupply)
        ? 'Supply'
        : 'Waiting Part',
      tanggalSupply: item.tanggalSupply,
      ceklist: item.ceklist,
    });
    setEditError(null);
  };

  const handleConfirmInlineEdit = () => {
    if (editingRowNumber === null || !editDraft) return;
    const err = validateDraft(editDraft);
    if (err) {
      setEditError(err);
      return;
    }
    onRequestUpdate(editingRowNumber, editDraft);
    setEditingRowNumber(null);
    setEditDraft(null);
    setEditError(null);
  };

  function validateDraft(draft: MRInput): string | null {
    if (!draft.codeUnit.trim()) return 'Code Unit wajib diisi.';
    if (!draft.noMR.trim()) return 'No MR wajib diisi.';
    if (!draft.tanggalInput.trim()) return 'Tanggal Input wajib diisi.';
    if (!draft.description.trim()) return 'Description wajib diisi.';
    const q = Number(draft.qty);
    if (!draft.qty.trim() || Number.isNaN(q) || q <= 0) {
      return 'Qty harus lebih dari 0.';
    }
    return null;
  }

  const unitSummaries = useMemo<UnitSummary[]>(() => {
    const map = new Map<string, UnitSummary>();

    for (const r of records) {
      const unit = r.codeUnit.trim() || 'TANPA UNIT';
      const existing = map.get(unit) || {
        codeUnit: unit,
        mrNumbers: [],
        items: [],
        totalMR: 0,
        scheduleCount: 0,
        unscheduleCount: 0,
        totalQty: 0,
        suppliedCount: 0,
        outstandingCount: 0,
        checkedCount: 0,
        completionRate: 0,
      };

      const mrNo = r.noMR.trim();
      if (mrNo && !existing.mrNumbers.includes(mrNo)) {
        existing.mrNumbers.push(mrNo);
      }
      existing.items.push(r);
      existing.totalMR += 1;
      if (r.kategori === 'Schedule') existing.scheduleCount += 1;
      else existing.unscheduleCount += 1;

      existing.totalQty += Number(r.qty) || 0;
      if (r.ceklist) existing.checkedCount += 1;

      if (isSuppliedStatus(r.statusSupply)) {
        existing.suppliedCount += 1;
      } else {
        existing.outstandingCount += 1;
      }

      map.set(unit, existing);
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        completionRate:
          item.totalMR > 0
            ? Math.round((item.suppliedCount / item.totalMR) * 100)
            : 0,
      }))
      .sort(
        (a, b) =>
          b.outstandingCount - a.outstandingCount || b.totalMR - a.totalMR
      );
  }, [records]);

  const statusOrderDist = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      const key = r.statusOrder || 'Lainnya';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [records]);

  const statusSupplyDist = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      const key = r.statusSupply || 'Lainnya';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [records]);

  return (
    <div className="space-y-6">
      {records.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Distribusi Status Order
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {records.length} item
              </span>
            </div>
            <div className="space-y-3">
              {statusOrderDist.map(([status, count]) => {
                const pct = Math.round((count / records.length) * 100);
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{status}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-800"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Distribusi Status Supply
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {records.length} item
              </span>
            </div>
            <div className="space-y-3">
              {statusSupplyDist.map(([status, count]) => {
                const pct = Math.round((count / records.length) * 100);
                const barColor = isSuppliedStatus(status)
                  ? 'bg-emerald-600'
                  : 'bg-red-600';
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{status}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Rekapitulasi MR per Code Unit
            </h2>
            <p className="text-xs text-slate-500">
              Klik Code Unit untuk mengedit item, ceklist deskripsi, atau menambah item langsung ke Google Sheets.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {unitSummaries.length} unit tercatat
            </span>
            <button
              type="button"
              onClick={() => {
                setShowGlobalAdd((prev) => !prev);
                setGlobalAddError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showGlobalAdd ? 'Tutup Form' : 'Tambah Item Unit'}</span>
            </button>
          </div>
        </div>

        {showGlobalAdd && (
          <form
            onSubmit={handleSaveGlobalAdd}
            className="p-5 bg-slate-50 border-b border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-800">
                Tambah Item MR Baru dari Rekap Unit
              </h3>
              <button
                type="button"
                onClick={() => setShowGlobalAdd(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Tutup
              </button>
            </div>

            {globalAddError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded px-3 py-2 text-xs text-red-700"
              >
                {globalAddError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Code Unit *
                </label>
                <input
                  type="text"
                  list="rekap-known-units"
                  value={globalAddDraft.codeUnit}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({
                      ...p,
                      codeUnit: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="EX-201"
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <datalist id="rekap-known-units">
                  {knownUnits.map((unit) => (
                    <option key={unit} value={unit} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  No MR *
                </label>
                <input
                  type="text"
                  value={globalAddDraft.noMR}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({
                      ...p,
                      noMR: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="MR-2026-001"
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Tipe Breakdown
                </label>
                <select
                  value={globalAddDraft.kategori}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({
                      ...p,
                      kategori: e.target.value as BreakdownCategory,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="Schedule">Schedule</option>
                  <option value="Unschedule">Unschedule</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Tanggal Input *
                </label>
                <input
                  type="date"
                  value={globalAddDraft.tanggalInput}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({
                      ...p,
                      tanggalInput: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Part Number
                </label>
                <input
                  type="text"
                  list="unit-known-part-numbers-list"
                  value={globalAddDraft.partNumber}
                  onChange={(e) =>
                    setGlobalAddDraft((p) =>
                      applyPartNumberChange(
                        p,
                        e.target.value,
                        autoFilledGlobalDescRef
                      )
                    )
                  }
                  placeholder="707-99-58120"
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Description *
                  </label>
                  <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={globalAddDraft.ceklist}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setGlobalAddDraft((p) => ({
                          ...p,
                          ceklist: checked,
                          ...(checked
                            ? {
                                statusSupply: 'Supply',
                                tanggalSupply: p.tanggalSupply || getTodayISO(),
                              }
                            : {
                                statusSupply: 'Waiting Part',
                                tanggalSupply: '',
                              }),
                        }));
                      }}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600"
                    />
                    <span>Ceklist</span>
                  </label>
                </div>
                <input
                  type="text"
                  value={globalAddDraft.description}
                  onChange={(e) => {
                    autoFilledGlobalDescRef.current = false;
                    setGlobalAddDraft((p) => ({
                      ...p,
                      description: e.target.value,
                    }));
                  }}
                  placeholder="Nama material / part (otomatis terisi jika Part Number dikenal)"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {(() => {
                  const match = partCatalog.byPartNumber.get(
                    globalAddDraft.partNumber.trim().toUpperCase()
                  );
                  if (!match) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-1 mt-1 text-[11px] text-slate-600">
                      <span className="font-mono text-blue-700 font-medium">
                        Riwayat ({match.orderCount}x):
                      </span>
                      {match.descriptions.map((desc) => (
                        <button
                          key={desc}
                          type="button"
                          onClick={() => {
                            autoFilledGlobalDescRef.current = true;
                            setGlobalAddDraft((p) => ({
                              ...p,
                              description: desc,
                            }));
                          }}
                          className={`px-1.5 py-0.5 rounded border text-left transition-colors ${
                            globalAddDraft.description.trim().toLowerCase() ===
                            desc.toLowerCase()
                              ? 'bg-blue-50 border-blue-300 text-blue-800 font-medium'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-blue-50'
                          }`}
                        >
                          {desc}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Qty *
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={globalAddDraft.qty}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({ ...p, qty: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Status Order
                </label>
                <select
                  value={globalAddDraft.statusOrder}
                  onChange={(e) =>
                    setGlobalAddDraft((p) => ({
                      ...p,
                      statusOrder: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {STATUS_ORDER_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Status Supply & Tgl
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={globalAddDraft.statusSupply}
                    onChange={(e) =>
                      setGlobalAddDraft((p) => ({
                        ...p,
                        statusSupply: e.target.value,
                        tanggalSupply:
                          isSuppliedStatus(e.target.value) && !p.tanggalSupply
                            ? getTodayISO()
                            : p.tanggalSupply,
                      }))
                    }
                    className="w-1/2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {STATUS_SUPPLY_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={globalAddDraft.tanggalSupply}
                    onChange={(e) =>
                      setGlobalAddDraft((p) => ({
                        ...p,
                        tanggalSupply: e.target.value,
                      }))
                    }
                    className="w-1/2 px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGlobalAdd(false)}
                disabled={isMutating}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isMutating}
                className="px-4 py-1.5 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-60"
              >
                {isMutating ? 'Menyimpan...' : 'Simpan ke Google Sheets'}
              </button>
            </div>
          </form>
        )}

        {unitSummaries.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <BarChart3 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-medium text-slate-900">
              Belum ada data unit di spreadsheet
            </p>
            <p className="text-xs text-slate-500">
              Klik tombol &ldquo;Tambah Item Unit&rdquo; di atas untuk mencatat MR pertama.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4 whitespace-nowrap">Code Unit</th>
                  <th className="py-2.5 px-4 min-w-[200px]">No MR</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Total Item</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Ceklist</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Schedule</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Unschedule</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Total Qty</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Outstanding</th>
                  <th className="py-2.5 px-4 w-40 whitespace-nowrap">Pemenuhan</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {unitSummaries.map((u) => {
                  const isExpanded = Boolean(expandedUnits[u.codeUnit]);
                  const isAddingHere = addingForUnit === u.codeUnit;
                  return (
                    <Fragment key={u.codeUnit}>
                      <tr className="h-10 hover:bg-slate-50">
                        <td className="py-2 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleUnitExpand(u.codeUnit)}
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 hover:text-blue-700 transition-colors"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span>{u.codeUnit}</span>
                          </button>
                        </td>
                        <td className="py-2 px-4 font-mono text-xs text-slate-700">
                          {u.mrNumbers.length > 0 ? (
                            <span className="leading-relaxed">
                              {u.mrNumbers.join(' · ')}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right text-slate-900">
                          {u.totalMR}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right text-emerald-700">
                          {u.checkedCount}/{u.totalMR}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right text-blue-700">
                          {u.scheduleCount}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right text-red-700">
                          {u.unscheduleCount}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right text-slate-700">
                          {u.totalQty}
                        </td>
                        <td className="py-2 px-4 font-mono tabular-nums text-xs text-right font-semibold text-amber-700">
                          {u.outstandingCount}
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-sm overflow-hidden">
                              <div
                                className="h-full bg-emerald-600"
                                style={{ width: `${u.completionRate}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-xs text-slate-600 w-9 text-right">
                              {u.completionRate}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openUnitInlineAdd(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Tambah Item</span>
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={10} className="px-4 sm:px-6 py-3">
                            <div className="space-y-2.5">
                              {editError &&
                                u.items.some(
                                  (it) => it.rowNumber === editingRowNumber
                                ) && (
                                  <div
                                    role="alert"
                                    className="bg-red-50 border border-red-200 rounded px-3 py-2 text-xs text-red-700"
                                  >
                                    {editError}
                                  </div>
                                )}

                              {unitAddError && isAddingHere && (
                                <div
                                  role="alert"
                                  className="bg-red-50 border border-red-200 rounded px-3 py-2 text-xs text-red-700"
                                >
                                  {unitAddError}
                                </div>
                              )}

                              <div className="overflow-x-auto border border-slate-200 rounded-md bg-white">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                                      <th className="py-2 px-3 text-center whitespace-nowrap">
                                        Ceklist
                                      </th>
                                      <th className="py-2 px-3 min-w-[200px]">
                                        Description
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        No MR
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Tipe
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Tgl Input
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Part Number
                                      </th>
                                      <th className="py-2 px-3 text-right whitespace-nowrap">
                                        Qty
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Status Order
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Status Supply
                                      </th>
                                      <th className="py-2 px-3 whitespace-nowrap">
                                        Tgl Supply
                                      </th>
                                      <th className="py-2 px-3 text-right whitespace-nowrap">
                                        Aksi
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 text-xs">
                                    {u.items.map((item) => {
                                      const isEditingThis =
                                        editingRowNumber === item.rowNumber &&
                                        editDraft !== null;

                                      if (isEditingThis && editDraft) {
                                        const orderOpts = [...STATUS_ORDER_OPTIONS];
                                        const supplyOpts = [...STATUS_SUPPLY_OPTIONS];
                                        return (
                                          <tr
                                            key={`${u.codeUnit}-${item.rowNumber}-edit`}
                                            className="bg-blue-50/50"
                                          >
                                            <td className="py-2 px-3 text-center">
                                              <input
                                                type="checkbox"
                                                checked={editDraft.ceklist}
                                                onChange={(e) => {
                                                  const checked = e.target.checked;
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          ceklist: checked,
                                                          ...(checked
                                                            ? {
                                                                statusSupply:
                                                                  'Supply',
                                                                tanggalSupply:
                                                                  d.tanggalSupply ||
                                                                  getTodayISO(),
                                                              }
                                                            : {
                                                                statusSupply:
                                                                  'Waiting Part',
                                                                tanggalSupply:
                                                                  '',
                                                              }),
                                                        }
                                                      : d
                                                  );
                                                }}
                                                aria-label="Ceklist item"
                                                className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="text"
                                                value={editDraft.description}
                                                onChange={(e) => {
                                                  autoFilledEditDescRef.current =
                                                    false;
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          description:
                                                            e.target.value,
                                                        }
                                                      : d
                                                  );
                                                }}
                                                className="w-full min-w-[160px] px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="text"
                                                value={editDraft.noMR}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          noMR: e.target.value.toUpperCase(),
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="w-28 px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <select
                                                value={editDraft.kategori}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          kategori: e.target
                                                            .value as BreakdownCategory,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                              >
                                                <option value="Schedule">
                                                  Schedule
                                                </option>
                                                <option value="Unschedule">
                                                  Unschedule
                                                </option>
                                              </select>
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="date"
                                                value={editDraft.tanggalInput}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          tanggalInput:
                                                            e.target.value,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="text"
                                                list="unit-known-part-numbers-list"
                                                value={editDraft.partNumber}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? applyPartNumberChange(
                                                          d,
                                                          e.target.value,
                                                          autoFilledEditDescRef
                                                        )
                                                      : d
                                                  )
                                                }
                                                className="w-28 px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="number"
                                                min="1"
                                                step="any"
                                                value={editDraft.qty}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          qty: e.target.value,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2">
                                              <select
                                                value={editDraft.statusOrder}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          statusOrder:
                                                            e.target.value,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                              >
                                                {orderOpts.map((opt) => (
                                                  <option key={opt} value={opt}>
                                                    {opt}
                                                  </option>
                                                ))}
                                              </select>
                                            </td>
                                            <td className="py-2 px-2">
                                              <select
                                                value={editDraft.statusSupply}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          statusSupply:
                                                            e.target.value,
                                                          tanggalSupply:
                                                            isSuppliedStatus(
                                                              e.target.value
                                                            ) &&
                                                            !d.tanggalSupply
                                                              ? getTodayISO()
                                                              : d.tanggalSupply,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                              >
                                                {supplyOpts.map((opt) => (
                                                  <option key={opt} value={opt}>
                                                    {opt}
                                                  </option>
                                                ))}
                                              </select>
                                            </td>
                                            <td className="py-2 px-2">
                                              <input
                                                type="date"
                                                value={editDraft.tanggalSupply}
                                                onChange={(e) =>
                                                  setEditDraft((d) =>
                                                    d
                                                      ? {
                                                          ...d,
                                                          tanggalSupply:
                                                            e.target.value,
                                                        }
                                                      : d
                                                  )
                                                }
                                                className="px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
                                              />
                                            </td>
                                            <td className="py-2 px-2 text-right whitespace-nowrap">
                                              <div className="inline-flex items-center gap-1">
                                                <button
                                                  type="button"
                                                  onClick={
                                                    handleConfirmInlineEdit
                                                  }
                                                  disabled={isMutating}
                                                  title="Simpan perubahan"
                                                  className="p-1.5 text-white bg-blue-700 hover:bg-blue-800 rounded transition-colors"
                                                >
                                                  <Check className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setEditingRowNumber(null);
                                                    setEditDraft(null);
                                                    setEditError(null);
                                                  }}
                                                  title="Batal edit"
                                                  className="p-1.5 text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        );
                                      }

                                      return (
                                        <tr
                                          key={`${u.codeUnit}-${item.rowNumber}-${item.noMR}`}
                                          className={
                                            item.ceklist
                                              ? 'bg-yellow-100 hover:bg-yellow-200/70 transition-colors'
                                              : 'hover:bg-slate-50 transition-colors'
                                          }
                                        >
                                          <td className="py-1.5 px-3 text-center">
                                            <input
                                              type="checkbox"
                                              checked={item.ceklist}
                                              onChange={() =>
                                                onRequestToggleChecklist(item)
                                              }
                                              aria-label={`Ceklist ${item.description || item.noMR}`}
                                              className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer align-middle"
                                            />
                                          </td>
                                          <td className="py-1.5 px-3 text-slate-900">
                                            {item.description || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                                            {item.noMR || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 whitespace-nowrap font-medium">
                                            <span
                                              className={
                                                item.kategori === 'Schedule'
                                                  ? 'text-blue-700'
                                                  : 'text-red-700'
                                              }
                                            >
                                              {item.kategori}
                                            </span>
                                          </td>
                                          <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                            {item.tanggalInput || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                                            {item.partNumber || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 font-mono tabular-nums text-right text-slate-900 whitespace-nowrap">
                                            {item.qty}
                                          </td>
                                          <td className="py-1.5 px-3 text-slate-700 whitespace-nowrap">
                                            {item.statusOrder || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 text-slate-700 whitespace-nowrap">
                                            {item.statusSupply || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                            {item.tanggalSupply || '—'}
                                          </td>
                                          <td className="py-1.5 px-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  startInlineEdit(item)
                                                }
                                                aria-label={`Edit item ${item.description}`}
                                                title="Edit item ini"
                                                className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onRequestDelete(item)
                                                }
                                                aria-label={`Hapus item ${item.description}`}
                                                title="Hapus item ini"
                                                className="p-1 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}

                                    {isAddingHere && (
                                      <tr className="bg-blue-50/40">
                                        <td className="py-2 px-3 text-center">
                                          <input
                                            type="checkbox"
                                            checked={unitAddDraft.ceklist}
                                            onChange={(e) => {
                                              const checked = e.target.checked;
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                ceklist: checked,
                                                ...(checked
                                                  ? {
                                                      statusSupply: 'Supply',
                                                      tanggalSupply:
                                                        p.tanggalSupply ||
                                                        getTodayISO(),
                                                    }
                                                  : {
                                                      statusSupply:
                                                        'Waiting Part',
                                                      tanggalSupply: '',
                                                    }),
                                              }));
                                            }}
                                            aria-label="Ceklist item baru"
                                            className="w-4 h-4 rounded border-slate-300 text-emerald-600"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="text"
                                            value={unitAddDraft.description}
                                            onChange={(e) => {
                                              autoFilledUnitDescRef.current =
                                                false;
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                description: e.target.value,
                                              }));
                                            }}
                                            placeholder="Deskripsi part/material *"
                                            className="w-full min-w-[160px] px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="text"
                                            value={unitAddDraft.noMR}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                noMR: e.target.value.toUpperCase(),
                                              }))
                                            }
                                            placeholder="No MR *"
                                            className="w-28 px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <select
                                            value={unitAddDraft.kategori}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                kategori: e.target
                                                  .value as BreakdownCategory,
                                              }))
                                            }
                                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                          >
                                            <option value="Schedule">
                                              Schedule
                                            </option>
                                            <option value="Unschedule">
                                              Unschedule
                                            </option>
                                          </select>
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="date"
                                            value={unitAddDraft.tanggalInput}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                tanggalInput: e.target.value,
                                              }))
                                            }
                                            className="px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="text"
                                            list="unit-known-part-numbers-list"
                                            value={unitAddDraft.partNumber}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) =>
                                                applyPartNumberChange(
                                                  p,
                                                  e.target.value,
                                                  autoFilledUnitDescRef
                                                )
                                              )
                                            }
                                            placeholder="Part No"
                                            className="w-28 px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="number"
                                            min="1"
                                            step="any"
                                            value={unitAddDraft.qty}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                qty: e.target.value,
                                              }))
                                            }
                                            className="w-16 px-2 py-1 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2">
                                          <select
                                            value={unitAddDraft.statusOrder}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                statusOrder: e.target.value,
                                              }))
                                            }
                                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                          >
                                            {STATUS_ORDER_OPTIONS.map((o) => (
                                              <option key={o} value={o}>
                                                {o}
                                              </option>
                                            ))}
                                          </select>
                                        </td>
                                        <td className="py-2 px-2">
                                          <select
                                            value={unitAddDraft.statusSupply}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                statusSupply: e.target.value,
                                                tanggalSupply:
                                                  isSuppliedStatus(
                                                    e.target.value
                                                  ) &&
                                                  !p.tanggalSupply
                                                    ? getTodayISO()
                                                    : p.tanggalSupply,
                                              }))
                                            }
                                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                                          >
                                            {STATUS_SUPPLY_OPTIONS.map((o) => (
                                              <option key={o} value={o}>
                                                {o}
                                              </option>
                                            ))}
                                          </select>
                                        </td>
                                        <td className="py-2 px-2">
                                          <input
                                            type="date"
                                            value={unitAddDraft.tanggalSupply}
                                            onChange={(e) =>
                                              setUnitAddDraft((p) => ({
                                                ...p,
                                                tanggalSupply: e.target.value,
                                              }))
                                            }
                                            className="px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded"
                                          />
                                        </td>
                                        <td className="py-2 px-2 text-right whitespace-nowrap">
                                          <div className="inline-flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={handleSaveUnitInlineAdd}
                                              disabled={isMutating}
                                              title="Simpan item baru ke Sheets"
                                              className="px-2 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 rounded transition-colors"
                                            >
                                              Simpan
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setAddingForUnit(null);
                                                setUnitAddError(null);
                                              }}
                                              title="Batal"
                                              className="p-1 text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors"
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <datalist id="unit-known-part-numbers-list">
        {partCatalog.list.map((item) => (
          <option
            key={item.partNumber}
            value={item.partNumber}
            label={item.latestDescription}
          />
        ))}
      </datalist>
    </div>
  );
};
