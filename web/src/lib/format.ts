export function fmtEGP(amount: number | string | null | undefined): string {
  const n = Number(amount || 0);
  return `${Math.round(n).toLocaleString('ar-EG')} ج.م`;
}

export function fmtEGPExact(amount: number | string | null | undefined): string {
  const n = Number(amount || 0);
  return `${n.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`;
}

export function fmtNum(value: number | string | null | undefined): string {
  return Number(value || 0).toLocaleString('ar-EG');
}

export function fmtOrderNo(no: number | string | null | undefined): string {
  return `#${Number(no || 0).toLocaleString('ar-EG')}`;
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
}

export const MARKET_NAMES: Record<string, string> = {
  a: 'أمازون مصر',
  n: 'نون مصر',
  j: 'جوميا مصر',
  t: 'ترينديول',
  k: 'كنز'
};

export const MARKET_META: Record<
  string,
  { name: string; short: string; letter: string; bg: string; text: string; bar: string }
> = {
  a: { name: 'أمازون مصر', short: 'أمازون', letter: 'أ', bg: '#232F3E', text: '#FFFFFF', bar: '#232F3E' },
  n: { name: 'نون مصر', short: 'نون', letter: 'ن', bg: '#F5C400', text: '#201400', bar: '#F5C400' },
  j: { name: 'جوميا مصر', short: 'جوميا', letter: 'ج', bg: '#F68B1E', text: '#FFFFFF', bar: '#F68B1E' },
  t: { name: 'ترينديول', short: 'ترينديول', letter: 'ت', bg: '#F27A1A', text: '#FFFFFF', bar: '#F27A1A' },
  k: { name: 'كنز', short: 'كنز', letter: 'ك', bg: '#0F766E', text: '#FFFFFF', bar: '#0F766E' }
};

export const ORDER_STATUS_LABELS: Record<number, { label: string; tone: string; badgeClass: string }> = {
  0: {
    label: 'قيد التجهيز',
    tone: 'of-badge of-badge-warn',
    badgeClass: 'of-badge of-badge-warn'
  },
  1: {
    label: 'تم الشحن',
    tone: 'of-badge of-badge-primary',
    badgeClass: 'of-badge of-badge-primary'
  },
  2: {
    label: 'تم التسليم',
    tone: 'of-badge of-badge-ok',
    badgeClass: 'of-badge of-badge-ok'
  },
  3: {
    label: 'مرتجع',
    tone: 'of-badge of-badge-danger',
    badgeClass: 'of-badge of-badge-danger'
  },
  4: {
    label: 'ملغى',
    tone: 'of-badge of-badge-danger',
    badgeClass: 'of-badge of-badge-danger'
  }
};

export function approvalMeta(status?: string): { label: string; badgeClass: string } {
  if (status === 'approved') return { label: 'معتمد', badgeClass: 'of-badge of-badge-ok' };
  if (status === 'rejected') return { label: 'مرفوض', badgeClass: 'of-badge of-badge-danger' };
  return { label: 'قيد المراجعة', badgeClass: 'of-badge of-badge-warn' };
}

export function stockMeta(stock: number): { label: string; badgeClass: string; level: 'low' | 'warn' | 'ok' } {
  if (stock <= 5) return { label: 'منخفض جدًا', badgeClass: 'of-badge of-badge-danger', level: 'low' };
  if (stock <= 15) return { label: 'قارب النفاذ', badgeClass: 'of-badge of-badge-warn', level: 'warn' };
  return { label: 'متوفر', badgeClass: 'of-badge of-badge-ok', level: 'ok' };
}
