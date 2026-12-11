/**
 * app.js - 天府成都 v2 全局应用逻辑
 * 导航登录态 / 公告条 / 推荐位 / 点赞收藏 / 评论区（通用组件，供各页面复用）
 */
(function () {
  const API = window.API;
  const H = window.tfHelpers;

  const App = {};

  /* ========== 导航用户区 ========== */
  App.initUserArea = function () {
    let area = document.getElementById('user-area');
    if (!area) {
      area = document.createElement('div');
      area.id = 'user-area';
      area.className = 'user-area';
      const navRight = document.querySelector('.nav-right');
      if (navRight) navRight.appendChild(area);
      else return;
    }

    if (!API.isLoggedIn()) {
      area.innerHTML = `
        <a href="login.html" class="user-link">登录</a>
        <a href="register.html" class="user-link user-link-primary">注册</a>
      `;
      return;
    }

    const u = API.getCurrentUser();
    const adminLink = API.isAdmin() ? `<a href="admin.html" class="user-link admin-link">⚙️ 管理后台</a>` : '';
    area.innerHTML = `
      <div class="user-menu">
        <a href="account.html" class="user-link user-avatar-link">
          ${H.avatarHtml(u, 30)}
          <span class="user-name">${H.esc(u.username)}</span>
        </a>
        <div class="user-dropdown">
          <a href="account.html">个人中心</a>
          <a href="restaurant.html">餐厅预约</a>
          <a href="community.html">社区广场</a>
          ${adminLink}
          <a href="javascript:void(0)" id="user-logout">退出登录</a>
        </div>
      </div>
    `;
    const logoutBtn = document.getElementById('user-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function (e) {
        e.preventDefault();
        API.logout(true);
      });
    }
  };

  /* ========== 顶部实时新闻条（滚动播放） ========== */
  const TF_NEWS = [
    '🔥 2026成都国际马拉松火热报名中，金秋十月鸣枪开跑',
    '🍜 成都国际美食节盛大开幕，川菜火锅一站吃遍',
    '🐼 大熊猫基地新馆开放，全新"滚滚"场馆等你围观',
    '🏮 成都国际灯会亮灯，夜游锦江光影盛宴开启',
    '🎵 成都国际音乐季火热进行，川籍歌手轮番献唱',
    '🚴 天府绿道百公里骑行挑战赛开始报名',
    '🍵 人民公园鹤鸣茶社焕新迎客，盖碗茶里慢品成都',
    '✈️ 天府国际机场新增多条国际航线，说走就走'
  ];

  App.initTopAd = function () {
    const ad = document.querySelector('.top-ad');
    if (!ad) return;
    try {
      if (localStorage.getItem('adClosed') === 'true') { ad.style.display = 'none'; return; }
    } catch (e) {}
    API.get('/announcements').then(function (list) {
      renderTopAd((list || []).map(a => '📢 ' + a.title + '：' + a.content));
    }).catch(function () { renderTopAd([]); });

    function renderTopAd(extra) {
      const all = extra.concat(TF_NEWS);
      let closeBtn = ad.querySelector('.close-btn');
      if (!closeBtn) {
        closeBtn = document.createElement('button');
        closeBtn.className = 'close-btn';
        closeBtn.innerHTML = '&times;';
        closeBtn.addEventListener('click', function () {
          ad.style.display = 'none';
          try { localStorage.setItem('adClosed', 'true'); } catch (e) {}
        });
      }
      // 滚动轨道：内容渲染两份实现无缝循环滚动
      const track = document.createElement('div');
      track.className = 'top-ad-track';
      let html = '';
      for (let k = 0; k < 2; k++) {
        all.forEach(t => { html += '<span class="top-ad-item">' + H.esc(t) + '</span>'; });
      }
      track.innerHTML = html;
      ad.innerHTML = '';
      ad.appendChild(track);
      ad.appendChild(closeBtn);
    }
  };

  /* ========== 推荐位横条 ========== */
  App.initRecommendBar = function (selector) {
    const box = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!box) return;
    API.get('/recommendations').then(function (list) {
      if (!list.length) return;
      box.classList.add('recommend-bar');
      box.innerHTML = `
        <div class="recommend-bar-title">✨ 今日推荐</div>
        <div class="recommend-bar-items">
          ${list.map(function (r, i) {
            const href = r.target && r.target.page && r.target.id
              ? r.target.page + '.html?id=' + r.target.id
              : H.esc(r.link);
            return `<a class="recommend-item" href="${href}">
              <img src="${H.esc(r.image)}" alt="" onerror="this.style.display='none'">
              <div class="recommend-item-text">
                <div class="recommend-item-title">${H.esc(r.title)}</div>
                <div class="recommend-item-sub">${H.esc(r.subtitle || '')}</div>
              </div>
            </a>`;
          }).join('')}
        </div>
      `;
    }).catch(function () {});
  };

  /* ========== 点赞/收藏按钮通用绑定 ========== */
  /**
   * btn: 按钮元素
   * opts: { type:'like'|'favorite', targetType, targetId, countEl(可选) }
   * 按钮结构约定：<button class="interact-btn" data-...><span class="ib-icon">♥</span><span class="ib-count">3</span></button>
   */
  App.interactionBtn = function (btn, opts) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!API.requireLogin()) return;
      API.post('/interactions/toggle', { type: opts.type, targetType: opts.targetType, targetId: opts.targetId })
        .then(function (data) {
          btn.classList.toggle('active', data.active);
          const countEl = opts.countEl || btn.querySelector('.ib-count');
          if (countEl) countEl.textContent = data.count;
          toast(data.active ? (opts.type === 'like' ? '已点赞 ❤️' : '已收藏 ⭐') : (opts.type === 'like' ? '已取消点赞' : '已取消收藏'), 'success');
        })
        .catch(function (err) { toast(err.message, 'error'); });
    });
  };

  /* ========== 评论区通用组件 ========== */
  /**
   * container: 容器元素（内部结构由组件接管）
   * opts: { targetType, targetId }
   */
  App.initComments = function (container, opts) {
    if (!container) return;
    container.classList.add('tf-comments');
    container.innerHTML = `
      <div class="tf-comments-title">💬 评论 <span class="tf-comments-count">0</span></div>
      <div class="tf-comments-list"></div>
      <div class="tf-comments-form">
        <textarea class="tf-comments-input" rows="2" placeholder="说点什么吧…（最多 500 字）"></textarea>
        <button class="tf-comments-submit">发表评论</button>
      </div>
    `;
    const listEl = container.querySelector('.tf-comments-list');
    const countEl = container.querySelector('.tf-comments-count');
    const inputEl = container.querySelector('.tf-comments-input');
    const submitBtn = container.querySelector('.tf-comments-submit');

    function load() {
      API.get('/comments?targetType=' + encodeURIComponent(opts.targetType) + '&targetId=' + encodeURIComponent(opts.targetId))
        .then(function (list) {
          countEl.textContent = list.length;
          if (!list.length) {
            listEl.innerHTML = '<div class="tf-comments-empty">还没有评论，来抢沙发～</div>';
            return;
          }
          const me = API.getCurrentUser();
          listEl.innerHTML = list.map(function (c) {
            const canDel = me && (c.userId === me.id || me.role === 'admin');
            return `<div class="tf-comment-item">
              <div class="tf-comment-avatar">${H.avatarHtml(c, 32)}</div>
              <div class="tf-comment-main">
                <div class="tf-comment-head">
                  <span class="tf-comment-user">${H.esc(c.username)}</span>
                  <span class="tf-comment-time">${H.fmtDate(c.createdAt)}</span>
                  ${canDel ? `<button class="tf-comment-del" data-id="${c.id}">删除</button>` : ''}
                </div>
                <div class="tf-comment-content">${H.esc(c.content)}</div>
              </div>
            </div>`;
          }).join('');
          listEl.querySelectorAll('.tf-comment-del').forEach(function (btn) {
            btn.addEventListener('click', function () {
              API.del('/comments/' + btn.dataset.id).then(function () {
                toast('评论已删除', 'success');
                load();
              }).catch(function (err) { toast(err.message, 'error'); });
            });
          });
        }).catch(function () {});
    }

    submitBtn.addEventListener('click', function () {
      if (!API.requireLogin()) return;
      const content = inputEl.value.trim();
      if (!content) { toast('请输入评论内容', 'warn'); return; }
      API.post('/comments', { targetType: opts.targetType, targetId: opts.targetId, content: content })
        .then(function () {
          inputEl.value = '';
          toast('评论成功', 'success');
          load();
        }).catch(function (err) { toast(err.message, 'error'); });
    });

    load();
  };

  /* ========== 预约弹窗（通用，景点/餐厅共用） ========== */
  App.openReserveModal = function (opts) {
    if (!API.requireLogin()) return;
    // opts: { type:'scenic'|'restaurant', targetId, targetName, image, price, openTime }
    let modal = document.getElementById('reserve-modal-global');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'reserve-modal-global';
      modal.className = 'reserve-modal';
      modal.innerHTML = `
        <div class="reserve-modal-box">
          <h3 id="rm-title"></h3>
          <div class="rm-sub" id="rm-sub"></div>
          <div class="auth-field">
            <label>预约日期</label>
            <input type="date" id="rm-date">
          </div>
          <div class="auth-field">
            <label>预约时段</label>
            <select id="rm-slot"></select>
          </div>
          <div class="auth-field">
            <label>人数</label>
            <select id="rm-people"></select>
          </div>
          <div class="auth-field">
            <label>备注（可选）</label>
            <input type="text" id="rm-remark" maxlength="100" placeholder="如：靠窗座位 / 儿童票…">
          </div>
          <div class="reserve-summary" id="rm-summary"></div>
          <div class="rm-actions">
            <button class="rm-close" id="rm-cancel">取消</button>
            <button class="tf-btn tf-btn-gold" id="rm-submit">提交预约</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.remove('show'); });
      document.getElementById('rm-cancel').addEventListener('click', function () { modal.classList.remove('show'); });
    }

    const typeLabel = opts.type === 'scenic' ? '景点门票' : '餐厅订座';
    document.getElementById('rm-title').textContent = opts.targetName;
    document.getElementById('rm-sub').textContent = typeLabel + (opts.price > 0 ? ' · 单价 ¥' + opts.price + '/人' : ' · 免费') + (opts.openTime ? ' · 营业时间 ' + opts.openTime : '');

    // 日期：默认明天
    const dateInput = document.getElementById('rm-date');
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const pad = n => String(n).padStart(2, '0');
    dateInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    dateInput.min = dateInput.value;

    // 时段
    const slotEl = document.getElementById('rm-slot');
    const slots = opts.type === 'scenic'
      ? ['上午 09:00-12:00', '下午 13:00-17:00']
      : ['午餐 11:00-14:00', '晚餐 17:00-21:00'];
    slotEl.innerHTML = slots.map(s => `<option value="${s}">${s}</option>`).join('');

    // 人数
    const peopleEl = document.getElementById('rm-people');
    peopleEl.innerHTML = '';
    for (let i = 1; i <= 20; i++) peopleEl.innerHTML += `<option value="${i}">${i} 人</option>`;

    const summaryEl = document.getElementById('rm-summary');
    const updateSummary = function () {
      const n = parseInt(peopleEl.value) || 1;
      const total = opts.price * n;
      summaryEl.innerHTML = opts.price > 0
        ? `单价 <b>¥${opts.price}</b> × ${n} 人 = <b>¥${total}</b>`
        : `免费场馆 · ${n} 人`;
    };
    peopleEl.addEventListener('change', updateSummary);
    updateSummary();

    document.getElementById('rm-submit').onclick = function () {
      const btn = this;
      btn.disabled = true;
      API.post('/reservations', {
        type: opts.type,
        targetId: opts.targetId,
        date: dateInput.value,
        timeSlot: slotEl.value,
        people: peopleEl.value,
        remark: document.getElementById('rm-remark').value.trim()
      }).then(function (data) {
        btn.disabled = false;
        modal.classList.remove('show');
        toast('预约提交成功，等待管理员确认', 'success');
        setTimeout(function () { window.location.href = 'account.html'; }, 800);
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'error');
      });
    };

    modal.classList.add('show');
  };

  // DOM 就绪后自动初始化导航与公告
  function bootstrap() {
    App.initUserArea();
    App.initTopAd();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }

  window.App = App;
})();
