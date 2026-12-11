/**
 * api.js - 天府成都 v2 前端公共 API 层
 * 提供：请求封装、token 管理、当前用户、toast 提示、通用交互辅助
 */
(function () {
  const TOKEN_KEY = 'tf_token';
  const USER_KEY = 'tf_user';

  const API = {
    token: localStorage.getItem(TOKEN_KEY) || null,

    getToken() { return this.token; },
    setToken(t) {
      this.token = t;
      t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
    },

    getCurrentUser() {
      try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; }
    },
    setCurrentUser(u) {
      u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY);
    },

    isLoggedIn() { return !!this.token; },
    isAdmin() { const u = this.getCurrentUser(); return !!u && u.role === 'admin'; },

    /** 基础请求：自动带 token、统一错误处理 */
    async request(path, options = {}) {
      const headers = Object.assign({}, options.headers || {});
      if (!(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
      }
      if (this.token) headers['Authorization'] = 'Bearer ' + this.token;

      let res;
      try {
        res = await fetch('/api' + path, Object.assign({}, options, { headers }));
      } catch (e) {
        throw new Error('网络连接失败，请确认服务器已启动');
      }
      if (res.status === 401) {
        // 登录失效
        this.logout(false);
        throw new Error('登录已过期，请重新登录');
      }
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) {
        throw new Error((data && data.error) || ('请求失败 (' + res.status + ')'));
      }
      return data;
    },

    get(path) { return this.request(path); },
    post(path, body) { return this.request(path, { method: 'POST', body: JSON.stringify(body) }); },
    put(path, body) { return this.request(path, { method: 'PUT', body: JSON.stringify(body) }); },
    del(path) { return this.request(path, { method: 'DELETE' }); },
    upload(path, formData) { return this.request(path, { method: 'POST', body: formData }); },
    putUpload(path, formData) { return this.request(path, { method: 'PUT', body: formData }); },

    /** 保存登录态 */
    saveSession(token, user) {
      this.setToken(token);
      this.setCurrentUser(user);
    },

    logout(redirect = true) {
      this.setToken(null);
      this.setCurrentUser(null);
      if (redirect) window.location.href = 'index.html';
    },

    /** 需要登录，未登录跳转登录页 */
    requireLogin() {
      if (!this.isLoggedIn()) {
        const back = encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search);
        window.location.href = 'login.html?redirect=' + back;
        return false;
      }
      return true;
    }
  };

  window.API = API;

  /* ========== 全局 Toast 提示 ========== */
  function ensureToastStyle() {
    if (document.getElementById('tf-toast-style')) return;
    const style = document.createElement('style');
    style.id = 'tf-toast-style';
    style.textContent = `
      #tf-toast-container{position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;flex-direction:column;gap:10px;align-items:center;pointer-events:none;}
      .tf-toast{min-width:200px;max-width:520px;padding:12px 22px;border-radius:10px;font-size:14px;color:#fff;background:rgba(13,31,21,.92);box-shadow:0 6px 20px rgba(0,0,0,.25);animation:tf-toast-in .25s ease;text-align:center;line-height:1.5;}
      .tf-toast.success{background:rgba(26,92,61,.95);}
      .tf-toast.error{background:rgba(196,65,43,.95);}
      .tf-toast.warn{background:rgba(180,120,30,.95);}
      .tf-toast.fade{opacity:0;transition:opacity .4s;}
      @keyframes tf-toast-in{from{transform:translateY(-14px);opacity:0;}to{transform:translateY(0);opacity:1;}}
    `;
    document.head.appendChild(style);
  }

  window.toast = function (msg, type) {
    ensureToastStyle();
    let box = document.getElementById('tf-toast-container');
    if (!box) {
      box = document.createElement('div');
      box.id = 'tf-toast-container';
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = 'tf-toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.classList.add('fade'), 2200);
    setTimeout(() => el.remove(), 2700);
  };

  /* ========== 通用辅助 ========== */
  window.tfHelpers = {
    /** 转义 HTML 防 XSS */
    esc(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    /** 格式化日期 */
    fmtDate(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      const p = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    },

    /** 默认头像：首字彩色块 */
    avatarHtml(user, size = 36) {
      if (user && user.avatar) {
        return `<img src="${this.esc(user.avatar)}" alt="头像" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;">`;
      }
      const name = (user && user.username) || '客';
      const colors = ['#1a3a2a', '#b0793a', '#7a5c2e', '#4a6b5a', '#8a6d3b', '#5a7d6a'];
      const c = colors[(name.charCodeAt(0) || 0) % colors.length];
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${c};color:#fff;font-size:${Math.round(size * 0.46)}px;font-weight:600;vertical-align:middle;">${this.esc(name.charAt(0).toUpperCase())}</span>`;
    },

    /** 状态中文映射 */
    reservationStatus(s) {
      return { pending: '待确认', confirmed: '已确认', cancelled: '已取消', completed: '已完成' }[s] || s;
    },
    postStatus(s) {
      return { pending: '待审核', published: '已发布', rejected: '已驳回' }[s] || s;
    }
  };
})();
