'use client';

import React from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/ThemeProvider';
import { Icon, MarketChip, OrderFlowLogo } from '@/components/Icons';

const LIGHT_SWATCHES = [
  { name: 'الخلفية', token: '--bg', hex: '#F6F8FC' },
  { name: 'السطح', token: '--surface', hex: '#FFFFFF' },
  { name: 'سطح ثانوي', token: '--surface-alt', hex: '#EDF2F8' },
  { name: 'حد', token: '--border', hex: '#E2E9F3' },
  { name: 'حد قوي', token: '--border-strong', hex: '#CBD7E6' },
  { name: 'النص', token: '--ink', hex: '#0B1D33' },
  { name: 'نص ثانوي', token: '--ink-secondary', hex: '#334E68' },
  { name: 'نص خافت', token: '--muted', hex: '#5E7590' },
  { name: 'أساسي', token: '--primary', hex: '#0B57A4' },
  { name: 'أساسي (تحويم)', token: '--primary-hover', hex: '#084482' },
  { name: 'أساسي ناعم', token: '--primary-soft', hex: '#E6F2FD' },
  { name: 'مميز', token: '--accent', hex: '#0EA5C6' },
  { name: 'مميز (تحويم)', token: '--accent-hover', hex: '#0B8CA9' },
  { name: 'نجاح', token: '--success', hex: '#047857' },
  { name: 'نجاح ناعم', token: '--success-soft', hex: '#E6F7F1' },
  { name: 'تحذير', token: '--warn', hex: '#B45309' },
  { name: 'تحذير ناعم', token: '--warn-soft', hex: '#FEF4E2' },
  { name: 'خطأ', token: '--danger', hex: '#BE123C' },
  { name: 'خطأ ناعم', token: '--danger-soft', hex: '#FDECEF' },
  { name: 'تدرج الزر', token: 'gradient', hex: '#0EA5C6 → #0B74B8', gradient: 'linear-gradient(135deg,#0EA5C6,#0B74B8)' },
  { name: 'تدرج العنوان', token: 'gradient', hex: '#0B57A4 → #0EA5C6', gradient: 'linear-gradient(120deg,#0B57A4,#0EA5C6)' }
];

const DARK_SWATCHES = [
  { name: 'bg', hex: '#06111F', lightText: true },
  { name: 'surface', hex: '#0D1E34', lightText: true },
  { name: 'sub', hex: '#132844', lightText: true },
  { name: 'border', hex: '#1B3352', lightText: true },
  { name: 'text', hex: '#F0F6FC', lightText: false },
  { name: 'muted', hex: '#8BA3BF', lightText: false },
  { name: 'primary', hex: '#38BDF8', lightText: false },
  { name: 'accent', hex: '#22D3EE', lightText: false },
  { name: 'ok', hex: '#34D399', lightText: false },
  { name: 'warn', hex: '#FBBF24', lightText: false },
  { name: 'danger', hex: '#FB7185', lightText: false }
];

