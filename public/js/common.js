'use strict';

/** Format a number as CNY currency. */
function money(value) {
  return '¥' + Number(value || 0).toLocaleString('zh-CN');
}

/** Escape user/data content before injecting into HTML. */
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Show a transient toast message. */
function toast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 300);
  }, 2200);
}

/** Redirect to login, preserving the current page for post-login return. */
function requireLogin() {
  if (API.token() && API.user()) return true;
  const next = encodeURIComponent(location.pathname + location.search);
  location.href = `/login.html?next=${next}`;
  return false;
}

/** Update the header cart badge from the server. */
async function refreshCartBadge() {
  const badge = document.getElementById('cart-badge');
  if (!badge) return;
  if (!API.token()) {
    badge.textContent = '0';
    return;
  }
  try {
    const cart = await API.get('/cart');
    badge.textContent = String(cart.count || 0);
  } catch {
    badge.textContent = '0';
  }
}

/** Render the shared header into #app-header. */
function renderHeader() {
  const host = document.getElementById('app-header');
  if (!host) return;

  const user = API.user();
  host.innerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <a class="logo" href="/index.html">🛒 优选商城</a>
        <div class="search">
          <input id="search-input" type="text" placeholder="搜索商品，如：耳机、咖啡…" autocomplete="off" />
          <button id="search-btn" type="button">搜索</button>
        </div>
        <nav class="nav-links">
          <a class="cart-link" href="/cart.html">购物车 <span id="cart-badge" class="badge">0</span></a>
          <a href="/orders.html">我的订单</a>
          <span id="user-area"></span>
        </nav>
      </div>
    </header>
  `;

  // Search behaviour
  const input = document.getElementById('search-input');
  const query = new URLSearchParams(location.search).get('q');
  if (query) input.value = query;
  const doSearch = () => {
    const v = input.value.trim();
    location.href = '/index.html' + (v ? `?q=${encodeURIComponent(v)}` : '');
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch();
  });
  document.getElementById('search-btn').addEventListener('click', doSearch);

  // User area
  const userArea = document.getElementById('user-area');
  if (user) {
    userArea.innerHTML = `
      <span class="user-name">👤 ${escapeHtml(user.name)}</span>
      <button class="btn btn-ghost btn-sm" id="logout-btn" type="button">退出</button>
    `;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      try {
        await API.post('/auth/logout', {});
      } catch {
        /* ignore */
      }
      API.setToken(null);
      API.setUser(null);
      location.href = '/index.html';
    });
  } else {
    userArea.innerHTML = `<a href="/login.html">登录 / 注册</a>`;
  }

  refreshCartBadge();
}

window.money = money;
window.escapeHtml = escapeHtml;
window.toast = toast;
window.requireLogin = requireLogin;
window.refreshCartBadge = refreshCartBadge;
window.renderHeader = renderHeader;
