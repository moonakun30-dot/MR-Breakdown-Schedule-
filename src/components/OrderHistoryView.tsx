import React, { Fragment, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  History,
  Pencil,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  BreakdownCategory,
  isSuppliedStatus,
  MRRecord,
  STATUS_ORDER_OPTIONS,
  STATUS_SUPPLY_OPTIONS,
} from '../types/mr';

interface OrderHistoryViewProps {
  records: MRRecord[];
  isLoading: boolean;
  onEdit: (record: MRRecord) => void;
  onRequestToggleChecklist: (record: MRRecord) => void;
  onGoToInput: () => void;
}

type HistoryViewMode = 'timeline' | 'byPart';
type TimelineSortField =
  | 'tanggalInput'
  | 'partNumber'
  | 'description'
  | 'qty'
  | 'tanggalSupply';
type SortDirection = 'asc' | 'desc';

interface PartHistoryGroup {
  key: string;
  partNumber: string;
  description: string;
  orderCount: number;
  totalQty: number;
  units: string[];
  mrNumbers: string[];
  latestOrderDate: string;
  earliestOrderDate: string;
  suppliedCount: number;
  waitingCount: number;
  items: MRRecord[];
}

function escapeCsvField(value: string | number): string {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export const OrderHistoryView: React.FC<OrderHistoryViewProps> = ({
  records,
  isLoading,
  onEdit,
  onRequestToggleChecklist,
  onGoToInput,
}) => {
  const [viewMode, setViewMode] = useState<HistoryViewMode>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | BreakdownCategory
  >('ALL');
  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [supplyFilter, setSupplyFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState<TimelineSortField>('tanggalInput');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [expandedPartKeys, setExpandedPartKeys] = useState<
    Record<string, boolean>
  >({});

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = records.filter((row) => {
      if (categoryFilter !== 'ALL' && row.kategori !== categoryFilter) {
        return false;
      }
      if (orderFilter !== 'ALL' && row.statusOrder !== orderFilter) {
        return false;
      }
      if (supplyFilter !== 'ALL') {
        if (supplyFilter === 'Supply' && !isSuppliedStatus(row.statusSupply)) {
          return false;
        }
        if (
          supplyFilter === 'Waiting Part' &&
          isSuppliedStatus(row.statusSupply)
        ) {
          return false;
        }
      }
      if (dateFrom && (!row.tanggalInput || row.tanggalInput < dateFrom)) {
        return false;
      }
      if (dateTo && (!row.tanggalInput || row.tanggalInput > dateTo)) {
        return false;
      }
      if (q) {
        const haystack = [
          row.partNumber,
          row.description,
          row.noMR,
          row.codeUnit,
          row.statusOrder,
          row.statusSupply,
          row.tanggalInput,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'qty') {
        cmp = (Number(a.qty) || 0) - (Number(b.qty) || 0);
      } else {
        cmp = String(a[sortField] ?? '').localeCompare(
          String(b[sortField] ?? ''),
          'id',
          { numeric: true, sensitivity: 'base' }
        );
      }
      if (cmp === 0) {
        cmp = b.rowNumber - a.rowNumber;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    records,
    searchQuery,
    categoryFilter,
    orderFilter,
    supplyFilter,
    dateFrom,
    dateTo,
    sortField,
    sortDir,
  ]);

  const partGroups = useMemo<PartHistoryGroup[]>(() => {
    const map = new Map<string, PartHistoryGroup>();

    for (const r of filteredRecords) {
      const normPart = (r.partNumber || '').trim().toUpperCase();
      const normDesc = (r.description || '').trim();
      const key = `${normPart || 'NO-PART'}||${normDesc.toLowerCase()}`;

      let group = map.get(key);
      if (!group) {
        group = {
          key,
          partNumber: normPart,
          description: normDesc || '—',
          orderCount: 0,
          totalQty: 0,
          units: [],
          mrNumbers: [],
          latestOrderDate: '',
          earliestOrderDate: '',
          suppliedCount: 0,
          waitingCount: 0,
          items: [],
        };
        map.set(key, group);
      }

      group.orderCount += 1;
      group.totalQty += Number(r.qty) || 0;
      group.items.push(r);

      const unit = (r.codeUnit || '').trim();
      if (unit && !group.units.includes(unit)) {
        group.units.push(unit);
      }
      const mr = (r.noMR || '').trim();
      if (mr && !group.mrNumbers.includes(mr)) {
        group.mrNumbers.push(mr);
      }
      if (r.tanggalInput) {
        if (!group.latestOrderDate || r.tanggalInput > group.latestOrderDate) {
          group.latestOrderDate = r.tanggalInput;
        }
        if (
          !group.earliestOrderDate ||
          r.tanggalInput < group.earliestOrderDate
        ) {
          group.earliestOrderDate = r.tanggalInput;
        }
      }
      if (isSuppliedStatus(r.statusSupply)) {
        group.suppliedCount += 1;
      } else {
        group.waitingCount += 1;
      }
    }

    const groups = Array.from(map.values());
    for (const g of groups) {
      g.items.sort((a, b) => {
        const dCmp = (b.tanggalInput || '').localeCompare(a.tanggalInput || '');
        if (dCmp !== 0) return dCmp;
        return b.rowNumber - a.rowNumber;
      });
    }

    groups.sort((a, b) => {
      const dateCmp = (b.latestOrderDate || '').localeCompare(
        a.latestOrderDate || ''
      );
      if (dateCmp !== 0) return dateCmp;
      if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
      return a.partNumber.localeCompare(b.partNumber, 'id');
    });

    return groups;
  }, [filteredRecords]);

  const summary = useMemo(() => {
    const partSet = new Set<string>();
    const descSet = new Set<string>();
    let totalQty = 0;
    let supplied = 0;
    let waiting = 0;

    for (const r of filteredRecords) {
      const pn = (r.partNumber || '').trim().toUpperCase();
      if (pn) partSet.add(pn);
      const desc = (r.description || '').trim().toLowerCase();
      if (desc) descSet.add(desc);
      totalQty += Number(r.qty) || 0;
      if (isSuppliedStatus(r.statusSupply)) supplied += 1;
      else waiting += 1;
    }

    return {
      totalOrders: filteredRecords.length,
      totalQty,
      uniqueParts: partSet.size,
      uniqueDescriptions: descSet.size,
      supplied,
      waiting,
    };
  }, [filteredRecords]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() ||
      categoryFilter !== 'ALL' ||
      orderFilter !== 'ALL' ||
      supplyFilter !== 'ALL' ||
      dateFrom ||
      dateTo
  );

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setOrderFilter('ALL');
    setSupplyFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const toggleSort = (field: TimelineSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'tanggalInput' || field === 'tanggalSupply' ? 'desc' : 'asc');
    }
  };

  const toggleExpandPart = (key: string) => {
    setExpandedPartKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExportCsv = () => {
    const headers = [
      'Tanggal Input',
      'Part Number',
      'Description',
      'No MR',
      'Code Unit',
      'Kategori',
      'Qty',
      'Status Order',
      'Status Supply',
      'Tanggal Supply',
      'Ceklist',
    ];
    const rows = filteredRecords.map((r) => [
      r.tanggalInput,
      r.partNumber,
      r.description,
      r.noMR,
      r.codeUnit,
      r.kategori,
      r.qty,
      r.statusOrder,
      r.statusSupply,
      r.tanggalSupply,
      r.ceklist ? 'TRUE' : 'FALSE',
    ]);
    const csvContent = [headers, ...rows]
      .map((line) => line.map(escapeCsvField).join(','))
      .join('\r\n');
    const blob = new Blob([`\uFEFF${csvContent}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `history-pengorderan-mr-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="History Pengorderan Part"
      className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              History Pengorderan
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar riwayat pengorderan spare part dan material dengan fokus Part Number dan Description.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Mode tampilan history pengorderan"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'timeline'}
              onClick={() => setViewMode('timeline')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'timeline'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Order
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'byPart'}
              onClick={() => setViewMode('byPart')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'byPart'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap per Part Number
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
        <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            Total Riwayat Order
          </span>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
            {summary.totalOrders} item · {summary.totalQty} qty
          </span>
        </div>
        <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            Part Number & Deskripsi Unik
          </span>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
            {summary.uniqueParts} part · {summary.uniqueDescriptions} deskripsi
          </span>
        </div>
        <div className="px-6 py-3.5 flex items-baseline justify-between gap-3">
          <span className="text-xs font-medium text-slate-500">
            Status Pemenuhan
          </span>
          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
            <span className="text-emerald-700">{summary.supplied} Supply</span>
            <span className="text-slate-300 mx-1.5">·</span>
            <span className="text-amber-700">{summary.waiting} Waiting Part</span>
          </span>
        </div>
      </div>

      <div className="px-6 py-3.5 border-b border-slate-200 bg-white flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari Part Number, Description, No MR, atau Code Unit..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'ALL' | BreakdownCategory)
            }
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="Schedule">Schedule</option>
            <option value="Unschedule">Unschedule</option>
          </select>

          <select
            aria-label="Filter status order"
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">Semua Status Order</option>
            {STATUS_ORDER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status supply"
            value={supplyFilter}
            onChange={(e) => setSupplyFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">Semua Status Supply</option>
            {STATUS_SUPPLY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="whitespace-nowrap">Dari</span>
            <input
              type="date"
              aria-label="Tanggal order mulai"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <span>–</span>
            <input
              type="date"
              aria-label="Tanggal order sampai"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'timeline' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('partNumber')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Part Number</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">
                  Ceklist
                </th>
                <th className="py-2.5 px-3 min-w-[240px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('description')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Description</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('tanggalInput')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Tanggal Order</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">No MR</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Code Unit</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Kategori</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('qty')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                  >
                    <span>Qty</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">Status Order</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Status Supply</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('tanggalSupply')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    <span>Tanggal Supply</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {isLoading &&
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`history-skel-${idx}`} className="h-10">
                    {Array.from({ length: 12 }).map((__, cIdx) => (
                      <td key={cIdx} className="px-3 py-2.5">
                        <div className="h-3.5 bg-slate-100 rounded animate-pulse w-full" />
                      </td>
                    ))}
                  </tr>
                ))}

              {!isLoading && records.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-12 px-6 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <History className="w-7 h-7 text-slate-400 mx-auto" />
                      <p className="text-sm font-medium text-slate-900">
                        Belum ada history pengorderan
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Data pengorderan part number dan deskripsi akan tampil otomatis setelah Anda menambahkan item MR pada spreadsheet.
                      </p>
                      <button
                        type="button"
                        onClick={onGoToInput}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
                      >
                        Input MR Baru
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {!isLoading &&
                records.length > 0 &&
                filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={12} className="py-10 px-6 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-900">
                        Tidak ada history pengorderan yang sesuai pencarian
                      </p>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                        >
                          Reset Filter
                        </button>
                      )}
                    </td>
                  </tr>
                )}

              {!isLoading &&
                filteredRecords.map((row) => {
                  const supplied = isSuppliedStatus(row.statusSupply);
                  const isP1 = row.statusOrder.toLowerCase() === 'p1';
                  return (
                    <tr
                      key={`history-${row.rowNumber}-${row.noMR}`}
                      className={`h-10 transition-colors ${
                        row.ceklist
                          ? 'bg-yellow-100 hover:bg-yellow-200/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {row.partNumber ? (
                          row.partNumber
                        ) : (
                          <span className="font-sans font-normal text-slate-400">
                            Tanpa Part No
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={row.ceklist}
                          onChange={() => onRequestToggleChecklist(row)}
                          aria-label={`Ceklist ${row.description}`}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2 px-3 text-slate-900 font-medium">
                        {row.description || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {row.tanggalInput || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {row.noMR || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono font-medium text-slate-800 whitespace-nowrap">
                        {row.codeUnit || '—'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-semibold">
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
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {row.qty}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-semibold">
                        <span
                          className={isP1 ? 'text-red-700' : 'text-slate-700'}
                        >
                          {row.statusOrder || '—'}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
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
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {row.tanggalSupply || '—'}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          aria-label={`Edit ${row.partNumber || row.description}`}
                          title="Edit item di tab Input & Monitoring"
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3 w-8" />
                <th className="py-2.5 px-3 whitespace-nowrap">Part Number</th>
                <th className="py-2.5 px-3 min-w-[240px]">Description</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Frekuensi Order
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Total Qty
                </th>
                <th className="py-2.5 px-3 min-w-[160px]">Unit Terkait</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  Order Terakhir
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  Ringkasan Supply
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {!isLoading && partGroups.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-900">
                      {records.length === 0
                        ? 'Belum ada data pengorderan part'
                        : 'Tidak ada part number yang sesuai filter'}
                    </p>
                    {hasActiveFilter ? (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                      >
                        Reset Filter
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onGoToInput}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors"
                      >
                        Input MR Baru
                      </button>
                    )}
                  </td>
                </tr>
              )}

              {partGroups.map((group) => {
                const isExpanded = Boolean(expandedPartKeys[group.key]);
                return (
                  <Fragment key={group.key}>
                    <tr
                      onClick={() => toggleExpandPart(group.key)}
                      className="h-11 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2 px-3 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {group.partNumber ? (
                          group.partNumber
                        ) : (
                          <span className="font-sans font-normal text-slate-400">
                            Tanpa Part No
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {group.description}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {group.orderCount}x
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {group.totalQty}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">
                        {group.units.length > 0 ? group.units.join(' · ') : '—'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {group.latestOrderDate || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700 font-medium">
                          {group.suppliedCount} Supply
                        </span>
                        <span className="text-slate-300 mx-1.5">·</span>
                        <span className="text-amber-700 font-medium">
                          {group.waitingCount} Waiting
                        </span>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={8} className="bg-slate-50/70 p-0">
                          <div className="overflow-x-auto border-t border-slate-200 bg-white pl-8">
                            <table className="w-full text-left border-collapse">
                              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                                <tr>
                                  <th className="py-2 px-3">Tanggal Order</th>
                                  <th className="py-2 px-3 text-center">
                                    Ceklist
                                  </th>
                                  <th className="py-2 px-3">No MR</th>
                                  <th className="py-2 px-3">Code Unit</th>
                                  <th className="py-2 px-3">Kategori</th>
                                  <th className="py-2 px-3 text-right">Qty</th>
                                  <th className="py-2 px-3">Status Order</th>
                                  <th className="py-2 px-3">Status Supply</th>
                                  <th className="py-2 px-3">Tanggal Supply</th>
                                  <th className="py-2 px-3 text-right">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200 text-xs">
                                {group.items.map((item) => {
                                  const supplied = isSuppliedStatus(
                                    item.statusSupply
                                  );
                                  return (
                                    <tr
                                      key={`part-item-${item.rowNumber}`}
                                      className={`h-9 transition-colors ${
                                        item.ceklist
                                          ? 'bg-yellow-100 hover:bg-yellow-200/70'
                                          : 'hover:bg-slate-50'
                                      }`}
                                    >
                                      <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                        {item.tanggalInput || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 text-center">
                                        <input
                                          type="checkbox"
                                          checked={item.ceklist}
                                          onChange={() =>
                                            onRequestToggleChecklist(item)
                                          }
                                          aria-label={`Ceklist ${item.description}`}
                                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                                        />
                                      </td>
                                      <td className="py-1.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                                        {item.noMR || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                                        {item.codeUnit || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 whitespace-nowrap font-semibold">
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
                                      <td className="py-1.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                                        {item.qty}
                                      </td>
                                      <td className="py-1.5 px-3 whitespace-nowrap font-semibold">
                                        <span
                                          className={
                                            item.statusOrder.toLowerCase() ===
                                            'p1'
                                              ? 'text-red-700'
                                              : 'text-slate-700'
                                          }
                                        >
                                          {item.statusOrder || '—'}
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-3 whitespace-nowrap">
                                        <span
                                          className={`inline-flex items-center gap-1 font-medium ${
                                            supplied
                                              ? 'text-emerald-700'
                                              : 'text-amber-700'
                                          }`}
                                        >
                                          {supplied ? (
                                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                          ) : (
                                            <Clock className="w-3.5 h-3.5 shrink-0" />
                                          )}
                                          <span>
                                            {supplied
                                              ? 'Supply'
                                              : 'Waiting Part'}
                                          </span>
                                        </span>
                                      </td>
                                      <td className="py-1.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                        {item.tanggalSupply || '—'}
                                      </td>
                                      <td className="py-1.5 px-3 text-right whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => onEdit(item)}
                                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                                        >
                                          <Pencil className="w-3 h-3" />
                                          <span>Edit</span>
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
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
    </section>
  );
};
