'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Icon, MarketChip } from '@/components/Icons';
import { api, ApiError } from '@/lib/api';
import { useBootstrap } from '@/lib/useBootstrap';
import {
  approvalMeta,
  fmtDate,
  fmtEGP,
  fmtNum,
  fmtOrderNo,
  MARKET_NAMES,
  ORDER_STATUS_LABELS
} from '@/lib/format';
import type { Order } from '@/lib/types';

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'كل الطلبات' },
  { key: '0', label: 'قيد التجهيز' },
  { key: '1', label: 'تم الشحن' },
  { key: '2', label: 'تم التسليم' },
  { key: '3', label: 'مرتجع' },
  { key: '4', label: 'ملغى' }
];

const COURIER_OPTIONS = ['بوسطة', 'أرامكس', 'مايلرز'];
const PAYMENT_OPTIONS = ['عند الاستلام', 'فودافون كاش', 'إنستاباي', 'بطاقة بنكية', 'فوري'];
const GOV_OPTIONS = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'الغربية', 'المنوفية',
  'القليوبية', 'بورسعيد', 'الإسماعيلية', 'السويس', 'أسيوط', 'المنيا', 'طنطا', 'الأقصر', 'أسوان'
];

function courierKeyOf(name?: string): 'bosta' | 'aramex' | 'mylerz' {
  const s = String(name || '');
  if (s.includes('أرامكس') || /aramex/i.test(s)) return 'aramex';
  if (s.includes('مايلرز') || /mylerz/i.test(s)) return 'mylerz';
  return 'bosta';
}

