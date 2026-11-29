'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { TurnstileWidget } from '@/components/TurnstileWidget';
import { AuthSplitLayout } from '@/components/AuthSplitLayout';
import { Icon } from '@/components/Icons';

interface LoginResponse {
  ok?: boolean;
  requires2fa?: boolean;
  challengeToken?: string;
  setup2faRequired?: boolean;
  me?: { role?: string; setup2faRequired?: boolean };
}

interface AuthConfig {
  turnstileEnabled?: boolean;
  turnstileSiteKey?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [challengeToken, setChallengeToken] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [requiresCaptcha, setRequiresCaptcha] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');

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

  function routeAfterAuth(res: LoginResponse) {
    if (res.setup2faRequired || res.me?.setup2faRequired) {
      router.push('/setup-2fa');
      return;
    }
    const role = res.me?.role;
    router.push(role === 'owner' ? '/owner' : role === 'moderator' ? '/moderator' : '/dashboard');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (requiresCaptcha && turnstileSiteKey && !turnstileToken) {
      setError('يرجى إكمال التحقق الأمني للمتابعة');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (challengeToken) {
        const res = await api.post<LoginResponse>('/api/auth/login/2fa', {
          challengeToken,
          code: totpCode.trim()
        });
        routeAfterAuth(res);
        return;
      }

      const res = await api.post<LoginResponse>('/api/auth/login', {
        id: id.trim(),
        password,
        ...(turnstileToken ? { turnstileToken } : {})
      });

      if (res.requires2fa && res.challengeToken) {
        setChallengeToken(res.challengeToken);
        return;
      }
      routeAfterAuth(res);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.data?.requiresCaptcha) {
          setRequiresCaptcha(true);
          setTurnstileToken('');
        }
        setError(err.message);
      } else {
        setError('تعذر تسجيل الدخول');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDemo() {
    if (turnstileSiteKey && !turnstileToken) {
      setRequiresCaptcha(true);
      setError('يرجى إكمال التحقق الأمني قبل تشغيل الحساب التجريبي');
      return;
    }
    setDemoLoading(true);
    setError('');
    try {
      const res = await api.post<LoginResponse>('/api/auth/demo', {
        ...(turnstileToken ? { turnstileToken } : {})
      });
      routeAfterAuth(res);
    } catch (err) {
      if (err instanceof ApiError && err.data?.requiresCaptcha) {
        setRequiresCaptcha(true);
      }
      setError(err instanceof ApiError ? err.message : 'تعذر تشغيل الحساب التجريبي');
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <AuthSplitLayout mode="login">
      <div className="w-full max-w-[440px] space-y-5">
        <div className="space-y-1.5 text-right">
          <h1 className="font-display text-[28px] sm:text-[32px] font-black tracking-[-0.015em] text-[var(--ink)] leading-tight">
            {challengeToken ? 'المصادقة الثنائية (2FA)' : 'تسجيل الدخول'}
          </h1>
          <p className="text-[13.5px] text-[var(--muted)]">
            {challengeToken
              ? 'أدخل الرمز المكون من ٦ أرقام من تطبيق المصادقة أو كود استرداد'
              : 'أدخل بياناتك للوصول إلى لوحة تحكم متاجرك'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!challengeToken ? (
            <>
              <div className="space-y-1.5">
                <label htmlFor="login-id" className="text-xs font-extrabold block text-[var(--ink)]">
                  البريد الإلكتروني أو رقم الموبايل
                </label>
                <div className="relative">
                  <input
                    id="login-id"
                    className="of-input pr-10 pl-3.5 text-right font-mono-num text-sm"
                    dir="ltr"
                    value={id}
                    onChange={(e) => setId(e.target.value)}
                    placeholder="owner@yourstore.com أو 010xxxxxxxx"
                    required
                  />
                  <span className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-3.5 text-[var(--muted)]">
                    <Icon name="mail" size={16} />
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="login-pass" className="text-xs font-extrabold block text-[var(--ink)]">
                    كلمة المرور
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-extrabold text-[var(--primary)] hover:underline"
                  >
                    نسيت كلمة المرور؟
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={showPass ? 'text' : 'password'}
                    className="of-input pl-11 pr-10 text-right font-mono-num text-sm"
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <span className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-3.5 text-[var(--muted)]">
                    <Icon name="lock" size={16} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute top-1/2 -translate-y-1/2 left-1.5 w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:text-[var(--primary)] cursor-pointer"
                  >
                    <Icon name={showPass ? 'eyeOff' : 'eye'} size={16} />
                  </button>
                </div>
              </div>

              {requiresCaptcha && turnstileSiteKey && (
                <TurnstileWidget siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
              )}
            </>
          ) : (
            <div className="space-y-2">
              <label htmlFor="login-2fa" className="text-xs font-extrabold block">
                رمز التحقق (٦ أرقام أو كود استرداد)
              </label>
              <input
                id="login-2fa"
                className="of-input text-center tracking-widest font-mono-num text-lg"
                dir="ltr"
                maxLength={12}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456  /  XXXX-XXXX"
                required
              />
              <button
                type="button"
                onClick={() => {
                  setChallengeToken('');
                  setTotpCode('');
                  setError('');
                }}
                className="text-xs font-bold text-[var(--muted)] hover:text-[var(--primary)] cursor-pointer"
              >
                العودة لتغيير الحساب
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--danger)]" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="of-btn of-btn-accent w-full min-h-[48px] text-[14.5px]"
          >
            {loading ? 'جارٍ التحقق...' : challengeToken ? 'تأكيد رمز 2FA والدخول' : 'تسجيل الدخول'}
          </button>
        </form>

        {!challengeToken && (
          <>
            <div className="relative flex items-center justify-center">
              <div className="h-px w-full bg-[var(--border)]" />
              <span className="absolute bg-[var(--surface)] px-3 text-xs font-bold text-[var(--muted)]">
                أو
              </span>
            </div>

            <button
              type="button"
              disabled={demoLoading}
              onClick={() => void handleDemo()}
              className="of-btn of-btn-secondary w-full min-h-[46px] text-[13.5px]"
            >
              {demoLoading ? 'جارٍ فتح لوحة التحكم التجريبية...' : 'جرّب لوحة تحكم تجريبية بدون تسجيل'}
            </button>

            <p className="text-center text-xs text-[var(--muted)] pt-1">
              ليس لديك حساب؟{' '}
              <Link href="/register" className="font-extrabold text-[var(--primary)] hover:underline">
                أنشئ حسابًا جديدًا
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthSplitLayout>
  );
}
