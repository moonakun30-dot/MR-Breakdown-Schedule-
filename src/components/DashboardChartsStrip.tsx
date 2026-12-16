import React, { useMemo } from 'react';
import { isSuppliedStatus, MRRecord } from '../types/mr';

interface DashboardChartsStripProps {
  records: MRRecord[];
  onSelectUnitFilter?: (codeUnit: string) => void;
}

export const DashboardChartsStrip: React.FC<DashboardChartsStripProps> = ({
  records,
  onSelectUnitFilter,
}) => {
  const stats = useMemo(() => {
    let supplied = 0;
    let waiting = 0;
    let schedule = 0;
    let unschedule = 0;
    let checked = 0;

    const unitMap = new Map<
      string,
      { unit: string; schedule: number; unschedule: number; total: number }
    >();

    for (const r of records) {
      if (r.kategori === 'Schedule') schedule += 1;
      else unschedule += 1;

      if (r.ceklist) checked += 1;

      if (isSuppliedStatus(r.statusSupply)) {
        supplied += 1;
      } else {
        waiting += 1;
      }

      const unitKey = r.codeUnit.trim() || 'TANPA UNIT';
      const u = unitMap.get(unitKey) || {
        unit: unitKey,
        schedule: 0,
        unschedule: 0,
        total: 0,
      };
      if (r.kategori === 'Schedule') u.schedule += 1;
      else u.unschedule += 1;
      u.total += 1;
      unitMap.set(unitKey, u);
    }

    const total = records.length;
    const suppliedPct = total > 0 ? Math.round((supplied / total) * 100) : 0;
    const waitingPct = total > 0 ? Math.max(0, 100 - suppliedPct) : 0;
    const checkedPct = total > 0 ? Math.round((checked / total) * 100) : 0;
    const schedulePct = total > 0 ? Math.round((schedule / total) * 100) : 0;

    const topUnits = Array.from(unitMap.values())
      .sort((a, b) => b.total - a.total || b.unschedule - a.unschedule)
      .slice(0, 5);

    const maxUnitTotal = topUnits.reduce((m, u) => Math.max(m, u.total), 1);

    return {
      total,
      supplied,
      waiting,
      suppliedPct,
      waitingPct,
      schedule,
      unschedule,
      schedulePct,
      checked,
      checkedPct,
      topUnits,
      maxUnitTotal,
    };
  }, [records]);

  if (records.length === 0) {
    return null;
  }

  // SVG Donut Geometry (r = 42, circumference = 2 * pi * 42 ≈ 263.89)
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const suppliedLen = (stats.supplied / stats.total) * circumference;
  const waitingLen = Math.max(0, circumference - suppliedLen);

  return (
    <section
      aria-label="Visualisasi Monitoring MR"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Pemenuhan Status Supply
            </h2>
            <p className="text-xs text-slate-500">
              Proporsi realisasi material dari total {stats.total} item
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs font-medium text-emerald-700">
            {stats.supplied}/{stats.total} selesai
          </span>
        </div>

        <div className="flex items-center gap-6">
          <div className="relative w-28 h-28 shrink-0">
            <svg
              viewBox="0 0 110 110"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label={`Pemenuhan supply ${stats.suppliedPct}%`}
            >
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth="12"
              />
              {stats.waiting > 0 && (
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="12"
                  strokeDasharray={`${waitingLen} ${circumference}`}
                  strokeDashoffset={-suppliedLen}
                />
              )}
              {stats.supplied > 0 && (
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="12"
                  strokeDasharray={`${suppliedLen} ${circumference}`}
                  strokeDashoffset={0}
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono tabular-nums text-xl font-bold text-slate-900 leading-none">
                {stats.suppliedPct}%
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">Supply</span>
            </div>
          </div>

          <div className="flex-1 space-y-3 min-w-0">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 shrink-0" />
                <span>Supply</span>
              </span>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {stats.supplied} ({stats.suppliedPct}%)
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 shrink-0" />
                <span>Waiting Part</span>
              </span>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {stats.waiting} ({stats.waitingPct}%)
              </span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Rasio Schedule vs Unschedule
            </span>
            <span className="font-mono tabular-nums text-slate-700">
              {stats.schedule} ({stats.schedulePct}%) / {stats.unschedule} (
              {100 - stats.schedulePct}%)
            </span>
          </div>
          <div className="h-2 w-full bg-red-100 rounded-sm overflow-hidden flex">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{ width: `${stats.schedulePct}%` }}
            />
            <div
              className="h-full bg-red-600 transition-all duration-200"
              style={{ width: `${100 - stats.schedulePct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Top Code Unit Berdasarkan Volume MR
            </h2>
            <p className="text-xs text-slate-500">
              Distribusi item Schedule (biru) dan Unschedule (merah) per unit
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" />
              <span>Schedule</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600" />
              <span>Unschedule</span>
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {stats.topUnits.map((u) => {
            const schedWidth = (u.schedule / stats.maxUnitTotal) * 100;
            const unschedWidth = (u.unschedule / stats.maxUnitTotal) * 100;
            return (
              <div key={u.unit} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectUnitFilter?.(u.unit)}
                    className="font-mono font-semibold text-slate-900 hover:text-blue-700 transition-colors text-left"
                    title={`Filter tabel untuk unit ${u.unit}`}
                  >
                    {u.unit}
                  </button>
                  <span className="font-mono tabular-nums text-slate-600">
                    {u.schedule} Sch · {u.unschedule} Unsch ·{' '}
                    <strong className="text-slate-900">{u.total} item</strong>
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden flex">
                  <div
                    className="h-full bg-blue-700 transition-all duration-200"
                    style={{ width: `${schedWidth}%` }}
                  />
                  <div
                    className="h-full bg-red-600 transition-all duration-200"
                    style={{ width: `${unschedWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-600 whitespace-nowrap">
            Ceklist Deskripsi Terverifikasi
          </span>
          <div className="flex items-center gap-2.5 flex-1 max-w-xs">
            <div className="flex-1 h-2 bg-slate-100 rounded-sm overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-200"
                style={{ width: `${stats.checkedPct}%` }}
              />
            </div>
            <span className="font-mono tabular-nums text-xs font-medium text-slate-800 whitespace-nowrap">
              {stats.checked}/{stats.total} ({stats.checkedPct}%)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
