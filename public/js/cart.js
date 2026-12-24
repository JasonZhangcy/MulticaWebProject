'use strict';

(async function () {
  if (!requireLogin()) return;
  renderHeader();

  const host = document.getElementById('cart-content');

  function rowHtml(item) {
    const p = item.product;
    return `
      <div class="cart-row" data-id="${p.id}">
        <a class="cart-thumb" href="/product.html?id=${encodeURIComponent(p.id)}" style="background:${p.color}">${p.emoji}</a>
        <div>
          <a class="name" href="/product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a>
          <div class="unit">
            单价 ${money(p.price)} ·
            <a href="javascript:void(0)" data-act="remove">删除</a>
          </div>
        </div>
        <div class="qty-control">
          <button type="button" data-act="dec">−</button>
          <input value="${item.qty}" readonly />
          <button type="button" data-act="inc">＋</button>
        </div>
        <div class="line-total">${money(item.subtotal)}</div>
      </div>
    `;
  }

  function render(cart) {
    if (!cart.items.length) {
      host.innerHTML = `
        <div class="form-card">
          <p class="empty-hint">购物车还是空的，去挑选心仪的商品吧～</p>
          <div style="text-align:center"><a class="btn btn-primary" href="/index.html">去逛逛</a></div>
        </div>`;
      refreshCartBadge();
      return;
    }

    host.innerHTML = `
      <div class="cart-layout">
        <div class="cart-list">${cart.items.map(rowHtml).join('')}</div>
        <div class="summary-card">
          <h3>订单摘要</h3>
          <div class="summary-row"><span>商品件数</span><span>${cart.count} 件</span></div>
          <div class="summary-row"><span>商品金额</span><span>${money(cart.total)}</span></div>
          <div class="summary-row"><span>运费</span><span>免运费</span></div>
          <div class="summary-total"><span>合计</span><span class="amount">${money(cart.total)}</span></div>
          <div style="margin-top: 18px">
            <button class="btn btn-primary btn-block" id="checkout-btn" type="button">去结算</button>
          </div>
          <div style="margin-top: 10px; text-align: center">
            <button class="btn btn-danger-ghost btn-sm" id="clear-btn" type="button">清空购物车</button>
          </div>
        </div>
      </div>
    `;

    host.querySelectorAll('.cart-row').forEach((rowEl) => {
      const pid = rowEl.dataset.id;
      const item = cart.items.find((i) => i.productId === pid);
      if (!item) return;
      rowEl.querySelector('[data-act="inc"]').addEventListener('click', () => updateQty(pid, item.qty + 1));
      rowEl.querySelector('[data-act="dec"]').addEventListener('click', () => {
        if (item.qty - 1 <= 0) removeItem(pid);
        else updateQty(pid, item.qty - 1);
      });
      rowEl.querySelector('[data-act="remove"]').addEventListener('click', () => removeItem(pid));
    });

    document.getElementById('checkout-btn').addEventListener('click', () => (location.href = '/checkout.html'));
    document.getElementById('clear-btn').addEventListener('click', async () => {
      try {
        await API.del('/cart');
        toast('购物车已清空', 'success');
        load();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  async function updateQty(productId, qty) {
    try {
      await API.put('/cart/' + encodeURIComponent(productId), { qty });
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function removeItem(productId) {
    try {
      await API.del('/cart/' + encodeURIComponent(productId));
      toast('已移除该商品', 'success');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function load() {
    try {
      const cart = await API.get('/cart');
      render(cart);
      refreshCartBadge();
    } catch (err) {
      host.innerHTML = `<p class="empty-hint">${escapeHtml(err.message)}</p>`;
    }
  }

  load();
})();
