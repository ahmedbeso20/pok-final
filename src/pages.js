'use strict';
// صفحات HTML تُولَّد على الخادم للطباعة: الفاتورة الضريبية المبسطة وبوالص الشحن
const { esc, egp, fmt, round2 } = require('./util');
const { MARKETS, PLANS, GATEWAY_METHODS, COD, VAT } = require('./domain');
const { generateQrSvg } = require('./qr');

const FONTS_LINK = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@700;800;900&family=Cairo:wght@400;600;700;800&family=IBM+Plex+Mono:wght@500;600;700&display=swap" rel="stylesheet">`;

const CSS = `*{box-sizing:border-box}
body{font:14.5px/1.7 'Cairo',system-ui,sans-serif;margin:0;padding:36px 24px;color:#0B1D33;background:#F6F8FC;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.sheet{max-width:780px;margin:0 auto 20px;background:#FFFFFF;border:1px solid #E2E9F3;border-radius:20px;padding:34px 36px 32px;position:relative;overflow:hidden;box-shadow:0 14px 34px -8px rgba(11,87,164,0.12),0 4px 12px -2px rgba(11,29,51,0.05)}
.sheet::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:linear-gradient(120deg,#0B57A4 0%,#0EA5C6 100%)}
h1{font-family:'Alexandria','Cairo',sans-serif;margin:0 0 6px;font-size:24px;font-weight:900;color:#0B1D33;letter-spacing:-0.015em}
h2{font-family:'Alexandria','Cairo',sans-serif;margin:0 0 4px;font-size:17.5px;font-weight:800;color:#0B1D33}
.mu{color:#5E7590;font-size:13.5px}
.mono{font-family:'IBM Plex Mono',ui-monospace,monospace}
.row{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}
.divider{border:0;border-top:1.5px dashed #CBD7E6;margin:22px 0}
table{width:100%;border-collapse:collapse;margin:22px 0 20px;border-radius:12px;overflow:hidden}
th,td{padding:11px 14px;border-bottom:1px solid #E2E9F3;text-align:start;font-size:14px}
thead th{background:#EDF2F8;color:#334E68;font-size:12.5px;font-weight:800;border-bottom:1px solid #CBD7E6}
tbody td{color:#0B1D33}
tfoot td{color:#334E68;font-weight:600}
.tot td{font-family:'Alexandria','Cairo',sans-serif;font-weight:900;font-size:15.5px;color:#0B1D33;border-bottom:0;border-top:1.5px solid #CBD7E6;padding-top:14px}
.btn{font-family:'Cairo',system-ui,sans-serif;font-size:14px;font-weight:700;border:0;border-radius:12px;background:linear-gradient(135deg,#0EA5C6 0%,#0B57A4 100%);color:#FFFFFF;padding:11px 24px;cursor:pointer;box-shadow:0 10px 24px -8px rgba(11,87,164,0.45);transition:filter .15s ease,transform .15s ease}
.btn:hover{filter:brightness(1.06);transform:translateY(-1px)}
.labels{display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:840px;margin:0 auto}
.label{background:#FFFFFF;border:2px dashed #0B1D33;border-radius:14px;padding:16px 18px;break-inside:avoid;box-shadow:0 2px 8px -2px rgba(11,29,51,0.06)}
.label b.big{font-family:'Alexandria','Cairo',sans-serif;font-size:20px;font-weight:900;color:#0B1D33}
.cod{margin-top:10px;padding:6px 12px;background:#0B1D33;color:#FFFFFF;border-radius:9px;font-family:'Alexandria','Cairo',sans-serif;font-weight:800;display:inline-block}
.qr-box{border:1px solid #E2E9F3;border-radius:14px;padding:12px 14px;background:#F6F8FC;text-align:center;display:inline-flex;flex-direction:column;align-items:center;gap:6px;min-width:136px}
.qr-box svg{display:block;width:108px;height:108px}
.qr-lbl{font-size:11.5px;font-weight:800;color:#0B57A4}
.stamp{border:1.5px dashed #0B57A4;color:#0B57A4;background:#E6F2FD;border-radius:9px;padding:5px 14px;font-weight:800;font-size:12px;display:inline-block}
.stamp-ok{border-color:#047857;color:#047857;background:#E6F7F1}
.footer-bar{margin-top:18px;padding-top:18px;border-top:1px solid #E2E9F3;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.meta-card{display:flex;flex-direction:column;gap:4px}
@media print{body{background:#fff;padding:0}.sheet{border:0;border-radius:0;padding:0;margin:0;box-shadow:none}.sheet::before{display:none}.no-print{display:none!important}}`;

