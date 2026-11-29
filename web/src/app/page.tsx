'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useTheme } from '@/components/ThemeProvider';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { Icon, MarketChip, OrderFlowLogo, type IconName } from '@/components/Icons';

const FEATURES: Array<{ icon: IconName; title: string; desc: string; tone: string }> = [
  {
    icon: 'products',
    title: 'مخزون موحّد لحظي',
    desc: 'مزامنة تلقائية للكميات والأسعار عبر أمازون مصر ونون وجوميا وترينديول وكنز بدون بيع على المكشوف.',
    tone: 'bg-[var(--primary-soft)] text-[var(--primary)]'
  },
  {
    icon: 'cod',
    title: 'تحصيلات COD والأرباح الحقيقية',
    desc: 'حاسبة أرباح مصرية دقيقة بعمولات المنصات وضريبة ١٤٪ والشحن والمرتجعات مع دفتر تسوية بوسطة وأرامكس ومايلرز.',
    tone: 'bg-[var(--success-soft)] text-[var(--success)]'
  },
  {
    icon: 'sparkles',
    title: 'استوديو ذكاء اصطناعي للتجار',
    desc: 'توليد وصف A+ وSEO، رادار تسعير للمنافسين، مستشار نمو، ورسائل واتساب ذكية لتقليل مرتجعات RTO.',
    tone: 'bg-[var(--warn-soft)] text-[var(--warn)]'
  },
  {
    icon: 'shield',
    title: 'حماية بنكية وصلاحيات دقيقة',
    desc: 'تشفير AES-256-GCM للمفاتيح، جلسات HttpOnly آمنة، مصادقة ثنائية 2FA، وسجل تدقيق كامل.',
    tone: 'bg-[var(--primary-soft)] text-[var(--primary)]'
  }
];

interface AuthConfig {
  turnstileEnabled?: boolean;
  turnstileSiteKey?: string;
}

