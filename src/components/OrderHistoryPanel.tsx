import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Search,
} from 'lucide-react';
import { isSuppliedStatus, MRRecord } from '../types/mr';

interface OrderHistoryPanelProps {
  records: MRRecord[];
  isLoading: boolean;
  onOpenFullHistory: () => void;
  onRequestToggleChecklist: (record: MRRecord) => void;
}

interface CompactPartGroup {
  key: string;
  partNumber: string;
  description: string;
  orderCount: number;
  totalQty: number;
  latestOrderDate: string;
  units: string[];
  suppliedCount: number;
  waitingCount: number;
}

export const OrderHistoryPanel: React.FC<OrderHistoryPanelProps> = ({
  records,
  isLoading,
  onOpenFullHistory,
  onRequestToggleChecklist,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [mode, setMode] = useState<'latest' | 'grouped'>('latest');
  const [query, setQuery] = useState('');

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = records.filter((r) => {
      if (!q) return true;
      return [
        r.partNumber,
        r.description,
        r.noMR,
        r.codeUnit,
        r.tanggalInput,
        r.statusSupply,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      const dateCmp = (b.tanggalInput || '').localeCompare(
        a.tanggalInput || ''
      );
      if (dateCmp !== 0) return dateCmp;
      return b.rowNumber - a.rowNumber;
    });
  }, [records, query]);

  const groupedParts = useMemo<CompactPartGroup[]>(() => {
    const map = new Map<string, CompactPartGroup>();
    for (const r of filteredRecords) {
      const pn = (r.partNumber || '').trim().toUpperCase();
      const desc = (r.description || '').trim();
      const key = `${pn || 'NO-PART'}||${desc.toLowerCase()}`;
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          partNumber: pn,
          description: desc || '—',
          orderCount: 0,
          totalQty: 0,
          latestOrderDate: '',
          units: [],
          suppliedCount: 0,
          waitingCount: 0,
        };
        map.set(key, g);
      }
      g.orderCount += 1;
      g.totalQty += Number(r.qty) || 0;
      if (
        r.tanggalInput &&
        (!g.latestOrderDate || r.tanggalInput > g.latestOrderDate)
      ) {
        g.latestOrderDate = r.tanggalInput;
      }
      const u = (r.codeUnit || '').trim();
      if (u && !g.units.includes(u)) g.units.push(u);
      if (isSuppliedStatus(r.statusSupply)) g.suppliedCount += 1;
      else g.waitingCount += 1;
    }
    return Array.from(map.values()).sort((a, b) => {
      const dateCmp = (b.latestOrderDate || '').localeCompare(
        a.latestOrderDate || ''
      );
      if (dateCmp !== 0) return dateCmp;
      return b.orderCount - a.orderCount;
    });
  }, [filteredRecords]);

  return (
    <section
      aria-label="History Pengorderan Part Number dan Description"
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              History Pengorderan (Part Number & Description)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {records.length} riwayat order · {groupedParts.length} kombinasi part & deskripsi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenFullHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Buka Menu History Lengkap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <span>{isExpanded ? 'Tutup' : 'Tampilkan'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari Part Number atau Description..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setMode('latest')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'latest'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Riwayat Terbaru
              </button>
              <button
                type="button"
                onClick={() => setMode('grouped')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'grouped'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rekap per Part
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={`hist-panel-skel-${idx}`}
                  className="h-8 bg-slate-100 rounded animate-pulse"
                />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="py-10 px-6 text-center space-y-1">
              <p className="text-sm font-medium text-slate-900">
                {records.length === 0
                  ? 'Belum ada history pengorderan'
                  : 'Tidak ada part number atau description yang cocok'}
              </p>
              <p className="text-xs text-slate-500">
                {records.length === 0
                  ? 'Riwayat pengorderan Part Number dan Description akan tampil di sini setelah Anda menginput data MR.'
                  : 'Coba ubah kata kunci pencarian Part Number atau Description.'}
              </p>
            </div>
          ) : mode === 'latest' ? (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">Part Number</th>
                    <th className="py-2 px-3 text-center whitespace-nowrap">
                      Ceklist
                    </th>
                    <th className="py-2 px-3 min-w-[220px]">Description</th>
                    <th className="py-2 px-3 whitespace-nowrap">Tgl Order</th>
                    <th className="py-2 px-3 whitespace-nowrap">No MR</th>
                    <th className="py-2 px-3 whitespace-nowrap">Code Unit</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">
                      Qty
                    </th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Status Order
                    </th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Status Supply
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredRecords.slice(0, 25).map((row) => {
                    const supplied = isSuppliedStatus(row.statusSupply);
                    return (
                      <tr
                        key={`hist-panel-${row.rowNumber}-${row.noMR}`}
                        className={`h-9 transition-colors ${
                          row.ceklist
                            ? 'bg-yellow-100 hover:bg-yellow-200/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-1.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {row.partNumber ? (
                            row.partNumber
                          ) : (
                            <span className="font-sans font-normal text-slate-400">
                              Tanpa Part No
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={row.ceklist}
                            onChange={() => onRequestToggleChecklist(row)}
                            aria-label={`Ceklist ${row.description}`}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-1.5 px-3 font-medium text-slate-900">
                          {row.description || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {row.tanggalInput || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                          {row.noMR || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                          {row.codeUnit || '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {row.qty}
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap font-semibold">
                          <span
                            className={
                              row.statusOrder.toLowerCase() === 'p1'
                                ? 'text-red-700'
                                : 'text-slate-700'
                            }
                          >
                            {row.statusOrder || '—'}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              supplied ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {supplied ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{supplied ? 'Supply' : 'Waiting Part'}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">Part Number</th>
                    <th className="py-2 px-3 min-w-[220px]">Description</th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">
                      Order
                    </th>
                    <th className="py-2 px-3 text-right whitespace-nowrap">
                      Total Qty
                    </th>
                    <th className="py-2 px-3 min-w-[140px]">Unit Terkait</th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Order Terakhir
                    </th>
                    <th className="py-2 px-3 whitespace-nowrap">
                      Status Supply
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {groupedParts.slice(0, 25).map((g) => (
                    <tr
                      key={`hist-grp-${g.key}`}
                      className="h-9 hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-1.5 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {g.partNumber ? (
                          g.partNumber
                        ) : (
                          <span className="font-sans font-normal text-slate-400">
                            Tanpa Part No
                          </span>
                        )}
                      </td>
                      <td className="py-1.5 px-3 font-medium text-slate-900">
                        {g.description}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {g.orderCount}x
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {g.totalQty}
                      </td>
                      <td className="py-1.5 px-3 font-mono text-slate-600">
                        {g.units.length > 0 ? g.units.join(' · ') : '—'}
                      </td>
                      <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {g.latestOrderDate || '—'}
                      </td>
                      <td className="py-1.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700 font-medium">
                          {g.suppliedCount} Supply
                        </span>
                        <span className="text-slate-300 mx-1.5">·</span>
                        <span className="text-amber-700 font-medium">
                          {g.waitingCount} Waiting
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};