const page = (title, body) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${FONTS_LINK}<style>${CSS}</style></head><body>${body}<script src="/js/print.js"></script></body></html>`;
const date = (iso) => new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Africa/Cairo' });

function invoicePage(o, items, store) {
  const preTax = round2(o.total / (1 + VAT));
  const vat = round2(o.total - preTax);
  const rows = items.length
    ? items.map((i) => `<tr><td><b>${esc(i.name)}</b></td><td>${fmt(i.qty, 0)}</td><td>${egp(i.price)}</td><td><b>${egp(i.price * i.qty)}</b></td></tr>`).join('')
    : `<tr><td colspan="4">${esc(o.items)}</td></tr>`;

  const qrData = `${store.store_name}|${store.tax_id || 'N/A'}|${o.created_at}|${o.total}|${vat}`;
  const qrSvg = generateQrSvg(qrData);

  return page(`فاتورة تجارية مبسطة #${o.no}`, `
<div class="sheet">
  <div class="row" style="align-items:flex-start">
    <div class="meta-card">
      <h1>${esc(store.store_name)}</h1>
      <div class="mu">${store.tax_id ? `الرقم الضريبي: <span class="mono" dir="ltr" style="color:#0B1D33;font-weight:700">${esc(store.tax_id)}</span>` : '<span class="stamp">فاتورة تجارية مبسطة</span>'}</div>
      ${store.phone && !String(store.phone).startsWith('demo-') ? `<div class="mu">الهاتف: <span class="mono" dir="ltr">${esc(store.phone)}</span></div>` : ''}
    </div>
    <div class="meta-card" style="text-align:end;align-items:flex-end">
      <h2>فاتورة تجارية مبسطة</h2>
      <div class="mu">رقم الفاتورة: <b>#${fmt(o.no, 0).replace(/[٬,]/g, '')}</b></div>
      <div class="mu">التاريخ: ${date(o.created_at)}</div>
      <div style="margin-top:6px"><span class="stamp">جاهزة للطباعة والأرشفة</span></div>
    </div>
  </div>

  <hr class="divider">

  <div class="row" style="align-items:center">
    <div class="meta-card" style="flex:1;min-width:260px">
      <div style="font-size:15px"><b>العميل:</b> ${esc(o.customer)} — ${esc(o.gov)}${o.phone ? ` — <span class="mono" dir="ltr" style="color:#334E68;font-size:13.5px">${esc(o.phone)}</span>` : ''}</div>
      ${o.address ? `<div class="mu">العنوان: ${esc(o.address)}</div>` : ''}
      <div class="mu">المنصة: <b style="color:#0B1D33">${esc(MARKETS[o.market]?.name || '')}</b> · الدفع: <b style="color:#0B1D33">${esc(o.pay)}</b> · الشحن: <b style="color:#0B1D33">${esc(o.courier)}</b></div>
    </div>
    <div class="qr-box">
      ${qrSvg}
      <div class="qr-lbl">رمز التحقق QR</div>
    </div>
  </div>

  <table>
    <thead><tr><th>البيان</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr><td colspan="3">القيمة قبل الضريبة</td><td>${egp(preTax)}</td></tr>
      <tr><td colspan="3">ضريبة القيمة المضافة (١٤٪)</td><td>${egp(vat)}</td></tr>
      <tr class="tot"><td colspan="3">الإجمالي شامل الضريبة (EGP)</td><td>${egp(o.total)}</td></tr>
    </tfoot>
  </table>

  <div class="footer-bar">
    <p class="mu" style="font-size:12px;margin:0;flex:1;min-width:260px;line-height:1.6">
      فاتورة تجارية مبسطة لأغراض التوصيل والأرشفة الداخلية، والأسعار شاملة ضريبة القيمة المضافة (١٤٪). إصدار الإيصالات الإلكترونية الرسمية على منظومة مصلحة الضرائب (ETA) يتم عبر بوابة التاجر الضريبية.
    </p>
    <button class="btn no-print" data-print>طباعة / حفظ PDF</button>
  </div>
