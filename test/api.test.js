'use strict';

/**
 * Self-contained backend test suite for the e-commerce API.
 *
 * Run with:  node test/api.test.js   (or `npm test`)
 *
 * Written as a plain Node script (no test-runner) so it runs identically in any
 * environment or CI, including sandboxes that restrict the network access of
 * test-runner worker contexts.
 */

const assert = require('node:assert');
const http = require('node:http');

const { createServer } = require('../src/app');
const db = require('../src/db');

let base = '';

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(base + path);
    const req = http.request(
      {
        hostname: target.hostname,
        port: target.port,
        path: target.pathname + target.search,
        method: options.method || 'GET',
        headers: options.headers || {}
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let body = null;
          try {
            body = raw ? JSON.parse(raw) : null;
          } catch {
            body = raw;
          }
          resolve({ status: res.statusCode, body });
        });
      }
    );
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

// --------------------------------------------------------------------------
// Test cases
// --------------------------------------------------------------------------

test('GET /api/products 返回商品列表', async () => {
  const { status, body } = await request('/api/products');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body.products));
  assert.ok(body.products.length >= 12);
});

test('按分类筛选商品', async () => {
  const { body } = await request('/api/products?category=' + encodeURIComponent('数码'));
  assert.ok(body.products.length > 0);
  assert.ok(body.products.every((p) => p.category === '数码'));
});

test('按关键词搜索商品', async () => {
  const { body } = await request('/api/products?q=' + encodeURIComponent('耳机'));
  assert.ok(body.products.some((p) => p.name.includes('耳机')));
});

test('获取商品详情，不存在返回 404', async () => {
  const ok = await request('/api/products/p1');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.product.id, 'p1');

  const missing = await request('/api/products/does-not-exist');
  assert.equal(missing.status, 404);
});

test('注册 -> 加购 -> 下单 -> 订单查询 完整流程', async () => {
  const email = `user${Date.now()}@test.com`;
  const reg = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '测试用户', email, password: 'secret1' })
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.body.token}` };

  const add = await request('/api/cart', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ productId: 'p1', qty: 2 })
  });
  assert.equal(add.status, 200);
  assert.equal(add.body.count, 2);
  assert.equal(add.body.total, 299 * 2);

  const order = await request('/api/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ shipping: { name: '张三', phone: '13800000000', address: '北京市朝阳区' } })
  });
  assert.equal(order.status, 201);
  assert.equal(order.body.order.total, 299 * 2);
  assert.equal(order.body.order.items.length, 1);

  const cart = await request('/api/cart', { headers: auth });
  assert.equal(cart.body.count, 0);

  const orders = await request('/api/orders', { headers: auth });
  assert.equal(orders.body.orders.length, 1);
});

test('未登录访问购物车返回 401', async () => {
  const { status } = await request('/api/cart');
  assert.equal(status, 401);
});

test('下单缺少收货信息返回 400', async () => {
  const reg = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '李四', email: `u${Date.now()}@t.com`, password: 'secret1' })
  });
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.body.token}` };
  await request('/api/cart', { method: 'POST', headers: auth, body: JSON.stringify({ productId: 'p2', qty: 1 }) });
  const order = await request('/api/orders', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ shipping: { name: '王五' } })
  });
  assert.equal(order.status, 400);
});

test('重复邮箱注册返回 409', async () => {
  const email = `dup${Date.now()}@t.com`;
  const payload = JSON.stringify({ name: '重复', email, password: 'secret1' });
  await request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
  const second = await request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
  assert.equal(second.status, 409);
});

test('登录错误密码返回 401', async () => {
  const email = `login${Date.now()}@t.com`;
  await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '登录测试', email, password: 'correct1' })
  });
  const bad = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrongpass' })
  });
  assert.equal(bad.status, 401);
});

test('静态页面与前端资源可访问', async () => {
  const pages = ['/', '/index.html', '/product.html', '/cart.html', '/checkout.html', '/orders.html', '/login.html'];
  for (const p of pages) {
    const r = await request(p);
    assert.equal(r.status, 200, `${p} 应返回 200`);
  }
  const assets = [
    '/css/styles.css',
    '/js/api.js',
    '/js/common.js',
    '/js/index.js',
    '/js/product.js',
    '/js/cart.js',
    '/js/checkout.js',
    '/js/orders.js',
    '/js/auth.js'
  ];
  for (const a of assets) {
    const r = await request(a);
    assert.equal(r.status, 200, `${a} 应返回 200`);
  }
  // 目录穿越防护：不应泄露 public 目录之外的文件
  const evil = await request('/..%2fserver.js');
  assert.ok(evil.status === 403 || evil.status === 404, '不应泄露 public 之外的文件');
});

test('HEAD 请求返回 200 且无响应体', async () => {
  const head = await request('/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.ok(!head.body || head.body.length === 0, 'HEAD 不应返回响应体');
});

test('非 GET/HEAD 的静态资源请求返回 405', async () => {
  const post = await request('/index.html', { method: 'POST' });
  assert.equal(post.status, 405);
});

test('会话过期后访问受保护接口返回 401', async () => {
  const reg = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '过期测试', email: `exp${Date.now()}@t.com`, password: 'secret1' })
  });
  const token = reg.body.token;
  // 将会话签发时间改为 8 天前（超过 7 天 TTL）
  const data = db.load();
  data.sessions[token].createdAt = new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString();
  db.save();

  const me = await request('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(me.status, 401);
});

// --------------------------------------------------------------------------
// Minimal runner
// --------------------------------------------------------------------------

async function main() {
  db.reset();
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  base = `http://127.0.0.1:${port}`;

  let passed = 0;
  let failed = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      passed += 1;
      console.log(`  ✓ ${name}`);
    } catch (err) {
      failed += 1;
      console.error(`  ✗ ${name}\n      ${err && err.message}`);
    }
  }

  await new Promise((resolve) => server.close(resolve));
  console.log(`\n${passed} passed, ${failed} failed, ${tests.length} total`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
