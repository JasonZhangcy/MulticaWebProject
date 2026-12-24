'use strict';

(async function () {
  if (!requireLogin()) return;
  renderHeader();

  const form = document.getElementById('checkout-form');
  const summary = document.getElementById('order-summary');
  const errorEl = document.getElementById('form-error');

  async function loadSummary() {
    try {
      const cart = await API.get('/cart');
      if (!cart.items.length) {
        location.href = '/cart.html';
        return;
      }
      summary.innerHTML = `
        <h3>订单摘要</h3>
        ${cart.items
          .map(
            (i) =>
              `<div class="summary-row"><span>${escapeHtml(i.product.name)} × ${i.qty}</span><span>${money(
                i.subtotal
              )}</span></div>`
          )
          .join('')}
        <div class="summary-row"><span>运费</span><span>免运费</span></div>
        <div class="summary-total"><span>应付</span><span class="amount">${money(cart.total)}</span></div>
      `;
    } catch (err) {
      summary.innerHTML = `<p class="empty-hint">${escapeHtml(err.message)}</p>`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';

    const fd = new FormData(form);
    const shipping = {
      name: String(fd.get('name') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      address: String(fd.get('address') || '').trim(),
      note: String(fd.get('note') || '').trim()
    };

    if (!shipping.name || !shipping.phone || !shipping.address) {
      errorEl.textContent = '请完整填写收货人、手机号和收货地址';
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await API.post('/orders', { shipping });
      toast('下单成功！', 'success');
      setTimeout(() => (location.href = '/orders.html'), 700);
    } catch (err) {
      errorEl.textContent = err.message;
      btn.disabled = false;
    }
  });

  loadSummary();
})();
