'use strict';

(async function () {
  renderHeader();

  const host = document.getElementById('detail');
  const id = new URLSearchParams(location.search).get('id');

  if (!id) {
    host.innerHTML = '<div class="loading">缺少商品编号</div>';
    return;
  }

  let product;
  try {
    const res = await API.get('/products/' + encodeURIComponent(id));
    product = res.product;
  } catch (err) {
    host.innerHTML = `<div class="loading">${escapeHtml(err.message)}</div>`;
    return;
  }

  const inStock = product.stock > 0;
  let qty = inStock ? 1 : 0;
  const maxQty = Math.max(1, product.stock);

  host.innerHTML = `
    <div class="detail-thumb" style="background:${product.color}">${product.emoji}</div>
    <div class="detail-info">
      <h1>${escapeHtml(product.name)}</h1>
      <div class="detail-tags">
        <span>分类：${escapeHtml(product.category)}</span>
        <span>⭐ ${product.rating || '—'}</span>
        <span>已售 ${product.sold || 0}</span>
      </div>
      <div class="detail-price">${money(product.price)}</div>
      <p class="detail-desc">${escapeHtml(product.description)}</p>
      <p class="stock-hint">${
        inStock ? `库存：<span id="stock">${product.stock}</span> 件` : '<span class="out-of-stock">暂时缺货</span>'
      }</p>
      <div class="qty-row">
        <div class="qty-control">
          <button id="qty-minus" type="button"${inStock ? '' : ' disabled'}>−</button>
          <input id="qty-input" value="${qty}" readonly />
          <button id="qty-plus" type="button"${inStock ? '' : ' disabled'}>＋</button>
        </div>
        <button class="btn btn-primary" id="add-btn" type="button"${inStock ? '' : ' disabled'}>${
          inStock ? '加入购物车' : '暂时缺货'
        }</button>
      </div>
    </div>
  `;

  const qtyInput = document.getElementById('qty-input');
  const setQty = (v) => {
    if (!inStock) return;
    qty = Math.min(maxQty, Math.max(1, v));
    qtyInput.value = String(qty);
  };
  document.getElementById('qty-minus').addEventListener('click', () => setQty(qty - 1));
  document.getElementById('qty-plus').addEventListener('click', () => setQty(qty + 1));

  document.getElementById('add-btn').addEventListener('click', async (e) => {
    if (!inStock) return;
    if (!API.token()) {
      toast('请先登录', 'error');
      setTimeout(() => {
        location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
      }, 600);
      return;
    }
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await API.post('/cart', { productId: product.id, qty });
      toast('已加入购物车', 'success');
      refreshCartBadge();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
})();
