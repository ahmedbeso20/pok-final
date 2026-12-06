'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell, type NavGroup } from '@/components/AppShell';
import { Icon, MarketChip } from '@/components/Icons';
import { api, ApiError, setImpersonationToken } from '@/lib/api';
import { useBootstrap } from '@/lib/useBootstrap';
import { approvalMeta, fmtDate, fmtEGP, fmtNum, fmtOrderNo } from '@/lib/format';
import type { ServiceRequest, SupportTicket } from '@/lib/types';

type OwnerTab =
  | 'overview'
  | 'readiness'
  | 'clients'
  | 'moderators'
  | 'approvals'
  | 'payments'
  | 'security'
  | 'pii'
  | 'tickets'
  | 'services'
  | 'settings'
  | 'audit';

interface ClientRow {
  id: number;
  storeName: string;
  fullName?: string;
  email?: string;
  phone: string;
  planName: string;
  plan?: string;
  planCycle?: string;
  planExpiresAt?: string | null;
  status: string;
  rejectReason?: string;
  productsCount?: number;
  ordersCount?: number;
  totalPaid?: number;
  createdAt: string;
}

interface ClientDetailData {
  client: ClientRow;
  counts?: { products?: number; orders?: number; lowStock?: number };
  payments?: PaymentRow[];
  auditLogs?: AuditRow[];
}

interface ModeratorRow {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  status: string;
  totpEnabled: boolean;
  permissions: Record<string, boolean>;
  totalActions: number;
  createdAt: string;
}

interface ApprovalRow {
  id: number;
  type: 'product' | 'order';
  no?: number;
  name?: string;
  sku?: string;
  cat?: string;
  price?: number;
  cost?: number;
  stock?: number;
  image?: string;
  market?: string;
  customer?: string;
  gov?: string;
  items?: string;
  itemImage?: string;
  total?: number;
  createdAt?: string;
  storeName?: string;
  storePhone?: string;
  approvalStatus?: string;
  rejectReason?: string;
}

interface PaymentRow {
  id: number;
  txRef: string;
  storeName?: string;
  plan: string;
  amount: number;
  status: string;
  method?: string;
  createdAt: string;
}

interface CouponRow {
  id: number;
  code: string;
  type: 'pct' | 'fixed';
  value: number;
  desc: string;
  active: boolean;
  usedCount?: number;
}

interface SecurityEventRow {
  id: number;
  severity: string;
  title: string;
  acknowledgedAt: string | null;
  createdAt: string;
}

interface PiiLogRow {
  id: number;
  actorName: string;
  actorRole: string;
  merchantName: string;
  action: string;
  count: number;
  ip: string;
  createdAt: string;
}

interface AuditRow {
  id: number;
  actorName: string;
  actorRole: string;
  action: string;
  createdAt: string;
}

interface BackupRow {
  filename?: string;
  file?: string;
  size?: number;
  encrypted?: boolean;
  createdAt?: string;
}

interface ReadinessData {
  production: boolean;
  email: { configured: boolean; provider: string; fromConfigured: boolean };
  sms: { configured: boolean; provider: string };
  kashier: { active: boolean; configured: boolean; mode: string; webhookUrl: string; provider: string };
  gemini: { configured: boolean; model: string };
  backup: {
    encryptionConfigured: boolean;
    s3Configured: boolean;
    lastBackupAt: string | null;
    lastBackupFile: string | null;
    lastBackupEncrypted: boolean;
    lastUploadStatus: string;
    lastUploadedAt: string | null;
  };
  turnstile: { enabled: boolean; siteKeyConfigured: boolean; secretKeyConfigured: boolean };
  alerts: { webhookConfigured: boolean; errorWebhookConfigured: boolean; unackSecurityEvents: number };
}

