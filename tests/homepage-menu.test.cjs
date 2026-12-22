const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

function loadModule(relativePath, mocks) {
  const filename = path.resolve(__dirname, '..', relativePath);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = module.paths;
  const originalRequire = mod.require.bind(mod);
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : originalRequire(id);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  mod._compile(source, filename);
  return mod.exports;
}

const initial = {
  id: 'cake', section: 'cakes', kind: 'cakes', name: 'Cake',
  description: 'Original', image: '/cake.jpg', originalPrice: 100, offerPrice: 80,
};
const menuModule = loadModule('lib/menu.ts', { '@/lib/utils': { slugify: (value) => value.toLowerCase().replaceAll(' ', '-') } });

function setup() {
  let value = null;
  let fail = false;
  let stale = false;
  const store = {
    setFailure(v) { fail = v; },
    setStale(v) { stale = v; },
    getValue() { return value; },
    from() {
      let action = 'read';
      let next;
      const query = {
        select() { return query; },
        eq() { return query; },
        update(v) { action = 'update'; next = v.value; return query; },
        async insert(v) {
          if (fail || value !== null) return { error: new Error('insert failed') };
          value = v.value;
          return { error: null };
        },
        async maybeSingle() {
          if (fail) return { data: null, error: new Error('database unavailable') };
          if (action === 'read') return { data: value === null ? null : { value }, error: null };
          if (stale) return { data: null, error: null };
          value = next;
          return { data: { key: 'homepage_menu' }, error: null };
        },
      };
      return query;
    },
  };
  const homepage = loadModule('lib/homepage-menu.ts', {
    react: { cache: (fn) => fn },
    '@/lib/supabase/admin': { db: () => store },
    '@/lib/menu': { DEFAULT_MENU: [initial], DEFAULT_SECTIONS: menuModule.DEFAULT_SECTIONS },
  });
  let authorized = true;
  const actions = loadModule('app/admin/(panel)/homepage/actions.ts', {
    'next/cache': { revalidatePath() {} },
    '@/lib/auth': { requireAdmin: async () => { if (!authorized) throw new Error('denied'); } },
    '@/lib/flash': {
      done: (_path, message) => { throw new Error(`saved:${message}`); },
      fail: (_path, message) => { throw new Error(`error:${message}`); },
    },
    '@/lib/homepage-menu': homepage,
    '@/lib/menu': menuModule,
    '@/lib/supabase/admin': { db: () => store },
  });
  return { store, homepage, actions, deny() { authorized = false; } };
}

