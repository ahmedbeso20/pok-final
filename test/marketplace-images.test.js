'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const {
  cleanMarketplaceImageUrl,
  extractMarketplaceImage,
  extractAmazonCatalogMainImage
} = require('../src/connectors');

class Client {
  constructor(base, ip = '10.88.2.1') {
    this.base = base;
    this.ip = ip;
    this.cookie = '';
  }
  async call(method, path, body) {
    const headers = { 'x-forwarded-for': this.ip, 'x-requested-with': 'omniarab' };
    if (this.cookie) headers.cookie = this.cookie;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(this.base + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const sc = res.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    return { status: res.status, data: await res.json() };
  }
  get(p) { return this.call('GET', p); }
  post(p, b) { return this.call('POST', p, b); }
  put(p, b) { return this.call('PUT', p, b); }
}

function mockJson(status, data, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (k) => {
        const key = Object.keys(headers).find((h) => h.toLowerCase() === k.toLowerCase());
        return key ? headers[key] : '';
      }
    },
    text: async () => JSON.stringify(data),
    json: async () => data
  };
}

test('Marketplace image helpers extract highest-priority MAIN/primary HTTPS product images and reject unsafe URLs', () => {
  assert.equal(cleanMarketplaceImageUrl('https://m.media-amazon.com/images/I/71abc.jpg'), 'https://m.media-amazon.com/images/I/71abc.jpg');
  assert.equal(cleanMarketplaceImageUrl('//f.nooncdn.com/p/v1/n123.jpg'), 'https://f.nooncdn.com/p/v1/n123.jpg');
  assert.equal(cleanMarketplaceImageUrl('https://127.0.0.1/hack.jpg'), '');
  assert.equal(cleanMarketplaceImageUrl('data:image/svg+xml,<svg/>'), '');

  // Amazon Catalog Items v2022-04-01 prefers MAIN variant + highest width
  const amzImg = extractAmazonCatalogMainImage({
    asin: 'B09TEST123',
    images: [{
      marketplaceId: 'ARBP9OOSHTCHU',
      images: [
        { variant: 'PT01', link: 'https://m.media-amazon.com/images/I/side.jpg', width: 1500 },
        { variant: 'MAIN', link: 'https://m.media-amazon.com/images/I/main-sm.jpg', width: 300 },
        { variant: 'MAIN', link: 'https://m.media-amazon.com/images/I/main-hi.jpg', width: 1200 }
      ]
    }]
  });
  assert.equal(amzImg, 'https://m.media-amazon.com/images/I/main-hi.jpg');

  // Jumia / Trendyol / Noon / Kenzz formats
  assert.equal(
    extractMarketplaceImage({ images: [{ url: 'https://eg.jumia.is/2.jpg', primary: false }, { url: 'https://eg.jumia.is/1.jpg', primary: true }] }),
    'https://eg.jumia.is/1.jpg'
  );
  assert.equal(
    extractMarketplaceImage({ images: [{ url: 'https://cdn.dsmcdn.com/ty101/product.jpg' }] }),
    'https://cdn.dsmcdn.com/ty101/product.jpg'
  );
  assert.equal(
    extractMarketplaceImage({ image_url: 'https://f.nooncdn.com/p/pzsku/noon-item.jpg' }),
    'https://f.nooncdn.com/p/pzsku/noon-item.jpg'
  );
});