</div>`);
}

function awbPage(orders, store) {
  const labels = orders.map((o) => `
<div class="label">
  <div class="row" style="margin-bottom:6px"><b class="big">#${fmt(o.no, 0).replace(/[٬,]/g, '')}</b><span class="stamp">${esc(o.courier)}</span></div>
  <div><b>${esc(o.customer)}</b>${o.phone ? ` — <span class="mono" dir="ltr">${esc(o.phone)}</span>` : ''}</div>
  <div style="color:#334E68">${esc(o.gov)}${o.address ? ` — ${esc(o.address)}` : ''}</div>
  <div class="mu" style="margin-top:4px">${esc(o.items)}</div>
  ${o.pay === COD ? `<div class="cod">المطلوب تحصيله: ${egp(o.total)}</div>` : '<div class="stamp stamp-ok" style="margin-top:10px">مدفوع مسبقًا</div>'}
  <div class="mu" style="margin-top:8px;font-size:12px">المرسل: <b>${esc(store.store_name)}</b></div>
</div>`).join('');
  return page('بوالص الشحن', `
<div class="no-print" style="max-width:840px;margin:0 auto 16px;display:flex;justify-content:space-between;align-items:center">
  <h2 style="margin:0">بوالص الشحن الجاهزة للطباعة</h2>
  <button class="btn" data-print>طباعة ${fmt(orders.length, 0)} بوليصة</button>
</div>
${orders.length ? `<div class="labels">${labels}</div>` : '<div class="sheet"><h2>لا توجد طلبات قيد التجهيز حاليًا</h2><p class="mu">ستظهر هنا بوالص الطلبات الجديدة فور تسجيلها.</p></div>'}`);
}

function subscriptionReceiptPage(pay, store, platform = {}) {
  const planName = (PLANS[pay.plan] || PLANS.pro).name;
  const methodName = (GATEWAY_METHODS[pay.method] || GATEWAY_METHODS.card).name;
  const cycleLabel = pay.cycle === 'yearly' ? 'اشتراك سنوي (١٢ شهرًا)' : 'اشتراك شهري (٣٠ يومًا)';
  const preTax = round2(pay.amount - pay.vat);
  const platformName = String(platform.platform_name || 'OrderFlow').trim() || 'OrderFlow';
  const legalName = String(platform.platform_legal_name || platformName).trim() || platformName;
  const platformTaxId = String(platform.platform_tax_id || '').trim();
  const qrData = `${legalName}|${platformTaxId || 'N/A'}|${pay.tx_ref}|${pay.created_at}|${pay.amount}|${pay.vat}`;
  const qrSvg = generateQrSvg(qrData);

  return page(`إيصال دفع وفاتورة ضريبية للاشتراك #${pay.tx_ref}`, `