export default function OwnerPanelPage() {
  const router = useRouter();
  const { data: boot } = useBootstrap('owner');
  const [tab, setTab] = useState<OwnerTab>(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('tab');
      const valid: OwnerTab[] = ['overview', 'readiness', 'clients', 'moderators', 'approvals', 'payments', 'security', 'pii', 'tickets', 'services', 'settings', 'audit'];
      if (q && valid.includes(q as OwnerTab)) return q as OwnerTab;
    }
    return 'overview';
  });
  const [kpis, setKpis] = useState<Record<string, number>>({});
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [clientQuery, setClientQuery] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientDetailData | null>(null);
  const [loadingClientDetail, setLoadingClientDetail] = useState(false);
  const [planForm, setPlanForm] = useState<{ plan: string; cycle: string }>({ plan: 'pro', cycle: 'monthly' });
  const [rejectModalClient, setRejectModalClient] = useState<ClientRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refundModalPayment, setRefundModalPayment] = useState<PaymentRow | null>(null);
  const [refundReason, setRefundReason] = useState('استرداد بناءً على طلب العميل');
  const [refundDowngrade, setRefundDowngrade] = useState(true);
  const [moderators, setModerators] = useState<ModeratorRow[]>([]);
  const [permMeta, setPermMeta] = useState<Array<{ key: string; label: string }>>([]);
  const [modForm, setModForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [approvalProducts, setApprovalProducts] = useState<ApprovalRow[]>([]);
  const [approvalOrders, setApprovalOrders] = useState<ApprovalRow[]>([]);
  const [approvalStatusFilter, setApprovalStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [approvalTypeFilter, setApprovalTypeFilter] = useState<'all' | 'product' | 'order'>('all');
  const [rejectApprovalModal, setRejectApprovalModal] = useState<ApprovalRow | null>(null);
  const [rejectApprovalReason, setRejectApprovalReason] = useState('');
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [couponForm, setCouponForm] = useState({ code: '', type: 'pct' as 'pct' | 'fixed', value: '15', desc: '' });
  const [secEvents, setSecEvents] = useState<SecurityEventRow[]>([]);
  const [piiLogs, setPiiLogs] = useState<PiiLogRow[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [services, setServices] = useState<ServiceRequest[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [platSettings, setPlatSettings] = useState<Record<string, string>>({});
  const [backups, setBackups] = useState<BackupRow[]>([]);
  const [readiness, setReadiness] = useState<ReadinessData | null>(null);
  const [replyText, setReplyText] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function openClientDetail(clientId: number) {
    setLoadingClientDetail(true);
    setError('');
    try {
      const res = await api.get<ClientDetailData>(`/api/owner/clients/${clientId}`);
      setSelectedClient(res);
      setPlanForm({ plan: res.client.plan || 'free', cycle: res.client.planCycle || 'monthly' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل تفاصيل العميل');
    } finally {
      setLoadingClientDetail(false);
    }
  }

  async function startImpersonation(client: ClientRow) {
    setError('');
    try {
      const res = await api.post<{ token?: string; impersonationToken?: string }>(`/api/owner/clients/${client.id}/impersonate`, {});
      const tok = res.token || res.impersonationToken;
      if (!tok) throw new ApiError(500, 'لم يتم استلام رمز المعاينة');
      setImpersonationToken(tok, client.storeName);
      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر بدء معاينة حساب العميل');
    }
  }

  async function loadTab(
    activeTab: OwnerTab,
    q = clientQuery,
    apprStatus = approvalStatusFilter,
    apprType = approvalTypeFilter
  ) {
    setError('');
    try {
      if (activeTab === 'overview') {
        const res = await api.get<{ kpis?: Record<string, number> }>('/api/owner/dashboard');
        setKpis(res.kpis || {});
      } else if (activeTab === 'readiness') {
        const res = await api.get<ReadinessData>('/api/owner/readiness');
        setReadiness(res);
      } else if (activeTab === 'clients') {
        const res = await api.get<{ clients?: ClientRow[] }>(`/api/owner/clients?q=${encodeURIComponent(q)}`);
        setClients(res.clients || []);
      } else if (activeTab === 'moderators') {
        const res = await api.get<{ moderators?: ModeratorRow[]; permissionMeta?: Record<string, { label: string }> | Array<{ key: string; label: string }> }>('/api/owner/moderators');
        setModerators(res.moderators || []);
        if (Array.isArray(res.permissionMeta)) {
          setPermMeta(res.permissionMeta);
        } else if (res.permissionMeta) {
          setPermMeta(Object.entries(res.permissionMeta).map(([key, v]) => ({ key, label: v.label || key })));
        }
      } else if (activeTab === 'approvals') {
        const res = await api.get<{ products?: ApprovalRow[]; orders?: ApprovalRow[] }>(
          `/api/owner/approvals?status=${encodeURIComponent(apprStatus)}&type=${encodeURIComponent(apprType)}`
        );
        setApprovalProducts((res.products || []).map((p) => ({ ...p, type: 'product' as const })));
        setApprovalOrders((res.orders || []).map((o) => ({ ...o, type: 'order' as const })));
      } else if (activeTab === 'payments') {
        const [pRes, cRes] = await Promise.all([
          api.get<{ payments?: PaymentRow[] }>('/api/owner/payments'),
          api.get<{ coupons?: CouponRow[] }>('/api/owner/coupons')
        ]);
        setPayments(pRes.payments || []);
        setCoupons(cRes.coupons || []);
      } else if (activeTab === 'security') {
        const res = await api.get<{ events?: SecurityEventRow[] }>('/api/owner/security');
        setSecEvents(res.events || []);
      } else if (activeTab === 'pii') {
        const res = await api.get<{ logs?: PiiLogRow[] }>('/api/owner/pii-log');
        setPiiLogs(res.logs || []);
      } else if (activeTab === 'tickets') {
        const res = await api.get<{ tickets?: SupportTicket[] }>('/api/owner/tickets');
        setTickets(res.tickets || []);
      } else if (activeTab === 'services') {
        const res = await api.get<{ requests?: ServiceRequest[] }>('/api/owner/services');
        setServices(res.requests || []);
      } else if (activeTab === 'settings') {
        const res = await api.get<{ settings?: Record<string, string>; backups?: BackupRow[] }>('/api/owner/settings');
        setPlatSettings(res.settings || {});
        setBackups(res.backups || []);
      } else if (activeTab === 'audit') {
        const res = await api.get<{ logs?: AuditRow[] }>('/api/owner/audit');
        setAudit(res.logs || []);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل البيانات');
    }
  }

  useEffect(() => {
    if (boot?.me?.role === 'owner') {
      void loadTab(tab, clientQuery, approvalStatusFilter, approvalTypeFilter);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot?.me?.role, tab, approvalStatusFilter, approvalTypeFilter]);

  async function runAction(fn: () => Promise<void>, successMsg: string, reloadCurrent = true) {
    setNotice('');
    setError('');
    try {
      await fn();
      setNotice(successMsg);
      if (reloadCurrent) await loadTab(tab, clientQuery, approvalStatusFilter, approvalTypeFilter);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تنفيذ الإجراء');
    }
  }

  function selectTab(next: OwnerTab) {
    setTab(next);
    setNotice('');
    setError('');
  }

  const adminNavGroups: NavGroup[] = [
    {
      label: 'لوحة الإدارة العامة',
      items: [
        { key: 'overview', label: 'لوحة المشرف العام', icon: 'dashboard', active: tab === 'overview', onClick: () => selectTab('overview') },
        { key: 'clients', label: 'إدارة التجار والعملاء', icon: 'store', active: tab === 'clients', onClick: () => selectTab('clients') },
        { key: 'approvals', label: 'طابور الاعتماد والمراجعة', icon: 'checkCircle', active: tab === 'approvals', onClick: () => selectTab('approvals') },
        { key: 'payments', label: 'المدفوعات والاشتراكات', icon: 'billing', active: tab === 'payments', onClick: () => selectTab('payments') },
        { key: 'moderators', label: 'إدارة المشرفين', icon: 'users', active: tab === 'moderators', onClick: () => selectTab('moderators') },
        { key: 'audit', label: 'سجل التدقيق (Audit Log)', icon: 'scroll', active: tab === 'audit', onClick: () => selectTab('audit') }
      ]
    },
    {
      label: 'الأمان والعمليات',
      items: [
        { key: 'readiness', label: 'جاهزية الإنتاج', icon: 'activity', active: tab === 'readiness', onClick: () => selectTab('readiness') },
        { key: 'security', label: 'التنبيهات الأمنية', icon: 'shield', active: tab === 'security', onClick: () => selectTab('security') },
        { key: 'pii', label: 'سجل PII', icon: 'lock', active: tab === 'pii', onClick: () => selectTab('pii') },
        { key: 'tickets', label: 'تذاكر الدعم', icon: 'help', active: tab === 'tickets', onClick: () => selectTab('tickets') },
        { key: 'services', label: 'خدمات الخبراء', icon: 'services', active: tab === 'services', onClick: () => selectTab('services') },
        { key: 'settings', label: 'الإعدادات والنسخ', icon: 'settings', active: tab === 'settings', onClick: () => selectTab('settings') }
      ]
    }
  ];

  const tabHeadingMap: Record<OwnerTab, { title: string; subtitle: string }> = {
    overview: { title: 'لوحة المشرف العام', subtitle: 'إحصائيات المنصة الشاملة، التجار، الاعتمادات، وإيرادات الاشتراكات' },
    readiness: { title: 'جاهزية الإنتاج', subtitle: 'فحص خدمات البريد، SMS، كاشير، Gemini، والنسخ الاحتياطي المشفّر' },
    clients: { title: 'إدارة التجار والعملاء', subtitle: 'متابعة حسابات التجار، تفعيلها، تغيير الباقات، والمعاينة الآمنة' },
    moderators: { title: 'إدارة المشرفين', subtitle: 'تخصيص صلاحيات مشرفي المنصة ومتابعة سجل المراجعة' },
    approvals: { title: 'طابور الاعتماد والمراجعة', subtitle: 'لوحة المشرف العام · مراجعة المنتجات والطلبات الجديدة' },
    payments: { title: 'المدفوعات والكوبونات', subtitle: 'متابعة اشتراكات التجار، المطابقة، الاسترداد، وإدارة كوبونات الخصم' },
    security: { title: 'التنبيهات الأمنية', subtitle: 'مراقبة أحداث الأمان الحرجة وتأكيد معالجتها' },
    pii: { title: 'سجل الوصول لبيانات PII', subtitle: 'توثيق كامل لأي عملية عرض أو تصدير لبيانات العملاء الحساسة' },
    tickets: { title: 'تذاكر الدعم الفني', subtitle: 'الرد على استفسارات التجار ومتابعة حل المشكلات' },
    services: { title: 'طلبات خدمات الخبراء', subtitle: 'إدارة طلبات الاستشارات والخدمات المُدارة للتجار' },
    settings: { title: 'إعدادات المنصة والنسخ الاحتياطي', subtitle: 'البيانات الضريبية للمنصة وأرشفة قواعد البيانات المشفّرة' },
    audit: { title: 'سجل التدقيق الأمني (Audit Log)', subtitle: 'توثيق زمني كامل لكل إجراء إداري في المنصة' }
  };

  const currentHeading = tabHeadingMap[tab];

  return (
    <AppShell
      title={currentHeading.title}
      subtitle={currentHeading.subtitle}
      pageIcon={tab === 'approvals' ? 'checkCircle' : 'shield'}
      user={boot?.me}
      navGroups={adminNavGroups}
    >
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

      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="of-kpi space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--muted)]">إجمالي التجار</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary)]">
                <Icon name="store" size={16} />
              </span>
            </div>
            <div className="num-display text-2xl font-black text-[var(--ink)]">{fmtNum(kpis.totalClients)}</div>
            <div className="text-[11.5px] font-bold text-[var(--warn)]">بانتظار التفعيل: {fmtNum(kpis.pendingClients)}</div>
          </div>

          <div className="of-kpi space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--muted)]">تذاكر دعم مفتوحة</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--warn-soft)] text-[var(--warn)]">
                <Icon name="help" size={16} />
              </span>
            </div>
            <div className="num-display text-2xl font-black text-[var(--warn)]">{fmtNum(kpis.openTickets)}</div>
            <div className="text-[11.5px] text-[var(--muted)]">إجمالي التذاكر: {fmtNum(kpis.totalTickets)}</div>
          </div>

          <div className="of-kpi space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--muted)]">عناصر للمراجعة والاعتماد</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary)]">
                <Icon name="checkCircle" size={16} />
              </span>
            </div>
            <div className="num-display text-2xl font-black text-[var(--ink)]">
              {fmtNum((kpis.pendingProducts || 0) + (kpis.pendingOrders || 0))}
            </div>
            <button
              type="button"
              onClick={() => selectTab('approvals')}
              className="text-[11.5px] font-extrabold text-[var(--primary)] hover:underline cursor-pointer"
            >
              فتح طابور المراجعة ←
            </button>
          </div>

          <div className="of-kpi space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--muted)]">إيرادات الاشتراكات</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success)]">
                <Icon name="wallet" size={16} />
              </span>
            </div>
            <div className="num-display text-2xl font-black text-[var(--success)]">{fmtEGP(kpis.totalRevenue)}</div>
            <div className="text-[11.5px] text-[var(--muted)]">
              المشرفون النشطون: {fmtNum(kpis.activeModerators)} / {fmtNum(kpis.maxModerators || 3)}
            </div>
          </div>
        </div>
      )}

      {tab === 'readiness' && readiness && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">البريد الإلكتروني (Email)</strong>
                <span className={`text-xs font-bold ${readiness.email.configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.email.configured ? `مفعّل (${readiness.email.provider})` : 'غير مضبوط'}
                </span>
              </div>
              <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/mail/test', {}); }, 'تم إرسال بريد اختباري بنجاح', false)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                اختبار البريد الآن
              </button>
            </div>

            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">رسائل SMS OTP</strong>
                <span className={`text-xs font-bold ${readiness.sms.configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.sms.configured ? `مفعّل (${readiness.sms.provider})` : 'غير مضبوط'}
                </span>
              </div>
              <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/sms/test', {}); }, 'تم إرسال رسالة SMS اختبارية', false)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                اختبار SMS
              </button>
            </div>

            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">بوابة الدفع كاشير (Kashier)</strong>
                <span className={`text-xs font-bold ${readiness.kashier.configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.kashier.configured ? `${readiness.kashier.mode}` : readiness.kashier.provider}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-[var(--muted)] break-all" dir="ltr">
                Webhook: {readiness.kashier.webhookUrl}
              </div>
              <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/payments/reconcile', {}); }, 'تم تنفيذ مطابقة المدفوعات المعلقة', false)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                مطابقة المدفوعات المعلقة
              </button>
            </div>

            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">الذكاء الاصطناعي (Gemini)</strong>
                <span className={`text-xs font-bold ${readiness.gemini.configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.gemini.configured ? readiness.gemini.model : 'غير مضبوط'}
                </span>
              </div>
              <button type="button" onClick={() => void runAction(async () => {
                const r = await api.post<{ ok?: boolean; error?: string; reply?: string }>('/api/owner/ai/test', {});
                if (!r.ok) throw new ApiError(500, r.error || 'فشل اختبار AI');
              }, 'نجح الاتصال بنموذج Gemini ✓', false)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                اختبار الذكاء الاصطناعي
              </button>
            </div>

            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">النسخ الاحتياطي و S3</strong>
                <span className={`text-xs font-bold ${readiness.backup.s3Configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.backup.s3Configured ? 'S3 مضبوط' : 'محلي فقط'}
                </span>
              </div>
              <div className="text-xs text-[var(--muted)]">
                التشفير: {readiness.backup.encryptionConfigured ? 'AES-256 ✓' : 'غير مفعّل'} · الحالة: {readiness.backup.lastUploadStatus}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void runAction(async () => {
                  const r = await api.post<{ ok?: boolean; error?: string }>('/api/owner/backups/test-s3', {});
                  if (!r.ok) throw new ApiError(500, r.error || 'فشل الاتصال بـ S3');
                }, 'نجح اختبار اتصال S3 ✓')} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                  اختبار S3
                </button>
                <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/backup', {}); }, 'تم إنشاء نسخة احتياطية جديدة ✓')} className="rounded-lg bg-[#0B57A4] px-3 py-1.5 text-xs font-bold text-white">
                  نسخة الآن
                </button>
              </div>
            </div>

            <div className="of-card p-5 space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm">Turnstile والتنبيهات الأمنية</strong>
                <span className={`text-xs font-bold ${readiness.turnstile.enabled ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {readiness.turnstile.enabled ? 'Turnstile مفعّل' : 'Turnstile غير مضبوط'}
                </span>
              </div>
              <div className="text-xs text-[var(--muted)]">
                Webhook التنبيهات: {readiness.alerts.webhookConfigured ? 'مضبوط ✓' : 'بريد/سجل داخلي فقط'}
              </div>
              <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/alerts/test', {}); }, 'تم إرسال تنبيه أمني اختباري بنجاح ✓')} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                اختبار التنبيهات الأمنية
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'clients' && (
        <div className="space-y-4">
          <form onSubmit={(e) => { e.preventDefault(); void loadTab('clients', clientQuery); }} className="flex gap-2 max-w-lg">
            <input
              className="of-input"
              placeholder="ابحث بالاسم أو المتجر أو البريد أو الهاتف أو الرقم الضريبي..."
              value={clientQuery}
              onChange={(e) => setClientQuery(e.target.value)}
            />
            <button type="submit" className="rounded-xl bg-[#0B57A4] px-5 text-xs font-bold text-white shrink-0">بحث</button>
          </form>
          <div className="of-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[var(--surface-alt)] text-xs">
                <tr>
                  <th className="p-3">المتجر</th>
                  <th className="p-3">التواصل</th>
                  <th className="p-3">الباقة</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold">{c.storeName}</td>
                    <td className="p-3 text-xs" dir="ltr">{c.email || c.phone}</td>
                    <td className="p-3">{c.planName}</td>
                    <td className="p-3">{c.status}</td>
                      <td className="p-3 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => void openClientDetail(c.id)} className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-bold">
                          التفاصيل والباقة
                        </button>
                        <button type="button" onClick={() => void startImpersonation(c)} className="rounded-lg border border-[#0B57A4]/40 px-2.5 py-1 text-xs font-bold text-[#0B57A4] dark:text-sky-400">
                          معاينة (قراءة فقط)
                        </button>
                        {c.status !== 'active' && (
                          <button type="button" onClick={() => void runAction(async () => { await api.post(`/api/owner/clients/${c.id}/approve`, {}); }, 'تم تفعيل حساب العميل ✓')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
                            تفعيل
                          </button>
                        )}
                        {c.status === 'pending' && (
                          <button type="button" onClick={() => { setRejectModalClient(c); setRejectReason(''); }} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">
                            رفض
                          </button>
                        )}
                        {c.status === 'active' && (
                          <button type="button" onClick={() => void runAction(async () => { await api.post(`/api/owner/clients/${c.id}/status`, { status: 'suspended', reason: 'إيقاف إداري' }); }, 'تم تعليق الحساب')} className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs font-bold text-rose-600">
                            تعليق
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loadingClientDetail && (
              <div className="of-card p-5 text-sm text-[var(--muted)]">جارٍ تحميل تفاصيل المتجر...</div>
            )}

            {selectedClient && (
              <section className="of-card p-6 space-y-5 border-2 border-[#0B57A4]/30">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold">{selectedClient.client.storeName}</h3>
                    <div className="text-xs text-[var(--muted)]">
                      {selectedClient.client.fullName} · <span dir="ltr">{selectedClient.client.email || selectedClient.client.phone}</span> · الحالة: <strong>{selectedClient.client.status}</strong>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void startImpersonation(selectedClient.client)} className="rounded-lg bg-[#0B57A4] px-3 py-1.5 text-xs font-bold text-white">
                      دخول معاينة قراءة فقط
                    </button>
                    <button type="button" onClick={() => setSelectedClient(null)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                      إغلاق
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">المنتجات</div>
                    <div className="text-lg font-extrabold font-mono-num">{fmtNum(selectedClient.counts?.products ?? selectedClient.client.productsCount)}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">الطلبات</div>
                    <div className="text-lg font-extrabold font-mono-num">{fmtNum(selectedClient.counts?.orders ?? selectedClient.client.ordersCount)}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">الباقة الحالية</div>
                    <div className="text-sm font-extrabold">{selectedClient.client.planName}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-alt)] p-3">
                    <div className="text-[11px] text-[var(--muted)]">إجمالي المدفوع</div>
                    <div className="text-lg font-extrabold font-mono-num text-emerald-600">{fmtEGP(selectedClient.client.totalPaid)}</div>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await api.post(`/api/owner/clients/${selectedClient.client.id}/plan`, planForm);
                      await openClientDetail(selectedClient.client.id);
                    }, 'تم تحديث باقة التاجر بنجاح ✓');
                  }}
                  className="rounded-xl border border-[var(--border)] p-4 flex flex-wrap items-end gap-3"
                >
                  <div>
                    <label className="text-xs font-bold block mb-1">تغيير الباقة</label>
                    <select className="of-input" value={planForm.plan} onChange={(e) => setPlanForm((p) => ({ ...p, plan: e.target.value }))}>
                      <option value="free">مجانية (Free)</option>
                      <option value="pro">احترافية (Pro)</option>
                      <option value="business">أعمال (Business)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold block mb-1">دورة الفوترة</label>
                    <select className="of-input" value={planForm.cycle} onChange={(e) => setPlanForm((p) => ({ ...p, cycle: e.target.value }))}>
                      <option value="monthly">شهري (30 يومًا)</option>
                      <option value="yearly">سنوي (365 يومًا)</option>
                    </select>
                  </div>
                  <button type="submit" className="rounded-xl bg-[#0B57A4] px-4 py-2.5 text-xs font-bold text-white">
                    حفظ الباقة
                  </button>
                </form>

                {selectedClient.payments && selectedClient.payments.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold">آخر المدفوعات ({selectedClient.payments.length})</h4>
                    <div className="space-y-1.5">
                      {selectedClient.payments.slice(0, 5).map((p) => (
                        <div key={p.id} className="rounded-lg border border-[var(--border)] px-3 py-2 flex justify-between text-xs">
                          <span className="font-mono-num" dir="ltr">{p.txRef}</span>
                          <span>{p.plan} · {fmtEGP(p.amount)} · <strong>{p.status}</strong></span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {rejectModalClient && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const target = rejectModalClient;
                    setRejectModalClient(null);
                    void runAction(async () => {
                      await api.post(`/api/owner/clients/${target.id}/reject`, { reason: rejectReason.trim() });
                    }, 'تم رفض طلب العميل وإرسال الإشعار ✓');
                  }}
                  className="of-card w-full max-w-md p-6 space-y-4"
                >
                  <h3 className="font-extrabold text-base">رفض حساب المتجر: {rejectModalClient.storeName}</h3>
                  <div>
                    <label className="text-xs font-bold block mb-1">سبب الرفض (سيظهر للتاجر في البريد)</label>
                    <textarea
                      className="of-input min-h-[90px]"
                      placeholder="مثال: بيانات السجل التجاري غير مكتملة..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setRejectModalClient(null)} className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold">
                      إلغاء
                    </button>
                    <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white">
                      تأكيد الرفض
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

      {tab === 'moderators' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => {
                await api.post('/api/owner/moderators', modForm);
                setModForm({ fullName: '', email: '', phone: '', password: '' });
              }, 'تم إنشاء حساب المشرف بنجاح ✓');
            }}
            className="of-card p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="text-xs font-bold block mb-1">اسم المشرف</label>
              <input className="of-input" value={modForm.fullName} onChange={(e) => setModForm((p) => ({ ...p, fullName: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">البريد الإلكتروني</label>
              <input type="email" dir="ltr" className="of-input" value={modForm.email} onChange={(e) => setModForm((p) => ({ ...p, email: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">الموبايل</label>
              <input dir="ltr" className="of-input" value={modForm.phone} onChange={(e) => setModForm((p) => ({ ...p, phone: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">كلمة المرور</label>
              <input type="password" dir="ltr" className="of-input" value={modForm.password} onChange={(e) => setModForm((p) => ({ ...p, password: e.target.value }))} required />
            </div>
            <button type="submit" disabled={moderators.length >= 3} className="rounded-xl bg-[#0B57A4] py-2.5 text-xs font-bold text-white disabled:opacity-50">
              + إضافة مشرف ({moderators.length}/3)
            </button>
          </form>

          <div className="space-y-3">
            {moderators.map((m) => (
              <div key={m.id} className="of-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold">{m.fullName} <span className="text-xs text-[var(--muted)]">({m.status})</span></div>
                    <div className="text-xs text-[var(--muted)]" dir="ltr">{m.email} · {m.phone} · 2FA: {m.totpEnabled ? '✓' : 'مطلوب'}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void runAction(async () => {
                        await api.post(`/api/owner/moderators/${m.id}/status`, { status: m.status === 'active' ? 'suspended' : 'active' });
                      }, 'تم تحديث حالة المشرف')}
                      className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs font-bold"
                    >
                      {m.status === 'active' ? 'إيقاف مؤقت' : 'إعادة تفعيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAction(async () => { await api.del(`/api/owner/moderators/${m.id}`); }, 'تم حذف المشرف نهائيًا')}
                      className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white"
                    >
                      حذف
                    </button>
                  </div>
                </div>
                {permMeta.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-[var(--border)]">
                    {permMeta.map((pm) => (
                      <label key={pm.key} className="flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(m.permissions?.[pm.key])}
                          onChange={(e) => {
                            const nextPerms = { ...m.permissions, [pm.key]: e.target.checked };
                            void runAction(async () => {
                              await api.post(`/api/owner/moderators/${m.id}/permissions`, { permissions: nextPerms });
                            }, 'تم تحديث صلاحيات المشرف ✓');
                          }}
                        />
                        <span>{pm.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-5">
          {/* Filter Bar Card (matching 05-admin-approvals.png) */}
          <div className="of-card px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-[var(--muted)] ml-1">حالة المراجعة:</span>
              {([
                ['pending', 'قيد المراجعة'],
                ['approved', 'المعتمدة'],
                ['rejected', 'المرفوضة'],
                ['all', 'الكل']
              ] as const).map(([stKey, label]) => (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => setApprovalStatusFilter(stKey)}
                  className={`of-pill ${approvalStatusFilter === stKey ? 'of-pill-active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {([
                ['all', 'المنتجات والطلبات'],
                ['product', 'المنتجات فقط'],
                ['order', 'الطلبات فقط']
              ] as const).map(([tKey, label]) => (
                <button
                  key={tKey}
                  type="button"
                  onClick={() => setApprovalTypeFilter(tKey)}
                  className={`of-pill ${approvalTypeFilter === tKey ? 'of-pill-active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Product Approvals Table */}
          {(approvalTypeFilter === 'all' || approvalTypeFilter === 'product') && (
            <section className="of-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
                <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
                  طابور مراجعة المنتجات ({fmtNum(approvalProducts.length)})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="of-table">
                  <thead>
                    <tr>
                      <th className="min-w-[220px]">المنتج</th>
                      <th>المتجر</th>
                      <th>SKU</th>
                      <th>السعر / التكلفة</th>
                      <th>المخزون</th>
                      <th>حالة الاعتماد</th>
                      <th>إجراءات المراجعة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvalProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-xs text-[var(--muted)]">
                          لا توجد منتجات مطابقة لحالة المراجعة المختارة.
                        </td>
                      </tr>
                    ) : (
                      approvalProducts.map((p, idx) => {
                        const appr = approvalMeta(p.approvalStatus || 'pending');
                        const iconBg = [
                          'bg-[#E6F7F1] text-[#047857]',
                          'bg-[#E6F2FD] text-[#0B57A4]',
                          'bg-[#FEF4E2] text-[#B45309]'
                        ][idx % 3];
                        return (
                          <tr key={`prod-${p.id}`}>
                            <td>
                              <div className="flex items-center gap-3">
                                {p.image ? (
                                  <img
                                    src={p.image}
                                    alt={p.name || 'منتج'}
                                    referrerPolicy="no-referrer"
                                    className="h-10 w-10 rounded-[10px] object-contain bg-white p-0.5 border border-[var(--border)] shrink-0"
                                  />
                                ) : (
                                  <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] ${iconBg}`}>
                                    <Icon name="products" size={18} />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-[13.5px] text-[var(--ink)]">{p.name}</div>
                                  <div className="text-[11.5px] text-[var(--muted)]">{p.cat || 'عام'}</div>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="font-bold text-[13px] text-[var(--primary)]">{p.storeName || '—'}</div>
                              {p.storePhone && (
                                <div className="text-[11.5px] font-mono-num text-[var(--muted)]" dir="ltr">
                                  {p.storePhone}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="of-sku" dir="ltr">{p.sku || '—'}</span>
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="num-display font-extrabold text-[var(--ink)]">{fmtEGP(p.price)}</div>
                              <div className="text-[11px] text-[var(--muted)]">تكلفة: {fmtEGP(p.cost)}</div>
                            </td>
                            <td className="num-display font-extrabold text-[var(--ink)] whitespace-nowrap">
                              {fmtNum(p.stock)}
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="space-y-1">
                                <span className={appr.badgeClass}>{appr.label}</span>
                                {p.rejectReason && (
                                  <div className="text-[10.5px] font-semibold text-[var(--danger)]">
                                    السبب: {p.rejectReason}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {p.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await api.post(`/api/admin/approvals/product/${p.id}/approve`, {});
                                        },
                                        'تم اعتماد المنتج بنجاح ✓'
                                      )
                                    }
                                    className="of-btn of-btn-success of-btn-xs px-3"
                                  >
                                    اعتماد
                                  </button>
                                )}
                                {p.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectApprovalModal(p);
                                      setRejectApprovalReason('');
                                    }}
                                    className="of-btn of-btn-danger-soft of-btn-xs px-3"
                                  >
                                    رفض مع السبب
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
            </section>
          )}

          {/* Order Approvals Table */}
          {(approvalTypeFilter === 'all' || approvalTypeFilter === 'order') && (
            <section className="of-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
                <h2 className="font-display font-extrabold text-[17.5px] text-[var(--ink)]">
                  طابور مراجعة الطلبات ({fmtNum(approvalOrders.length)})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="of-table">
                  <thead>
                    <tr>
                      <th>رقم الطلب</th>
                      <th>المتجر</th>
                      <th>السوق</th>
                      <th>العميل</th>
                      <th>المنتجات</th>
                      <th>الإجمالي</th>
                      <th>حالة الاعتماد</th>
                      <th>إجراءات المراجعة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvalOrders.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-xs text-[var(--muted)]">
                          لا توجد طلبات مطابقة لحالة المراجعة المختارة.
                        </td>
                      </tr>
                    ) : (
                      approvalOrders.map((o) => {
                        const appr = approvalMeta(o.approvalStatus || 'pending');
                        return (
                          <tr key={`ord-${o.id}`}>
                            <td className="whitespace-nowrap">
                              <div className="num-display font-extrabold text-[var(--ink)]">
                                {fmtOrderNo(o.no || o.id)}
                              </div>
                              {o.createdAt && (
                                <div className="text-[11px] text-[var(--muted)]">{fmtDate(o.createdAt)}</div>
                              )}
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="font-bold text-[13px] text-[var(--primary)]">{o.storeName || '—'}</div>
                              {o.storePhone && (
                                <div className="text-[11.5px] font-mono-num text-[var(--muted)]" dir="ltr">
                                  {o.storePhone}
                                </div>
                              )}
                            </td>
                            <td>
                              <MarketChip market={o.market || 'a'} />
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="font-bold text-[var(--ink)]">{o.customer || '—'}</div>
                              {o.gov && <div className="text-[11.5px] text-[var(--muted)]">{o.gov}</div>}
                            </td>
                            <td className="max-w-[240px]">
                              <div className="flex items-center gap-2">
                                {o.itemImage && (
                                  <img
                                    src={o.itemImage}
                                    alt={o.items || 'منتج'}
                                    referrerPolicy="no-referrer"
                                    className="h-9 w-9 rounded-[9px] object-contain bg-white p-0.5 border border-[var(--border)] shrink-0"
                                  />
                                )}
                                <span className="truncate text-xs text-[var(--ink-secondary)]" title={o.items}>
                                  {o.items || '—'}
                                </span>
                              </div>
                            </td>
                            <td className="num-display font-extrabold text-[var(--ink)] whitespace-nowrap">
                              {fmtEGP(o.total)}
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="space-y-1">
                                <span className={appr.badgeClass}>{appr.label}</span>
                                {o.rejectReason && (
                                  <div className="text-[10.5px] font-semibold text-[var(--danger)]">
                                    السبب: {o.rejectReason}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                {o.approvalStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await api.post(`/api/admin/approvals/order/${o.id}/approve`, {});
                                        },
                                        'تم اعتماد الطلب بنجاح ✓'
                                      )
                                    }
                                    className="of-btn of-btn-success of-btn-xs px-3"
                                  >
                                    اعتماد
                                  </button>
                                )}
                                {o.approvalStatus !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectApprovalModal(o);
                                      setRejectApprovalReason('');
                                    }}
                                    className="of-btn of-btn-danger-soft of-btn-xs px-3"
                                  >
                                    رفض مع السبب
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
            </section>
          )}

          {/* Rejection Reason Modal */}
          {rejectApprovalModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06111F]/55 backdrop-blur-[2px] p-4" role="dialog" aria-modal="true">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const target = rejectApprovalModal;
                  setRejectApprovalModal(null);
                  void runAction(async () => {
                    await api.post(`/api/admin/approvals/${target.type}/${target.id}/reject`, {
                      reason: rejectApprovalReason.trim() || 'غير مطابق لمعايير المنصة'
                    });
                  }, 'تم الرفض وإشعار التاجر بنجاح');
                }}
                className="of-card w-full max-w-md p-6 space-y-4"
              >
                <h3 className="font-display font-extrabold text-base text-[var(--ink)]">
                  رفض {rejectApprovalModal.type === 'product' ? `المنتج: ${rejectApprovalModal.name}` : `الطلب ${fmtOrderNo(rejectApprovalModal.no || rejectApprovalModal.id)}`}
                </h3>
                <div>
                  <label className="text-xs font-bold block mb-1.5 text-[var(--ink-secondary)]">
                    سبب الرفض (سيظهر للتاجر فورًا)
                  </label>
                  <textarea
                    className="of-input min-h-[90px]"
                    placeholder="مثال: صورة المنتج غير واضحة أو بيانات ناقصة..."
                    value={rejectApprovalReason}
                    onChange={(e) => setRejectApprovalReason(e.target.value)}
                    required
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectApprovalModal(null)}
                    className="of-btn of-btn-secondary of-btn-sm"
                  >
                    إلغاء
                  </button>
                  <button type="submit" className="of-btn of-btn-danger of-btn-sm">
                    تأكيد الرفض
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-extrabold text-base">المدفوعات والاشتراكات</h2>
            <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/payments/reconcile', {}); }, 'تمت مطابقة المدفوعات المعلقة ✓')} className="rounded-xl bg-[#0B57A4] px-4 py-2 text-xs font-bold text-white">
              مطابقة المدفوعات المعلقة
            </button>
          </div>
          <div className="of-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[var(--surface-alt)] text-xs">
                <tr>
                  <th className="p-3">المرجع</th>
                  <th className="p-3">المتجر</th>
                  <th className="p-3">الباقة</th>
                  <th className="p-3">المبلغ</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono-num text-xs" dir="ltr">{p.txRef}</td>
                    <td className="p-3 font-bold">{p.storeName || '—'}</td>
                    <td className="p-3">{p.plan}</td>
                    <td className="p-3 font-mono-num font-bold">{fmtEGP(p.amount)}</td>
                    <td className="p-3">{p.status}</td>
                    <td className="p-3 text-xs text-[var(--muted)]">{fmtDate(p.createdAt)}</td>
                    <td className="p-3">
                      {p.status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => { setRefundModalPayment(p); setRefundReason('استرداد بناءً على طلب العميل'); setRefundDowngrade(true); }}
                          className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-xs font-bold text-rose-600"
                        >
                          استرداد
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {refundModalPayment && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const target = refundModalPayment;
                  setRefundModalPayment(null);
                  void runAction(async () => {
                    await api.post(`/api/owner/payments/${target.id}/refund`, {
                      reason: refundReason.trim(),
                      downgrade: refundDowngrade
                    });
                  }, `تم تسجيل استرداد العملية #${target.txRef} بنجاح ✓`);
                }}
                className="of-card w-full max-w-md p-6 space-y-4"
              >
                <h3 className="font-extrabold text-base">تأكيد استرداد دفعة ({fmtEGP(refundModalPayment.amount)})</h3>
                <p className="text-xs text-[var(--muted)]">المرجع: <span dir="ltr" className="font-mono-num">{refundModalPayment.txRef}</span> — المتجر: {refundModalPayment.storeName || '—'}</p>
                <div>
                  <label className="text-xs font-bold block mb-1">سبب الاسترداد</label>
                  <input className="of-input" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} required />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input type="checkbox" checked={refundDowngrade} onChange={(e) => setRefundDowngrade(e.target.checked)} />
                  <span>إرجاع المتجر للباقة المجانية (Free) فور الاسترداد</span>
                </label>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setRefundModalPayment(null)} className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold">
                    إلغاء
                  </button>
                  <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white">
                    تأكيد الاسترداد
                  </button>
                </div>
              </form>
            </div>
          )}

          <section className="of-card p-5 space-y-4">
            <h3 className="font-extrabold text-sm">إدارة كوبونات الخصم</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  await api.post('/api/owner/coupons', {
                    code: couponForm.code,
                    type: couponForm.type,
                    value: Number(couponForm.value),
                    desc: couponForm.desc
                  });
                  setCouponForm({ code: '', type: 'pct', value: '15', desc: '' });
                }, 'تم إنشاء الكوبون بنجاح ✓');
              }}
              className="grid grid-cols-1 md:grid-cols-5 gap-2"
            >
              <input className="of-input" dir="ltr" placeholder="كود مثل SAVE20" value={couponForm.code} onChange={(e) => setCouponForm((p) => ({ ...p, code: e.target.value }))} required />
              <select className="of-input" value={couponForm.type} onChange={(e) => setCouponForm((p) => ({ ...p, type: e.target.value as 'pct' | 'fixed' }))}>
                <option value="pct">نسبة مئوية (%)</option>
                <option value="fixed">مبلغ ثابت (ج.م)</option>
              </select>
              <input type="number" className="of-input" placeholder="القيمة" value={couponForm.value} onChange={(e) => setCouponForm((p) => ({ ...p, value: e.target.value }))} required />
              <input className="of-input" placeholder="وصف اختياري" value={couponForm.desc} onChange={(e) => setCouponForm((p) => ({ ...p, desc: e.target.value }))} />
              <button type="submit" className="rounded-xl bg-[#0B57A4] text-xs font-bold text-white">+ إضافة كوبون</button>
            </form>
            <div className="space-y-2">
              {coupons.map((cp) => (
                <div key={cp.id} className="rounded-xl border border-[var(--border)] p-3 flex items-center justify-between text-xs">
                  <div>
                    <strong dir="ltr" className="font-mono-num">{cp.code}</strong> · {cp.desc} ({cp.active ? 'نشط' : 'متوقف'})
                  </div>
                  <button type="button" onClick={() => void runAction(async () => { await api.del(`/api/owner/coupons/${cp.id}`); }, 'تم حذف الكوبون')} className="text-rose-600 font-bold">
                    حذف
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'security' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/alerts/test', {}); }, 'تم إرسال تنبيه أمني اختباري ✓')} className="rounded-xl bg-[#0B57A4] px-4 py-2 text-xs font-bold text-white">
              إرسال تنبيه اختباري
            </button>
          </div>
          {secEvents.map((ev) => (
            <div key={ev.id} className="of-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-extrabold text-sm">[{ev.severity.toUpperCase()}] {ev.title}</div>
                <div className="text-xs text-[var(--muted)]">{fmtDate(ev.createdAt)} {ev.acknowledgedAt ? `· تم الإقرار في ${fmtDate(ev.acknowledgedAt)}` : '· غير مقروء'}</div>
              </div>
              {!ev.acknowledgedAt && (
                <button type="button" onClick={() => void runAction(async () => { await api.post(`/api/owner/security/${ev.id}/ack`, {}); }, 'تم الإقرار بالتنبيه الأمني ✓')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                  إقرار بالعلم
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'pii' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-extrabold text-base">سجل الوصول إلى البيانات الشخصية (Amazon DPP / القانون 151/2020)</h2>
            <a href="/api/owner/pii-log/export.csv" className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-bold">
              📥 تصدير CSV
            </a>
          </div>
          <div className="of-card overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[var(--surface-alt)] text-xs">
                <tr>
                  <th className="p-3">المنفّذ</th>
                  <th className="p-3">الإجراء</th>
                  <th className="p-3">العدد</th>
                  <th className="p-3">IP</th>
                  <th className="p-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {piiLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 font-bold">{l.actorName || '—'} ({l.actorRole || '—'})</td>
                    <td className="p-3 font-mono-num text-xs" dir="ltr">{l.action}</td>
                    <td className="p-3 font-mono-num">{l.count}</td>
                    <td className="p-3 font-mono-num text-xs" dir="ltr">{l.ip || '—'}</td>
                    <td className="p-3 text-xs text-[var(--muted)]">{fmtDate(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div key={t.id} className="of-card p-5 space-y-3">
              <div className="flex justify-between gap-2">
                <div>
                  <div className="font-extrabold">#{t.id} — {t.subject}</div>
                  <div className="text-xs text-[var(--muted)]">{t.storeName} · {fmtDate(t.createdAt)}</div>
                </div>
                <span className="text-xs font-bold">{t.status}</span>
              </div>
              <p className="text-sm">{t.message}</p>
              {t.reply && <p className="text-xs text-emerald-700 font-bold">الرد السابق: {t.reply}</p>}
              <div className="flex gap-2">
                <input
                  className="of-input"
                  placeholder="اكتب ردك للتاجر..."
                  value={replyText[t.id] || ''}
                  onChange={(e) => setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={() => void runAction(async () => {
                    const reply = (replyText[t.id] || '').trim();
                    if (!reply) return;
                    await api.post(`/api/owner/tickets/${t.id}/reply`, { reply, status: 'resolved' });
                  }, 'تم إرسال الرد وإشعار التاجر ✓')}
                  className="rounded-xl bg-[#0B57A4] px-4 text-xs font-bold text-white shrink-0"
                >
                  إرسال الرد
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'services' && (
        <div className="space-y-3">
          {services.map((s) => (
            <div key={s.id} className="of-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-extrabold">#{s.id} — {s.serviceTitle || s.service_title}</div>
                <div className="text-xs text-[var(--muted)]">{s.storeName} · {s.refCode || s.ref_code} · الحالة: {s.status}</div>
                {s.notes && <p className="text-xs mt-1">{s.notes}</p>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void runAction(async () => { await api.post(`/api/owner/services/${s.id}/status`, { status: 'in_progress', adminNotes: 'تم البدء من لوحة المالك' }); }, 'تم تحديث الحالة')} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                  بدء التنفيذ
                </button>
                <button type="button" onClick={() => void runAction(async () => { await api.post(`/api/owner/services/${s.id}/status`, { status: 'completed', adminNotes: 'تم الإنجاز بنجاح' }); }, 'تم تحديد الطلب كمكتمل ✓')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">
                  مكتمل
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAction(async () => { await api.put('/api/owner/settings', platSettings); }, 'تم حفظ إعدادات المنصة بنجاح ✓');
            }}
            className="of-card p-6 space-y-3"
          >
            <h2 className="font-extrabold text-base">إعدادات المنصة العامة</h2>
            <div>
              <label className="text-xs font-bold block mb-1">اسم المنصة</label>
              <input className="of-input" value={platSettings.platform_name || ''} onChange={(e) => setPlatSettings((p) => ({ ...p, platform_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">الاسم القانوني</label>
              <input className="of-input" value={platSettings.platform_legal_name || ''} onChange={(e) => setPlatSettings((p) => ({ ...p, platform_legal_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">الرقم الضريبي للمنصة</label>
              <input className="of-input" dir="ltr" value={platSettings.platform_tax_id || ''} onChange={(e) => setPlatSettings((p) => ({ ...p, platform_tax_id: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">مدة الاحتفاظ ببيانات المشترين PII (بالأيام)</label>
              <input type="number" className="of-input" value={platSettings.pii_retention_days || '30'} onChange={(e) => setPlatSettings((p) => ({ ...p, pii_retention_days: e.target.value }))} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={platSettings.require_client_approval === '1'}
                onChange={(e) => setPlatSettings((p) => ({ ...p, require_client_approval: e.target.checked ? '1' : '0' }))}
              />
              <span>إلزام موافقة الإدارة قبل تفعيل التجار الجدد</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={platSettings.require_email_verification === '1'}
                onChange={(e) => setPlatSettings((p) => ({ ...p, require_email_verification: e.target.checked ? '1' : '0' }))}
              />
              <span>إلزام توثيق البريد الإلكتروني قبل الدفع والربط</span>
            </label>
            <button type="submit" className="rounded-xl bg-[#0B57A4] px-5 py-2.5 text-xs font-bold text-white">حفظ الإعدادات</button>
          </form>

          <section className="of-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base">النسخ الاحتياطي المشفّر</h2>
              <div className="flex gap-2">
                <button type="button" onClick={() => void runAction(async () => {
                  const r = await api.post<{ ok?: boolean; error?: string }>('/api/owner/backups/test-s3', {});
                  if (!r.ok) throw new ApiError(500, r.error || 'فشل الاتصال بـ S3');
                }, 'نجح اختبار اتصال S3 ✓')} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-bold">
                  اختبار S3
                </button>
                <button type="button" onClick={() => void runAction(async () => { await api.post('/api/owner/backup', {}); }, 'تم إنشاء نسخة احتياطية جديدة ✓')} className="rounded-lg bg-[#0B57A4] px-3 py-1.5 text-xs font-bold text-white">
                  إنشاء نسخة الآن
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">لا توجد نسخ احتياطية محفوظة محليًا بعد.</p>
              ) : (
                backups.map((b, i) => (
                  <div key={b.filename || b.file || i} className="rounded-xl border border-[var(--border)] p-3 flex justify-between text-xs">
                    <span className="font-mono-num" dir="ltr">{b.filename || b.file}</span>
                    <span className="text-[var(--muted)]">{b.encrypted ? 'مشفّر ✓' : 'خام'} · {fmtDate(b.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'audit' && (
        <div className="of-card overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[var(--surface-alt)] text-xs">
              <tr>
                <th className="p-3">المنفّذ</th>
                <th className="p-3">الدور</th>
                <th className="p-3">الإجراء</th>
                <th className="p-3">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {audit.map((a) => (
                <tr key={a.id}>
                  <td className="p-3 font-bold">{a.actorName}</td>
                  <td className="p-3 text-xs">{a.actorRole}</td>
                  <td className="p-3 font-mono-num text-xs" dir="ltr">{a.action}</td>
                  <td className="p-3 text-xs text-[var(--muted)]">{fmtDate(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
