'use strict';

(async function () {
  if (!requireLogin()) return;
  renderHeader();

  const host = document.getElementById('orders-content');

  function orderHtml(order) {
    const itemCount = order.items.reduce((sum, i) => sum + i.qty, 0);
    const items = order.items
      .map(
        (it) =>
          `<div class="order-item"><span>${escapeHtml(it.name)} <span class="muted">× ${it.qty}</span></span><span>${money(
            it.subtotal
          )}</span></div>`
      )
      .join('');
    return `
      <div class="order-card">
        <div class="order-head">
          <div>
            <div class="order-id">订单号：${escapeHtml(order.id)}</div>
            <div class="order-date">${new Date(order.createdAt).toLocaleString('zh-CN')}</div>
          </div>
          <span class="order-status">${escapeHtml(order.status)}</span>
        </div>
        ${items}
        <div class="order-item" style="color: var(--text-muted)">
          <span>收货：${escapeHtml(order.shipping.name)} ${escapeHtml(order.shipping.phone)}</span>
          <span>${escapeHtml(order.shipping.address)}</span>
        </div>
        <div class="order-foot">
          <span>共 ${itemCount} 件</span>
          <span class="total">${money(order.total)}</span>
        </div>
      </div>
    `;
  }

  try {
    const { orders } = await API.get('/orders');
    if (!orders.length) {
      host.innerHTML = `
        <div class="form-card">
          <p class="empty-hint">还没有订单，去下第一单吧～</p>
          <div style="text-align:center"><a class="btn btn-primary" href="/index.html">去逛逛</a></div>
        </div>`;
      return;
    }
    host.innerHTML = orders.map(orderHtml).join('');
  } catch (err) {
    host.innerHTML = `<p class="empty-hint">${escapeHtml(err.message)}</p>`;
  }
})();