<div class="sheet">
  <div class="row" style="align-items:flex-start">
    <div class="meta-card">
      <h1>${esc(legalName)}</h1>
      <div class="mu">${platformTaxId ? `الرقم الضريبي للمنصة: <span class="mono" dir="ltr" style="color:#0B1D33;font-weight:700">${esc(platformTaxId)}</span> · ` : ''}بوابة الدفع الإلكتروني الآمن</div>
      <div class="mu">إلى المتجر المشترك: <b style="color:#0B1D33">${esc(store.store_name)}</b>${store.tax_id ? ` (ب.ض: <span class="mono" dir="ltr">${esc(store.tax_id)}</span>)` : ''}</div>
    </div>
    <div class="meta-card" style="text-align:end;align-items:flex-end">
      <h2>إيصال سداد اشتراك ضريبي (E-Receipt)</h2>
      ${pay.receipt_no ? `<div class="mu">رقم الإيصال المتسلسل: <span class="mono" dir="ltr"><b>OF-RCP-${String(pay.receipt_no).padStart(6, '0')}</b></span></div>` : ''}
      <div class="mu">رقم العملية المرجعي: <span class="mono" dir="ltr"><b>${esc(pay.tx_ref)}</b></span></div>
      <div class="mu">تاريخ السداد: ${date(pay.created_at)}</div>
      <div style="margin-top:6px"><span class="stamp stamp-ok">مدفوع ومفعَّل ✓</span></div>
    </div>
  </div>

  <hr class="divider">

  <div class="row" style="align-items:center">
    <div class="meta-card" style="flex:1;min-width:260px">
      <div style="font-size:15px"><b>الباقة المفعّلة:</b> ${esc(planName)} — ${cycleLabel}</div>
      <div class="mu"><b>وسيلة السداد:</b> ${esc(methodName)} ${pay.payer_info ? `(<span class="mono" dir="ltr">${esc(pay.payer_info)}</span>)` : ''}</div>
      <div class="mu"><b>فترة سريان الاشتراك:</b> من ${date(pay.period_start)} حتى ${date(pay.period_end)}</div>
    </div>
    <div class="qr-box">
      ${qrSvg}
      <div class="qr-lbl">تحقق ضريبي QR</div>
    </div>
  </div>

  <table>
    <thead><tr><th>البيان</th><th>الدورة</th><th>القيمة قبل الخصم</th><th>الخصم</th><th>الصافي</th></tr></thead>
    <tbody>
      <tr>
        <td><b>${esc(planName)}</b> — اشتراك منصة ${esc(platformName)}</td>
        <td>${cycleLabel}</td>
        <td>${egp(round2(pay.amount + pay.discount))}</td>
        <td>${pay.discount > 0 ? `− ${egp(pay.discount)} (${esc(pay.coupon)})` : '—'}</td>
        <td><b>${egp(pay.amount)}</b></td>
      </tr>
    </tbody>
    <tfoot>
      <tr><td colspan="4">القيمة الخاضعة للضريبة (قبل ق.م)</td><td>${egp(preTax)}</td></tr>
      <tr><td colspan="4">ضريبة القيمة المضافة (١٤٪ مشمولة)</td><td>${egp(pay.vat)}</td></tr>
      <tr class="tot"><td colspan="4">الإجمالي المسدَّد عبر بوابة الدفع (EGP)</td><td>${egp(pay.amount)}</td></tr>
    </tfoot>
  </table>

  <div class="footer-bar">
    <p class="mu" style="font-size:12px;margin:0;flex:1;min-width:260px;line-height:1.6">
      تمت عملية الدفع بنجاح عبر شباك الدفع الإلكتروني المؤمّن لـ ${esc(legalName)}. يُعدّ هذا المستند إيصال سداد رسمي وفاتورة ضريبية مبسطة لاشتراك البرمجيات كخدمة (SaaS).
    </p>
    <button class="btn no-print" data-print>طباعة / حفظ الإيصال PDF</button>
  </div>
</div>`);
}

module.exports = { invoicePage, awbPage, subscriptionReceiptPage, generateQrSvg };