export default function OrdersPage() {
  const { data: boot, reload: reloadBoot } = useBootstrap();
  const [orders, setOrders] = useState<Order[]>([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [waPreview, setWaPreview] = useState('');
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [newOrder, setNewOrder] = useState({
    market: 'a',
    customer: '',
    phone: '',
    gov: 'القاهرة',
    address: '',
    pay: 'عند الاستلام',
    courier: 'بوسطة'
  });
  const [orderItems, setOrderItems] = useState<Array<{ productId: number; qty: number }>>([]);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const loadOrders = useCallback(
    async (targetPage = page) => {
      try {
        const qs = new URLSearchParams();
        if (debouncedQuery.trim()) qs.set('q', debouncedQuery.trim());
        if (statusFilter !== 'all') qs.set('status', statusFilter);
        qs.set('page', String(targetPage));
        qs.set('limit', '12');
        const res = await api.get<{ items?: Order[]; page?: number; pages?: number; total?: number }>(
          `/api/orders?${qs.toString()}`
        );
        setOrders(res.items || []);
        setPage(res.page || 1);
        setPages(res.pages || 1);
        setTotal(res.total || 0);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'تعذر تحميل الطلبات');
      }
    },
    [debouncedQuery, statusFilter, page]
  );

  useEffect(() => {
    if (boot?.me) void loadOrders(page);
  }, [boot?.me, loadOrders, page]);

  const availableProducts = (boot?.products || []).filter(
    (p) => p.markets.includes(newOrder.market) && p.stock > 0
  );

  function openCreateModal() {
    const prods = boot?.products || [];
    const first = prods.find((p) => p.markets.includes(newOrder.market) && p.stock > 0) || prods[0];
    setOrderItems(first ? [{ productId: first.id, qty: 1 }] : []);
    setShowCreate(true);
    setError('');
    setNotice('');
  }

  async function submitCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!orderItems.length) {
      setError('أضف منتجًا واحدًا على الأقل للطلب');
      return;
    }
    try {
      await api.post('/api/orders', {
        ...newOrder,
        items: orderItems
      });
      setShowCreate(false);
      setNewOrder({
        market: 'a',
        customer: '',
        phone: '',
        gov: 'القاهرة',
        address: '',
        pay: 'عند الاستلام',
        courier: 'بوسطة'
      });
      setNotice('تم إنشاء الطلب وخصم المخزون بنجاح ✓');
      await Promise.all([loadOrders(1), reloadBoot()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إنشاء الطلب');
    }
  }

  async function advanceStatus(id: number, status: number, reason?: string) {
    setError('');
    setNotice('');
    try {
      await api.post(`/api/orders/${id}/status`, { status, ...(reason ? { reason } : {}) });
      setNotice('تم تحديث حالة الطلب بنجاح ✓');
      await loadOrders(page);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الطلب');
    }
  }

  async function submitReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!returnOrder) return;
    await advanceStatus(returnOrder.id, 3, returnReason.trim() || 'مرتجع شحن RTO');
    setReturnOrder(null);
    setReturnReason('');
  }

  async function submitCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelOrder) return;
    setError('');
    setNotice('');
    try {
      await api.post(`/api/orders/${cancelOrder.id}/cancel`, {
        reason: cancelReason.trim() || 'إلغاء بطلب العميل'
      });
      setCancelOrder(null);
      setCancelReason('');
      setNotice('تم إلغاء الطلب واستعادة كميات المخزون تلقائيًا ✓');
      await Promise.all([loadOrders(page), reloadBoot()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إلغاء الطلب');
    }
  }

  async function generateWhatsApp(id: number) {
    setError('');
    try {
      const res = await api.post<{ text?: string }>('/api/ai/order-message', { orderId: id });
      setWaPreview(res.text || '');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر توليد رسالة واتساب');
    }
  }

  async function createCourierAwb(id: number, courier: 'bosta' | 'aramex' | 'mylerz') {
    setError('');
    setNotice('');
    try {
      const res = await api.post<{ awbNumber?: string; awb?: string; message?: string }>(
        `/api/orders/${id}/awb/create`,
        { courier }
      );
      const code = res.awbNumber || res.awb;
      setNotice(res.message || `تم إصدار بوليصة الشحن بنجاح${code ? ` (${code})` : ''}`);
      await loadOrders(page);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'تعذر إصدار بوليصة الشحن — تأكد من ربط شركة الشحن في صفحة التكاملات'
      );
    }
  }

  async function trackCourierAwb(id: number) {
    setError('');
    setNotice('');
    try {
      const res = await api.post<{ status?: string; courierStatus?: string }>(
        `/api/orders/${id}/awb/track`,
        {}
      );
      setNotice(`حالة الشحنة المحدّثة: ${res.courierStatus || res.status || 'تم التحديث'}`);
      await loadOrders(page);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تتبع الشحنة حاليًا');
    }
  }

  const pendingAwbCount = orders.filter((o) => o.status === 0).length;
  const startIdx = total === 0 ? 0 : (page - 1) * 12 + 1;
  const endIdx = Math.min(total, page * 12);

  return (
    <AppShell
      title="الطلبات والفواتير"
      subtitle="آخر مزامنة مع أمازون ونون وجوميا: منذ ٣ دقائق · إدارة الشحن، فواتير QR، وبوالص AWB"
      pageIcon="orders"
      user={boot?.me}
      plan={boot?.plan}
      counts={boot?.counts}
    >
      {notice && (
        <div className="mb-4 rounded-[14px] border border-[var(--success)]/25 bg-[var(--success-soft)] px-4 py-3 text-xs font-bold text-[var(--success)] flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer opacity-70 hover:opacity-100">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-[14px] border border-[var(--danger)]/25 bg-[var(--danger-soft)] px-4 py-3 text-xs font-bold text-[var(--danger)] flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="cursor-pointer opacity-70 hover:opacity-100">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {/* Create Order Drawer Card */}
      {showCreate && (
        <form onSubmit={submitCreateOrder} className="of-card p-6 mb-5 space-y-4 border-[var(--primary)]/35">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <h2 className="font-display font-extrabold text-[16px]">إنشاء طلب يدوي جديد</h2>
            <button type="button" onClick={() => setShowCreate(false)} className="of-btn of-btn-secondary of-btn-xs">
              <Icon name="x" size={14} />
              <span>إغلاق</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">المنصة</label>
              <select
                className="of-input"
                value={newOrder.market}
                onChange={(e) => setNewOrder((s) => ({ ...s, market: e.target.value }))}
              >
                {Object.entries(MARKET_NAMES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">اسم العميل</label>
              <input
                className="of-input"
                value={newOrder.customer}
                onChange={(e) => setNewOrder((s) => ({ ...s, customer: e.target.value }))}
                placeholder="مثال: أحمد محمد علي"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">رقم الهاتف</label>
              <input
                className="of-input font-mono-num"
                dir="ltr"
                value={newOrder.phone}
                onChange={(e) => setNewOrder((s) => ({ ...s, phone: e.target.value }))}
                placeholder="010xxxxxxxx"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">المحافظة</label>
              <select
                className="of-input"
                value={newOrder.gov}
                onChange={(e) => setNewOrder((s) => ({ ...s, gov: e.target.value }))}
              >
                {GOV_OPTIONS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">طريقة الدفع</label>
              <select
                className="of-input"
                value={newOrder.pay}
                onChange={(e) => setNewOrder((s) => ({ ...s, pay: e.target.value }))}
              >
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">شركة الشحن</label>
              <select
                className="of-input"
                value={newOrder.courier}
                onChange={(e) => setNewOrder((s) => ({ ...s, courier: e.target.value }))}
              >
                {COURIER_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">العنوان التفصيلي</label>
              <input
                className="of-input"
                value={newOrder.address}
                onChange={(e) => setNewOrder((s) => ({ ...s, address: e.target.value }))}
                placeholder="الشارع، رقم العمارة، الدور..."
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--ink)]">منتجات الطلب</span>
              <button
                type="button"
                onClick={() => {
                  const first = availableProducts[0] || boot?.products?.[0];
                  if (first) setOrderItems((prev) => [...prev, { productId: first.id, qty: 1 }]);
                }}
                className="of-btn of-btn-secondary of-btn-xs"
              >
                <Icon name="plus" size={13} />
                <span>إضافة صنف</span>
              </button>
            </div>
            {orderItems.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  className="of-input col-span-8"
                  value={it.productId}
                  onChange={(e) =>
                    setOrderItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, productId: Number(e.target.value) } : row))
                    )
                  }
                >
                  {(boot?.products || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({fmtEGP(p.price)} — متوفر: {fmtNum(p.stock)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  className="of-input col-span-2 text-center"
                  value={it.qty}
                  onChange={(e) =>
                    setOrderItems((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, qty: Math.max(1, Number(e.target.value)) } : row))
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => setOrderItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="of-btn of-btn-danger-soft of-btn-sm col-span-2"
                >
                  حذف
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="of-btn of-btn-secondary of-btn-sm">
              إلغاء
            </button>
            <button type="submit" className="of-btn of-btn-accent of-btn-sm">
              <Icon name="check" size={15} />
              <span>تأكيد وإنشاء الطلب</span>
            </button>
          </div>
        </form>
      )}

      {waPreview && (
        <div className="of-card p-5 mb-5 space-y-2 border-[var(--success)]/35">
          <div className="flex items-center justify-between">
            <strong className="font-display text-sm flex items-center gap-2 text-[var(--success)]">
              <Icon name="message" size={16} />
              <span>رسالة واتساب المولّدة للعميل</span>
            </strong>
            <button type="button" onClick={() => setWaPreview('')} className="of-btn of-btn-secondary of-btn-xs">
              إغلاق
            </button>
          </div>
          <p className="text-sm whitespace-pre-wrap text-[var(--ink-secondary)] leading-relaxed">{waPreview}</p>
        </div>
      )}

      {cancelOrder && (
        <form onSubmit={submitCancel} className="of-card p-5 mb-5 space-y-3 border-[var(--danger)]/35">
          <div className="flex items-center justify-between">
            <strong className="font-display text-sm text-[var(--danger)]">
              إلغاء الطلب {fmtOrderNo(cancelOrder.no)} ({cancelOrder.customer})
            </strong>
            <button type="button" onClick={() => setCancelOrder(null)} className="of-btn of-btn-secondary of-btn-xs">
              إغلاق
            </button>
          </div>
          <input
            className="of-input"
            placeholder="سبب الإلغاء (مثال: طلب العميل الإلغاء / عدم الرد)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            required
          />
          <button type="submit" className="of-btn of-btn-danger of-btn-sm">
            تأكيد الإلغاء واستعادة المخزون
          </button>
        </form>
      )}

      {returnOrder && (
        <form onSubmit={submitReturn} className="of-card p-5 mb-5 space-y-3 border-[var(--warn)]/35">
          <div className="flex items-center justify-between">
            <strong className="font-display text-sm text-[var(--warn)]">
              تسجيل مرتجع للطلب {fmtOrderNo(returnOrder.no)} ({returnOrder.customer})
            </strong>
            <button type="button" onClick={() => setReturnOrder(null)} className="of-btn of-btn-secondary of-btn-xs">
              إغلاق
            </button>
          </div>
          <input
            className="of-input"
            placeholder="سبب المرتجع (مثال: رفض الاستلام / هاتف مغلق / عنوان غير صحيح)"
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            required
          />
          <button type="submit" className="of-btn of-btn-primary of-btn-sm">
            تسجيل المرتجع واستعادة المخزون
          </button>
        </form>
      )}

      {/* Main Orders Card (matching 02-orders.png) */}
      <section className="of-card overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4 border-b border-[var(--border)]">
          {/* Top Filter Pills & Left Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(t.key);
                    setPage(1);
                  }}
                  className={`of-pill ${statusFilter === t.key ? 'of-pill-active' : ''}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={openCreateModal} className="of-btn of-btn-accent of-btn-sm">
                <Icon name="plus" size={15} />
                <span>طلب جديد</span>
              </button>
              <a
                href="/api/orders/awb"
                target="_blank"
                rel="noreferrer"
                className="of-btn of-btn-secondary of-btn-sm"
              >
                <Icon name="printer" size={15} />
                <span>بوالص الشحن ({fmtNum(pendingAwbCount)})</span>
              </a>
              <a href="/api/orders/export.csv" className="of-btn of-btn-secondary of-btn-sm">
                <Icon name="download" size={15} />
                <span>تصدير CSV</span>
              </a>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative max-w-sm">
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
              <Icon name="search" size={16} />
            </span>
            <input
              className="of-input pr-10"
              placeholder="ابحث برقم الطلب أو العميل..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {/* 9-Column Orders Table */}
        <div className="overflow-x-auto">
          <table className="of-table [&_th]:!px-2 [&_td]:!px-2">
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>السوق</th>
                <th>العميل / المنتجات</th>
                <th>المحافظة</th>
                <th>الدفع / الشحن</th>
                <th>الإجمالي</th>
                <th>حالة الشحن</th>
                <th>الاعتماد</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-[var(--muted)]">
                    لا توجد طلبات مطابقة للتصفية الحالية.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const st = ORDER_STATUS_LABELS[o.status] || ORDER_STATUS_LABELS[0];
                  const appr = approvalMeta(o.approvalStatus || 'approved');
                  const awbCode = o.awbNumber || o.awb;
                  return (
                    <tr key={o.id}>
                      <td className="whitespace-nowrap">
                        <div className="num-display font-extrabold text-[var(--ink)]">{fmtOrderNo(o.no)}</div>
                        <div className="text-[11px] text-[var(--muted)] mt-0.5">{fmtDate(o.createdAt)}</div>
                      </td>
                      <td>
                        <MarketChip market={o.market} />
                      </td>
                      <td className="w-[205px] max-w-[205px]">
                        <div className="flex items-center gap-2">
                          <div className="relative shrink-0">
                            {o.itemImage ? (
                              <img
                                src={o.itemImage}
                                alt={o.items || o.customer}
                                referrerPolicy="no-referrer"
                                className="h-10 w-10 rounded-[10px] object-contain bg-white p-0.5 border border-[var(--border)] shadow-[0_1px_2px_rgba(11,29,51,0.08)]"
                              />
                            ) : (
                              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--muted)]">
                                <Icon name="products" size={16} />
                              </span>
                            )}
                            {o.itemImages && o.itemImages.length > 1 && (
                              <span
                                dir="ltr"
                                className="absolute -bottom-1 -left-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#07172C] px-1 text-[9.5px] font-extrabold text-[#38BDF8] border border-white"
                              >
                                +{o.itemImages.length - 1}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--ink)] truncate">{o.customer}</div>
                            {o.phone && (
                              <div className="text-[11.5px] font-mono-num text-[var(--muted)]" dir="ltr">
                                {o.phone}
                              </div>
                            )}
                            {o.items && (
                              <div className="text-[11.5px] text-[var(--muted)] truncate mt-0.5" title={o.items}>
                                {o.items}
                              </div>
                            )}
                            {awbCode && (
                              <div className="text-[11px] font-mono-num text-[var(--primary)] mt-0.5" dir="ltr">
                                AWB: {awbCode}
                                {o.courierStatus ? ` (${o.courierStatus})` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-[var(--ink-secondary)] font-semibold whitespace-nowrap">{o.gov}</td>
                      <td className="whitespace-nowrap">
                        <div className="text-[12.5px] font-bold text-[var(--ink)]">
                          {o.pay === 'الدفع عند الاستلام' ? 'عند الاستلام' : o.pay}
                        </div>
                        <div className="text-[11.5px] text-[var(--muted)]">{o.courier}</div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="num-display font-extrabold text-[var(--ink)]">{fmtEGP(o.total)}</div>
                        {o.costEstimated && (
                          <div className="text-[10.5px] font-bold text-[var(--warn)]">تكلفة تقديرية</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <span className={st.badgeClass}>{st.label}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        <span className={appr.badgeClass}>{appr.label}</span>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5 min-w-[168px]">
                          {o.status === 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => void advanceStatus(o.id, 1)}
                                className="of-btn of-btn-secondary of-btn-xs"
                              >
                                تم الشحن
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelOrder(o);
                                  setCancelReason('');
                                }}
                                className="of-btn of-btn-danger-soft of-btn-xs"
                              >
                                إلغاء
                              </button>
                            </>
                          )}
                          {o.status === 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() => void advanceStatus(o.id, 2)}
                                className="of-btn of-btn-secondary of-btn-xs"
                              >
                                تم التسليم
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReturnOrder(o);
                                  setReturnReason('');
                                }}
                                className="of-btn of-btn-secondary of-btn-xs"
                              >
                                مرتجع
                              </button>
                            </>
                          )}
                          <a
                            href={`/api/orders/${o.id}/invoice`}
                            target="_blank"
                            rel="noreferrer"
                            className="of-btn of-btn-secondary of-btn-xs"
                            title="عرض الفاتورة الضريبية QR"
                          >
                            فاتورة
                          </a>
                          <button
                            type="button"
                            onClick={() => void generateWhatsApp(o.id)}
                            className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--primary)] hover:border-[var(--border-strong)] cursor-pointer"
                            title="رسالة واتساب ذكية"
                            aria-label="رسالة واتساب ذكية"
                          >
                            <Icon name="message" size={14} />
                          </button>
                          {!awbCode && o.status === 0 && (
                            <button
                              type="button"
                              onClick={() => void createCourierAwb(o.id, courierKeyOf(o.courier))}
                              className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--primary)] hover:border-[var(--border-strong)] cursor-pointer"
                              title="إصدار بوليصة API"
                              aria-label="إصدار بوليصة API"
                            >
                              <Icon name="truck" size={14} />
                            </button>
                          )}
                          {awbCode && (
                            <button
                              type="button"
                              onClick={() => void trackCourierAwb(o.id)}
                              className="of-btn of-btn-secondary of-btn-xs"
                            >
                              تتبع
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-[var(--muted)]">
            عرض {fmtNum(startIdx)}–{fmtNum(endIdx)} من {fmtNum(total)} طلب
          </div>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: Math.min(pages, 5) }, (_, idx) => idx + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                className={`h-8 min-w-8 rounded-[9px] px-2.5 text-xs font-bold border transition-colors cursor-pointer ${
                  page === p
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                {fmtNum(p)}
              </button>
            ))}
            {pages > 1 && (
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                className="of-btn of-btn-secondary of-btn-xs"
              >
                التالي
              </button>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
