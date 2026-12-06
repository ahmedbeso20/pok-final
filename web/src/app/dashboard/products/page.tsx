'use client';

import React, { useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Icon, MarketChip } from '@/components/Icons';
import { api, ApiError } from '@/lib/api';
import { useBootstrap } from '@/lib/useBootstrap';
import { approvalMeta, fmtEGP, fmtNum, MARKET_NAMES, stockMeta } from '@/lib/format';
import type { Product } from '@/lib/types';

const MARKET_KEYS = Object.keys(MARKET_NAMES);

type ProductFilter = 'all' | 'ok' | 'warn' | 'low' | 'pending' | 'rejected';

const ICON_BG_PALETTE = [
  'bg-[#E6F2FD] text-[#0B57A4]',
  'bg-[#E6F7F1] text-[#047857]',
  'bg-[#FEF4E2] text-[#B45309]',
  'bg-[#EDF2F8] text-[#334E68]'
];

export default function ProductsPage() {
  const { data: boot, reload } = useBootstrap();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ProductFilter>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [cat, setCat] = useState('إلكترونيات');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('10');
  const [markets, setMarkets] = useState<string[]>(['a', 'n']);
  const [image, setImage] = useState('');
  const [mktImageUrl, setMktImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [fetchingMktImg, setFetchingMktImg] = useState(false);

  const [csvText, setCsvText] = useState('');
  const [showCsv, setShowCsv] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const allProducts = boot?.products || [];

  const products = useMemo(() => {
    return allProducts.filter((p) => {
      const matchesQ =
        !query ||
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.sku.toLowerCase().includes(query.toLowerCase()) ||
        (p.cat || '').toLowerCase().includes(query.toLowerCase());
      if (!matchesQ) return false;
      if (filter === 'all') return true;
      if (filter === 'pending') return (p.approvalStatus || 'approved') === 'pending';
      if (filter === 'rejected') return p.approvalStatus === 'rejected';
      const sm = stockMeta(p.stock);
      return sm.level === filter;
    });
  }, [allProducts, query, filter]);

  function resetForm() {
    setEditingId(null);
    setName('');
    setSku('');
    setCat('إلكترونيات');
    setPrice('');
    setCost('');
    setStock('10');
    setMarkets(['a', 'n']);
    setImage('');
    setMktImageUrl('');
  }

  function openNewForm() {
    resetForm();
    setShowForm(true);
    setShowCsv(false);
    setNotice('');
    setError('');
  }

  function startEdit(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setSku(p.sku);
    setCat(p.cat || 'عام');
    setPrice(String(p.price));
    setCost(String(p.cost));
    setStock(String(p.stock));
    setMarkets(MARKET_KEYS.filter((k) => (p.markets || '').includes(k)));
    setImage(p.image || '');
    setMktImageUrl('');
    setShowForm(true);
    setShowCsv(false);
    setNotice('');
    setError('');
  }

  function toggleMarket(k: string) {
    setMarkets((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  }

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
        reader.readAsDataURL(file);
      });
      const res = await api.post<{ url?: string; image?: string }>('/api/products/upload-image', { dataUrl });
      setImage(res.url || res.image || '');
      setNotice('تم رفع صورة المنتج بنجاح ✓');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع الصورة');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  }

  async function fetchMarketplaceImage() {
    const target = (mktImageUrl || image).trim();
    if (!target) {
      setError('الصق رابط المنتج على أمازون أو نون أو جوميا أولًا');
      return;
    }
    setFetchingMktImg(true);
    setError('');
    setNotice('');
    try {
      const res = await api.post<{ imageUrl?: string; title?: string }>('/api/products/fetch-marketplace-image', { url: target });
      if (res.imageUrl) {
        setImage(res.imageUrl);
        if (!name.trim() && res.title) setName(res.title);
        setNotice('تم جلب صورة المنتج الأصلية من المنصة بنجاح ✓');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذّر جلب الصورة من هذا الرابط');
    } finally {
      setFetchingMktImg(false);
    }
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const marketStr = markets.length ? markets.join('') : 'a';
    const payload = {
      name: name.trim(),
      sku: sku.trim() || `SKU-${Date.now().toString(36).toUpperCase()}`,
      cat: cat.trim() || 'عام',
      price: Number(price),
      cost: Number(cost || Math.round(Number(price) * 0.6)),
      stock: Number(stock || 0),
      markets: marketStr,
      image: image.trim()
    };
    try {
      if (editingId) {
        await api.put(`/api/products/${editingId}`, payload);
        setNotice('تم تحديث بيانات المنتج بنجاح ✓');
      } else {
        await api.post('/api/products', payload);
        setNotice('تمت إضافة المنتج بنجاح ✓');
      }
      resetForm();
      setShowForm(false);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ المنتج');
    }
  }

  async function deleteProduct(id: number) {
    setError('');
    setNotice('');
    try {
      await api.del(`/api/products/${id}`);
      if (editingId === id) {
        resetForm();
        setShowForm(false);
      }
      setNotice('تم حذف المنتج بنجاح');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف المنتج');
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.post<{ imported: number; updated: number; skipped: number }>(
        '/api/products/import',
        { csv: csvText }
      );
      setNotice(`تم استيراد ${fmtNum(res.imported)} منتج وتحديث ${fmtNum(res.updated)} منتج (تخطي ${fmtNum(res.skipped)})`);
      setCsvText('');
      setShowCsv(false);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر استيراد CSV');
    }
  }

  async function quickRestock(id: number) {
    setError('');
    try {
      await api.post(`/api/products/${id}/restock`, { qty: 10 });
      setNotice('تمت إضافة +١٠ للمخزون وجدولة دفعه للأسواق المربوطة ✓');
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تزويد المخزون');
    }
  }

  const filterTabs: Array<{ key: ProductFilter; label: string }> = [
    { key: 'all', label: `الكل (${fmtNum(allProducts.length)})` },
    { key: 'ok', label: 'متوفر' },
    { key: 'warn', label: 'قارب النفاذ' },
    { key: 'low', label: 'منخفض جدًا' },
    { key: 'pending', label: 'قيد المراجعة' },
    { key: 'rejected', label: 'مرفوض' }
  ];

  return (
    <AppShell
      title="المنتجات والمخزون"
      subtitle="آخر مزامنة مع أمازون ونون وجوميا: منذ ٣ دقائق · كتالوج موحّد، هوامش الربح، وحالة الاعتماد"
      pageIcon="products"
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

      {/* Collapsible CSV Import Panel */}
      {showCsv && (
        <form onSubmit={handleCsvImport} className="of-card p-6 mb-5 space-y-3 border-[var(--primary)]/35">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-[15.5px]">استيراد منتجات مجمّع (CSV)</h2>
            <button type="button" onClick={() => setShowCsv(false)} className="of-btn of-btn-secondary of-btn-xs">
              <Icon name="x" size={14} />
              <span>إغلاق</span>
            </button>
          </div>
          <p className="text-xs text-[var(--muted)]">
            الأعمدة المدعومة: SKU, name, cat, price, cost, stock, markets
          </p>
          <textarea
            rows={5}
            dir="ltr"
            className="of-input font-mono-num text-xs"
            placeholder={'SKU,الاسم,الفئة,السعر,التكلفة,المخزون,الأسواق\nCSV-101,سماعة بلوتوث برو,إلكترونيات,950,580,25,"أمازون,نون"'}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            required
          />
          <button type="submit" className="of-btn of-btn-primary of-btn-sm">
            تنفيذ الاستيراد
          </button>
        </form>
      )}

      {/* Collapsible Create / Edit Product Form */}
      {showForm && (
        <form onSubmit={saveProduct} className="of-card p-6 mb-5 space-y-4 border-[var(--primary)]/35">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <h2 className="font-display font-extrabold text-[16px]">
              {editingId ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للكتالوج'}
            </h2>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="of-btn of-btn-secondary of-btn-xs"
            >
              <Icon name="x" size={14} />
              <span>إغلاق</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-3.5 items-end">
            <div className="md:col-span-2">
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">اسم المنتج</label>
              <input
                className="of-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: سماعة بلوتوث عازلة للضوضاء"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">كود SKU</label>
              <input
                className="of-input font-mono-num"
                dir="ltr"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="تلقائي"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">الفئة</label>
              <input
                className="of-input"
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                placeholder="إلكترونيات"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">سعر البيع (ج.م)</label>
              <input
                type="number"
                className="of-input font-mono-num"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">التكلفة (ج.م)</label>
              <input
                type="number"
                className="of-input font-mono-num"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="اختياري"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-3.5 items-center">
            <div>
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">المخزون</label>
              <input
                type="number"
                className="of-input font-mono-num"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
              />
            </div>
            <div className="md:col-span-3">
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">
                الأسواق المنشور عليها
              </label>
              <div className="flex flex-wrap gap-2">
                {MARKET_KEYS.map((k) => {
                  const selected = markets.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => toggleMarket(k)}
                      className={`of-pill min-h-[34px] py-1 px-2.5 text-xs ${selected ? 'of-pill-active' : ''}`}
                    >
                      <MarketChip market={k} size="sm" />
                      <span>{MARKET_NAMES[k]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-5">
              <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">
                صورة المنتج الحقيقية (رابط أمازون / نون / جوميا / ترينديول أو رابط الصورة المباشر)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {image && (
                  <img
                    src={image}
                    alt="معاينة المنتج"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-[10px] object-contain bg-white p-0.5 border border-[var(--border)] shrink-0"
                  />
                )}
                <input
                  dir="ltr"
                  className="of-input flex-1 min-w-[220px]"
                  placeholder="الصق رابط صفحة المنتج على أمازون أو نون أو جوميا أو رابط الصورة المباشر..."
                  value={mktImageUrl || image}
                  onChange={(e) => {
                    setMktImageUrl(e.target.value);
                    if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(e.target.value) || e.target.value.startsWith('/')) {
                      setImage(e.target.value);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={fetchingMktImg}
                  onClick={() => void fetchMarketplaceImage()}
                  className="of-btn of-btn-secondary of-btn-sm"
                >
                  <Icon name="download" size={14} />
                  <span>{fetchingMktImg ? 'جارٍ الجلب...' : 'جلب الصورة من المنصة'}</span>
                </button>
                <label className="of-btn of-btn-secondary of-btn-sm cursor-pointer">
                  <Icon name="upload" size={14} />
                  <span>{uploadingImg ? 'جارٍ الرفع...' : 'رفع صورة'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleImagePick(e)}
                  />
                </label>
                <button type="submit" className="of-btn of-btn-accent of-btn-sm">
                  <Icon name="check" size={15} />
                  <span>{editingId ? 'حفظ التعديلات' : 'حفظ المنتج'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Main Catalog Card (matching 03-products.png with zero text collisions) */}
      <section className="of-card overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4 border-b border-[var(--border)]">
          {/* Top Row: Status Filters + Primary Gradient Add CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`of-pill ${filter === t.key ? 'of-pill-active' : ''}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button type="button" onClick={openNewForm} className="of-btn of-btn-accent of-btn-sm px-4">
              <Icon name="plus" size={15} />
              <span>إضافة منتج جديد</span>
            </button>
          </div>

          {/* Second Row: Search + CSV Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
                <Icon name="search" size={16} />
              </span>
              <input
                className="of-input pr-10"
                placeholder="ابحث باسم المنتج أو كود SKU أو الفئة..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCsv((v) => !v);
                  setShowForm(false);
                }}
                className="of-btn of-btn-secondary of-btn-sm"
              >
                <Icon name="upload" size={15} />
                <span>استيراد CSV</span>
              </button>
              <a href="/api/products/export.csv" className="of-btn of-btn-secondary of-btn-sm">
                <Icon name="download" size={15} />
                <span>تصدير الكتالوج CSV</span>
              </a>
            </div>
          </div>

          <p className="text-[12px] text-[var(--muted)]">
            ملاحظة: المنتجات الجديدة تبدأ بحالة «قيد المراجعة»، والمنتجات المعتمدة فقط هي التي تُحتسب في رصيد المزامنة مع المنصات.
          </p>
        </div>

        {/* Clean 9-Column Products Table */}
        <div className="overflow-x-auto">
          <table className="of-table">
            <thead>
              <tr>
                <th className="min-w-[230px]">المنتج</th>
                <th>SKU</th>
                <th>الأسواق</th>
                <th>التكلفة</th>
                <th>سعر البيع</th>
                <th>هامش الربح</th>
                <th>المخزون</th>
                <th>حالة الاعتماد</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-[var(--muted)]">
                    لا توجد منتجات مطابقة لخيارات البحث الحالية.
                  </td>
                </tr>
              ) : (
                products.map((p, idx) => {
                  const appr = approvalMeta(p.approvalStatus || 'approved');
                  const sm = stockMeta(p.stock);
                  const marginPct =
                    p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
                  const marketList = (p.markets || '')
                    .split('')
                    .filter((k) => Boolean(MARKET_NAMES[k]));

                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {p.image ? (
                            <img
                              src={p.image}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="h-11 w-11 rounded-[11px] object-contain bg-white p-0.5 border border-[var(--border)] shadow-[0_1px_2px_rgba(11,29,51,0.08)] shrink-0"
                            />
                          ) : (
                            <span
                              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] ${
                                ICON_BG_PALETTE[idx % ICON_BG_PALETTE.length]
                              }`}
                            >
                              <Icon name="products" size={18} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-[13.5px] text-[var(--ink)] leading-snug">
                              {p.name}
                            </div>
                            <div className="text-[11.5px] text-[var(--muted)] mt-0.5">
                              {p.cat || 'عام'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <span className="of-sku" dir="ltr">
                          {p.sku}
                        </span>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {marketList.map((m) => (
                            <MarketChip key={m} market={m} size="sm" />
                          ))}
                        </div>
                      </td>

                      <td className="num-display text-[var(--muted)] font-semibold whitespace-nowrap">
                        {fmtEGP(p.cost)}
                      </td>

                      <td className="num-display font-extrabold text-[var(--ink)] whitespace-nowrap">
                        {fmtEGP(p.price)}
                      </td>

                      <td className="whitespace-nowrap">
                        <span
                          className={`of-badge ${
                            marginPct >= 25
                              ? 'of-badge-ok'
                              : marginPct >= 10
                                ? 'of-badge-warn'
                                : 'of-badge-danger'
                          }`}
                        >
                          {fmtNum(marginPct)}٪
                        </span>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="num-display font-extrabold text-[var(--ink)]">
                            {fmtNum(p.stock)}
                          </span>
                          <span className={sm.badgeClass}>{sm.label}</span>
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="space-y-1">
                          <span className={appr.badgeClass}>{appr.label}</span>
                          {p.rejectReason && (
                            <div className="text-[10.5px] font-semibold text-[var(--danger)] max-w-[140px] truncate" title={p.rejectReason}>
                              السبب: {p.rejectReason}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="of-btn of-btn-secondary of-btn-xs"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => void quickRestock(p.id)}
                            className="of-btn of-btn-secondary of-btn-xs"
                          >
                            +١٠
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteProduct(p.id)}
                            className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] hover:border-transparent cursor-pointer transition-colors"
                            title="حذف المنتج"
                            aria-label="حذف المنتج"
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
