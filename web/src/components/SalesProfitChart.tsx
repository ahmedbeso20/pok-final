'use client';

import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useTheme } from '@/components/ThemeProvider';
import { fmtEGP, fmtNum } from '@/lib/format';
import {
  buildMonthlyChartData,
  formatCompactEgpTick,
  type MonthRow,
  type MonthlyChartPoint
} from '@/lib/chartData';

type ChartMode = 'bar' | 'area';

interface SalesProfitChartProps {
  months: MonthRow[];
  compact?: boolean;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: MonthlyChartPoint;
  }>;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const isNegativeProfit = point.profit < 0;

  return (
    <div
      dir="rtl"
      className="min-w-[220px] rounded-[14px] border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 shadow-[var(--sh-md)] backdrop-blur-md text-right"
    >
      <div className="mb-2.5 flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2">
        <span className="font-display text-xs font-extrabold text-[var(--ink)]">{point.fullLabel}</span>
        <span
          className={`of-badge ${
            point.marginPct >= 15
              ? 'of-badge-ok'
              : point.marginPct < 0
                ? 'of-badge-danger'
                : 'of-badge-neutral'
          }`}
        >
          هامش {fmtNum(point.marginPct)}٪
        </span>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--muted)] font-semibold">
            <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--primary)]" />
            المبيعات
          </span>
          <span className="num-display font-extrabold text-[var(--ink)]">{fmtEGP(point.revenue)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--muted)] font-semibold">
            <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--accent)]" />
            صافي الربح
          </span>
          <span
            className={`num-display font-extrabold ${
              isNegativeProfit ? 'text-[var(--danger)]' : 'text-[var(--success)]'
            }`}
          >
            {fmtEGP(point.profit)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function SalesProfitChart({ months, compact = false }: SalesProfitChartProps) {
  const { theme } = useTheme();
  const [mode, setMode] = useState<ChartMode>('bar');
  const [showRevenue, setShowRevenue] = useState(true);
  const [showProfit, setShowProfit] = useState(true);

  const { points, summary } = useMemo(() => buildMonthlyChartData(months), [months]);

  if (points.length === 0) return null;

  const isDark = theme === 'dark';
  const revColor = isDark ? '#38BDF8' : '#0B57A4';
  const profitColor = isDark ? '#22D3EE' : '#0EA5C6';
  const gridColor = isDark ? '#1B3352' : '#E2E9F3';
  const tickColor = isDark ? '#8BA3BF' : '#5E7590';
  const hasNegative = points.some((p) => p.profit < 0);

  const toggleRevenue = () => {
    if (showRevenue && !showProfit) return;
    setShowRevenue((v) => !v);
  };

  const toggleProfit = () => {
    if (showProfit && !showRevenue) return;
    setShowProfit((v) => !v);
  };

  return (
    <section
      className={`of-card p-6 flex flex-col justify-between h-full space-y-4 ${compact ? '' : 'mb-6'}`}
      aria-label="نمو المبيعات وصافي الأرباح (١٢ شهرًا)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
            نمو المبيعات وصافي الأرباح (١٢ شهرًا)
          </h2>
          {!compact && (
            <p className="text-xs text-[var(--muted)] mt-0.5">
              مقارنة شهرية بالجنيه المصري بعد خصم العمولات والضرائب والشحن
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={toggleRevenue}
              aria-pressed={showRevenue}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-bold transition-opacity cursor-pointer ${
                showRevenue ? 'text-[var(--ink)]' : 'text-[var(--muted)] opacity-45'
              }`}
            >
              <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: revColor }} />
              المبيعات
            </button>
            <button
              type="button"
              onClick={toggleProfit}
              aria-pressed={showProfit}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-bold transition-opacity cursor-pointer ${
                showProfit ? 'text-[var(--ink)]' : 'text-[var(--muted)] opacity-45'
              }`}
            >
              <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: profitColor }} />
              صافي الربح
            </button>
          </div>

          <div
            className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface-alt)] p-0.5"
            role="group"
            aria-label="نوع الرسم البياني"
          >
            <button
              type="button"
              onClick={() => setMode('bar')}
              aria-pressed={mode === 'bar'}
              className={`rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                mode === 'bar'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-[var(--sh-xs)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              أعمدة
            </button>
            <button
              type="button"
              onClick={() => setMode('area')}
              aria-pressed={mode === 'area'}
              className={`rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-all cursor-pointer ${
                mode === 'area'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-[var(--sh-xs)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              منحنى
            </button>
          </div>
        </div>
      </div>

      {!summary.hasAnyActivity ? (
        <div className="flex h-64 items-center justify-center rounded-[14px] border border-dashed border-[var(--border)] bg-[var(--surface-alt)]/40 text-center px-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-[var(--ink)]">لا توجد مبيعات مسجّلة خلال آخر ١٢ شهرًا</div>
            <p className="text-xs text-[var(--muted)]">
              ستظهر بيانات المبيعات وصافي الربح تلقائيًا بمجرد إضافة طلبات أو مزامنة متاجرك.
            </p>
          </div>
        </div>
      ) : (
        <div dir="ltr" className="h-[268px] w-full" data-testid="sales-profit-recharts">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'bar' ? (
              <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 2 }} barGap={3}>
                <defs>
                  <linearGradient id="ofBarRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={revColor} stopOpacity={1} />
                    <stop offset="100%" stopColor={revColor} stopOpacity={0.82} />
                  </linearGradient>
                  <linearGradient id="ofBarProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={profitColor} stopOpacity={1} />
                    <stop offset="100%" stopColor={profitColor} stopOpacity={0.82} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'Cairo, sans-serif', fontWeight: 600 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactEgpTick}
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'Cairo, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ fill: isDark ? 'rgba(56, 189, 248, 0.06)' : 'rgba(11, 87, 164, 0.05)', radius: 8 }}
                />
                {hasNegative && <ReferenceLine y={0} stroke={tickColor} strokeDasharray="3 3" />}
                {showRevenue && (
                  <Bar
                    dataKey="revenue"
                    name="المبيعات"
                    fill="url(#ofBarRev)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={18}
                  />
                )}
                {showProfit && (
                  <Bar
                    dataKey="profit"
                    name="صافي الربح"
                    fill="url(#ofBarProfit)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={18}
                  />
                )}
              </BarChart>
            ) : (
              <AreaChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                <defs>
                  <linearGradient id="ofRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={revColor} stopOpacity={isDark ? 0.34 : 0.22} />
                    <stop offset="95%" stopColor={revColor} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="ofProfitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={profitColor} stopOpacity={isDark ? 0.34 : 0.22} />
                    <stop offset="95%" stopColor={profitColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'Cairo, sans-serif', fontWeight: 600 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatCompactEgpTick}
                  tick={{ fill: tickColor, fontSize: 11, fontFamily: 'Cairo, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <Tooltip
                  content={<CustomTooltip />}
                  cursor={{ stroke: revColor, strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                {hasNegative && <ReferenceLine y={0} stroke={tickColor} strokeDasharray="3 3" />}
                {showRevenue && (
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="المبيعات"
                    stroke={revColor}
                    strokeWidth={2.5}
                    fill="url(#ofRevenueFill)"
                    activeDot={{ r: 5, strokeWidth: 2, stroke: isDark ? '#0D1E34' : '#ffffff' }}
                  />
                )}
                {showProfit && (
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name="صافي الربح"
                    stroke={profitColor}
                    strokeWidth={2.5}
                    fill="url(#ofProfitFill)"
                    activeDot={{ r: 5, strokeWidth: 2, stroke: isDark ? '#0D1E34' : '#ffffff' }}
                  />
                )}
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
