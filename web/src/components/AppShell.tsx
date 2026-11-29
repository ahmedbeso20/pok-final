'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  api,
  clearImpersonationToken,
  getImpersonationStoreName,
  getImpersonationToken,
  subscribeImpersonation
} from '@/lib/api';
import { useTheme } from '@/components/ThemeProvider';
import { Icon, OrderFlowLogo, type IconName } from '@/components/Icons';
import { fmtDate, fmtNum } from '@/lib/format';
import type { NotificationItem, UserProfile } from '@/lib/types';

export interface NavItem {
  href?: string;
  key?: string;
  label: string;
  icon: IconName | string;
  badge?: number | string;
  badgeTone?: 'neutral' | 'primary' | 'warn';
  active?: boolean;
  onClick?: () => void;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const MERCHANT_NAV_GROUPS: NavGroup[] = [
  {
    label: 'العمليات اليومية',
    items: [
      { href: '/dashboard', label: 'لوحة التحكم', icon: 'dashboard' },
      { href: '/dashboard/products', label: 'المنتجات والمخزون', icon: 'products' },
      { href: '/dashboard/orders', label: 'الطلبات والفواتير', icon: 'orders' },
      { href: '/dashboard/returns', label: 'المرتجعات', icon: 'returns' },
      { href: '/dashboard/customers', label: 'العملاء', icon: 'customers' }
    ]
  },
  {
    label: 'المالية والمدفوعات',
    items: [
      { href: '/dashboard/cod', label: 'تحصيلات الشحن COD', icon: 'cod' },
      { href: '/dashboard/billing', label: 'شباك الدفع والاشتراك', icon: 'billing', badge: 'ترقية', badgeTone: 'neutral' }
    ]
  },
  {
    label: 'الأدوات والإعدادات',
    items: [
      { href: '/dashboard/ai', label: 'استوديو الذكاء الاصطناعي', icon: 'ai' },
      { href: '/dashboard/services', label: 'خدمات الخبراء والنمو', icon: 'services' },
      { href: '/dashboard/integrations', label: 'التكاملات والربط', icon: 'integrations' },
      { href: '/dashboard/settings', label: 'الإعدادات والأمان', icon: 'settings' }
    ]
  }
];

export const MERCHANT_NAV: NavItem[] = MERCHANT_NAV_GROUPS.flatMap((g) => g.items);

interface PlanUsage {
  id?: string;
  name?: string;
  limit?: number | null;
  used?: number;
}

interface SidebarCounts {
  lowStock?: number;
  pendingOrders?: number;
  unreadNotifications?: number;
  products?: number;
}

interface AppShellProps {
  title: string;
  subtitle?: string;
  pageIcon?: IconName;
  headerActions?: React.ReactNode;
  user?: UserProfile | null;
  plan?: PlanUsage | null;
  counts?: SidebarCounts | null;
  nav?: NavItem[];
  navGroups?: NavGroup[];
  children: React.ReactNode;
}

const VALID_ICON_NAMES = new Set<string>([
  'dashboard', 'products', 'orders', 'returns', 'customers', 'cod', 'profit', 'billing',
  'calculator', 'ai', 'services', 'integrations', 'notifications', 'help', 'settings',
  'shield', 'checkCircle', 'clock', 'store', 'users', 'tag', 'scroll', 'activity', 'layers'
]);

function renderNavIcon(icon: IconName | string) {
  if (VALID_ICON_NAMES.has(String(icon))) {
    return <Icon name={icon as IconName} size={18} />;
  }
  return <Icon name="dashboard" size={18} />;
}

export function AppShell({
  title,
  subtitle,
  pageIcon = 'dashboard',
  headerActions,
  user,
  plan,
  counts,
  nav,
  navGroups,
  children
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggle } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [impersonating, setImpersonating] = useState(false);
  const [impersonatedStore, setImpersonatedStore] = useState('');

  useEffect(() => {
    const syncImp = () => {
      setImpersonating(Boolean(getImpersonationToken()));
      setImpersonatedStore(getImpersonationStoreName());
    };
    syncImp();
    return subscribeImpersonation(syncImp);
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get<{ notifications?: NotificationItem[]; unread?: number }>('/api/notifications');
      const items = res.notifications || [];
      setNotifs(items);
      setUnreadCount(
        typeof res.unread === 'number' ? res.unread : items.filter((n) => !n.readAt).length
      );
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (user) void loadNotifications();
  }, [user, loadNotifications]);

  async function markNotifRead(id: number) {
    try {
      await api.post(`/api/notifications/${id}/read`, {});
      await loadNotifications();
    } catch {
      // ignore
    }
  }

  async function markAllNotifsRead() {
    try {
      await api.post('/api/notifications/read-all', {});
      await loadNotifications();
    } catch {
      // ignore
    }
  }

  async function deleteNotif(id: number) {
    try {
      await api.del(`/api/notifications/${id}`);
      await loadNotifications();
    } catch {
      // ignore
    }
  }

  function exitImpersonation() {
    clearImpersonationToken();
    router.push('/owner');
  }

  async function handleLogout() {
    clearImpersonationToken();
    try {
      await api.post('/api/auth/logout');
    } catch {
      // ignore
    }
    router.push('/login');
  }

  const showImpersonationBanner = impersonating || Boolean(user?.readOnly) || Boolean(user?.impersonatedBy);

  const resolvedGroups: NavGroup[] = navGroups
    ? navGroups
    : nav
      ? [{ label: 'القائمة الرئيسية', items: nav }]
      : MERCHANT_NAV_GROUPS.map((group) => ({
          ...group,
          items: group.items.map((item) => {
            if (item.href === '/dashboard/products' && counts?.lowStock && counts.lowStock > 0) {
              return { ...item, badge: counts.lowStock, badgeTone: 'neutral' as const };
            }
            if (item.href === '/dashboard/orders' && counts?.pendingOrders && counts.pendingOrders > 0) {
              return { ...item, badge: counts.pendingOrders, badgeTone: 'neutral' as const };
            }
            return item;
          })
        }));

  const usedProducts = counts?.products ?? plan?.used ?? 0;
  const planLimit = plan?.limit ?? 50;
  const usagePct = planLimit ? Math.min(100, Math.max(8, Math.round((usedProducts / planLimit) * 100))) : 35;

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#06111F]/45 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* RTL Fixed/Sticky Right Executive Obsidian-Navy Sidebar (260px) */}
      <aside
        className={`fixed lg:sticky top-0 right-0 z-40 h-screen w-[260px] shrink-0 border-l border-[#38BDF8]/15 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
        style={{ background: 'linear-gradient(180deg, #07172C 0%, #091E38 56%, #0B2544 100%)' }}
      >
        <div className="h-[68px] px-5 border-b border-[#94C1E8]/15 flex items-center justify-between">
          <Link href="/" className="focus:outline-none">
            <OrderFlowLogo size="md" onDark />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#C7DAEC] hover:bg-white/10"
            aria-label="إغلاق القائمة"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="التنقل الرئيسي">
          {resolvedGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-extrabold tracking-wide text-[#7D99B8]">
                {group.label}
              </div>
              {group.items.map((item) => {
                const isActive =
                  item.active !== undefined
                    ? item.active
                    : Boolean(item.href && pathname === item.href);

                const itemClasses = `group relative flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5 text-[13.5px] font-bold transition-all cursor-pointer w-full text-right border ${
                  isActive
                    ? 'bg-[#38BDF8]/18 border-[#38BDF8]/28 text-white font-extrabold'
                    : 'border-transparent text-[#C7DAEC] hover:bg-white/[0.065] hover:text-white'
                }`;

                const inner = (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0 top-2 bottom-2 w-[3.5px] rounded-l-full shadow-[0_0_12px_rgba(56,189,248,0.75)]"
                        style={{ background: 'linear-gradient(180deg, #38BDF8 0%, #22D3EE 100%)' }}
                      />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`transition-colors ${
                          isActive
                            ? 'text-[#38BDF8]'
                            : 'text-[#7FA0C2] group-hover:text-[#7EE4F5]'
                        }`}
                      >
                        {renderNavIcon(item.icon)}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== null && item.badge !== '' && (
                      <span
                        className={`shrink-0 rounded-[7px] px-1.5 py-0.5 text-[11px] font-extrabold leading-none ${
                          isActive
                            ? 'bg-[#38BDF8] text-[#06182B]'
                            : item.badgeTone === 'warn'
                              ? 'bg-[#FBBF24]/20 text-[#FBBF24]'
                              : 'bg-[#94C1E8]/15 text-[#D7E6F5]'
                        }`}
                      >
                        {typeof item.badge === 'number' ? fmtNum(item.badge) : item.badge}
                      </span>
                    )}
                  </>
                );

                if (item.onClick) {
                  return (
                    <button
                      key={item.key || item.label}
                      type="button"
                      onClick={() => {
                        item.onClick?.();
                        setDrawerOpen(false);
                      }}
                      className={itemClasses}
                    >
                      {inner}
                    </button>
                  );
                }

                return (
                  <Link
                    key={item.href || item.label}
                    href={item.href || '#'}
                    onClick={() => setDrawerOpen(false)}
                    className={itemClasses}
                  >
                    {inner}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Store Plan Card (Dark Frosted Executive Card) */}
        <div className="p-3.5 border-t border-[#94C1E8]/15 space-y-2.5">
          {user && (
            <div className="rounded-[16px] border border-[#94C1E8]/20 bg-white/[0.055] p-3.5 space-y-2.5">
              <div>
                <div className="font-display font-extrabold text-[13.5px] text-white truncate">
                  {user.storeName || user.fullName}
                </div>
                <div className="text-[11.5px] text-[#9BB4CE] mt-0.5 truncate">
                  {user.role === 'owner'
                    ? 'مالك المنصة · صلاحية كاملة'
                    : user.role === 'moderator'
                      ? 'مشرف مراجعة · لوحة الرقابة'
                      : (() => {
                          const rawName = plan?.name || user.planName || 'البداية';
                          const planTitle = rawName.startsWith('باقة') ? rawName : `باقة ${rawName}`;
                          return `${planTitle} · ${fmtNum(usedProducts)} من ${planLimit ? fmtNum(planLimit) : '∞'} منتج`;
                        })()}
                </div>
              </div>

              {user.role === 'client' && (
                <>
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${usagePct}%`,
                        background: 'linear-gradient(90deg, #38BDF8 0%, #22D3EE 100%)'
                      }}
                    />
                  </div>
                  <Link
                    href="/dashboard/billing"
                    className="inline-flex items-center justify-center gap-2 w-full rounded-[10px] border border-[#94C1E8]/25 bg-white/10 px-3 py-2 text-[12px] font-bold text-white hover:bg-[#38BDF8]/20 hover:border-[#38BDF8]/45 transition-colors"
                  >
                    شباك الدفع والترقية
                  </Link>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-[11px] px-3 py-2 text-xs font-bold text-[#9BB4CE] hover:bg-[#FB7185]/15 hover:text-[#FB7185] transition-colors cursor-pointer"
          >
            <Icon name="logout" size={15} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {showImpersonationBanner && (
          <div className="bg-amber-500 text-[#1F1300] px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <span>
              وضع المعاينة الإدارية (للقراءة فقط) — المتجر: {impersonatedStore || user?.storeName || 'تاجر'} (لا يمكن تعديل أي بيانات)
            </span>
            <button
              type="button"
              onClick={exitImpersonation}
              className="rounded-lg bg-[#0B1D33] text-white px-3 py-1 text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              إنهاء المعاينة والعودة للوحة المالك
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
          <div className="max-w-[1160px] mx-auto px-4 lg:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
                aria-label="فتح القائمة"
              >
                <Icon name="menu" size={19} />
              </button>

              <span
                aria-hidden="true"
                className="hidden sm:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/12"
              >
                <Icon name={pageIcon} size={21} />
              </span>

              <div className="min-w-0">
                <h1 className="font-display text-[20px] sm:text-[23px] font-black tracking-[-0.01em] text-[var(--ink)] truncate leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-[12.5px] font-medium text-[var(--muted)] truncate mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 relative">
              {headerActions}

              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !notifOpen;
                      setNotifOpen(next);
                      if (next) void loadNotifications();
                    }}
                    className="relative inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--primary)] shadow-[var(--sh-xs)] transition-colors cursor-pointer"
                    aria-label="مركز الإشعارات"
                  >
                    <Icon name="notifications" size={18} />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -left-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-extrabold text-white shadow-sm">
                        {unreadCount > 99 ? '+99' : fmtNum(unreadCount)}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute left-0 mt-2 w-80 max-w-[90vw] rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--sh-lg)] z-50 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-alt)]/60">
                        <strong className="text-xs font-extrabold">
                          مركز الإشعارات ({fmtNum(unreadCount)} غير مقروء)
                        </strong>
                        <button
                          type="button"
                          onClick={() => void markAllNotifsRead()}
                          className="text-[11px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
                        >
                          تحديد الكل كمقروء
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
                        {notifs.length === 0 ? (
                          <p className="p-5 text-xs text-center text-[var(--muted)]">
                            لا توجد إشعارات جديدة حاليًا.
                          </p>
                        ) : (
                          notifs.slice(0, 20).map((n) => (
                            <div
                              key={n.id}
                              className={`p-3.5 space-y-1 text-xs ${n.readAt ? 'opacity-70' : 'bg-[var(--primary-soft)]/40'}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <strong className="leading-snug text-[var(--ink)]">{n.title}</strong>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {!n.readAt && (
                                    <button
                                      type="button"
                                      onClick={() => void markNotifRead(n.id)}
                                      className="text-[var(--primary)] hover:opacity-80 cursor-pointer"
                                      title="تحديد كمقروء"
                                    >
                                      <Icon name="check" size={14} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void deleteNotif(n.id)}
                                    className="text-[var(--danger)] hover:opacity-80 cursor-pointer"
                                    title="حذف"
                                  >
                                    <Icon name="x" size={14} />
                                  </button>
                                </div>
                              </div>
                              <p className="text-[var(--muted)] leading-relaxed">{n.body}</p>
                              <div className="text-[10.5px] text-[var(--muted)]">{fmtDate(n.createdAt)}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {user?.role === 'owner' && !showImpersonationBanner && pathname !== '/owner' && (
                <Link href="/owner" className="of-btn of-btn-primary of-btn-sm">
                  <Icon name="shield" size={15} />
                  <span>لوحة المالك</span>
                </Link>
              )}
              {user?.role === 'moderator' && pathname !== '/moderator' && (
                <Link href="/moderator" className="of-btn of-btn-primary of-btn-sm">
                  <Icon name="checkCircle" size={15} />
                  <span>لوحة المشرف</span>
                </Link>
              )}

              <button
                type="button"
                onClick={toggle}
                className="inline-flex h-10 items-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--primary)] shadow-[var(--sh-xs)] transition-colors cursor-pointer"
                aria-label="تبديل المظهر"
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                <span className="hidden sm:inline">{theme === 'dark' ? 'نهاري' : 'ليلي'}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:px-8 lg:py-6 max-w-[1160px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
