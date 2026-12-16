import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
} from 'lucide-react';
import { isSuppliedStatus, MRRecord } from '../types/mr';

interface PendingSupplyPanelProps {
  records: MRRecord[];
  isLoading: boolean;
  onEdit: (record: MRRecord) => void;
}

export const PendingSupplyPanel: React.FC<PendingSupplyPanelProps> = ({
  records,
  isLoading,
  onEdit,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [orderFilter, setOrderFilter] = useState<'All' | 'P1' | 'Backlog'>('All');

  const pendingRecords = useMemo(() => {
    const list = records.filter((r) => !isSuppliedStatus(r.statusSupply));

    return list.sort((a, b) => {
      const aP1 = a.statusOrder.toLowerCase() === 'p1' ? 0 : 1;
      const bP1 = b.statusOrder.toLowerCase() === 'p1' ? 0 : 1;
      if (aP1 !== bP1) return aP1 - bP1;

      const aUnsch = a.kategori === 'Unschedule' ? 0 : 1;
      const bUnsch = b.kategori === 'Unschedule' ? 0 : 1;
      if (aUnsch !== bUnsch) return aUnsch - bUnsch;

      return (b.tanggalInput || '').localeCompare(a.tanggalInput || '');
    });
  }, [records]);

  const filteredPending = useMemo(() => {
    if (orderFilter === 'All') return pendingRecords;
    return pendingRecords.filter(
      (r) => r.statusOrder.toLowerCase() === orderFilter.toLowerCase()
    );
  }, [pendingRecords, orderFilter]);

  if (!isLoading && records.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Daftar Item Belum Tersupply"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
    >
      <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Item Belum Tersupply
              </h2>
              <span className="font-mono tabular-nums text-xs font-semibold text-amber-700">
                {pendingRecords.length} item
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Prioritas P1 dan Unschedule ditampilkan paling atas untuk tindak lanjut cepat.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isCollapsed && pendingRecords.length > 0 && (
            <div
              className="inline-flex items-center p-0.5 bg-white border border-slate-200 rounded-md"
              role="group"
              aria-label="Filter Status Order Belum Tersupply"
            >
              {(['All', 'P1', 'Backlog'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setOrderFilter(opt)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    orderFilter === opt
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt === 'All' ? 'Semua' : opt}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {isCollapsed ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Tampilkan</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Sembunyikan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <>
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-7 bg-slate-100 rounded animate-pulse w-full"
                />
              ))}
            </div>
          ) : pendingRecords.length === 0 ? (
            <div className="px-5 py-6 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Semua item MR pada spreadsheet ini sudah berstatus Supply.</span>
            </div>
          ) : filteredPending.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-slate-500">
              Tidak ada item belum tersupply dengan Status Order{' '}
              <span className="font-semibold text-slate-700">{orderFilter}</span>.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">Code Unit</th>
                    <th className="py-2 px-3 whitespace-nowrap">No MR</th>
                    <th className="py-2 px-3 whitespace-nowrap">Tipe</th>
                    <th className="py-2 px-3 min-w-[200px]">Description</th>
                    <th className="py-2 px-3 whitespace-nowrap">Part Number</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">Qty</th>
                    <th className="py-2 px-3 whitespace-nowrap">Status Order</th>
                    <th className="py-2 px-3 whitespace-nowrap">Status Supply</th>
                    <th className="py-2 px-3 whitespace-nowrap">Tgl Input</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredPending.map((row) => {
                    const isP1 = row.statusOrder.toLowerCase() === 'p1';
                    const isPartialOrReady =
                      row.statusSupply.toLowerCase().includes('partial') ||
                      row.statusSupply.toLowerCase().includes('ready');
                    return (
                      <tr
                        key={`pending-${row.rowNumber}-${row.noMR}`}
                        className={`h-9 transition-colors ${
                          row.ceklist
                            ? 'bg-yellow-100 hover:bg-yellow-200/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-1.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {row.codeUnit || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                          {row.noMR || '—'}
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap font-semibold">
                          <span
                            className={
                              row.kategori === 'Schedule'
                                ? 'text-blue-700'
                                : 'text-red-700'
                            }
                          >
                            {row.kategori}
                          </span>
                        </td>
                        <td
                          className="py-1.5 px-3 text-slate-900 max-w-xs truncate"
                          title={row.description}
                        >
                          {row.description || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                          {row.partNumber || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono tabular-nums text-right font-medium text-slate-900 whitespace-nowrap">
                          {row.qty || '0'}
                        </td>
                        <td
                          className={`py-1.5 px-3 whitespace-nowrap ${
                            isP1
                              ? 'text-red-700 font-semibold'
                              : 'text-amber-700 font-medium'
                          }`}
                        >
                          {row.statusOrder || '—'}
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap font-medium">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isPartialOrReady
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }`}
                          >
                            {isPartialOrReady ? (
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{row.statusSupply || 'Waiting Part'}</span>
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {row.tanggalInput || '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onEdit(row)}
                            title={`Update item baris ${row.rowNumber}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 rounded transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Update</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};
