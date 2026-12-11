document.addEventListener('DOMContentLoaded', function() {
  initNavbar();
  initBackToTop();
  initSearch();
  initTopAd();
});

function initNavbar() {
  const menuToggle = document.querySelector('.menu-toggle');
  if (!menuToggle) return;
  
  menuToggle.addEventListener('click', function() {
    const navLinks = document.querySelector('.navbar .nav-links');
    if (navLinks) {
      navLinks.style.display = navLinks.style.display === 'flex' ? 'none' : 'flex';
    }
  });
}

function initBackToTop() {
  const backToTop = document.querySelector('.back-to-top');
  if (!backToTop) return;
  
  window.addEventListener('scroll', function() {
    if (window.scrollY > 300) {
      backToTop.classList.add('show');
    } else {
      backToTop.classList.remove('show');
    }
  });
  
  backToTop.addEventListener('click', function() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function initSearch() {
  const searchInput = document.querySelector('#global-search');
  const searchBtn = document.querySelector('#global-search-btn');
  if (!searchInput) return;

  searchInput.addEventListener('focus', function() {
    this.parentElement.classList.add('focused');
  });

  searchInput.addEventListener('blur', function() {
    this.parentElement.classList.remove('focused');
  });

  function performSearch() {
    const keyword = searchInput.value.trim();
    if (!keyword) {
      searchInput.focus();
      return;
    }
    // Save keyword to sessionStorage so contact.html can pick it up
    try {
      sessionStorage.setItem('globalSearchKeyword', keyword);
    } catch (e) {
      // Ignore storage errors (e.g. private mode)
    }
    // Navigate to contact page (which contains the real map)
    const isContactPage = /\/contact\.html$/.test(window.location.pathname) || window.location.pathname.endsWith('contact.html');
    if (isContactPage) {
      // Trigger the search handler directly
      const event = new CustomEvent('global-search:trigger', { detail: { keyword: keyword } });
      window.dispatchEvent(event);
    } else {
      window.location.href = 'contact.html?q=' + encodeURIComponent(keyword);
    }
  }

  if (searchBtn) {
    searchBtn.addEventListener('click', function(e) {
      e.preventDefault();
      performSearch();
    });
  }

  searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      performSearch();
    }
  });
}

function initTopAd() {
  const topAd = document.querySelector('.top-ad');
  const closeBtn = document.querySelector('.top-ad .close-btn');
  if (!topAd || !closeBtn) return;
  
  closeBtn.addEventListener('click', function() {
    topAd.style.display = 'none';
    localStorage.setItem('adClosed', 'true');
  });
  
  if (localStorage.getItem('adClosed') === 'true') {
    topAd.style.display = 'none';
  }
}

function initCarousel(carouselSelector, options = {}) {
  const carousel = document.querySelector(carouselSelector);
  if (!carousel) return;
  
  const items = carousel.querySelectorAll('.banner-item, .carousel-item');
  const prevBtn = carousel.querySelector('.prev-btn');
  const nextBtn = carousel.querySelector('.next-btn');
  const dotsContainer = carousel.querySelector('.dots, .carousel-dots');
  
  let currentIndex = 0;
  const intervalTime = options.interval || 5000;
  let autoPlayInterval;
  
  function showSlide(index) {
    items.forEach((item, i) => {
      item.classList.remove('active');
      if (i === index) {
        item.classList.add('active');
      }
    });
    
    if (dotsContainer) {
      const dots = dotsContainer.querySelectorAll('button');
      dots.forEach((dot, i) => {
        dot.classList.remove('active');
        if (i === index) {
          dot.classList.add('active');
        }
      });
    }
    
    currentIndex = index;
  }
  
  function nextSlide() {
    let newIndex = currentIndex + 1;
    if (newIndex >= items.length) {
      newIndex = 0;
    }
    showSlide(newIndex);
  }
  
  function prevSlide() {
    let newIndex = currentIndex - 1;
    if (newIndex < 0) {
      newIndex = items.length - 1;
    }
    showSlide(newIndex);
  }
  
  if (nextBtn) {
    nextBtn.addEventListener('click', nextSlide);
  }
  
  if (prevBtn) {
    prevBtn.addEventListener('click', prevSlide);
  }
  
  if (dotsContainer) {
    dotsContainer.querySelectorAll('button').forEach((dot, index) => {
      dot.addEventListener('click', () => showSlide(index));
    });
  }
  
  function startAutoPlay() {
    autoPlayInterval = setInterval(nextSlide, intervalTime);
  }
  
  function stopAutoPlay() {
    if (autoPlayInterval) {
      clearInterval(autoPlayInterval);
    }
  }
  
  carousel.addEventListener('mouseenter', stopAutoPlay);
  carousel.addEventListener('mouseleave', startAutoPlay);
  
  startAutoPlay();
  
  return { showSlide, nextSlide, prevSlide };
}

