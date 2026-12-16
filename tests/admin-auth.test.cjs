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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  mod._compile(source, filename);
  return mod.exports;
}

function fakeDatabase() {
  let state = null;
  let fail = false;
  const store = {
    setState(value) { state = value; },
    setFailure(value) { fail = value; },
    from() {
      let action = 'select';
      let next;
      let expected;
      const query = {
        select() { return query; },
        update(value) { action = 'update'; next = value.value; return query; },
        eq(key, value) { if (key === 'value') expected = JSON.parse(value); return query; },
        async insert(value) {
          if (fail) return { error: new Error('database unavailable') };
          if (state) return { error: { code: '23505' } };
          state = value.value;
          return { error: null };
        },
        async maybeSingle() {
          if (fail) return { data: null, error: new Error('database unavailable') };
          if (action === 'select') return { data: state ? { value: { ...state } } : null, error: null };
          if (JSON.stringify(state) !== JSON.stringify(expected)) return { data: null, error: null };
          state = next;
          return { data: { key: 'admin_login_limit' }, error: null };
        },
      };
      return query;
    },
  };
  return store;
}

test('limits concurrent attempts, resets after the window, and fails closed on database errors', async () => {
  const store = fakeDatabase();
  const { allowAdminLogin: allow } = loadModule('lib/admin-login-limit.ts', {
    '@/lib/supabase/admin': { db: () => store },
  });

  const results = await Promise.all(Array.from({ length: 10 }, () => allow()));
  assert.equal(results.filter(Boolean).length, 5);
  assert.equal(await allow(), false);

  store.setState({ startedAt: Date.now() - 15 * 60 * 1000, attempts: 5 });
  assert.equal(await allow(), true);

  store.setFailure(true);
  await assert.rejects(allow(), /database unavailable/);
});

test('requires a password session and checks permissions on every admin action', async () => {
  let session = null;
  let role = 'owner';
  const user = { id: 'admin-id', phone: '+919999999999' };
  const db = () => ({
    from: (table) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: table === 'users' ? user : { role } }),
        }),
      }),
    }),
  });
  const { requireAdmin } = loadModule('lib/auth.ts', {
    'next/navigation': { redirect: (url) => { throw new Error(`redirect:${url}`); } },
    '@/lib/supabase/admin': { db },
    '@/lib/session': { getSession: async () => session },
    '@/lib/permissions': { can: (r, perm) => r === 'owner' || perm === 'orders' },
  });

  await assert.rejects(requireAdmin('orders'), /redirect:\/admin\/login/);
  session = { uid: user.id, phone: user.phone, adminPassword: false };
  await assert.rejects(requireAdmin('orders'), /redirect:\/admin\/login/);
  session.adminPassword = true;
  assert.equal((await requireAdmin('settings')).role, 'owner');
  role = 'staff';
  await assert.rejects(requireAdmin('settings'), /redirect:\/admin\?denied=1/);
});

test('sign-in accepts only the configured password and fails closed on rate-limit errors', async () => {
  const previousUsername = process.env.ADMIN_USERNAME;
  const previousPassword = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_USERNAME = 'test-user';
  process.env.ADMIN_PASSWORD = 'test-password';
  let allowed = true;
  let limitError = false;
  let createdSession = null;
  const user = { id: 'admin-id', phone: '+919999999999' };
  const supabase = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { phone: user.phone }, error: null }) }) }),
      upsert: () => ({ select: () => ({ single: async () => ({ data: user, error: null }) }) }),
    }),
  };
  const { POST } = loadModule('app/api/admin/login/route.ts', {
    'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    '@/lib/supabase/admin': { db: () => supabase },
    '@/lib/session': { assertSessionSecretConfigured: () => {}, createSession: async (s) => { createdSession = s; } },
    '@/lib/utils': { normalizePhone: () => user.phone },
    '@/lib/request': { sameOrigin: () => true },
    '@/lib/admin-login-limit': { allowAdminLogin: async () => {
      if (limitError) throw new Error('test database unavailable');
      return allowed;
    } },
  });
  const request = (password) => new Request('http://localhost/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-user', password }),
  });

  try {
    assert.equal((await POST(request('incorrect'))).status, 401);
    assert.equal(createdSession, null);
    assert.equal((await POST(request('test-password'))).status, 200);
    assert.equal(createdSession.adminPassword, true);
    allowed = false;
    assert.equal((await POST(request('test-password'))).status, 429);
    limitError = true;
    const originalError = console.error;
    try {
      console.error = () => {};
      assert.equal((await POST(request('test-password'))).status, 503);
    } finally {
      console.error = originalError;
    }
  } finally {
    if (previousUsername === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = previousUsername;
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousPassword;
  }
});
