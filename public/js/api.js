'use strict';

/**
 * Tiny API client. Wraps fetch, injects the auth token and normalises errors.
 */
const API = {
  token() {
    return localStorage.getItem('token');
  },
  setToken(token) {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  },
  user() {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  },
  setUser(user) {
    if (user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
  },

  async request(path, { method = 'GET', body, headers = {} } = {}) {
    const finalHeaders = { ...headers };
    if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
    const token = this.token();
    if (token) finalHeaders['Authorization'] = `Bearer ${token}`;

    const res = await fetch('/api' + path, {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      const message = (data && data.error && data.error.message) || `请求失败 (${res.status})`;
      const err = new Error(message);
      err.status = res.status;
      err.code = data && data.error && data.error.code;
      if (res.status === 401) {
        // Session expired / invalid — clear local credentials.
        this.setToken(null);
        this.setUser(null);
      }
      throw err;
    }
    return data;
  },

  get(path) {
    return this.request(path);
  },
  post(path, body) {
    return this.request(path, { method: 'POST', body });
  },
  put(path, body) {
    return this.request(path, { method: 'PUT', body });
  },
  del(path) {
    return this.request(path, { method: 'DELETE' });
  }
};

window.API = API;