function initStatsCounter() {
  const stats = document.querySelectorAll('.stat-item .number');
  if (stats.length === 0) return;
  
  const observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting && !entry.target.classList.contains('counted')) {
        entry.target.classList.add('counted');
        const target = parseInt(entry.target.dataset.target);
        const duration = 2000;
        const steps = 60;
        const increment = target / steps;
        let current = 0;
        
        const timer = setInterval(function() {
          current += increment;
          if (current >= target) {
            entry.target.textContent = target.toLocaleString();
            clearInterval(timer);
          } else {
            entry.target.textContent = Math.floor(current).toLocaleString();
          }
        }, duration / steps);
      }
    });
  }, { threshold: 0.3 });
  
  stats.forEach(function(stat) {
    observer.observe(stat);
  });
}

function initAccordion(accordionSelector) {
  const accordionItems = document.querySelectorAll(`${accordionSelector} .accordion-item`);
  accordionItems.forEach(function(item) {
    const header = item.querySelector('.accordion-header');
    header.addEventListener('click', function() {
      const isOpen = item.classList.contains('open');
      
      accordionItems.forEach(function(other) {
        other.classList.remove('open');
      });
      
      if (!isOpen) {
        item.classList.add('open');
      }
    });
  });
}

function initMagnifier(containerSelector) {
  const containers = document.querySelectorAll(containerSelector);
  
  containers.forEach(function(container) {
    const image = container.querySelector('img');
    if (!image) return;
    
    const lens = document.createElement('div');
    lens.className = 'magnifier-lens';
    container.appendChild(lens);
    
    container.addEventListener('mouseenter', function(e) {
      lens.style.display = 'block';
      updateLens(e);
    });
    
    container.addEventListener('mousemove', updateLens);
    
    container.addEventListener('mouseleave', function() {
      lens.style.display = 'none';
    });
    
    function updateLens(e) {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const lensSize = 120;
      const halfLens = lensSize / 2;
      
      let lensX = x - halfLens;
      let lensY = y - halfLens;
      
      if (lensX < 0) lensX = 0;
      if (lensY < 0) lensY = 0;
      if (lensX > rect.width - lensSize) lensX = rect.width - lensSize;
      if (lensY > rect.height - lensSize) lensY = rect.height - lensSize;
      
      lens.style.left = lensX + 'px';
      lens.style.top = lensY + 'px';
      
      const zoom = 2;
      const bgX = -x * zoom + halfLens;
      const bgY = -y * zoom + halfLens;
      
      lens.style.backgroundImage = `url(${image.src})`;
      lens.style.backgroundSize = `${rect.width * zoom}px ${rect.height * zoom}px`;
      lens.style.backgroundPosition = `${bgX}px ${bgY}px`;
    }
  });
}

