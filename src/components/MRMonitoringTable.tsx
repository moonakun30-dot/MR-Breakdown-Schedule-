import React, { useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  Download,
  Pencil,
  Trash2,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  AlertCircle,
  Table2,
} from 'lucide-react';
import {
  BreakdownCategory,
  isSuppliedStatus,
  MRRecord,
  STATUS_ORDER_OPTIONS,
  STATUS_SUPPLY_OPTIONS,
} from '../types/mr';

interface MRMonitoringTableProps {
  records: MRRecord[];
  isLoading: boolean;
  hasHeaderRow: boolean;
  editingRowNumber: number | null;
  searchQuery?: string;
  onSearchQueryChange?: (value: string) => void;
  onRefresh: () => void;
  onEdit: (record: MRRecord) => void;
  onRequestDelete: (record: MRRecord) => void;
  onRequestToggleChecklist: (record: MRRecord) => void;
  onRequestInitHeader: () => void;
}

type SortField = 'tanggalInput' | 'codeUnit' | 'noMR' | 'qty' | 'tanggalSupply';
type SortDirection = 'asc' | 'desc';

function getOrderStatusStyle(status: string): string {
  const s = status.toLowerCase();
  if (s === 'p1' || s.includes('urgent') || s.includes('open')) {
    return 'text-red-700 font-semibold';
  }
  if (s === 'backlog') {
    return 'text-amber-700 font-medium';
  }
  return 'text-slate-700';
}

function getSupplyStatusMeta(status: string): {
  textClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  if (isSuppliedStatus(status)) {
    return { textClass: 'text-emerald-700', Icon: CheckCircle2 };
  }
  return { textClass: 'text-red-700', Icon: AlertCircle };
}