export default function LandingPage() {
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [demoCaptchaToken, setDemoCaptchaToken] = useState('');

  const [consultOpen, setConsultOpen] = useState(false);
  const [consultForm, setConsultForm] = useState({
    name: '',
    phone: '',
    storeName: '',
    monthlyOrders: '١٠٠ - ٥٠٠ طلب',
    platforms: 'أمازون مصر · نون · جوميا',
    notes: ''
  });
  const [consultToken, setConsultToken] = useState('');
  const [consultSubmitting, setConsultSubmitting] = useState(false);
  const [consultError, setConsultError] = useState('');
  const [consultRef, setConsultRef] = useState('');

  useEffect(() => {
    api
      .get<AuthConfig>('/api/auth/config')
      .then((cfg) => {
        if (cfg.turnstileEnabled && cfg.turnstileSiteKey) {
          setTurnstileSiteKey(cfg.turnstileSiteKey);
        }
      })
      .catch(() => {});
  }, []);

  async function startDemo() {
    if (turnstileSiteKey && !demoCaptchaToken) {
      setError('يرجى إكمال التحقق الأمني قبل تشغيل الحساب التجريبي');
      return;
    }
    setLoadingDemo(true);
    setError('');
    try {
      await api.post('/api/auth/demo', demoCaptchaToken ? { turnstileToken: demoCaptchaToken } : {});
      router.push('/dashboard');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'تعذر تشغيل الحساب التجريبي');
    } finally {
      setLoadingDemo(false);
    }
  }

  async function submitConsultation(e: React.FormEvent) {
    e.preventDefault();
    if (turnstileSiteKey && !consultToken) {
      setConsultError('يرجى إكمال التحقق الأمني أولًا');
      return;
    }
    setConsultSubmitting(true);
    setConsultError('');
    try {
      const res = await api.post<{ ok?: boolean; request?: { ref_code?: string } }>('/api/consultations', {
        ...consultForm,
        ...(consultToken ? { turnstileToken: consultToken } : {})
      });
      setConsultRef(res.request?.ref_code || 'OF-CON');
      setConsultForm({
        name: '',
        phone: '',
        storeName: '',
        monthlyOrders: '١٠٠ - ٥٠٠ طلب',
        platforms: 'أمازون مصر · نون · جوميا',
        notes: ''
      });
    } catch (err) {
      setConsultError(err instanceof ApiError ? err.message : 'تعذر حجز الاستشارة حاليًا');
    } finally {
      setConsultSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      {/* Glass Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="max-w-[1160px] mx-auto px-4 lg:px-8 h-[68px] flex items-center justify-between gap-4">
          <Link href="/" className="focus:outline-none">
            <OrderFlowLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[13.5px] font-bold text-[var(--ink-secondary)]">
            <a href="#features" className="hover:text-[var(--primary)] transition-colors">المزايا</a>
            <Link href="/design-system" className="hover:text-[var(--primary)] transition-colors">نظام التصميم</Link>
            <Link href="/about" className="hover:text-[var(--primary)] transition-colors">عن المنصة</Link>
            <Link href="/contact" className="hover:text-[var(--primary)] transition-colors">تواصل معنا</Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggle}
              className="inline-flex h-10 items-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--primary)] cursor-pointer"
              aria-label="تبديل المظهر"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
              <span className="hidden sm:inline">{theme === 'dark' ? 'نهاري' : 'ليلي'}</span>
            </button>
            <Link href="/login" className="of-btn of-btn-secondary of-btn-sm">
              تسجيل الدخول
            </Link>
            <Link href="/register" className="of-btn of-btn-accent of-btn-sm">
              ابدأ مجانًا
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial FinTech Hero */}
      <section className="of-hero-canvas border-b border-[var(--border)]">
        <div className="max-w-[1160px] mx-auto px-4 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-extrabold tracking-wide text-[var(--primary)]">
              منصة التجارة متعددة القنوات في مصر · بالجنيه المصري
            </p>

            <h1 className="font-display text-[36px] sm:text-[44px] lg:text-[48px] font-black leading-[1.22] tracking-[-0.02em] text-[var(--ink)]">
              أدِر كل متاجرك من شاشة واحدة{' '}
              <span className="of-heading-gradient">وزوّد صافي أرباحك</span>
            </h1>

            <p className="text-[16px] text-[var(--ink-secondary)] leading-[1.75] max-w-[54ch]">
              مخزون موحّد لحظي، إصدار بوالص شحن AWB، مطابقة تحصيلات الدفع عند الاستلام (COD)، فواتير ضريبية بـ QR، واستوديو ذكاء اصطناعي — بتجربة مالية فائقة السرعة.
            </p>

            {turnstileSiteKey && (
              <div className="max-w-sm">
                <TurnstileWidget siteKey={turnstileSiteKey} onToken={setDemoCaptchaToken} />
              </div>
            )}
            {error && (
              <div className="rounded-[12px] bg-[var(--danger-soft)] px-4 py-2.5 text-xs font-bold text-[var(--danger)]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={startDemo}
                disabled={loadingDemo}
                className="of-btn of-btn-accent min-h-[48px] px-6 text-[14.5px]"
              >
                <Icon name="dashboard" size={17} />
                <span>{loadingDemo ? 'جارٍ تجهيز المتجر التجريبي...' : 'جرّب لوحة التحكم فورًا'}</span>
              </button>
              <Link href="/register" className="of-btn of-btn-secondary min-h-[48px] px-6 text-[14.5px]">
                إنشاء حساب تاجر جديد
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConsultOpen(true);
                  setConsultRef('');
                  setConsultError('');
                }}
                className="of-btn of-btn-secondary min-h-[48px] px-5 text-[13.5px]"
              >
                احجز استشارة مجانية
              </button>
            </div>

            {/* Connected Marketplaces Strip */}
            <div className="pt-5 border-t border-[var(--border)] flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold text-[var(--muted)]">ربط مباشر مع:</span>
              <div className="flex flex-wrap items-center gap-3">
                {(['a', 'n', 'j', 't', 'k'] as const).map((mk) => (
                  <MarketChip key={mk} market={mk} size="sm" showName />
                ))}
              </div>
            </div>
          </div>

          {/* Live Editorial Telemetry Preview Card */}
          <div className="lg:col-span-5">
            <div className="of-card p-6 space-y-5 shadow-[var(--sh-lg)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <div>
                  <div className="text-xs font-bold text-[var(--muted)]">ملخص الأداء الشهري الموحّد</div>
                  <div className="num-display text-[28px] font-black text-[var(--ink)] mt-0.5">
                    ٤٨٢٬٣٥٠ ج.م
                  </div>
                </div>
                <span className="of-badge of-badge-ok">+١٢٪ نمو</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[14px] bg-[var(--bg)] border border-[var(--border)] p-3.5">
                  <div className="text-[11.5px] font-bold text-[var(--muted)]">صافي الربح الحقيقي</div>
                  <div className="num-display text-[19px] font-black text-[var(--success)] mt-1">
                    ١٢٧٬٦٤٠ ج.م
                  </div>
                  <div className="text-[11px] text-[var(--muted)] mt-0.5">هامش ٢٦٪ بعد ١٤٪ ق.م</div>
                </div>
                <div className="rounded-[14px] bg-[var(--bg)] border border-[var(--border)] p-3.5">
                  <div className="text-[11.5px] font-bold text-[var(--muted)]">تحصيلات COD جاهزة</div>
                  <div className="num-display text-[19px] font-black text-[var(--primary)] mt-1">
                    ٨٧٬٩٤٠ ج.م
                  </div>
                  <div className="text-[11px] text-[var(--muted)] mt-0.5">بوسطة · أرامكس · مايلرز</div>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  { mk: 'a', label: 'أمازون مصر', val: '٢٥٠٬٨٢٢ ج.م', pct: 82, color: '#232F3E' },
                  { mk: 'n', label: 'نون مصر', val: '١٤٩٬٥٢٨ ج.م', pct: 54, color: '#F5C400' },
                  { mk: 'j', label: 'جوميا مصر', val: '٨٢٬٠٠٠ ج.م', pct: 32, color: '#F68B1E' }
                ].map((row) => (
                  <div key={row.mk} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-bold text-[var(--ink)]">
                        <MarketChip market={row.mk} size="sm" />
                        <span>{row.label}</span>
                      </span>
                      <span className="num-display font-bold text-[var(--ink-secondary)]">{row.val}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface-alt)] overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${row.pct}%`, backgroundColor: row.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <main id="features" className="flex-1 max-w-[1160px] mx-auto px-4 lg:px-8 py-14 w-full">
        <div className="max-w-xl mb-8 space-y-2">
          <h2 className="font-display text-[28px] font-extrabold text-[var(--ink)]">
            كل أدوات التشغيل المالي واللوجستي في مكان واحد
          </h2>
          <p className="text-sm text-[var(--muted)]">
            صُممت المنصة خصيصًا لطبيعة التجارة الإلكترونية في مصر بعمولات الأسواق وتحصيلات الشحن والمرتجعات.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f) => (
            <article key={f.title} className="of-card of-card-hover p-6 space-y-3.5">
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-[13px] ${f.tone}`}>
                <Icon name={f.icon} size={21} />
              </span>
              <h3 className="font-display font-extrabold text-[16.5px] text-[var(--ink)]">{f.title}</h3>
              <p className="text-[13.5px] text-[var(--muted)] leading-relaxed">{f.desc}</p>
            </article>
          ))}
        </div>
      </main>

      {/* Consultation Modal */}
      {consultOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06111F]/55 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true">
          <div className="of-card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <h3 className="font-display font-extrabold text-base">احجز استشارة ربط وتوسّع مجانية</h3>
              <button type="button" onClick={() => setConsultOpen(false)} className="of-btn of-btn-secondary of-btn-xs">
                <Icon name="x" size={14} />
              </button>
            </div>
            {consultRef ? (
              <div className="rounded-[14px] bg-[var(--success-soft)] p-5 text-center space-y-2">
                <p className="font-display font-extrabold text-[var(--success)]">تم تسجيل طلب الاستشارة بنجاح ✓</p>
                <p className="text-xs text-[var(--ink-secondary)]">
                  الرقم المرجعي: <strong className="font-mono-num" dir="ltr">{consultRef}</strong>
                </p>
              </div>
            ) : (
              <form onSubmit={submitConsultation} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    className="of-input"
                    placeholder="الاسم الكامل"
                    value={consultForm.name}
                    onChange={(e) => setConsultForm((s) => ({ ...s, name: e.target.value }))}
                    required
                  />
                  <input
                    className="of-input font-mono-num"
                    dir="ltr"
                    placeholder="010xxxxxxxx"
                    value={consultForm.phone}
                    onChange={(e) => setConsultForm((s) => ({ ...s, phone: e.target.value }))}
                    required
                  />
                </div>
                <input
                  className="of-input"
                  placeholder="اسم المتجر"
                  value={consultForm.storeName}
                  onChange={(e) => setConsultForm((s) => ({ ...s, storeName: e.target.value }))}
                  required
                />
                <textarea
                  rows={3}
                  className="of-input"
                  placeholder="أخبرنا عن متاجرك وأهداف الربط..."
                  value={consultForm.notes}
                  onChange={(e) => setConsultForm((s) => ({ ...s, notes: e.target.value }))}
                />
                {turnstileSiteKey && <TurnstileWidget siteKey={turnstileSiteKey} onToken={setConsultToken} />}
                {consultError && <p className="text-xs font-bold text-[var(--danger)]">{consultError}</p>}
                <button type="submit" disabled={consultSubmitting} className="of-btn of-btn-accent w-full">
                  {consultSubmitting ? 'جارٍ الإرسال...' : 'تأكيد حجز الاستشارة'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-6">
        <div className="max-w-[1160px] mx-auto px-4 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--muted)]">
          <div className="flex items-center gap-3">
            <OrderFlowLogo size="sm" />
            <span>© {new Date().getFullYear()} OrderFlow · جميع الحقوق محفوظة</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-bold">
            <Link href="/about" className="hover:text-[var(--primary)]">عن المنصة</Link>
            <Link href="/terms" className="hover:text-[var(--primary)]">الشروط والأحكام</Link>
            <Link href="/privacy" className="hover:text-[var(--primary)]">الخصوصية</Link>
            <Link href="/refund" className="hover:text-[var(--primary)]">الاسترداد</Link>
            <Link href="/contact" className="hover:text-[var(--primary)]">تواصل معنا</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