function form(overrides = {}) {
  const fd = new FormData();
  const values = {
    id: 'cake', section: 'cakes', name: 'New cake', description: 'Updated',
    images: JSON.stringify(['https://example.com/new.jpg']), originalPrice: '120', offerPrice: '90',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

test('homepage items can be edited, added and removed without losing the initial menu', async () => {
  const { store, homepage, actions } = setup();
  assert.equal((await homepage.getHomepageMenu())[0].name, 'Cake');
  await assert.rejects(actions.saveHomepageItem(form()), /saved:/);
  assert.equal(store.getValue()[0].name, 'New cake');
  assert.equal((await homepage.getHomepageMenu())[0].offerPrice, 90);
  await assert.rejects(actions.saveHomepageItem(form({ id: '', section: 'combos', contains_wine: 'on' })), /saved:/);
  assert.equal(store.getValue().length, 2);
  assert.equal(store.getValue()[1].kind, 'wines');
  const remove = new FormData();
  remove.set('id', 'cake');
  await assert.rejects(actions.deleteHomepageItem(remove), /saved:/);
  assert.equal(store.getValue().length, 1);
});

test('homepage items preserve legacy images and save up to five ordered images', async () => {
  const { store, homepage, actions } = setup();
  assert.equal((await homepage.getHomepageMenu())[0].image, '/cake.jpg');
  const images = ['/first.jpg', '/second.jpg', '/third.jpg', '/fourth.jpg', '/fifth.jpg'];
  await assert.rejects(actions.saveHomepageItem(form({ images: JSON.stringify(images) })), /saved:/);
  assert.deepEqual(store.getValue()[0].images, images);
  assert.equal(store.getValue()[0].image, images[0]);
  assert.deepEqual((await homepage.getHomepageMenu())[0].images, images);

  const reordered = [images[1], images[0]];
  await assert.rejects(actions.saveHomepageItem(form({ images: JSON.stringify(reordered) })), /saved:/);
  assert.deepEqual(store.getValue()[0].images, reordered);
  assert.equal(store.getValue()[0].image, reordered[0]);
});

test('homepage items reject missing, invalid and excessive images', async () => {
  const { store, actions } = setup();
  await assert.rejects(actions.saveHomepageItem(form({ images: '[]' })), /at least one image/);
  await assert.rejects(actions.saveHomepageItem(form({ images: JSON.stringify(['/valid.jpg', 'javascript:alert(1)']) })), /valid image/);
  await assert.rejects(actions.saveHomepageItem(form({ images: JSON.stringify(Array(6).fill('/cake.jpg')) })), /up to 5 images/);
  assert.equal(store.getValue(), null);
});

test('invalid input, stale updates, database failures and unauthorized edits fail closed', async () => {
  const { store, homepage, actions, deny } = setup();
  await assert.rejects(actions.saveHomepageItem(form({ offerPrice: '200' })), /Offer price/);
  await assert.rejects(actions.saveHomepageItem(form({ images: '["javascript:alert(1)"]' })), /valid image/);
  await assert.rejects(actions.saveHomepageItem(form()), /saved:/);
  store.setStale(true);
  await assert.rejects(actions.saveHomepageItem(form({ name: 'Stale' })), /changed elsewhere/);
  assert.equal(store.getValue()[0].name, 'New cake');
  store.setFailure(true);
  await assert.rejects(homepage.getHomepageMenu(), /Could not load/);
  deny();
  await assert.rejects(actions.saveHomepageItem(form()), /denied/);
});

test('custom sections retain items across rename and move them to the default on removal', async () => {
  const { store, homepage, actions } = setup();
  const section = new FormData();
  section.set('label', 'Special candles');
  section.set('kind', 'candles');
  await assert.rejects(actions.saveHomepageSection(section), /saved:/);
  const id = store.getValue().sections[0].id;
  assert.equal((await homepage.getHomepageMenu())[0].name, 'Cake');

  const variants = [{ id: 'red', colour: 'Red', swatch: '#ff0000', originalPrice: 120, offerPrice: 90 }];
  await assert.rejects(actions.saveHomepageItem(form({ id: '', section: id, variants: JSON.stringify(variants) })), /saved:/);
  assert.equal(store.getValue().items[1].kind, 'candles');
  section.set('id', id);
  section.set('label', 'Holiday candles');
  section.set('kind', 'wines');
  await assert.rejects(actions.saveHomepageSection(section), /saved:/);
  assert.equal(store.getValue().sections[0].kind, 'candles');
  assert.equal(store.getValue().sections[0].label, 'Holiday candles');

  const remove = new FormData();
  remove.set('id', id);
  await assert.rejects(actions.deleteHomepageSection(remove), /saved:/);
  assert.equal(store.getValue()[1].section, 'candles');
  assert.deepEqual(store.getValue()[1].variants, variants);
  assert.equal((await homepage.readHomepageMenu()).sections.length, 0);
});

test('custom sections reject invalid input, stale changes and unauthorized removal', async () => {
  const { store, actions, deny } = setup();
  const section = new FormData();
  section.set('label', 'Cakes');
  section.set('kind', 'cakes');
  await assert.rejects(actions.saveHomepageSection(section), /already exists/);
  section.set('label', 'New section');
  section.set('kind', 'invalid');
  await assert.rejects(actions.saveHomepageSection(section), /error:/);
  await assert.rejects(actions.saveHomepageItem(form({ section: 'missing' })), /no longer exists/);
  section.set('kind', 'cakes');
  await assert.rejects(actions.saveHomepageSection(section), /saved:/);
  store.setStale(true);
  await assert.rejects(actions.saveHomepageSection(section), /already exists/);
  section.set('label', 'Another section');
  await assert.rejects(actions.saveHomepageSection(section), /changed elsewhere/);
  deny();
  const remove = new FormData();
  remove.set('id', store.getValue().sections[0].id);
  await assert.rejects(actions.deleteHomepageSection(remove), /denied/);
});

test('storefront displays custom sections and respects wine availability', async () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  let wineEnabled = false;
  const data = {
    sections: [
      { id: 'custom-candles', label: 'Holiday lights', kind: 'candles' },
      { id: 'custom-combos', label: 'Gift boxes', kind: 'combos' },
      { id: 'custom-wines', label: 'Special wines', kind: 'wines' },
    ],
    items: [
      { ...initial, id: 'candle', section: 'custom-candles', kind: 'candles', name: 'Holiday candle', variants: [
        { id: 'red', colour: 'Red', swatch: '#ff0000', originalPrice: 100, offerPrice: 70 },
        { id: 'white', colour: 'White', swatch: '#ffffff', originalPrice: 100, offerPrice: 80 },
      ] },
      { ...initial, id: 'combo', section: 'custom-combos', kind: 'wines', name: 'Wine gift' },
      { ...initial, id: 'wine', section: 'custom-wines', kind: 'wines', name: 'Special wine' },
    ],
  };
  const { default: HomePage } = loadModule('app/(shop)/page.tsx', {
    'next/link': ({ children }) => React.createElement('a', null, children),
    '@/lib/settings': { getSettings: async () => ({ wine_enabled: wineEnabled }) },
    '@/lib/homepage-menu': { getHomepageDataForDisplay: async () => data },
    '@/components/Storefront': { MenuCard: ({ children }) => React.createElement('article', null, children) },
  });
  const render = async () => renderToStaticMarkup(await HomePage());
  const hidden = await render();
  assert.match(hidden, /Holiday lights/);
  assert.match(hidden, /Holiday candle/);
  assert.match(hidden, /From ₹70/);
  assert.doesNotMatch(hidden, /Wine gift|Special wines|Special wine/);
  wineEnabled = true;
  const visible = await render();
  assert.match(visible, /Wine gift/);
  assert.match(visible, /Special wines/);
  assert.match(visible, /Special wine/);
});

test('quick checkout uses saved prices and rejects stale, missing and restricted items', async () => {
  let menu = [{ ...initial, offerPrice: 90 }];
  let savedOrder;
  let wineEnabled = true;
  const { POST } = loadModule('app/api/quick-orders/route.ts', {
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    '@/lib/settings': { getSettings: async () => ({ whatsapp_number: '919999999999', wine_enabled: wineEnabled, age_gate_enabled: true }) },
    '@/lib/request': { sameOrigin: () => true },
    '@/lib/homepage-menu': { getHomepageMenu: async () => menu },
    '@/lib/menu': menuModule,
    '@/lib/orders': {
      tooManyOrders: async () => false,
      placeOrder: async (order) => { savedOrder = order; return { order_no: 'ORD-1' }; },
      whatsappUrl: () => 'https://example.com/',
    },
    '@/lib/utils': {
      normalizePhone: () => '+919999999999', istToday: () => '2026-01-01',
      inr: (n) => String(n), prettyPhone: (p) => p,
    },
  });
  const request = (id, price) => new Request('http://localhost/api/quick-orders', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test', phone: '9999999999', address: 'Test address', items: [{ id, qty: 2, expectedPrice: price }] }),
  });
  assert.equal((await POST(request('cake', 80))).status, 409);
  assert.equal(savedOrder, undefined);
  assert.equal((await POST(request('missing', 90))).status, 409);
  const result = await POST(request('cake', 90));
  assert.equal(result.status, 200);
  assert.equal(result.body.total, 180);
  assert.equal(savedOrder.items[0].price, 90);
  menu = [{ ...initial, kind: 'wines', section: 'combos' }];
  assert.equal((await POST(request('cake', 80))).status, 200);
  assert.equal(savedOrder.items[0].category_slug, 'wines');
  wineEnabled = false;
  assert.equal((await POST(request('cake', 80))).status, 404);
});