test('Amazon SP-API & Noon syncs persist real marketplace product photos onto products, orders, and dashboard', async () => {
  const AMZ_IMG = 'https://m.media-amazon.com/images/I/71RealAmazonPhoto._AC_SL1500_.jpg';
  const NOON_IMG = 'https://f.nooncdn.com/p/pzsku/RealNoonPhoto.jpg';

  const mockFetch = async (url) => {
    const u = String(url);
    // Amazon LWA Token
    if (u.includes('api.amazon.com/auth/o2/token')) {
      return mockJson(200, { access_token: 'Atza|mock-token', expires_in: 3600 });
    }
    // Amazon Orders v0
    if (u.includes('/orders/v0/orders?')) {
      return mockJson(200, {
        payload: {
          Orders: [{
            AmazonOrderId: '408-1112223-4445556',
            OrderStatus: 'Unshipped',
            FulfillmentChannel: 'AFN',
            PaymentMethod: 'COD',
            OrderTotal: { Amount: '680.00' },
            PurchaseDate: new Date().toISOString(),
            ShippingAddress: { Name: 'أحمد سامي', City: 'القاهرة', Phone: '01099887766' }
          }]
        }
      });
    }
    if (u.includes('/orders/v0/orders/408-1112223-4445556/orderItems')) {
      return mockJson(200, {
        payload: {
          OrderItems: [{
            SellerSKU: 'AMZ-PB-20K',
            ASIN: 'B09AMZPB20',
            Title: 'باور بانك أمازون الأصلي',
            QuantityOrdered: 1,
            ItemPrice: { Amount: '680.00' }
          }]
        }
      });
    }
    // Amazon FBA Inventory Summaries
    if (u.includes('/fba/inventory/v1/summaries')) {
      return mockJson(200, {
        payload: {
          inventorySummaries: [{
            sellerSku: 'AMZ-PB-20K',
            asin: 'B09AMZPB20',
            productName: 'باور بانك أمازون الأصلي',
            totalQuantity: 18
          }]
        }
      });
    }
    // Amazon Catalog Items v2022-04-01 (batch ASIN images)
    if (u.includes('/catalog/2022-04-01/items')) {
      return mockJson(200, {
        items: [{
          asin: 'B09AMZPB20',
          images: [{
            marketplaceId: 'ARBP9OOSHTCHU',
            images: [{ variant: 'MAIN', link: AMZ_IMG, width: 1500 }]
          }]
        }]
      });
    }
    // Noon Login + Stock + Orders
    if (u.includes('/identity/public/v1/api/login')) {
      return mockJson(200, { token: 'noon-tok' });
    }
    if (u.includes('/stock/v1/stock-list')) {
      return mockJson(200, {
        items: [{
          partner_sku: 'NOON-SW-01',
          title: 'ساعة نون الذكية الأصلية',
          sale_price: 950,
          quantity: 14,
          image_url: NOON_IMG
        }]
      });
    }
    if (u.includes('/fbpi/v1/orders/search')) {
      return mockJson(200, {
        orders: [{
          fbpi_order_nr: 'NEGG-9001',
          status: 'shipped',
          customer_name: 'سلمى طارق',
          city: 'الجيزة',
          total_amount: 950,
          payment_method: 'COD',
          items: [{ partner_sku: 'NOON-SW-01', title: 'ساعة نون الذكية الأصلية', quantity: 1, unit_price: 950 }]
        }]
      });
    }
    return mockJson(404, { error: 'not mocked' });
  };

  const app = createApp({
    dbFile: ':memory:',
    fetch: mockFetch,
    dnsLookup: async () => [{ address: '52.94.236.248', family: 4 }],
    ownerEmail: 'owner@test.eg',
    ownerPhone: '01000000001',
    ownerPassword: 'OwnerStrongPassword#2026!'
  });
  const srv = app.server.listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    // 1) Demo account has real studio product photos (zero SVG icons) on products AND orders!
    const demo = new Client(base, '10.88.2.2');
    const demoAuth = await demo.post('/api/auth/demo', {});
    assert.equal(demoAuth.status, 200);
    const demoProds = await demo.get('/api/products');
    assert.ok(demoProds.data.products.length >= 7);
    for (const p of demoProds.data.products) {
      assert.match(p.image, /^\/assets\/products\/.+\.jpg$/, `Seed product ${p.sku} should use real studio photo`);
    }
    const demoOrds = await demo.get('/api/orders?limit=5');
    assert.ok(demoOrds.data.items.length > 0);
    for (const o of demoOrds.data.items) {
      assert.match(o.itemImage, /^\/assets\/products\/.+\.jpg$/, `Order #${o.no} should include real product itemImage`);
      assert.ok(Array.isArray(o.itemImages) && o.itemImages.length >= 1);
    }
    const demoDash = await demo.get('/api/dashboard?range=30');
    assert.ok(demoDash.data.recent.length > 0);
    assert.match(demoDash.data.recent[0].itemImage, /^\/assets\/products\/.+\.jpg$/);

    // 2) Real merchant syncing Amazon SP-API & Noon Partners API
    const merchant = new Client(base, '10.88.2.3');
    await merchant.post('/api/auth/register', {
      store: 'متجر الصور الحقيقية',
      fullName: 'محمود عادل',
      email: 'realimg@store.eg',
      phone: '01022334455',
      password: 'MerchantStrong#2026!',
      termsAccepted: true
    });
    // Approve merchant directly in memory DB for fast test
    app.db.prepare("UPDATE users SET status = 'active', plan = 'pro' WHERE email = 'realimg@store.eg'").run();
    const loginRes = await merchant.post('/api/auth/login', { id: 'realimg@store.eg', password: 'MerchantStrong#2026!' });
    assert.equal(loginRes.status, 200);

    // Save & sync Amazon SP-API
    const saveAmz = await merchant.put('/api/integrations/connections/a', {
      credentials: {
        sellerId: 'A1TESTSELLER',
        marketplaceId: 'ARBP9OOSHTCHU',
        clientId: 'amzn1.client.test',
        clientSecret: 'amzn1.secret.test',
        refreshToken: 'Atzr|mock-refresh'
      },
      environment: 'production',
      enabled: true
    });
    assert.equal(saveAmz.status, 200);
    const syncAmz = await merchant.post('/api/integrations/connections/a/sync', {});
    assert.equal(syncAmz.status, 200);
    assert.equal(syncAmz.data.ok, true);

    // Save & sync Noon Partners API
    const saveNoon = await merchant.put('/api/integrations/connections/n', {
      credentials: {
        projectCode: 'PRJ99',
        keyId: 'noon_key_1',
        privateKey: 'noon-hmac-secret-12345'
      },
      environment: 'production',
      enabled: true
    });
    assert.equal(saveNoon.status, 200);
    const syncNoon = await merchant.post('/api/integrations/connections/n/sync', {});
    assert.equal(syncNoon.status, 200);
    assert.equal(syncNoon.data.ok, true);

    // Verify products received exact Amazon & Noon CDN photos!
    const prodsRes = await merchant.get('/api/products');
    const amzProd = prodsRes.data.products.find((p) => p.sku === 'AMZ-PB-20K');
    const noonProd = prodsRes.data.products.find((p) => p.sku === 'NOON-SW-01');
    assert.equal(amzProd?.image, AMZ_IMG);
    assert.equal(noonProd?.image, NOON_IMG);

    // Verify orders & dashboard recent orders carry the exact Amazon & Noon CDN photos!
    const ordsRes = await merchant.get('/api/orders');
    const amzOrd = ordsRes.data.items.find((o) => o.externalRef === '408-1112223-4445556');
    const noonOrd = ordsRes.data.items.find((o) => o.externalRef === 'NEGG-9001');
    assert.equal(amzOrd?.itemImage, AMZ_IMG);
    assert.equal(noonOrd?.itemImage, NOON_IMG);

    const dashRes = await merchant.get('/api/dashboard?range=30');
    assert.ok(dashRes.data.recent.some((o) => o.itemImage === AMZ_IMG));
    assert.ok(dashRes.data.recent.some((o) => o.itemImage === NOON_IMG));
  } finally {
    srv.close();
    app.close();
  }
});

