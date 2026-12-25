'use strict';

(async function () {
  renderHeader();

  const grid = document.getElementById('product-grid');
  const chips = document.getElementById('category-filters');
  const emptyHint = document.getElementById('empty-hint');

  const params = new URLSearchParams(location.search);
  let query = params.get('q') || '';
  let category = params.get('category') || 'all';

  // Build category filters
  let categories = ['all'];
  try {
    const res = await API.get('/categories');
    categories = ['all', ...res.categories];
  } catch {
    /* fall back to just "all" */
  }

  chips.innerHTML = categories
    .map(
      (c) =>
        `<button class="chip ${c === category ? 'active' : ''}" data-cat="${escapeHtml(c)}">${
          c === 'all' ? '全部' : escapeHtml(c)
        }</button>`
    )
    .join('');

  chips.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      category = btn.dataset.cat;
      chips.querySelectorAll('.chip').forEach((b) => b.classList.toggle('active', b === btn));
      load();
    });
  });

  function cardHtml(p) {
    const link = `/product.html?id=${encodeURIComponent(p.id)}`;
    return `
      <article class="product-card">
        <a class="product-thumb" href="${link}" style="background:${p.color}">
          <span class="thumb-emoji">${p.emoji}</span>
          <span class="sold">已售 ${p.sold || 0}</span>
        </a>
        <div class="product-body">
          <a class="product-name" href="${link}">${escapeHtml(p.name)}</a>
          <p class="product-desc">${escapeHtml(p.description)}</p>
          <div class="product-meta">
            <span class="price">${money(p.price)}</span>
            <span class="rating">⭐ ${p.rating || '—'}</span>
          </div>
          <button class="btn btn-primary btn-block" data-add="${p.id}" type="button">加入购物车</button>
        </div>
      </article>
    `;
  }

  async function addToCart(productId) {
    if (!API.token()) {
      toast('请先登录', 'error');
      setTimeout(() => (location.href = '/login.html?next=' + encodeURIComponent('/index.html')), 600);
      return;
    }
    try {
      await API.post('/cart', { productId, qty: 1 });
      toast('已加入购物车', 'success');
      refreshCartBadge();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function load() {
    grid.innerHTML = '<div class="loading">加载中…</div>';
    emptyHint.hidden = true;
    try {
      const qs = new URLSearchParams();
      if (category && category !== 'all') qs.set('category', category);
      if (query) qs.set('q', query);
      const { products } = await API.get('/products?' + qs.toString());

      if (!products.length) {
        grid.innerHTML = '';
        emptyHint.hidden = false;
        return;
      }
      grid.innerHTML = products.map(cardHtml).join('');
      grid.querySelectorAll('[data-add]').forEach((btn) => {
        btn.addEventListener('click', () => addToCart(btn.dataset.add));
      });
    } catch (err) {
      grid.innerHTML = `<div class="loading">加载失败：${escapeHtml(err.message)}</div>`;
    }
  }

  load();
})();
