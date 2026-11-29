'use client';

import React from 'react';
import Link from 'next/link';
import { useTheme } from '@/components/ThemeProvider';
import { Icon, OrderFlowLogo } from '@/components/Icons';

interface AuthSplitLayoutProps {
  mode: 'login' | 'register';
  children: React.ReactNode;
}

const MARKETPLACES = ['Amazon', 'Noon', 'Jumia', 'Trendyol', 'Kenzz'];

export function AuthSplitLayout({ mode, children }: AuthSplitLayoutProps) {
  const { theme, toggle } = useTheme();
  const isRegister = mode === 'register';

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 sm:px-6 of-auth-canvas text-[var(--ink)] relative overflow-hidden">
      <main className="w-full max-w-[1000px] relative z-10">
        <section
          aria-label={isRegister ? 'صفحة إنشاء حساب' : 'صفحة تسجيل الدخول'}
          className={`w-full min-h-[600px] grid grid-cols-1 ${
            isRegister ? 'lg:grid-cols-[1fr_1.58fr]' : 'lg:grid-cols-[1.52fr_1fr]'
          } rounded-[26px] overflow-hidden bg-[var(--surface)] border border-[var(--border)] shadow-[var(--sh-lg)]`}
        >
          {/* Form Panel */}
          <div
            className={`p-7 sm:p-10 lg:p-12 flex flex-col justify-between bg-[var(--surface)] ${
              isRegister ? 'lg:order-2' : 'lg:order-1'
            }`}
          >
            <div className="flex flex-col flex-1 justify-center">
              <div className="flex justify-start mb-6">
                <Link href="/" className="focus:outline-none">
                  <OrderFlowLogo size="md" />
                </Link>
              </div>
              {children}
            </div>

            <div className="mt-8 pt-4 border-t border-[var(--border)] flex items-center justify-between text-xs font-bold text-[var(--muted)]">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 hover:text-[var(--primary)] transition-colors"
              >
                <Icon name="arrowRight" size={14} />
                <span>العودة للرئيسية</span>
              </Link>
              <button
                type="button"
                onClick={toggle}
                aria-label="تبديل المظهر"
                className="inline-flex items-center gap-1.5 hover:text-[var(--primary)] transition-colors cursor-pointer"
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
                <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
              </button>
            </div>
          </div>

          {/* Dark Navy Editorial Showcase Panel */}
          <aside
            className={`relative overflow-hidden p-8 sm:p-10 flex flex-col items-center justify-between text-center text-white ${
              isRegister ? 'lg:order-1' : 'lg:order-2'
            }`}
            style={{
              background:
                'radial-gradient(320px 320px at 32% 18%, rgba(14, 165, 198, 0.32), transparent 68%), linear-gradient(160deg, #041529 0%, #07203C 55%, #0A2E57 100%)'
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -left-20 h-56 w-56 rounded-full border border-[#22D3EE]/15 bg-[#0EA5C6]/10"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-24 h-60 w-60 rounded-full border border-white/[0.07] bg-white/[0.03]"
            />

            <div className="relative z-10 w-full flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-[11px] font-bold text-[#7EE4F5]">
                <Icon name="shield" size={13} />
                <span>حماية مشفّرة AES-256 · 2FA</span>
              </span>
            </div>

            <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-3.5 max-w-[270px] py-8">
              <span className="text-xs font-extrabold tracking-wide text-[#38BDF8]">
                منصة التجارة متعددة القنوات
              </span>
              <h2 className="font-display text-[28px] font-black text-white leading-tight">
                {isRegister ? 'لديك حساب بالفعل؟' : 'ليس لديك حساب؟'}
              </h2>
              <p className="text-[13.5px] text-[#C2D4E8] leading-relaxed">
                {isRegister
                  ? 'سجّل دخولك لمتابعة مخزونك الموحّد وطلباتك وتحصيلات COD لحظة بلحظة.'
                  : 'ابدأ إدارة متاجرك على أمازون مصر ونون وجوميا وترينديول من شاشة واحدة.'}
              </p>

              <Link
                href={isRegister ? '/login' : '/register'}
                className="mt-3 inline-flex items-center justify-center gap-2 min-w-[164px] min-h-[46px] rounded-[13px] border border-white/30 bg-white/[0.07] hover:bg-white hover:text-[#07203C] px-6 py-2.5 text-sm font-extrabold text-white backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)]"
              >
                <span>{isRegister ? 'تسجيل الدخول' : 'إنشاء حساب'}</span>
              </Link>
            </div>

            <div className="relative z-10 w-full pt-4 border-t border-white/12 space-y-1.5">
              <div
                className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-white/80"
                dir="ltr"
              >
                {MARKETPLACES.map((mk, idx) => (
                  <React.Fragment key={mk}>
                    <span>{mk}</span>
                    {idx < MARKETPLACES.length - 1 && (
                      <span aria-hidden="true" className="text-white/30">·</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
              <p className="text-[11px] text-[#8BA3BF]">إدارة متكاملة بالجنيه المصري · دعم ٢٤/٧</p>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
