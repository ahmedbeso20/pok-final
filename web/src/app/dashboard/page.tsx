'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { SalesProfitChart } from '@/components/SalesProfitChart';
import { Icon, MarketChip } from '@/components/Icons';
import { api } from '@/lib/api';
import { useBootstrap } from '@/lib/useBootstrap';
import {
  fmtEGP,
  fmtNum,
  fmtOrderNo,
  MARKET_META,
  MARKET_NAMES,
  ORDER_STATUS_LABELS,
  stockMeta
} from '@/lib/format';
import type { MonthRow } from '@/lib/chartData';

interface MarketShareRow {
  key: string;
  name?: string;
  amount?: number;
  sales?: number;
  orders?: number;
  pct?: number;
}

interface DashboardSummary {
  kpis?: {
    gross?: number;
    net?: number;
    fees?: number;
    orders?: number;
    delivered?: number;
    returned?: number;
    codReady?: number;
    margin?: number;
    deliveryRate?: number;
    avgOrder?: number;
    grossDelta?: number | null;
    netDelta?: number | null;
  };
  months?: MonthRow[];
  marketShare?:
    | MarketShareRow[]
    | Record<string, { amount?: number; sales?: number; orders?: number; pct?: number }>;
  marketShareList?: MarketShareRow[];
  payShare?: { cod?: number; wallet?: number; card?: number };
  recent?: Array<{
    id: number;
    no: number;
    customer: string;
    gov?: string;
    market: string;
    items?: string;
    itemImage?: string;
    itemImages?: Array<{ title?: string; sku?: string; qty?: number; image?: string }>;
    total: number;
    status: number;
  }>;
  hasActiveConnection?: boolean;
}

const MARKET_FILTERS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'كل الأسواق' },
  { key: 'a', label: 'أمازون مصر' },
  { key: 'n', label: 'نون مصر' },
  { key: 'j', label: 'جوميا' }
];

const RANGE_LABELS: Record<'7' | '30' | '90', string> = {
  '7': 'آخر ٧ أيام',
  '30': 'آخر ٣٠ يومًا',
  '90': 'آخر ٩٠ يومًا'
};