function initTabs(tabsSelector) {
  const tabsContainer = document.querySelector(tabsSelector);
  if (!tabsContainer) return;
  
  const tabs = tabsContainer.querySelectorAll('.tabs-header button');
  const contents = tabsContainer.querySelectorAll('.tabs-content > div');
  
  tabs.forEach(function(tab, index) {
    tab.addEventListener('click', function() {
      tabs.forEach(function(t) {
        t.classList.remove('active');
      });
      contents.forEach(function(c) {
        c.style.display = 'none';
      });
      
      tab.classList.add('active');
      if (contents[index]) {
        contents[index].style.display = 'grid';
      }
    });
  });
  
  if (tabs.length > 0) {
    tabs[0].click();
  }
}

function initFilter(filterBarSelector, gridSelector, itemsSelector) {
  const filterBar = document.querySelector(filterBarSelector);
  const grid = document.querySelector(gridSelector);
  if (!filterBar || !grid) return;
  
  const buttons = filterBar.querySelectorAll('button');
  
  buttons.forEach(function(btn) {
    btn.addEventListener('click', function() {
      buttons.forEach(function(b) {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      
      const category = btn.dataset.category;
      const items = grid.querySelectorAll(itemsSelector);
      
      items.forEach(function(item) {
        if (category === 'all' || item.dataset.category === category) {
          item.style.display = 'block';
        } else {
          item.style.display = 'none';
        }
      });
    });
  });
}

function initImageModal(triggerSelector, modalSelector) {
  const triggers = document.querySelectorAll(triggerSelector);
  const modal = document.querySelector(modalSelector);
  const closeBtn = modal?.querySelector('.close-btn');
  
  triggers.forEach(function(trigger) {
    trigger.addEventListener('click', function() {
      const title = trigger.dataset.title;
      const location = trigger.dataset.location;
      const description = trigger.dataset.description;
      const imageSrc = trigger.dataset.image;
      
      if (modal) {
        modal.querySelector('.modal-body h2').textContent = title || '';
        modal.querySelector('.modal-body .location').textContent = location || '';
        modal.querySelector('.modal-body p').textContent = description || '';
        modal.querySelector('.modal-image img').src = imageSrc || '';
        
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
      }
    });
  });
  
  function closeModal() {
    if (modal) {
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }
  }
  
  if (closeBtn) {
    closeBtn.addEventListener('click', closeModal);
  }
  
  if (modal) {
    modal.addEventListener('click', function(e) {
      if (e.target === modal) {
        closeModal();
      }
    });
  }
}

function initTypingEffect(elementSelector, text, speed = 100) {
  const element = document.querySelector(elementSelector);
  if (!element) return;
  
  let index = 0;
  element.textContent = '';
  element.style.borderRight = '2px solid var(--color-gold)';
  
  function type() {
    if (index < text.length) {
      element.textContent += text.charAt(index);
      index++;
      setTimeout(type, speed);
    } else {
      element.style.borderRight = 'none';
    }
  }
  
  const observer = new IntersectionObserver(function(entries) {
    if (entries[0].isIntersecting && index === 0) {
      type();
    }
  }, { threshold: 0.5 });
  
  observer.observe(element);
}

function initProgressBar(selector, targetWidth) {
  const bar = document.querySelector(selector);
  if (!bar) return;
  
  const observer = new IntersectionObserver(function(entries) {
    if (entries[0].isIntersecting && !bar.classList.contains('animated')) {
      bar.classList.add('animated');
      bar.style.width = targetWidth;
    }
  }, { threshold: 0.5 });
  
  observer.observe(bar);
}

function initScrollProgress() {
  const progressBar = document.querySelector('.scroll-progress');
  if (!progressBar) return;
  
  window.addEventListener('scroll', function() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const scrollPercent = (scrollTop / docHeight) * 100;
    
    progressBar.style.width = scrollPercent + '%';
  });
}

function initFormValidation(formSelector) {
  const form = document.querySelector(formSelector);
  if (!form) return;
  
  const inputs = form.querySelectorAll('input, textarea');
  
  inputs.forEach(function(input) {
    input.addEventListener('blur', function() {
      validateInput(input);
    });
    
    input.addEventListener('input', function() {
      if (input.classList.contains('error')) {
        validateInput(input);
      }
    });
  });
  
  form.addEventListener('submit', function(e) {
    let isValid = true;
    
    inputs.forEach(function(input) {
      if (!validateInput(input)) {
        isValid = false;
      }
    });
    
    if (!isValid) {
      e.preventDefault();
    } else {
      e.preventDefault();
      showSuccessModal();
      form.reset();
    }
  });
  
  function validateInput(input) {
    const type = input.dataset.validate;
    const value = input.value.trim();
    let isValid = true;
    let errorMsg = '';
    
    switch (type) {
      case 'name':
        if (!value) {
          isValid = false;
          errorMsg = '请输入姓名';
        } else if (value.length < 2) {
          isValid = false;
          errorMsg = '姓名至少2个字符';
        }
        break;
      case 'phone':
        if (!value) {
          isValid = false;
          errorMsg = '请输入手机号';
        } else if (!/^1[3-9]\d{9}$/.test(value)) {
          isValid = false;
          errorMsg = '请输入有效的手机号';
        }
        break;
      case 'email':
        if (!value) {
          isValid = false;
          errorMsg = '请输入邮箱';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          isValid = false;
          errorMsg = '请输入有效的邮箱';
        }
        break;
      case 'message':
        if (!value) {
          isValid = false;
          errorMsg = '请输入留言内容';
        } else if (value.length < 10) {
          isValid = false;
          errorMsg = '留言至少10个字符';
        }
        break;
    }
    
    const errorElement = input.parentElement.querySelector('.error-message');
    if (!isValid) {
      input.classList.add('error');
      if (errorElement) {
        errorElement.textContent = errorMsg;
      }
    } else {
      input.classList.remove('error');
      if (errorElement) {
        errorElement.textContent = '';
      }
    }
    
    return isValid;
  }
}

function showSuccessModal() {
  const modal = document.createElement('div');
  modal.className = 'success-modal';
  modal.innerHTML = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="success-icon">✓</div>
        <h3>提交成功</h3>
        <p>感谢您的留言，我们会尽快回复您！</p>
        <button class="close-modal-btn">确定</button>
      </div>
    </div>
  `;
  
  const style = document.createElement('style');
  style.textContent = `
    .success-modal {
      position: fixed;
      inset: 0;
      z-index: 300;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .success-modal .modal-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
    }
    .success-modal .modal-content {
      position: relative;
      background: var(--color-white);
      border-radius: 16px;
      padding: 40px;
      text-align: center;
      max-width: 400px;
      width: 90%;
      animation: zoom-in 0.3s ease forwards;
    }
    .success-modal .success-icon {
      width: 64px;
      height: 64px;
      background: var(--color-bamboo);
      color: var(--color-gold);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      margin: 0 auto 20px;
    }
    .success-modal h3 {
      font-family: var(--font-serif);
      font-size: 24px;
      font-weight: 700;
      color: var(--color-bamboo);
      margin-bottom: 12px;
    }
    .success-modal p {
      font-size: 16px;
      color: var(--color-ink);
      margin-bottom: 24px;
    }
    .success-modal .close-modal-btn {
      padding: 12px 32px;
      background: var(--color-bamboo);
      color: var(--color-white);
      border: none;
      border-radius: 25px;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }
    .success-modal .close-modal-btn:hover {
      background: var(--color-bamboo-light);
    }
  `;
  
  document.head.appendChild(style);
  document.body.appendChild(modal);
  
  modal.querySelector('.close-modal-btn').addEventListener('click', function() {
    modal.remove();
    style.remove();
  });
  
  modal.querySelector('.modal-overlay').addEventListener('click', function() {
    modal.remove();
    style.remove();
  });
  
  document.body.style.overflow = 'hidden';
}

function loadData(url, callback) {
  fetch(url)
    .then(function(response) {
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json();
    })
    .then(callback)
    .catch(function(error) {
      console.error('Failed to load data:', error);
    });
}

/* ==================== 购物车功能 ==================== */

// 全局购物车数据
window.cartData = (function() {
  try {
    return JSON.parse(localStorage.getItem('chengduCart') || '[]');
  } catch (e) {
    return [];
  }
})();

function saveCart() {
  try {
    localStorage.setItem('chengduCart', JSON.stringify(window.cartData));
  } catch (e) {
    // localStorage不可用时忽略
  }
}

function initCart() {
  // 为每张美食卡片添加加入购物车按钮
  const cards = document.querySelectorAll('.food-card');
  cards.forEach(function(card) {
    if (card.querySelector('.add-cart-btn')) return; // 已添加则跳过

    const btn = document.createElement('button');
    btn.className = 'add-cart-btn';
    btn.innerHTML = '🛒 <span>加入购物车</span>';
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      addToCart(card, btn);
    });
    card.querySelector('.card-info').appendChild(btn);
  });

  // 更新购物车显示
  updateCartBadge();
  renderCartDropdown();

  // 绑定购物车下拉菜单中的加减按钮事件（事件委托，防止重复绑定）
  if (!window.cartActionsBound) {
    document.addEventListener('click', handleCartActions);
    window.cartActionsBound = true;
  }
}

function addToCart(card, btn) {
  const img = card.querySelector('img');
  const name = card.querySelector('h3')?.textContent || '未知商品';
  const priceText = card.querySelector('.current-price')?.textContent || '0';
  const price = parseFloat(priceText.replace(/[^\d.]/g, '')) || 0;
  const imageSrc = img?.src || '';

  // 检查是否已在购物车
  const existing = window.cartData.find(function(item) {
    return item.name === name;
  });

  if (existing) {
    existing.qty += 1;
  } else {
    window.cartData.push({
      name: name,
      price: price,
      image: imageSrc,
      qty: 1
    });
  }

  saveCart();
  updateCartBadge();
  renderCartDropdown();

  // 飞行动画
  flyToCart(img, btn);

  // 按钮反馈
  const originalHTML = btn.innerHTML;
  btn.innerHTML = '✓ <span>已加入</span>';
  btn.classList.add('added');
  setTimeout(function() {
    btn.innerHTML = originalHTML;
    btn.classList.remove('added');
  }, 1200);
}

function flyToCart(img, btn) {
  if (!img) return;

  const btnRect = btn.getBoundingClientRect();
  const cartBtn = document.querySelector('.navbar .dropdown-btn');
  if (!cartBtn) return;
  const cartRect = cartBtn.getBoundingClientRect();

  const flyItem = document.createElement('div');
  flyItem.className = 'flying-cart-item';
  flyItem.innerHTML = '<img src="' + img.src + '" alt="">';
  flyItem.style.left = (btnRect.left + btnRect.width / 2 - 20) + 'px';
  flyItem.style.top = (btnRect.top + btnRect.height / 2 - 20) + 'px';
  document.body.appendChild(flyItem);

  const startX = btnRect.left + btnRect.width / 2 - 20;
  const startY = btnRect.top + btnRect.height / 2 - 20;
  const endX = cartRect.left + cartRect.width / 2 - 20;
  const endY = cartRect.top + cartRect.height / 2 - 20;

  // 使用贝塞尔曲线动画
  const duration = 700;
  const startTime = performance.now();

  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // easeInQuad
    const ease = progress * progress;

    // 贝塞尔曲线：抛物线轨迹
    const x = startX + (endX - startX) * ease;
    const y = startY + (endY - startY) * ease - Math.sin(progress * Math.PI) * 100;

    flyItem.style.left = x + 'px';
    flyItem.style.top = y + 'px';
    flyItem.style.transform = 'scale(' + (1 - progress * 0.6) + ')';
    flyItem.style.opacity = (1 - progress * 0.3).toString();

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      flyItem.remove();
      // 购物车按钮弹跳动画
      cartBtn.style.animation = 'none';
      cartBtn.offsetHeight; // 触发重排
      cartBtn.style.animation = 'badge-pop 0.3s ease-out';
    }
  }

  requestAnimationFrame(animate);
}

function updateCartBadge() {
  const total = window.cartData.reduce(function(sum, item) {
    return sum + item.qty;
  }, 0);

  const cartButtons = document.querySelectorAll('.navbar .dropdown-btn');
  cartButtons.forEach(function(btn) {
    // 找到购物车按钮（含有🛒图标的那个）
    if (btn.textContent.indexOf('🛒') === -1 && !btn.querySelector('.cart-badge')) return;

    let badge = btn.querySelector('.cart-badge');

    if (total > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'cart-badge';
        btn.appendChild(badge);
      }
      badge.textContent = total > 99 ? '99+' : total.toString();
    } else {
      if (badge) badge.remove();
    }
  });
}

function renderCartDropdown() {
  const dropdownMenus = document.querySelectorAll('.navbar .dropdown-menu');
  dropdownMenus.forEach(function(menu) {
    // 找到购物车对应的下拉菜单（有empty-cart或商品列表）
    if (!menu.querySelector('.empty-cart') && !menu.querySelector('.cart-items-list')) return;

    // 清空内容
    menu.innerHTML = '';

    if (window.cartData.length === 0) {
      menu.innerHTML =
        '<div class="empty-cart">' +
          '<div class="empty-icon">🛒</div>' +
          '<p>购物车空空如也</p>' +
        '</div>';
      return;
    }

    // 商品列表
    let itemsHTML = '<div class="cart-items-list">';
    window.cartData.forEach(function(item, index) {
      itemsHTML +=
        '<div class="cart-item" data-index="' + index + '">' +
          '<img src="' + item.image + '" alt="' + item.name + '">' +
          '<div class="item-info">' +
            '<div class="item-name">' + item.name + '</div>' +
            '<div class="item-price">¥' + item.price.toFixed(2) + '</div>' +
          '</div>' +
          '<div class="item-qty">' +
            '<button class="qty-btn" data-action="decrease" data-index="' + index + '">−</button>' +
            '<span class="qty-value">' + item.qty + '</span>' +
            '<button class="qty-btn" data-action="increase" data-index="' + index + '">+</button>' +
          '</div>' +
        '</div>';
    });
    itemsHTML += '</div>';

    // 合计与结算
    const total = window.cartData.reduce(function(sum, item) {
      return sum + item.price * item.qty;
    }, 0);

    menu.innerHTML =
      itemsHTML +
      '<div class="cart-total">' +
        '<span class="cart-total-label">合计：</span>' +
        '<span class="cart-total-price">¥' + total.toFixed(2) + '</span>' +
      '</div>' +
      '<button class="checkout-btn">立即结算</button>';
  });
}

function handleCartActions(e) {
  const target = e.target;

  // 增加数量
  if (target.matches('[data-action="increase"]')) {
    const index = parseInt(target.dataset.index);
    if (!isNaN(index) && window.cartData[index]) {
      window.cartData[index].qty += 1;
      saveCart();
      updateCartBadge();
      renderCartDropdown();
    }
  }

  // 减少数量
  if (target.matches('[data-action="decrease"]')) {
    const index = parseInt(target.dataset.index);
    if (!isNaN(index) && window.cartData[index]) {
      window.cartData[index].qty -= 1;
      if (window.cartData[index].qty <= 0) {
        window.cartData.splice(index, 1);
      }
      saveCart();
      updateCartBadge();
      renderCartDropdown();
    }
  }

  // 结算按钮
  if (target.matches('.checkout-btn')) {
    if (window.cartData.length === 0) return;
    const total = window.cartData.reduce(function(sum, item) {
      return sum + item.price * item.qty;
    }, 0);
    alert('订单提交成功！\n共 ' + window.cartData.length + ' 件商品\n合计：¥' + total.toFixed(2) + '\n\n(这是一个演示提示)');
    window.cartData = [];
    saveCart();
    updateCartBadge();
    renderCartDropdown();
  }
}

// 页面加载时初始化购物车
document.addEventListener('DOMContentLoaded', function() {
  if (document.querySelector('.food-card') || document.querySelector('.navbar .dropdown-btn')) {
    initCart();
  }
});