export default function DesignSystemPage() {
  const { theme, toggle } = useTheme();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] py-8 px-6 lg:px-10">
      <div className="max-w-[1320px] mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[var(--border)]">
          <div className="space-y-1">
            <div className="flex items-center gap-3.5">
              <OrderFlowLogo size="md" />
              <span className="h-5 w-px bg-[var(--border-strong)]" aria-hidden="true" />
              <h1 className="font-display text-[28px] font-black text-[var(--ink)] leading-none">
                نظام التصميم
              </h1>
            </div>
            <p className="text-xs font-semibold text-[var(--muted)]">
              Editorial FinTech · قاعدة 60/30/10: خلفية Alabaster ٦٠٪ · أسطح بيضاء وخطوط فاصلة ٣٠٪ · أزرق ملكي وفيروزي ١٠٪
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono-num text-[var(--muted)] hidden md:inline" dir="ltr">
              OrderFlow (OmniArab) · tokens: globals.css &amp; app.css
            </span>
            <button type="button" onClick={toggle} className="of-btn of-btn-secondary of-btn-sm">
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
              <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
            </button>
            <Link href="/dashboard" className="of-btn of-btn-accent of-btn-sm">
              لوحة التحكم
            </Link>
          </div>
        </header>

        {/* Light Palette */}
        <section className="space-y-3">
          <h2 className="font-display font-extrabold text-[17px] text-[var(--ink)]">الألوان · الوضع النهاري</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {LIGHT_SWATCHES.map((s) => (
              <div key={s.name} className="space-y-1.5">
                <div
                  className="h-12 w-full rounded-[12px] border border-[var(--border)] shadow-[var(--sh-xs)]"
                  style={{ background: s.gradient || s.hex }}
                />
                <div className="flex items-baseline justify-between gap-1 text-[11px]">
                  <span className="font-extrabold text-[var(--ink)] truncate">{s.name}</span>
                  <span className="font-mono-num text-[10px] text-[var(--muted)] shrink-0" dir="ltr">
                    {s.hex}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Dark Palette */}
        <section className="space-y-3">
          <h2 className="font-display font-extrabold text-[17px] text-[var(--ink)]">الوضع الليلي (Dark Mode)</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-2.5">
            {DARK_SWATCHES.map((s) => (
              <div
                key={s.name}
                className="h-12 rounded-[11px] border border-[var(--border)] flex flex-col items-center justify-center px-2 text-center shadow-[var(--sh-xs)]"
                style={{
                  backgroundColor: s.hex,
                  color: s.lightText ? '#F0F6FC' : '#06111F'
                }}
              >
                <span className="text-[11px] font-extrabold leading-tight">{s.name}</span>
                <span className="font-mono-num text-[9.5px] opacity-85" dir="ltr">{s.hex}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Type Scale & Radii/Shadows */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 of-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[17px]">سلّم الخطوط</h2>
              <span className="text-xs text-[var(--muted)]">Alexandria للعناوين والأرقام · Cairo للنصوص</span>
            </div>
            <div className="space-y-3">
              {[
                { label: 'H1 · عنوان الصفحة', cls: 'font-display text-[32px] font-black leading-[1.25]', spec: '41/1.28 · 900' },
                { label: 'H2 · عنوان القسم', cls: 'font-display text-[26px] font-extrabold leading-[1.3]', spec: '34/1.32 · 800' },
                { label: 'H3 · عنوان البطاقة', cls: 'font-display text-[17.5px] font-extrabold', spec: '17.5/1.38 · 800' },
                { label: 'Body · نص أساسي واضح للقراءة العربية', cls: 'text-[15.5px]', spec: '15.5/1.7 · 400' },
                { label: 'Button · زر إجراء', cls: 'text-[14px] font-bold', spec: '14 · 700' },
                { label: 'Caption · عنوان جدول وشارة', cls: 'text-[12.25px] font-bold text-[var(--muted)]', spec: '12.25 / 12 · 700' }
              ].map((t) => (
                <div key={t.spec} className="flex items-baseline justify-between gap-4 border-b border-[var(--border)]/60 pb-2 last:border-0 last:pb-0">
                  <span className={t.cls}>{t.label}</span>
                  <span className="font-mono-num text-[11px] text-[var(--muted)] shrink-0" dir="ltr">{t.spec}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-6 of-card p-6 space-y-5">
            <h2 className="font-display font-extrabold text-[17px]">الزوايا والظلال والمسافات</h2>
            <div className="grid grid-cols-4 gap-3">
              {[
                { lbl: 'xs · ٨', r: '8px' },
                { lbl: 'sm · ١٢', r: '12px' },
                { lbl: 'md · ١٨', r: '18px' },
                { lbl: 'lg · ٢٤', r: '24px' }
              ].map((rad) => (
                <div key={rad.lbl} className="text-center space-y-1.5">
                  <div
                    className="h-14 w-full bg-[var(--surface-alt)] border border-[var(--border-strong)]"
                    style={{ borderRadius: rad.r }}
                  />
                  <span className="text-xs font-bold text-[var(--muted)]">{rad.lbl}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-3 pt-1">
              {[
                { lbl: '--sh-xs', sh: 'var(--sh-xs)' },
                { lbl: '--sh-sm', sh: 'var(--sh-sm)' },
                { lbl: '--sh-md', sh: 'var(--sh-md)' },
                { lbl: '--sh-lg', sh: 'var(--sh-lg)' }
              ].map((sh) => (
                <div key={sh.lbl} className="text-center space-y-1.5">
                  <div
                    className="h-14 w-full rounded-[14px] bg-[var(--surface)] border border-[var(--border)]"
                    style={{ boxShadow: sh.sh }}
                  />
                  <span className="font-mono-num text-[11px] text-[var(--muted)]" dir="ltr">{sh.lbl}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--muted)]">
              مسافات معيارية: ٤ · ٨ · ١٢ · ١٦ · ٢٠ · ٢٤ · ٢٨ (حشوة البطاقة ٢٤ · الفجوة بين البطاقات ١٦–٢٢ · عرض القائمة الجانبية ٢٦٠).
            </p>
          </section>
        </div>

        {/* Core Components Showcase */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 of-card p-6 space-y-4">
            <h2 className="font-display font-extrabold text-[17px]">المكوّنات الأساسية</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="of-btn of-btn-primary of-btn-sm">زر أساسي</button>
              <button type="button" className="of-btn of-btn-accent of-btn-sm">زر مميز</button>
              <button type="button" className="of-btn of-btn-secondary of-btn-sm">زر ثانوي</button>
              <button type="button" className="of-btn of-btn-success of-btn-sm">زر اعتماد</button>
              <button type="button" className="of-btn of-btn-danger-soft of-btn-sm">زر خطر</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="of-badge of-badge-warn">قيد التجهيز</span>
              <span className="of-badge of-badge-primary">تم الشحن</span>
              <span className="of-badge of-badge-ok">تم التسليم</span>
              <span className="of-badge of-badge-danger">مرتجع</span>
              <span className="of-badge of-badge-danger">ملغى</span>
              <span className="of-badge of-badge-neutral">عادي</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="of-badge of-badge-ok">معتمد</span>
              <span className="of-badge of-badge-warn">قيد المراجعة</span>
              <span className="of-badge of-badge-danger">مرفوض</span>
              <span className="mx-1 h-4 w-px bg-[var(--border)]" />
              <MarketChip market="a" />
              <MarketChip market="n" />
              <MarketChip market="j" />
              <MarketChip market="t" />
              <MarketChip market="k" />
            </div>
          </div>

          <div className="lg:col-span-4 of-card p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="of-pill of-pill-active">كل الأسواق</button>
              <button type="button" className="of-pill">أمازون مصر</button>
              <button type="button" className="of-pill">نون مصر</button>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]">
                <Icon name="search" size={16} />
              </span>
              <input className="of-input pr-10" readOnly placeholder="ابحث باسم المنتج أو SKU..." />
            </div>
            <div className="rounded-[12px] overflow-hidden border border-[var(--border)]">
              <table className="of-table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>السعر</th>
                  </tr>
                </thead>
              </table>
            </div>
          </div>

          <div className="lg:col-span-3 of-kpi flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--muted)]">إجمالي المبيعات</span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[11px] bg-[var(--primary-soft)] text-[var(--primary)]">
                <Icon name="trendUp" size={17} />
              </span>
            </div>
            <div className="num-display text-[30px] font-black text-[var(--ink)]">٤٨٢٬٣٥٠ ج.م</div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--success)]">+١٢٪ عن الفترة السابقة</div>
              <div className="h-2 w-full rounded-full bg-[var(--surface-alt)] overflow-hidden">
                <div className="h-full w-3/4 rounded-full" style={{ background: 'var(--grad-accent)' }} />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
