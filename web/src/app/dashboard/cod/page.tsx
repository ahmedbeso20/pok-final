'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { Icon } from '@/components/Icons';
import { api, ApiError } from '@/lib/api';
import { useBootstrap } from '@/lib/useBootstrap';
import { fmtEGP, fmtNum } from '@/lib/format';

interface CodCourier {
  key: string;
  label: string;
  cycle?: string;
  collected: number;
  pending: number;
  fees: number;
  net: number;
}

interface CourierConnection {
  courier: string;
  enabled?: boolean;
  configured?: boolean;
  status?: string;
  lastError?: string;
}

interface CodResponse {
  couriers?: CodCourier[];
  totals?: { collected: number; pending: number; fees: number; net: number };
  instaPayHandle?: string;
  accountingNotice?: string;
  courierConnections?: CourierConnection[];
}

const COURIER_EN: Record<string, string> = {
  bosta: 'Bosta',
  aramex: 'Aramex',
  mylerz: 'Mylerz'
};

export default function CodAndProfitPage() {
  const { data: boot } = useBootstrap();
  const [cod, setCod] = useState<CodResponse | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [settlingKey, setSettlingKey] = useState<string | null>(null);

  // Profit Calculator State
  const [price, setPrice] = useState(1000);
  const [cost, setCost] = useState(550);
  const [shipping, setShipping] = useState(65);
  const [commissionPct, setCommissionPct] = useState(12);

  async function loadCod() {
    try {
      const res = await api.get<CodResponse>('/api/cod');
      setCod(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل بيانات COD');
    }
  }

  useEffect(() => {
    if (boot?.me) void loadCod();
  }, [boot?.me]);

  async function requestPayout(key: string) {
    setNotice('');
    setError('');
    setSettlingKey(key);
    try {
      await api.post(`/api/cod/${encodeURIComponent(key)}/payout`, {});
      setNotice('تم تسجيل التسوية المحاسبية لتحصيلات COD بنجاح ✓');
      await loadCod();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تسجيل التسوية');
    } finally {
      setSettlingKey(null);
    }
  }

  const commission = (price * commissionPct) / 100;
  const vatOnCommission = commission * 0.14;
  const netProfit = price - cost - shipping - commission - vatOnCommission;
  const margin = price > 0 ? Math.round((netProfit / price) * 100) : 0;

  const totals = cod?.totals || { collected: 0, pending: 0, fees: 0, net: 0 };
  const handle = cod?.instaPayHandle || boot?.settings?.instaPayHandle || boot?.me?.instaPayHandle || '';
  const connMap = new Map((cod?.courierConnections || []).map((c) => [c.courier, c]));

  const pctCost = price > 0 ? Math.min(100, Math.round((cost / price) * 100)) : 0;
  const pctFees = price > 0 ? Math.min(100, Math.round(((shipping + commission + vatOnCommission) / price) * 100)) : 0;
  const pctProfit = Math.max(0, 100 - pctCost - pctFees);

  return (
    <AppShell
      title="تحصيلات الشحن COD"
      subtitle="آخر مزامنة مع أمازون ونون وجوميا: منذ ٣ دقائق · سجل تسويات بوسطة وأرامكس ومايلرز وحاسبة الأرباح"
      pageIcon="cod"
      user={boot?.me}
      plan={boot?.plan}
      counts={boot?.counts}
    >
      {/* Manual COD Ledger Amber Accent Banner (matching 04-cod-finance.png) */}
      <div className="of-card mb-5 p-5 border-r-4 border-r-[var(--warn)]">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--warn-soft)] text-[var(--warn)]">
            <Icon name="alert" size={18} />
          </span>
          <div className="space-y-1">
            <h2 className="font-display font-extrabold text-[15px] text-[var(--ink)]">
              سجل تسوية محاسبية يدوي (Manual COD Ledger)
            </h2>
            <p className="text-[12.5px] text-[var(--muted)] leading-relaxed">
              {cod?.accountingNotice ||
                'هذه الشاشة توثّق تسويات تحصيلات الدفع عند الاستلام محاسبيًا داخل OrderFlow فقط ولا تُجري تحويلًا بنكيًا تلقائيًا، ويتم التحويل الفعلي عبر بوابة شركة الشحن أو تطبيق إنستاباي.'}
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="mb-4 rounded-[14px] border border-[var(--success)]/25 bg-[var(--success-soft)] px-4 py-3 text-xs font-bold text-[var(--success)]">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-[14px] border border-[var(--danger)]/25 bg-[var(--danger-soft)] px-4 py-3 text-xs font-bold text-[var(--danger)]">
          {error}
        </div>
      )}

      {/* 4 Top Financial Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="of-kpi space-y-2">
          <div className="text-[12.5px] font-bold text-[var(--muted)]">رصيد جاهز للتسوية (بعد الرسوم)</div>
          <div className="num-display text-[26px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(totals.net)}
          </div>
          <div>
            <span className="of-badge of-badge-ok">دفتر محاسبي</span>
          </div>
        </div>

        <div className="of-kpi space-y-2">
          <div className="text-[12.5px] font-bold text-[var(--muted)]">شحنات قيد التوصيل</div>
          <div className="num-display text-[26px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(totals.pending)}
          </div>
          <div>
            <span className="of-badge of-badge-primary">لم تُحصَّل بعد</span>
          </div>
        </div>

        <div className="of-kpi space-y-2">
          <div className="text-[12.5px] font-bold text-[var(--muted)]">رسوم الشحن المخصومة</div>
          <div className="num-display text-[26px] font-black text-[var(--ink)] leading-tight">
            {fmtEGP(totals.fees)}
          </div>
          <div>
            <span className="of-badge of-badge-warn">على الرصيد الحالي</span>
          </div>
        </div>

        <div className="of-kpi space-y-2">
          <div className="text-[12.5px] font-bold text-[var(--muted)]">حساب الاستلام المرجعي (InstaPay)</div>
          <div className="font-mono-num text-[17px] font-extrabold text-[var(--ink)] truncate" dir="ltr">
            {handle || 'غير مضبوط'}
          </div>
          <div>
            {handle ? (
              <span className="of-badge of-badge-ok">InstaPay مسجّل</span>
            ) : (
              <Link href="/dashboard/settings" className="of-badge of-badge-warn hover:underline">
                إضافة من الإعدادات
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 3-Column Courier Settlement Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {(cod?.couriers || []).map((c) => {
          const en = COURIER_EN[c.key];
          return (
            <section key={c.key} className="of-card of-card-hover p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-[17px] text-[var(--ink)]">
                    {c.label} {en ? `(${en})` : ''}
                  </h3>
                  {c.cycle && <span className="of-badge of-badge-primary">{c.cycle}</span>}
                </div>

                <div className="space-y-2.5 text-[13.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted)] font-semibold">محصّل لم يُسوَّ بعد</span>
                    <span className="num-display font-bold text-[var(--ink)]">{fmtEGP(c.collected)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted)] font-semibold">قيد التوصيل</span>
                    <span className="num-display font-bold text-[var(--ink)]">{fmtEGP(c.pending)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--muted)] font-semibold">رسوم مخصومة</span>
                    <span className="num-display font-bold text-[var(--danger)]">
                      − {fmtEGP(c.fees)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border)] space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[13.5px] text-[var(--ink)]">صافي مستحق للتسوية</span>
                  <span className="num-display text-[20px] font-black text-[var(--success)]">
                    {fmtEGP(c.net)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={c.net <= 0 || settlingKey === c.key}
                  onClick={() => void requestPayout(c.key)}
                  className="of-btn of-btn-accent w-full"
                >
                  {settlingKey === c.key ? 'جارٍ التسجيل...' : 'تسجيل تسوية محاسبية (InstaPay)'}
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Real Courier API Integration Panel (matching bottom of 04-cod-finance.png) */}
      <section className="of-card p-6 mb-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
            ربط شركات الشحن الحقيقية عبر API (بوالص AWB والتتبع المباشر)
          </h2>
          <p className="text-xs text-[var(--muted)]">
            اربط حسابك الفعلي في بوسطة (Bosta) أو أرامكس (Aramex) لإصدار البوالص وتتبع الشحنات مباشرة من صفحة الطلبات. تُشفّر المفاتيح بـ AES-256-GCM.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { key: 'bosta', name: 'بوسطة', desc: 'بوالص AWB وتتبع مباشر للشحنات من صفحة الطلبات' },
            { key: 'aramex', name: 'أرامكس', desc: 'بوالص AWB وتتبع مباشر للشحنات من صفحة الطلبات' }
          ].map((item) => {
            const conn = connMap.get(item.key);
            const connected = Boolean(conn?.configured && conn?.enabled);
            return (
              <div
                key={item.key}
                className="rounded-[15px] border border-[var(--border)] bg-[var(--bg)]/50 p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display font-extrabold text-[16px] text-[var(--ink)]">{item.name}</h3>
                    <p className="text-xs text-[var(--muted)] mt-1">{item.desc}</p>
                  </div>
                  <span className={connected ? 'of-badge of-badge-ok' : 'of-badge of-badge-neutral'}>
                    {connected ? 'متصل بـ API' : 'غير مربوط'}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <Link
                    href="/dashboard/integrations"
                    className={`of-btn of-btn-sm ${connected ? 'of-btn-accent' : 'of-btn-accent'}`}
                  >
                    <Icon name="link" size={14} />
                    <span>{connected ? 'إدارة مفاتيح API' : 'ربط API'}</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Egyptian Marketplace Profit Calculator */}
      <section className="of-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
              حاسبة أرباح المنصات المصرية
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              احسب صافي الربح الحقيقي بعد عمولة السوق وضريبة القيمة المضافة (١٤٪) على العمولة وتكلفة الشحن
            </p>
          </div>
          <span className={margin >= 20 ? 'of-badge of-badge-ok' : margin >= 10 ? 'of-badge of-badge-warn' : 'of-badge of-badge-danger'}>
            هامش صافي {fmtNum(margin)}٪
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">سعر البيع (ج.م)</label>
            <input
              type="number"
              className="of-input font-mono-num"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">تكلفة المنتج (ج.م)</label>
            <input
              type="number"
              className="of-input font-mono-num"
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">الشحن والتغليف (ج.م)</label>
            <input
              type="number"
              className="of-input font-mono-num"
              value={shipping}
              onChange={(e) => setShipping(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">عمولة المنصة (%)</label>
            <input
              type="number"
              className="of-input font-mono-num"
              value={commissionPct}
              onChange={(e) => setCommissionPct(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="h-2.5 w-full rounded-full bg-[var(--surface-alt)] overflow-hidden flex">
            <div style={{ width: `${pctCost}%`, backgroundColor: 'var(--ink-secondary)' }} title="تكلفة البضاعة" />
            <div style={{ width: `${pctFees}%`, backgroundColor: 'var(--warn)' }} title="الشحن والعمولات" />
            <div style={{ width: `${pctProfit}%`, backgroundColor: 'var(--success)' }} title="صافي الربح" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[14px] bg-[var(--surface-alt)]/75 p-4 text-center">
            <div>
              <div className="text-[11.5px] font-semibold text-[var(--muted)]">عمولة السوق + ق.م</div>
              <div className="num-display text-base font-extrabold text-[var(--ink)] mt-0.5">
                {fmtEGP(commission + vatOnCommission)}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] font-semibold text-[var(--muted)]">التكلفة والشحن</div>
              <div className="num-display text-base font-extrabold text-[var(--ink)] mt-0.5">
                {fmtEGP(cost + shipping)}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] font-semibold text-[var(--muted)]">صافي الربح</div>
              <div
                className={`num-display text-lg font-black mt-0.5 ${
                  netProfit >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                }`}
              >
                {fmtEGP(netProfit)}
              </div>
            </div>
            <div>
              <div className="text-[11.5px] font-semibold text-[var(--muted)]">هامش الربح</div>
              <div className="num-display text-lg font-black text-[var(--primary)] mt-0.5">
                {fmtNum(margin)}٪
              </div>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