test('catalogue shows wine without age confirmation but respects the wine setting', async () => {
  let wineEnabled = true;
  const wine = { id: 'wine-category', slug: 'wines', is_active: true, age_restricted: true };
  const product = {
    id: 'wine', category_id: wine.id, category: wine, name: 'Wine', description: '',
    status: 'active', images: [], variants: [], tags: [], created_at: '2026-01-01',
  };
  const db = () => ({
    from(table) {
      if (table === 'categories') {
        const query = {
          select: () => query, eq: () => query, order: () => query,
          then: (resolve, reject) => Promise.resolve({ data: [wine] }).then(resolve, reject),
        };
        return query;
      }
      const query = {
        select: () => query, neq: () => query,
        limit: async () => ({ data: [product] }),
      };
      return query;
    },
  });
  const { listProducts } = loadModule('lib/catalog.ts', {
    '@/lib/supabase/admin': { db },
    '@/lib/settings': { getSettings: async () => ({ wine_enabled: wineEnabled, age_gate_enabled: true }) },
    '@/lib/utils': { effectivePrice: () => 80 },
  });
  assert.deepEqual((await listProducts()).map((p) => p.id), ['wine']);
  assert.deepEqual((await listProducts({ category: 'wines' })).map((p) => p.id), ['wine']);
  wineEnabled = false;
  assert.deepEqual(await listProducts(), []);
});

