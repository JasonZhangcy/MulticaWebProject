'use strict';

const http = require('http');
const path = require('path');
const crypto = require('crypto');

const { sendJson, sendError, readJsonBody, serveStatic } = require('./utils');
const db = require('./db');
const { hashPassword, verifyPassword, createToken } = require('./auth');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getAuthToken(req) {
  const header = req.headers['authorization'] || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : null;
}

// Sessions expire 7 days after they are issued.
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function getCurrentUser(req, data) {
  const token = getAuthToken(req);
  if (!token) return null;
  const session = data.sessions[token];
  if (!session) return null;

  const issuedAt = Date.parse(session.createdAt);
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > SESSION_TTL_MS) {
    // Expired (or malformed) session — drop it and treat as unauthenticated.
    delete data.sessions[token];
    db.save();
    return null;
  }
  return data.users.find((u) => u.id === session.userId) || null;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

function buildCart(data, userId) {
  const entries = data.carts[userId] || [];
  const items = [];
  let total = 0;
  let count = 0;
  for (const entry of entries) {
    const product = data.products.find((p) => p.id === entry.productId);
    if (!product) continue;
    const subtotal = product.price * entry.qty;
    total += subtotal;
    count += entry.qty;
    items.push({ productId: product.id, qty: entry.qty, product, subtotal });
  }
  return { items, total, count };
}

function requireUser(req, res, data) {
  const user = getCurrentUser(req, data);
  if (!user) {
    sendError(res, 401, '请先登录', 'UNAUTHORIZED');
    return null;
  }
  return user;
}

// ---------------------------------------------------------------------------
// API request handling
// ---------------------------------------------------------------------------