export const MRMonitoringTable: React.FC<MRMonitoringTableProps> = ({
  records,
  isLoading,
  hasHeaderRow,
  editingRowNumber,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  onRefresh,
  onEdit,
  onRequestDelete,
  onRequestToggleChecklist,
  onRequestInitHeader,
}) => {
  const [internalSearchQuery, setInternalSearchQuery] = useState('');
  const searchQuery =
    controlledSearchQuery !== undefined
      ? controlledSearchQuery
      : internalSearchQuery;
  const setSearchQuery = (val: string) => {
    if (onSearchQueryChange) onSearchQueryChange(val);
    else setInternalSearchQuery(val);
  };
  const [categoryFilter, setCategoryFilter] = useState<'All' | BreakdownCategory>('All');
  const [statusOrderFilter, setStatusOrderFilter] = useState('All');
  const [statusSupplyFilter, setStatusSupplyFilter] = useState('All');
  const [sortField, setSortField] = useState<SortField>('tanggalInput');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const availableOrderStatuses = [...STATUS_ORDER_OPTIONS];

  const availableSupplyStatuses = [...STATUS_SUPPLY_OPTIONS];

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = records.filter((r) => {
      if (categoryFilter !== 'All' && r.kategori !== categoryFilter) return false;
      if (statusOrderFilter !== 'All' && r.statusOrder !== statusOrderFilter) {
        return false;
      }
      if (statusSupplyFilter !== 'All' && r.statusSupply !== statusSupplyFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.codeUnit} ${r.noMR} ${r.description} ${r.partNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'qty') {
        cmp = (Number(a.qty) || 0) - (Number(b.qty) || 0);
      } else {
        cmp = (a[sortField] || '').localeCompare(b[sortField] || '');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    records,
    searchQuery,
    categoryFilter,
    statusOrderFilter,
    statusSupplyFilter,
    sortField,
    sortDir,
  ]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('All');
    setStatusOrderFilter('All');
    setStatusSupplyFilter('All');
  };

  const handleExportCSV = () => {
    const headers = [
      'Kategori',
      'Code Unit',
      'No MR',
      'Tanggal Input',
      'Description',
      'Checklist',
      'Qty',
      'Part Number',
      'Status Order',
      'Status Supply',
      'Tanggal Supply',
    ];
    const escapeCsv = (val: string) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const rows = filteredRecords.map((r) =>
      [
        r.kategori,
        r.codeUnit,
        r.noMR,
        r.tanggalInput,
        r.description,
        r.ceklist ? 'TRUE' : 'FALSE',
        r.qty,
        r.partNumber,
        r.statusOrder,
        r.statusSupply,
        r.tanggalSupply,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monitoring-mr-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    statusOrderFilter !== 'All' ||
    statusSupplyFilter !== 'All';

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
      <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Unit, No MR, Part No..."
              aria-label="Cari data MR"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <div
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
            role="group"
            aria-label="Filter Kategori"
          >
            {(['All', 'Schedule', 'Unschedule'] as const).map((cat) => {
              const label = cat === 'All' ? 'Semua' : cat;
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter Status Order"
            value={statusOrderFilter}
            onChange={(e) => setStatusOrderFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">Status Order: Semua</option>
            {availableOrderStatuses.map((s) => (
              <option key={s} value={s}>
                Order: {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status Supply"
            value={statusSupplyFilter}
            onChange={(e) => setStatusSupplyFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="All">Status Supply: Semua</option>
            {availableSupplyStatuses.map((s) => (
              <option key={s} value={s}>
                Supply: {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 font-mono tabular-nums mr-1">
            {filteredRecords.length} / {records.length} baris
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sinkronkan</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {!hasHeaderRow && !isLoading && (
        <div className="px-4 py-3 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900">
            Tab Google Sheet yang dipilih belum memiliki baris header standar (Kategori, Code Unit, No MR, Tanggal Input, Description, Qty, Part Number, Status Order, Status Supply, Tanggal Supply).
          </div>
          <button
            type="button"
            onClick={onRequestInitHeader}
            className="px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            Buat Baris Header di Sheet
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-3 whitespace-nowrap">Tipe</th>
              <th className="py-2.5 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('codeUnit')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  <span>Code Unit</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('noMR')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  <span>No MR</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('tanggalInput')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  <span>Tanggal Input</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 whitespace-nowrap text-center">Ceklist</th>
              <th className="py-2.5 px-3 min-w-[220px]">Description</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('qty')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto"
                >
                  <span>Qty</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-2.5 px-3 whitespace-nowrap">Part Number</th>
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
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-sm">
            {isLoading &&
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="h-10">
                  {Array.from({ length: 12 }).map((__, cellIdx) => (
                    <td key={cellIdx} className="px-3 py-2.5">
                      <div className="h-3.5 bg-slate-100 rounded animate-pulse w-full" />
                    </td>
                  ))}
                </tr>
              ))}

            {!isLoading && records.length === 0 && (
              <tr>
                <td colSpan={12} className="py-12 px-6 text-center">
                  <div className="max-w-sm mx-auto space-y-2">
                    <Table2 className="w-7 h-7 text-slate-400 mx-auto" />
                    <p className="text-sm font-medium text-slate-900">
                      Belum ada data MR di spreadsheet ini
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Gunakan formulir Input MR Breakdown di atas untuk mencatat permintaan material Schedule atau Unschedule pertama Anda.
                    </p>
                  </div>
                </td>
              </tr>
            )}

            {!isLoading && records.length > 0 && filteredRecords.length === 0 && (
              <tr>
                <td colSpan={12} className="py-10 px-6 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-900">
                    Tidak ada baris MR yang sesuai filter
                  </p>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                    >
                      Reset Filter Pencarian
                    </button>
                  )}
                </td>
              </tr>
            )}

            {!isLoading &&
              filteredRecords.map((row) => {
                const isEditing = editingRowNumber === row.rowNumber;
                const { textClass: supplyClass, Icon: SupplyIcon } =
                  getSupplyStatusMeta(row.statusSupply);
                return (
                  <tr
                    key={`${row.rowNumber}-${row.noMR}`}
                    className={`h-10 transition-colors ${
                      isEditing
                        ? 'bg-blue-50/80'
                        : row.ceklist
                          ? 'bg-yellow-100 hover:bg-yellow-200/70'
                          : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 whitespace-nowrap text-xs font-semibold">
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
                    <td className="py-2 px-3 whitespace-nowrap font-mono text-xs font-semibold text-slate-900">
                      {row.codeUnit || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono text-xs text-slate-800">
                      {row.noMR || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                      {row.tanggalInput || '—'}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={row.ceklist}
                        onChange={() => onRequestToggleChecklist(row)}
                        aria-label={`Ceklist ${row.description || row.noMR}`}
                        className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer align-middle"
                      />
                    </td>
                    <td
                      className="py-2 px-3 text-xs max-w-xs truncate text-slate-900"
                      title={row.description}
                    >
                      {row.description || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono tabular-nums text-xs font-medium text-slate-900 text-right">
                      {row.qty || '0'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono text-xs text-slate-700">
                      {row.partNumber || '—'}
                    </td>
                    <td
                      className={`py-2 px-3 whitespace-nowrap text-xs font-medium ${getOrderStatusStyle(
                        row.statusOrder
                      )}`}
                    >
                      {row.statusOrder || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-xs font-medium">
                      <span className={`inline-flex items-center gap-1.5 ${supplyClass}`}>
                        <SupplyIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{row.statusSupply || '—'}</span>
                      </span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-mono tabular-nums text-xs text-slate-600">
                      {row.tanggalSupply || '—'}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          title={`Edit baris ${row.rowNumber}`}
                          aria-label={`Edit MR ${row.noMR}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(row)}
                          title={`Hapus baris ${row.rowNumber}`}
                          aria-label={`Hapus MR ${row.noMR}`}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