test('product checkout accepts wine without age confirmation but respects the wine setting', async () => {
  let wineEnabled = true;
  let savedOrder;
  const product = {
    id: 'a7e4c61b-21a6-45f9-832b-94f53c31f6f0', name: 'Wine', status: 'active', stock: 5,
    category: { slug: 'wines', is_active: true, age_restricted: true }, variants: [],
  };
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: product }) };
  const { POST } = loadModule('app/api/orders/route.ts', {
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    '@/lib/supabase/admin': { db: () => ({ from: () => query }) },
    '@/lib/settings': { getSettings: async () => ({ whatsapp_number: '919999999999', wine_enabled: wineEnabled, age_gate_enabled: true }) },
    '@/lib/request': { sameOrigin: () => true },
    '@/lib/orders': {
      tooManyOrders: async () => false,
      placeOrder: async (order) => { savedOrder = order; return { order_no: 'ORD-1' }; },
      whatsappUrl: () => 'https://example.com/',
    },
    '@/lib/utils': { effectivePrice: () => 80, normalizePhone: () => '+919999999999', istToday: () => '2026-01-01', inr: String, prettyPhone: (p) => p },
  });
  const request = () => new Request('http://localhost/api/orders', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ productId: product.id, qty: 1, name: 'Test', phone: '9999999999' }),
  });
  assert.equal((await POST(request())).status, 200);
  assert.equal(savedOrder.items[0].category_slug, 'wines');
  wineEnabled = false;
  assert.equal((await POST(request())).status, 404);
});

test('candle colours are validated, saved and kept when a candle is edited', async () => {
    const { store, homepage, actions } = setup();
    const variants = [
      { id: 'red', colour: 'Red', swatch: '#ff0000', image: '/red.jpg', originalPrice: 120, offerPrice: 90 },
      { id: 'white', colour: 'White', swatch: '#ffffff', originalPrice: 150, offerPrice: 110 },
    ];
    await assert.rejects(actions.saveHomepageItem(form({ section: 'candles', variants: JSON.stringify(variants) })), /saved:/);
    assert.deepEqual((await homepage.getHomepageMenu())[0].variants, variants);
    assert.deepEqual(store.getValue()[0].variants, variants);
    await assert.rejects(actions.saveHomepageItem(form({ section: 'candles', variants: JSON.stringify([variants[0], { ...variants[1], id: 'red' }]) })), /IDs must be unique/);
    await assert.rejects(actions.saveHomepageItem(form({ section: 'candles', variants: JSON.stringify([{ ...variants[0], offerPrice: 200 }]) })), /offer price/);
    await assert.rejects(actions.saveHomepageItem(form({ section: 'cakes', variants: JSON.stringify(variants) })), /only available for candles/);
    assert.deepEqual(store.getValue()[0].variants, variants);
  });

test('quick checkout validates colour and price and saves separate colour lines', async () => {
    const variants = [
      { id: 'red', colour: 'Red', swatch: '#ff0000', image: '/red.jpg', originalPrice: 120, offerPrice: 90 },
      { id: 'white', colour: 'White', swatch: '#ffffff', originalPrice: 150, offerPrice: 110 },
    ];
    const menu = [{ ...initial, section: 'candles', kind: 'candles', variants }];
    let savedOrder;
    let whatsappLines;
    const { POST } = loadModule('app/api/quick-orders/route.ts', {
      'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
      '@/lib/settings': { getSettings: async () => ({ whatsapp_number: '919999999999' }) },
      '@/lib/request': { sameOrigin: () => true },
      '@/lib/homepage-menu': { getHomepageMenu: async () => menu },
      '@/lib/menu': menuModule,
      '@/lib/orders': {
        tooManyOrders: async () => false,
        placeOrder: async (order) => { savedOrder = order; return { order_no: 'ORD-1' }; },
        whatsappUrl: (_number, lines) => { whatsappLines = lines; return 'https://example.com/'; },
      },
      '@/lib/utils': { normalizePhone: () => '+919999999999', istToday: () => '2026-01-01', inr: String, prettyPhone: (p) => p },
    });
    const request = (items) => new Request('http://localhost/api/quick-orders', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Test', phone: '9999999999', address: 'Test address', items }),
    });
    const red = { id: 'cake', variantId: 'red', expectedColour: 'Red', qty: 2, expectedPrice: 90 };
    const white = { id: 'cake', variantId: 'white', expectedColour: 'White', qty: 3, expectedPrice: 110 };
    assert.equal((await POST(request([{ ...red, variantId: undefined }]))).status, 409);
    assert.equal((await POST(request([{ ...red, variantId: 'missing' }]))).status, 409);
    assert.equal((await POST(request([{ ...red, expectedPrice: 80 }]))).status, 409);
    assert.equal((await POST(request([{ ...red, expectedColour: 'Old red' }]))).status, 409);
    assert.equal((await POST(request([{ ...red, qty: 0 }]))).status, 400);
    assert.equal(savedOrder, undefined);
    const result = await POST(request([red, white]));
    assert.equal(result.body.total, 510);
    assert.deepEqual(savedOrder.items.map(({ variant, qty, price }) => ({ variant, qty, price })), [
      { variant: 'Red', qty: 2, price: 90 }, { variant: 'White', qty: 3, price: 110 },
    ]);
    assert.match(whatsappLines.join('\n'), /Cake \(Red\) x2/);
    assert.match(whatsappLines.join('\n'), /Cake \(White\) x3/);
    assert.match(whatsappLines.join('\n'), /red\.jpg/);
  });
