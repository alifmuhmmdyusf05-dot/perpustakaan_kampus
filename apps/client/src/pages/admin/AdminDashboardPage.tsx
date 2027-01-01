import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback/States';
import { Button } from '@/components/ui/Button';
import { useDashboardKpis, useLoansByFaculty, useVisitors } from '@/features/dashboard/hooks';
import { formatDateTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { DASHBOARD_RANGE_LABELS, VISITORS_RANGE_LABELS } from '@/lib/labels';
import type { DashboardRange, VisitorsRange } from '@/lib/labels';
import { errorMessage } from '@/services/http';

const SERIES_COLORS = ['#245b55', '#8a5a16', '#2f5d7c', '#a23d36', '#5b4b8a', '#356b4d', '#7c5a3a', '#4a6b7c'];

export function AdminDashboardPage() {
  const [range, setRange] = useState<DashboardRange>('1w');
  const [visitorRange, setVisitorRange] = useState<VisitorsRange>('1w');
  const kpis = useDashboardKpis();
  const loansByFaculty = useLoansByFaculty(range);
  const visitors = useVisitors(visitorRange);

  const chartData = (() => {
    const data = loansByFaculty.data;
    if (!data || data.series.length === 0) return [];
    const periods = data.series[0]?.data.map((point) => point.period) ?? [];
    return periods.map((period, index) => {
      const row: Record<string, string | number> = { period };
      for (const series of data.series) {
        row[series.facultyName ?? series.facultyId ?? 'Tanpa fakultas'] = series.data[index]?.count ?? 0;
      }
      return row;
    });
  })();

  const seriesNames = loansByFaculty.data?.series.map((series) => series.facultyName ?? series.facultyId ?? 'Tanpa fakultas') ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-secondary">Ringkasan operasional perpustakaan.</p>
      </div>

      <section aria-label="KPI">
        {kpis.isLoading ? (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : kpis.isError ? (
          <ErrorState message={errorMessage(kpis.error)} onRetry={() => void kpis.refetch()} />
        ) : kpis.data ? (
          <>
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
              <div className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
                <p className="text-sm font-medium text-ink-secondary">Judul buku aktif</p>
                <p className="tabular mt-2 text-5xl font-semibold tracking-tight text-ink">
                  {formatNumber(kpis.data.data.activeBookTitles)}
                </p>
                <p className="mt-2 text-sm text-ink-secondary">
                  {formatNumber(kpis.data.data.availableCopies)} dari {formatNumber(kpis.data.data.totalCopies)} eksemplar tersedia
                </p>
              </div>

              <div className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
                <p className="text-sm font-medium text-ink-secondary">Anggota aktif</p>
                <p className="tabular mt-2 text-3xl font-semibold text-ink">
                  {formatNumber(kpis.data.data.activeMembers.total)}
                </p>
                <dl className="mt-3 space-y-1 text-sm text-ink-secondary">
                  <div className="flex justify-between">
                    <dt>Mahasiswa</dt>
                    <dd className="tabular text-ink">{formatNumber(kpis.data.data.activeMembers.students)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Dosen</dt>
                    <dd className="tabular text-ink">{formatNumber(kpis.data.data.activeMembers.lecturers)}</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
                <p className="text-sm font-medium text-ink-secondary">Kategori aktif</p>
                <p className="tabular mt-2 text-3xl font-semibold text-ink">
                  {formatNumber(kpis.data.data.activeCategories)}
                </p>
                <p className="mt-3 text-sm text-ink-secondary">
                  Total eksemplar {formatNumber(kpis.data.data.totalCopies)}
                </p>
              </div>
            </div>
            {kpis.data.meta.asOf ? (
              <p className="mt-2 text-xs text-ink-muted">Data per {formatDateTime(kpis.data.meta.asOf)}</p>
            ) : null}
          </>
        ) : null}
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Peminjaman per fakultas</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Jumlah checkout berdasarkan fakultas peminjam saat transaksi.
              {loansByFaculty.data ? ` Zona waktu ${loansByFaculty.data.timezone}.` : ''}
            </p>
          </div>
          <RangeTabs
            value={range}
            options={DASHBOARD_RANGE_LABELS}
            onChange={setRange}
            label="Rentang peminjaman per fakultas"
          />
        </div>

        <div className="mt-5">
          {loansByFaculty.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : loansByFaculty.isError ? (
            <ErrorState message={errorMessage(loansByFaculty.error)} onRetry={() => void loansByFaculty.refetch()} />
          ) : chartData.length === 0 ? (
            <EmptyState title="Belum ada data peminjaman" description="Belum ada transaksi pada rentang ini." />
          ) : (
            <>
              <div className="h-72 w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} stroke="var(--text-secondary)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="var(--text-secondary)" />
                    <Tooltip />
                    <Legend />
                    {seriesNames.map((name, index) => (
                      <Line
                        key={name}
                        type="monotone"
                        dataKey={name}
                        stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium text-brand">Lihat data tabel</summary>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-ink-secondary">
                        <th className="px-2 py-1.5">Periode</th>
                        {seriesNames.map((name) => (
                          <th key={name} className="px-2 py-1.5">
                            {name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {chartData.map((row) => (
                        <tr key={String(row.period)} className="border-b border-line last:border-0">
                          <td className="tabular px-2 py-1.5">{String(row.period)}</td>
                          {seriesNames.map((name) => (
                            <td key={name} className="tabular px-2 py-1.5">
                              {String(row[name] ?? 0)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </>
          )}
        </div>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Pengunjung</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Sesi unik per tanggal, bukan total pageview.
              {visitors.data ? ` Zona waktu ${visitors.data.timezone}.` : ''}
            </p>
          </div>
          <RangeTabs
            value={visitorRange}
            options={VISITORS_RANGE_LABELS}
            onChange={setVisitorRange}
            label="Rentang pengunjung"
          />
        </div>

        <div className="mt-5">
          {visitors.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : visitors.isError ? (
            <ErrorState message={errorMessage(visitors.error)} onRetry={() => void visitors.refetch()} />
          ) : visitors.data && visitors.data.points.length > 0 ? (
            <>
              <div className="h-64 w-full" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={visitors.data.points} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="var(--text-secondary)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="var(--text-secondary)" />
                    <Tooltip />
                    <Bar dataKey="uniqueVisitors" name="Pengunjung unik" fill="#245b55" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium text-brand">Lihat data tabel</summary>
                <table className="mt-2 w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-secondary">
                      <th className="px-2 py-1.5">Tanggal</th>
                      <th className="px-2 py-1.5">Pengunjung unik</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visitors.data.points.map((point) => (
                      <tr key={point.date} className="border-b border-line last:border-0">
                        <td className="tabular px-2 py-1.5">{point.date}</td>
                        <td className="tabular px-2 py-1.5">{point.uniqueVisitors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          ) : (
            <EmptyState title="Belum ada data pengunjung" description="Belum ada kunjungan pada rentang ini." />
          )}
        </div>
      </section>
    </div>
  );
}

function RangeTabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((key) => (
        <Button
          key={key}
          size="sm"
          variant={value === key ? 'primary' : 'secondary'}
          onClick={() => onChange(key)}
          aria-pressed={value === key}
        >
          {options[key]}
        </Button>
      ))}
    </div>
  );
}
