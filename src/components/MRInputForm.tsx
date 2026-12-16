import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Save, RotateCcw, Calendar, X, ChevronUp, ChevronDown } from 'lucide-react';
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

interface MRInputFormProps {
  editingRecord: MRRecord | null;
  knownUnits: string[];
  records: MRRecord[];
  isSubmitting: boolean;
  onSubmitNew: (data: MRInput) => Promise<boolean>;
  onRequestUpdate: (rowNumber: number, data: MRInput) => void;
  onCancelEdit: () => void;
}

export const MRInputForm: React.FC<MRInputFormProps> = ({
  editingRecord,
  knownUnits,
  records,
  isSubmitting,
  onSubmitNew,
  onRequestUpdate,
  onCancelEdit,
}) => {
  const [form, setForm] = useState<MRInput>(() => createEmptyMRInput('Unschedule'));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const autoFilledDescRef = useRef(false);

  const partCatalog = useMemo(
    () => buildPartHistoryCatalog(records),
    [records]
  );

  const matchedPartHistory = useMemo(() => {
    const pn = form.partNumber.trim().toUpperCase();
    if (!pn) return undefined;
    return partCatalog.byPartNumber.get(pn);
  }, [form.partNumber, partCatalog]);

  useEffect(() => {
    if (editingRecord) {
      setIsCollapsed(false);
      autoFilledDescRef.current = false;
      setForm({
        kategori: editingRecord.kategori,
        codeUnit: editingRecord.codeUnit,
        noMR: editingRecord.noMR,
        tanggalInput: editingRecord.tanggalInput || getTodayISO(),
        description: editingRecord.description,
        qty: editingRecord.qty,
        partNumber: editingRecord.partNumber,
        statusOrder:
          editingRecord.statusOrder === 'Backlog' ? 'Backlog' : 'P1',
        statusSupply: isSuppliedStatus(editingRecord.statusSupply)
          ? 'Supply'
          : 'Waiting Part',
        tanggalSupply: editingRecord.tanggalSupply,
        ceklist: editingRecord.ceklist,
      });
      setValidationError(null);
    }
  }, [editingRecord]);

  const updateField = <K extends keyof MRInput>(key: K, value: MRInput[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'description') {
        autoFilledDescRef.current = false;
      }
      if (key === 'partNumber') {
        const normPart = String(value).trim().toUpperCase();
        const match = normPart
          ? partCatalog.byPartNumber.get(normPart)
          : undefined;
        if (match) {
          if (!prev.description.trim() || autoFilledDescRef.current) {
            next.description = match.latestDescription;
            autoFilledDescRef.current = true;
          }
        } else if (autoFilledDescRef.current) {
          next.description = '';
          autoFilledDescRef.current = false;
        }
      }
      if (
        key === 'statusSupply' &&
        isSuppliedStatus(String(value)) &&
        !prev.tanggalSupply
      ) {
        next.tanggalSupply = getTodayISO();
      }
      if (key === 'ceklist') {
        if (value === true) {
          next.statusSupply = 'Supply';
          if (!prev.tanggalSupply) {
            next.tanggalSupply = getTodayISO();
          }
        } else {
          next.statusSupply = 'Waiting Part';
          next.tanggalSupply = '';
        }
      }
      return next;
    });
    if (validationError) setValidationError(null);
  };

  const applySuggestedDescription = (desc: string) => {
    autoFilledDescRef.current = true;
    setForm((prev) => ({ ...prev, description: desc }));
    if (validationError) setValidationError(null);
  };

  const handleCategoryChange = (cat: BreakdownCategory) => {
    updateField('kategori', cat);
  };

  const handleReset = () => {
    autoFilledDescRef.current = false;
    setForm(createEmptyMRInput(form.kategori));
    setValidationError(null);
    if (editingRecord) {
      onCancelEdit();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.codeUnit.trim()) {
      setValidationError('Code Unit wajib diisi.');
      return;
    }
    if (!form.noMR.trim()) {
      setValidationError('No MR wajib diisi.');
      return;
    }
    if (!form.tanggalInput.trim()) {
      setValidationError('Tanggal Input wajib diisi.');
      return;
    }
    if (!form.description.trim()) {
      setValidationError('Description wajib diisi.');
      return;
    }
    const qtyNum = Number(form.qty);
    if (!form.qty.trim() || Number.isNaN(qtyNum) || qtyNum <= 0) {
      setValidationError('Qty harus berupa angka lebih dari 0.');
      return;
    }

    if (editingRecord) {
      onRequestUpdate(editingRecord.rowNumber, form);
      return;
    }

    const ok = await onSubmitNew(form);
    if (ok) {
      autoFilledDescRef.current = false;
      setForm(createEmptyMRInput(form.kategori));
      setValidationError(null);
    }
  };

  const statusOrderOptions = [...STATUS_ORDER_OPTIONS];
  const statusSupplyOptions = [...STATUS_SUPPLY_OPTIONS];

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
    >
      <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {editingRecord
              ? `Edit Data MR · Baris ${editingRecord.rowNumber}`
              : 'Input MR Breakdown Baru'}
          </h2>
          <p className="text-xs text-slate-500">
            {editingRecord
              ? 'Perubahan akan disinkronkan ke baris terkait di Google Sheets setelah konfirmasi.'
              : 'Lengkapi data material request di bawah untuk ditambahkan langsung ke Google Sheets.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!isCollapsed && (
            <div
              className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-md"
              role="group"
              aria-label="Kategori Breakdown"
            >
              <button
                type="button"
                onClick={() => handleCategoryChange('Schedule')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  form.kategori === 'Schedule'
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Schedule
              </button>
              <button
                type="button"
                onClick={() => handleCategoryChange('Unschedule')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  form.kategori === 'Unschedule'
                    ? 'bg-red-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unschedule
              </button>
            </div>
          )}

          {editingRecord ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-md bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Edit</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isCollapsed ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Buka Form</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Sembunyikan</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <div className="p-5 space-y-4">
          {validationError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-md px-3.5 py-2 text-xs text-red-700"
            >
              {validationError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="mr-code-unit"
            className="block text-xs font-medium text-slate-700"
          >
            Code Unit <span className="text-red-600">*</span>
          </label>
          <input
            id="mr-code-unit"
            type="text"
            list="known-units-list"
            value={form.codeUnit}
            onChange={(e) => updateField('codeUnit', e.target.value.toUpperCase())}
            placeholder="Contoh: EX-201"
            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <datalist id="known-units-list">
            {knownUnits.map((unit) => (
              <option key={unit} value={unit} />
            ))}
          </datalist>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-no-mr"
            className="block text-xs font-medium text-slate-700"
          >
            No MR <span className="text-red-600">*</span>
          </label>
          <input
            id="mr-no-mr"
            type="text"
            value={form.noMR}
            onChange={(e) => updateField('noMR', e.target.value.toUpperCase())}
            placeholder="Contoh: MR-2026-0142"
            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-tanggal-input"
            className="block text-xs font-medium text-slate-700"
          >
            Tanggal Input <span className="text-red-600">*</span>
          </label>
          <input
            id="mr-tanggal-input"
            type="date"
            value={form.tanggalInput}
            onChange={(e) => updateField('tanggalInput', e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-part-number"
            className="block text-xs font-medium text-slate-700"
          >
            Part Number
          </label>
          <input
            id="mr-part-number"
            type="text"
            list="known-part-numbers-list"
            value={form.partNumber}
            onChange={(e) => updateField('partNumber', e.target.value.toUpperCase())}
            placeholder="Contoh: 707-99-58120"
            className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          <datalist id="known-part-numbers-list">
            {partCatalog.list.map((item) => (
              <option
                key={item.partNumber}
                value={item.partNumber}
                label={item.latestDescription}
              />
            ))}
          </datalist>
        </div>

        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="mr-description"
              className="block text-xs font-medium text-slate-700"
            >
              Description <span className="text-red-600">*</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.ceklist}
                onChange={(e) => updateField('ceklist', e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Ceklist Selesai</span>
            </label>
          </div>
          <input
            id="mr-description"
            type="text"
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Deskripsi komponen atau material (otomatis terisi jika Part Number pernah diorder)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
          {matchedPartHistory && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-0.5">
              <span className="font-mono text-blue-700 font-medium">
                Riwayat order ({matchedPartHistory.orderCount}x):
              </span>
              {matchedPartHistory.descriptions.map((desc) => {
                const isSelected =
                  form.description.trim().toLowerCase() === desc.toLowerCase();
                return (
                  <button
                    key={desc}
                    type="button"
                    onClick={() => applySuggestedDescription(desc)}
                    className={`px-2 py-0.5 rounded border transition-colors text-left ${
                      isSelected
                        ? 'bg-blue-50 border-blue-300 text-blue-800 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50 hover:border-blue-200'
                    }`}
                  >
                    {desc}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-qty"
            className="block text-xs font-medium text-slate-700"
          >
            Qty <span className="text-red-600">*</span>
          </label>
          <input
            id="mr-qty"
            type="number"
            min="1"
            step="any"
            value={form.qty}
            onChange={(e) => updateField('qty', e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-status-order"
            className="block text-xs font-medium text-slate-700"
          >
            Status Order
          </label>
          <select
            id="mr-status-order"
            value={form.statusOrder}
            onChange={(e) => updateField('statusOrder', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          >
            {statusOrderOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="mr-status-supply"
            className="block text-xs font-medium text-slate-700"
          >
            Status Supply
          </label>
          <select
            id="mr-status-supply"
            value={form.statusSupply}
            onChange={(e) => updateField('statusSupply', e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          >
            {statusSupplyOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="mr-tanggal-supply"
              className="block text-xs font-medium text-slate-700"
            >
              Tanggal Supply
            </label>
            <button
              type="button"
              onClick={() => updateField('tanggalSupply', getTodayISO())}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
            >
              <Calendar className="w-3 h-3" />
              <span>Hari Ini</span>
            </button>
          </div>
          <input
            id="mr-tanggal-supply"
            type="date"
            value={form.tanggalSupply}
            onChange={(e) => updateField('tanggalSupply', e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSubmitting}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {editingRecord ? (
              <>
                <Save className="w-4 h-4" />
                <span>{isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>{isSubmitting ? 'Mengirim...' : 'Simpan ke Sheets'}</span>
              </>
            )}
          </button>
        </div>
      </div>
        </div>
      )}
    </form>
  );
};