test('POST /api/products/fetch-marketplace-image extracts Amazon hiRes / JSON-LD image safely and blocks SSRF', async () => {
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('amazon.eg/dp/B09EXAMPLE')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
        text: async () => `<html><head><title>سماعة أصلية من أمازون</title></head><body><img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/81HighResProduct._AC_SL1500_.jpg" src="https://m.media-amazon.com/images/I/small.jpg"></body></html>`
      };
    }
    if (u.includes('noon.com/egypt-en/product')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
        text: async () => `<html><head><meta property="og:title" content="شاحن نون السريع"><script type="application/ld+json">{"@type":"Product","image":["https://f.nooncdn.com/p/v1/noon-hd.jpg"]}</script></head></html>`
      };
    }
    return mockJson(404, {});
  };

  const app = createApp({
    dbFile: ':memory:',
    fetch: mockFetch,
    dnsLookup: async (host) => {
      if (host.includes('internal')) return [{ address: '127.0.0.1', family: 4 }];
      return [{ address: '93.184.216.34', family: 4 }];
    }
  });
  const srv = app.server.listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    const cli = new Client(base, '10.88.2.9');
    await cli.post('/api/auth/demo', {});

    const amz = await cli.post('/api/products/fetch-marketplace-image', { url: 'https://www.amazon.eg/dp/B09EXAMPLE' });
    assert.equal(amz.status, 200);
    assert.equal(amz.data.marketplace, 'amazon');
    assert.equal(amz.data.imageUrl, 'https://m.media-amazon.com/images/I/81HighResProduct._AC_SL1500_.jpg');
    assert.equal(amz.data.title, 'سماعة أصلية من أمازون');

    const noon = await cli.post('/api/products/fetch-marketplace-image', { url: 'https://www.noon.com/egypt-en/product' });
    assert.equal(noon.status, 200);
    assert.equal(noon.data.marketplace, 'noon');
    assert.equal(noon.data.imageUrl, 'https://f.nooncdn.com/p/v1/noon-hd.jpg');

    const ssrf = await cli.post('/api/products/fetch-marketplace-image', { url: 'https://127.0.0.1/secret.jpg' });
    assert.equal(ssrf.status, 400);
  } finally {
    srv.close();
    app.close();
  }
});