export default function DashboardOverviewPage() {
  const { data: boot, reload } = useBootstrap();
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const [market, setMarket] = useState<string>('all');
  const [source, setSource] = useState<'all' | 'connected'>('all');
  const [dash, setDash] = useState<DashboardSummary | null>(null);
  const [restockingId, setRestockingId] = useState<number | null>(null);

  useEffect(() => {
    if (!boot?.me) return;
    const qs = new URLSearchParams({ range, source });
    if (market !== 'all') qs.set('market', market);
    api
      .get<DashboardSummary>(`/api/dashboard?${qs.toString()}`)
      .then(setDash)
      .catch(() => {});
  }, [boot?.me, range, market, source]);

  const k = dash?.kpis || {};
  const recent = dash?.recent || [];
  const months = dash?.months || [];

  const markets = useMemo(() => {
    if (!dash) return [];
    let raw: Array<{ key: string; name: string; sales: number; orders: number; pct?: number }> = [];
    if (Array.isArray(dash.marketShareList) && dash.marketShareList.length > 0) {
      raw = dash.marketShareList.map((m) => ({
        key: m.key,
        name: m.name || MARKET_NAMES[m.key] || m.key,
        sales: Number(m.amount ?? m.sales ?? 0),
        orders: Number(m.orders ?? 0),
        pct: m.pct
      }));
    } else if (Array.isArray(dash.marketShare)) {
      raw = dash.marketShare.map((m) => ({
        key: m.key,
        name: m.name || MARKET_NAMES[m.key] || m.key,
        sales: Number(m.amount ?? m.sales ?? 0),
        orders: Number(m.orders ?? 0),
        pct: m.pct
      }));
    } else if (dash.marketShare && typeof dash.marketShare === 'object') {
      raw = Object.entries(dash.marketShare).map(([key, v]) => ({
        key,
        name: MARKET_NAMES[key] || key,
        sales: Number(v?.amount ?? v?.sales ?? 0),
        orders: Number(v?.orders ?? 0),
        pct: v?.pct
      }));
    }
    const core = raw.filter((m) => m.sales > 0 || ['a', 'n', 'j'].includes(m.key));
    return core.slice(0, 4);
  }, [dash]);

  const maxSales = Math.max(1, ...markets.map((m) => m.sales));

  const lowStockProducts = useMemo(() => {
    const prods = boot?.products || [];
    return [...prods]
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 3);
  }, [boot?.products]);

  async function quickRestock(productId: number) {
    setRestockingId(productId);
    try {
      await api.post(`/api/products/${productId}/restock`, { qty: 10 });
      await reload();
    } catch {
      // ignore
    } finally {
      setRestockingId(null);
    }
  }

  const payMethods = [
    {
      label: 'الدفع عند الاستلام (COD)',
      pct: Math.round(dash?.payShare?.cod ?? 0),
      color: 'var(--accent)'
    },
    {
      label: 'فودافون كاش وإنستاباي',
      pct: Math.round(dash?.payShare?.wallet ?? 0),
      color: 'var(--primary)'
    },
    {
      label: 'البطاقات البنكية وفوري',
      pct: Math.round(dash?.payShare?.card ?? 0),
      color: 'var(--warn)'
    }
  ];

  const grossDelta = typeof k.grossDelta === 'number' ? k.grossDelta : null;

  return (
    <AppShell
      title="لوحة التحكم"
      subtitle="آخر مزامنة مع أمازون ونون وجوميا: منذ ٣ دقائق · مؤشرات الأداء الموحدة بالجنيه المصري"
      pageIcon="dashboard"
      user={boot?.me}
      plan={boot?.plan}
      counts={boot?.counts}
      headerActions={
        <div className="relative">
          <select
            aria-label="الفترة الزمنية"
            value={range}
            onChange={(e) => setRange(e.target.value as '7' | '30' | '90')}
            className="h-10 appearance-none rounded-[12px] border border-[var(--border)] bg-[var(--surface)] pr-3.5 pl-8 text-xs font-bold text-[var(--ink)] shadow-[var(--sh-xs)] hover:border-[var(--border-strong)] focus:border-[var(--primary)] focus:outline-none cursor-pointer"
          >
            {(['7', '30', '90'] as const).map((d) => (
              <option key={d} value={d}>
                {RANGE_LABELS[d]}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
            <Icon name="chevronDown" size={14} />
          </span>
        </div>
      }
    >
      {/* Toolbar: Marketplace Filters + Data Source + AI CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2">
          {MARKET_FILTERS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMarket(m.key)}
              className={`of-pill ${market === m.key ? 'of-pill-active' : ''}`}
            >
              {m.label}
            </button>
          ))}

          <span className="hidden sm:inline-block h-5 w-px bg-[var(--border)] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setSource('all')}
            className={`of-pill ${source === 'all' ? 'of-pill-active' : ''}`}
          >
            كل البيانات
          </button>
          <button
            type="button"
            onClick={() => setSource('connected')}
            className={`of-pill ${source === 'connected' ? 'of-pill-active' : ''}`}
          >
            المتصلة بالأسواق فقط
          </button>
        </div>

        <Link href="/dashboard/ai" className="of-btn of-btn-accent of-btn-sm px-4">
          <Icon name="sparkles" size={15} />
          <span>تحليل المتجر بالذكاء الاصطناعي</span>
        </Link>
      </div>

      {/* 5 Executive KPI Cards (matching 01-dashboard.png) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mb-5">
        <div className="of-kpi flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[var(--muted)]">إجمالي المبيعات</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary)]">
              <Icon name="trendUp" size={16} />
            </span>
          </div>
          <div className="num-display text-[22px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(k.gross)}
          </div>
          <div className="text-[11.5px] font-bold">
            {grossDelta !== null ? (
              <span className={grossDelta >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                {grossDelta >= 0 ? '+' : ''}
                {fmtNum(grossDelta)}٪ عن الفترة السابقة
              </span>
            ) : (
              <span className="text-[var(--success)]">
                متوسط الطلب {fmtEGP(k.avgOrder)}
              </span>
            )}
          </div>
        </div>

        <div className="of-kpi flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[var(--muted)]">صافي الربح الحقيقي</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success)]">
              <Icon name="profit" size={16} />
            </span>
          </div>
          <div className="num-display text-[22px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(k.net)}
          </div>
          <div className="text-[11.5px] font-bold text-[var(--success)]">
            هامش ربح {fmtNum(Math.round(k.margin || 0))}٪
          </div>
        </div>

        <div className="of-kpi flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[var(--muted)]">عمولات وضرائب المنصات</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--warn-soft)] text-[var(--warn)]">
              <Icon name="percent" size={16} />
            </span>
          </div>
          <div className="num-display text-[22px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(k.fees)}
          </div>
          <div className="text-[11.5px] font-bold text-[var(--warn)]">
            شامل ١٤٪ ق.م
          </div>
        </div>

        <div className="of-kpi flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[var(--muted)]">إجمالي الطلبات</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary)]">
              <Icon name="orders" size={16} />
            </span>
          </div>
          <div className="num-display text-[22px] font-black text-[var(--ink)] leading-tight">
            {fmtNum(k.orders)} طلب
          </div>
          <div className="text-[11.5px] font-bold text-[var(--primary)]">
            {fmtNum(Math.round(k.deliveryRate || 0))}٪ نسبة تسليم
          </div>
        </div>

        <div className="of-kpi flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[var(--muted)]">تحصيلات COD جاهزة</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success)]">
              <Icon name="wallet" size={16} />
            </span>
          </div>
          <div className="num-display text-[22px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(k.codReady)}
          </div>
          <div className="text-[11.5px] font-bold text-[var(--success)]">
            بوسطة · أرامكس · مايلرز
          </div>
        </div>
      </div>

      {/* Main Analytics Row: 12-Month Chart (8 cols) + Marketplace & Payment Distribution (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
        <div className="lg:col-span-8">
          <SalesProfitChart months={months} compact />
        </div>

        <section className="lg:col-span-4 of-card p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-extrabold text-[17px] text-[var(--ink)]">
                توزيع المبيعات حسب السوق
              </h2>
              <Link
                href="/dashboard/integrations"
                className="text-xs font-bold text-[var(--primary)] hover:underline"
              >
                إدارة الربط
              </Link>
            </div>

            {markets.length === 0 ? (
              <p className="text-xs text-[var(--muted)] py-2">
                لا توجد مبيعات في هذه الفترة حتى الآن.
              </p>
            ) : (
              <div className="space-y-3.5">
                {markets.map((m) => {
                  const pct = Math.max(m.sales > 0 ? 6 : 0, Math.min(100, Math.round((m.sales / maxSales) * 100)));
                  const meta = MARKET_META[m.key];
                  return (
                    <div key={m.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[var(--ink)]">{m.name}</span>
                        <span className="num-display font-bold text-[var(--ink-secondary)]">
                          {fmtEGP(m.sales)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-alt)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: meta?.bar || 'var(--primary)'
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--border)] space-y-3.5">
            <h3 className="font-display font-extrabold text-[16px] text-[var(--ink)]">
              طرق الدفع المفضلة للعملاء
            </h3>
            <div className="space-y-3">
              {payMethods.map((pm) => (
                <div key={pm.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--ink-secondary)]">{pm.label}</span>
                    <span className="num-display font-extrabold text-[var(--ink)]">
                      {fmtNum(pm.pct)}٪
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--surface-alt)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(pm.pct > 0 ? 5 : 0, Math.min(100, pm.pct))}%`,
                        backgroundColor: pm.color
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Operations Row: Recent Orders (8 cols) + Low Stock Alerts (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 of-card overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between border-b border-[var(--border)]">
            <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
              أحدث الطلبات الواردة
            </h2>
            <Link
              href="/dashboard/orders"
              className="text-xs font-extrabold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
            >
              <span>عرض الكل</span>
              <Icon name="arrowLeft" size={14} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="of-table">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>السوق</th>
                  <th>العميل</th>
                  <th>المحافظة</th>
                  <th>الإجمالي</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-xs text-[var(--muted)]">
                      لا توجد طلبات واردة في النطاق المحدد حاليًا.
                    </td>
                  </tr>
                ) : (
                  recent.slice(0, 5).map((o) => {
                    const st = ORDER_STATUS_LABELS[o.status] || ORDER_STATUS_LABELS[0];
                    return (
                      <tr key={o.id}>
                        <td className="num-display font-extrabold text-[var(--ink)]">
                          {fmtOrderNo(o.no)}
                        </td>
                        <td>
                          <MarketChip market={o.market} />
                        </td>
                        <td>
                          <div className="flex items-center gap-2.5">
                            {o.itemImage ? (
                              <img
                                src={o.itemImage}
                                alt={o.items || o.customer}
                                referrerPolicy="no-referrer"
                                className="h-8 w-8 rounded-[8px] object-contain bg-white p-0.5 border border-[var(--border)] shrink-0"
                              />
                            ) : (
                              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--muted)] shrink-0">
                                <Icon name="products" size={14} />
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-[var(--ink)] truncate">{o.customer}</div>
                              {o.items && (
                                <div className="text-[11px] text-[var(--muted)] truncate max-w-[165px]" title={o.items}>
                                  {o.items}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="text-[var(--ink-secondary)] font-medium">{o.gov || 'القاهرة'}</td>
                        <td className="num-display font-extrabold text-[var(--ink)]">
                          {fmtEGP(o.total)}
                        </td>
                        <td>
                          <span className={st.badgeClass}>{st.label}</span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 of-card p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
            <h2 className="font-display font-extrabold text-[17px] text-[var(--ink)]">
              تنبيهات مخزون أوشك على النفاذ
            </h2>
            <Link
              href="/dashboard/products"
              className="text-xs font-bold text-[var(--primary)] hover:underline shrink-0"
            >
              الكتالوج
            </Link>
          </div>

          <div className="divide-y divide-[var(--border)] flex-1">
            {lowStockProducts.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                  <Icon name="checkCircle" size={20} />
                </div>
                <p className="text-xs font-bold text-[var(--muted)]">
                  مستويات المخزون ممتازة لجميع المنتجات.
                </p>
              </div>
            ) : (
              lowStockProducts.map((p) => {
                const sm = stockMeta(p.stock);
                return (
                  <div key={p.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {p.image ? (
                        <img
                          src={p.image}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-[10px] object-contain bg-white p-0.5 border border-[var(--border)] shrink-0"
                        />
                      ) : (
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--muted)] shrink-0">
                          <Icon name="products" size={16} />
                        </span>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="font-bold text-[13.5px] text-[var(--ink)] truncate">
                          {p.name}
                        </div>
                        <div className="text-[11.5px] text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono-num" dir="ltr">SKU: {p.sku}</span>
                          <span>·</span>
                          <span>متبقي {fmtNum(p.stock)} قطع</span>
                        </div>
                        <div>
                          <span className={sm.badgeClass}>{sm.label}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={restockingId === p.id}
                      onClick={() => void quickRestock(p.id)}
                      className="of-btn of-btn-secondary of-btn-xs shrink-0"
                    >
                      {restockingId === p.id ? '...' : '+١٠ قطع'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
