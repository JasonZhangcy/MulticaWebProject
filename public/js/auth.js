'use strict';

(async function () {
  renderHeader();

  const form = document.getElementById('auth-form');
  const errorEl = document.getElementById('form-error');
  const submitBtn = document.getElementById('submit-btn');
  const nameField = document.querySelector('.reg-only');
  const tabs = document.querySelectorAll('.tab');
  const next = new URLSearchParams(location.search).get('next');

  let mode = 'login';

  function setMode(nextMode) {
    mode = nextMode;
    tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === mode));
    nameField.hidden = mode !== 'register';
    submitBtn.textContent = mode === 'register' ? '注册并登录' : '登录';
    errorEl.textContent = '';
  }

  tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.tab)));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';

    const fd = new FormData(form);
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const payload = { email, password };

    if (!email) {
      errorEl.textContent = '请输入邮箱';
      return;
    }
    if (password.length < 6) {
      errorEl.textContent = '密码至少 6 位';
      return;
    }
    if (mode === 'register') {
      payload.name = String(fd.get('name') || '').trim();
      if (payload.name.length < 2) {
        errorEl.textContent = '昵称至少 2 个字符';
        return;
      }
    }

    submitBtn.disabled = true;
    try {
      const res =
        mode === 'register'
          ? await API.post('/auth/register', payload)
          : await API.post('/auth/login', payload);
      API.setToken(res.token);
      API.setUser(res.user);
      toast(mode === 'register' ? '注册成功' : '登录成功', 'success');
      setTimeout(() => {
        // Only allow same-origin absolute paths. Reject protocol-relative URLs
        // such as //evil.com, which would otherwise pass a bare startsWith('/').
        const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/index.html';
        location.href = safeNext;
      }, 500);
    } catch (err) {
      errorEl.textContent = err.message;
      submitBtn.disabled = false;
    }
  });
})();