async function handleApi(req, res, url) {
  const method = req.method;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const data = db.load();

  // ---- Auth --------------------------------------------------------------
  if (pathname === '/api/auth/register' && method === 'POST') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (name.length < 2) return sendError(res, 400, '昵称至少需要 2 个字符', 'VALIDATION');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendError(res, 400, '邮箱格式不正确', 'VALIDATION');
    if (password.length < 6) return sendError(res, 400, '密码至少需要 6 位', 'VALIDATION');
    if (data.users.some((u) => u.email === email)) return sendError(res, 409, '该邮箱已被注册', 'EMAIL_TAKEN');

    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString()
    };
    data.users.push(user);
    data.carts[user.id] = [];

    const token = createToken();
    data.sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
    db.save();

    return sendJson(res, 201, { token, user: publicUser(user) });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = data.users.find((u) => u.email === email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendError(res, 401, '邮箱或密码错误', 'INVALID_CREDENTIALS');
    }

    const token = createToken();
    data.sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
    db.save();

    return sendJson(res, 200, { token, user: publicUser(user) });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    const token = getAuthToken(req);
    if (token && data.sessions[token]) {
      delete data.sessions[token];
      db.save();
    }
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = requireUser(req, res, data);
    if (!user) return;
    return sendJson(res, 200, { user: publicUser(user) });
  }

  // ---- Products ----------------------------------------------------------
  if (pathname === '/api/products' && method === 'GET') {
    const category = url.searchParams.get('category');
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();

    let list = data.products;
    if (category && category !== 'all') list = list.filter((p) => p.category === category);
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          String(p.description || '').toLowerCase().includes(q)
      );
    }
    return sendJson(res, 200, { products: list, total: list.length });
  }

  if (pathname === '/api/categories' && method === 'GET') {
    const categories = [...new Set(data.products.map((p) => p.category))];
    return sendJson(res, 200, { categories });
  }

  const productMatch = pathname.match(/^\/api\/products\/([^/]+)$/);
  if (productMatch && method === 'GET') {
    const product = data.products.find((p) => p.id === productMatch[1]);
    if (!product) return sendError(res, 404, '商品不存在', 'NOT_FOUND');
    return sendJson(res, 200, { product });
  }

  // ---- Cart --------------------------------------------------------------
  if (pathname === '/api/cart' && method === 'GET') {
    const user = requireUser(req, res, data);
    if (!user) return;
    return sendJson(res, 200, buildCart(data, user.id));
  }

  if (pathname === '/api/cart' && method === 'POST') {
    const user = requireUser(req, res, data);
    if (!user) return;
    const body = await readJsonBody(req);
    const productId = String(body.productId || '');
    const qty = Math.max(1, parseInt(body.qty, 10) || 1);

    const product = data.products.find((p) => p.id === productId);
    if (!product) return sendError(res, 404, '商品不存在', 'NOT_FOUND');

    const cart = (data.carts[user.id] = data.carts[user.id] || []);
    const existing = cart.find((e) => e.productId === productId);
    const newQty = (existing ? existing.qty : 0) + qty;
    if (newQty > product.stock) return sendError(res, 400, '库存不足', 'OUT_OF_STOCK');

    if (existing) existing.qty = newQty;
    else cart.push({ productId, qty });
    db.save();
    return sendJson(res, 200, buildCart(data, user.id));
  }

  if (pathname === '/api/cart' && method === 'DELETE') {
    const user = requireUser(req, res, data);
    if (!user) return;
    data.carts[user.id] = [];
    db.save();
    return sendJson(res, 200, buildCart(data, user.id));
  }

  const cartItemMatch = pathname.match(/^\/api\/cart\/([^/]+)$/);
  if (cartItemMatch) {
    const user = requireUser(req, res, data);
    if (!user) return;
    const productId = cartItemMatch[1];
    const cart = data.carts[user.id] || [];
    const entry = cart.find((e) => e.productId === productId);
    if (!entry) return sendError(res, 404, '购物车中没有该商品', 'NOT_FOUND');

    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const qty = parseInt(body.qty, 10);
      if (Number.isNaN(qty)) return sendError(res, 400, '数量无效', 'VALIDATION');
      if (qty <= 0) {
        data.carts[user.id] = cart.filter((e) => e.productId !== productId);
      } else {
        const product = data.products.find((p) => p.id === productId);
        if (product && qty > product.stock) return sendError(res, 400, '库存不足', 'OUT_OF_STOCK');
        entry.qty = qty;
      }
      db.save();
      return sendJson(res, 200, buildCart(data, user.id));
    }

    if (method === 'DELETE') {
      data.carts[user.id] = cart.filter((e) => e.productId !== productId);
      db.save();
      return sendJson(res, 200, buildCart(data, user.id));
    }
  }

  // ---- Orders ------------------------------------------------------------
  if (pathname === '/api/orders' && method === 'POST') {
    const user = requireUser(req, res, data);
    if (!user) return;
    const body = await readJsonBody(req);
    const shipping = body.shipping || {};

    for (const field of ['name', 'phone', 'address']) {
      if (!String(shipping[field] || '').trim()) {
        return sendError(res, 400, `收货信息不完整：${field}`, 'VALIDATION');
      }
    }

    const cart = data.carts[user.id] || [];
    if (cart.length === 0) return sendError(res, 400, '购物车为空', 'EMPTY_CART');

    const orderItems = [];
    let total = 0;
    for (const entry of cart) {
      const product = data.products.find((p) => p.id === entry.productId);
      if (!product) return sendError(res, 400, '购物车中存在已下架商品', 'NOT_FOUND');
      if (entry.qty > product.stock) {
        return sendError(res, 400, `库存不足：${product.name}`, 'OUT_OF_STOCK');
      }
      orderItems.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        qty: entry.qty,
        subtotal: product.price * entry.qty
      });
      total += product.price * entry.qty;
    }

    for (const item of orderItems) {
      const product = data.products.find((p) => p.id === item.productId);
      product.stock -= item.qty;
      product.sold = (product.sold || 0) + item.qty;
    }

    const order = {
      id: 'ORD-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      userId: user.id,
      items: orderItems,
      total,
      shipping: {
        name: String(shipping.name).trim(),
        phone: String(shipping.phone).trim(),
        address: String(shipping.address).trim(),
        note: String(shipping.note || '').trim()
      },
      status: '已下单',
      createdAt: new Date().toISOString()
    };
    data.orders.push(order);
    data.carts[user.id] = [];
    db.save();

    return sendJson(res, 201, { order });
  }

  if (pathname === '/api/orders' && method === 'GET') {
    const user = requireUser(req, res, data);
    if (!user) return;
    const orders = data.orders
      .filter((o) => o.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return sendJson(res, 200, { orders });
  }

  const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (orderMatch && method === 'GET') {
    const user = requireUser(req, res, data);
    if (!user) return;
    const order = data.orders.find((o) => o.id === orderMatch[1] && o.userId === user.id);
    if (!order) return sendError(res, 404, '订单不存在', 'NOT_FOUND');
    return sendJson(res, 200, { order });
  }

  return sendError(res, 404, '接口不存在', 'NOT_FOUND');
}

// ---------------------------------------------------------------------------
// Main request dispatcher
// ---------------------------------------------------------------------------

async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname.startsWith('/api/')) {
    // Permissive CORS for API access (harmless for same-origin frontend use).
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    try {
      await handleApi(req, res, url);
    } catch (err) {
      const status = err.statusCode || 500;
      if (!res.headersSent) sendError(res, status, err.message || '服务器内部错误', err.code);
      else res.end();
    }
    return;
  }

  serveStatic(req, res, PUBLIC_DIR);
}

/** Create (but do not start) an HTTP server. */
function createServer() {
  return http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: { message: '服务器内部错误', code: 'INTERNAL' } }));
      }
    });
  });
}

module.exports = { createServer, handleRequest };
