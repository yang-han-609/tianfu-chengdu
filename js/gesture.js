/* ============================================================
   手势控制系统 v4 - 基于 MediaPipe Hands
   ============================================================
   简化版逻辑:
   - 页面打开自动启动手势识别
   - 单手模式: 食指尖 = 鼠标指针
   - 捏合两次 = 点击
   - 捏合后上下拖动 = 滚动页面
   ============================================================ */

(function () {
  'use strict';

  // ========================================================
  // 配置
  // ========================================================
  const PINCH_THRESHOLD = 0.028;        // 捏合判定（更严格）
  const PINCH_RELEASE_THRESHOLD = 0.10; // 松开判定（更宽松，确保松开被检测）
  const POINTER_SMOOTHING = 0.6;
  const DOUBLE_PINCH_WINDOW = 800;      // 双击窗口延长
  const CLICK_COOLDOWN = 600;

  // ========================================================
  // 状态
  // ========================================================
  let videoEl, canvasEl, canvasCtx, virtualCursor;
  let hands, camera, isActive = false;
  let gestureLabelEl, statusTextEl, loadingEl;

  let pinchState = 'released'; // 'released' | 'pinching'
  let pinchStartY = 0;
  let pageScrollStartY = 0;
  let firstPinchTime = 0;
  let lastClickTime = 0;
  let hasReleasedAfterFirst = false; // 第一次捏合后是否松开过

  let smoothedX = 0, smoothedY = 0;
  let lastHoverEl = null;

  // ========================================================
  // 初始化 UI
  // ========================================================
  function initUI() {
    if (document.querySelector('.gesture-control-btn')) return;

    const btn = document.createElement('button');
    btn.className = 'gesture-control-btn';
    btn.setAttribute('aria-label', '手势控制');
    btn.innerHTML = '<span style="font-size:22px;">✋</span>';
    btn.addEventListener('click', toggleGestureControl);
    document.body.appendChild(btn);

    const preview = document.createElement('div');
    preview.className = 'camera-preview';
    preview.innerHTML = `
      <div style="position:relative;">
        <video style="width:100%;display:block;" playsinline></video>
        <canvas style="position:absolute;top:0;left:0;width:100%;height:100%;"></canvas>
        <div class="gesture-loading" style="display:none;">
          <div class="spinner"></div>
          <div>加载手势模型...</div>
        </div>
      </div>
      <div class="camera-info">
        <div class="gesture-label">
          <span>状态</span>
          <span style="color:#d4a844;" class="gesture-value">等待中</span>
        </div>
        <div class="status-text">页面打开后自动启动</div>
      </div>
    `;
    document.body.appendChild(preview);

    videoEl = preview.querySelector('video');
    canvasEl = preview.querySelector('canvas');
    canvasCtx = canvasEl.getContext('2d');
    loadingEl = preview.querySelector('.gesture-loading');
    gestureLabelEl = preview.querySelector('.gesture-value');
    statusTextEl = preview.querySelector('.status-text');

    const guide = document.createElement('div');
    guide.className = 'gesture-guide';
    guide.innerHTML = `
      <h4>🖐 手势操作</h4>
      <ul>
        <li><span class="emoji">👆</span> 食指移动 = 鼠标</li>
        <li><span class="emoji">👌</span> <b>连续捏合两次</b> = 点击</li>
        <li><span class="emoji">👌</span> 捏合后上下拖动 = 滚动页面</li>
      </ul>
    `;
    document.body.appendChild(guide);

    virtualCursor = document.createElement('div');
    virtualCursor.className = 'virtual-cursor';
    document.body.appendChild(virtualCursor);

    if (!document.querySelector('link[href*="gesture.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'css/gesture.css';
      document.head.appendChild(link);
    }
  }

  // ========================================================
  // 启动/停止
  // ========================================================
  function toggleGestureControl() {
    if (isActive) stopGestureControl();
    else {
      const btn = document.querySelector('.gesture-control-btn');
      btn && btn.classList.add('active');
      startGestureControl();
    }
  }

  async function startGestureControl() {
    const preview = document.querySelector('.camera-preview');
    const guide = document.querySelector('.gesture-guide');
    preview && preview.classList.add('show');
    guide && guide.classList.add('show');

    loadingEl.style.display = 'flex';
    statusTextEl.textContent = '加载模型...';

    try {
      await loadMediaPipeScripts();
      statusTextEl.textContent = '启动摄像头...';

      hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });
      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.65,
        minTrackingConfidence: 0.55
      });
      hands.onResults(onHandResults);

      camera = new Camera(videoEl, {
        onFrame: async () => {
          if (isActive && hands) await hands.send({ image: videoEl });
        },
        width: 640, height: 480
      });
      await camera.start();

      loadingEl.style.display = 'none';
      statusTextEl.textContent = '已启动 — 捏合拖动滚动页面';
      isActive = true;
      virtualCursor.classList.add('visible');
    } catch (err) {
      console.error(err);
      loadingEl.style.display = 'none';
      statusTextEl.textContent = '启动失败';
      stopGestureControl();
    }
  }

  function stopGestureControl() {
    isActive = false;
    const btn = document.querySelector('.gesture-control-btn');
    const preview = document.querySelector('.camera-preview');
    const guide = document.querySelector('.gesture-guide');

    btn && btn.classList.remove('active');
    preview && preview.classList.remove('show');
    guide && guide.classList.remove('show');
    virtualCursor && virtualCursor.classList.remove('visible');

    if (lastHoverEl) {
      lastHoverEl.classList.remove('hover-highlight');
      lastHoverEl = null;
    }

    if (camera) { try { camera.stop(); } catch (e) {} }
    if (videoEl && videoEl.srcObject) {
      videoEl.srcObject.getTracks().forEach(t => t.stop());
      videoEl.srcObject = null;
    }

    resetPinchState();
  }

  function resetPinchState() {
    pinchState = 'released';
    firstPinchTime = 0;
    hasReleasedAfterFirst = false;
    if (virtualCursor) virtualCursor.classList.remove('clicking');
  }

  // ========================================================
  // 加载 MediaPipe
  // ========================================================
  function loadScript(url) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${url}"]`)) { resolve(); return; }
      const s = document.createElement('script');
      s.src = url; s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => reject(new Error(url));
      document.head.appendChild(s);
    });
  }

  async function loadMediaPipeScripts() {
    if (typeof Hands !== 'undefined' && typeof Camera !== 'undefined') return;
    await Promise.all([
      loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js'),
      loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js')
    ]);
    let tries = 0;
    while ((typeof Hands === 'undefined' || typeof Camera === 'undefined') && tries < 30) {
      await new Promise(r => setTimeout(r, 100));
      tries++;
    }
    if (tries >= 30) throw new Error('模型加载超时');
  }

  // ========================================================
  // 每帧处理
  // ========================================================
  function onHandResults(results) {
    if (canvasEl) {
      const w = canvasEl.width = videoEl.videoWidth || 640;
      const h = canvasEl.height = videoEl.videoHeight || 480;
      canvasCtx.clearRect(0, 0, w, h);
    }

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      gestureLabelEl && (gestureLabelEl.textContent = '未检测到手');
      virtualCursor.classList.remove('visible', 'clicking');
      clearHover();
      resetPinchState();
      return;
    }

    const lm = results.multiHandLandmarks[0];

    drawHandLandmarks(lm);
    updatePointer(lm);
    handlePinch(lm);

    const g = classifyGesture(lm);
    gestureLabelEl && (gestureLabelEl.textContent = g.label);
  }

  // ========================================================
  // 手势分类（仅显示用）
  // ========================================================
  function classifyGesture(lm) {
    const fingers = analyzeFingers(lm);
    const extCount =
      (fingers.index ? 1 : 0) +
      (fingers.middle ? 1 : 0) +
      (fingers.ring ? 1 : 0) +
      (fingers.pinky ? 1 : 0);

    if (extCount === 0) return { label: '✊ 握拳' };
    if (extCount === 1 && fingers.index) return { label: '☝️ 1 指' };
    if (extCount === 2 && fingers.index && fingers.middle) return { label: '✌️ 2 指' };
    if (extCount === 3 && fingers.index && fingers.middle && fingers.ring) return { label: '🖖 3 指' };
    if (extCount >= 4) return { label: '🖐 张开' };
    return { label: '🤔 识别中' };
  }

  function analyzeFingers(lm) {
    return {
      index:  lm[8].y  < lm[6].y  - 0.01,
      middle: lm[12].y < lm[10].y - 0.01,
      ring:   lm[16].y < lm[14].y - 0.01,
      pinky:  lm[20].y < lm[18].y - 0.01
    };
  }

  // ========================================================
  // 指针跟随
  // ========================================================
  function updatePointer(lm) {
    const rawX = (1 - lm[8].x) * window.innerWidth;
    const rawY = lm[8].y * window.innerHeight + window.pageYOffset;

    if (smoothedX === 0 && smoothedY === 0) {
      smoothedX = rawX; smoothedY = rawY;
    } else {
      smoothedX = smoothedX * POINTER_SMOOTHING + rawX * (1 - POINTER_SMOOTHING);
      smoothedY = smoothedY * POINTER_SMOOTHING + rawY * (1 - POINTER_SMOOTHING);
    }

    virtualCursor.style.left = smoothedX + 'px';
    virtualCursor.style.top = (smoothedY - window.pageYOffset) + 'px';
    virtualCursor.classList.add('visible');

    updateHover(smoothedX, smoothedY - window.pageYOffset);
  }

  // ========================================================
  // 捏合逻辑: 两次捏合=点击，捏合拖动=滚动页面
  // ========================================================
  function handlePinch(lm) {
    const pinchDist = Math.sqrt(
      (lm[4].x - lm[8].x) ** 2 + (lm[4].y - lm[8].y) ** 2
    );
    const now = Date.now();

    if (pinchDist < PINCH_THRESHOLD) {
      // ===== 正在捏合 =====
      if (pinchState === 'released') {
        pinchState = 'pinching';
        pinchStartY = smoothedY;
        pageScrollStartY = window.pageYOffset || document.documentElement.scrollTop;

        // 双击检测：必须先松开过才能触发第二次
        if (hasReleasedAfterFirst && (now - firstPinchTime) < DOUBLE_PINCH_WINDOW) {
          if (now - lastClickTime > CLICK_COOLDOWN) {
            triggerClick();
            lastClickTime = now;
            flashStatus('✅ 双捏合点击成功!', '#4CAF50');
          }
          firstPinchTime = 0;
          hasReleasedAfterFirst = false;
          pinchState = 'released';
          virtualCursor.classList.remove('clicking');
          return;
        } else {
          // 第一次捏合
          firstPinchTime = now;
          hasReleasedAfterFirst = false;
          virtualCursor.classList.add('clicking');
          flashStatus('👌 捏合 1/2 — 松开后再捏合点击');
        }
      } else {
        // 持续捏合 → 只做滚动页面
        const deltaY = smoothedY - pinchStartY;
        if (Math.abs(deltaY) > 10) {
          const dy = deltaY * 1.5;
          window.scrollTo({ top: Math.max(0, pageScrollStartY + dy), behavior: 'auto' });
        }
      }
    } else if (pinchDist > PINCH_RELEASE_THRESHOLD) {
      // ===== 松开 =====
      if (pinchState === 'pinching') {
        pinchState = 'released';
        virtualCursor.classList.remove('clicking');
        // 标记已松开（用于双击检测）
        if (firstPinchTime > 0) {
          hasReleasedAfterFirst = true;
        }
      }
      // 超时清空双击计时
      if (firstPinchTime > 0 && (now - firstPinchTime) > DOUBLE_PINCH_WINDOW) {
        firstPinchTime = 0;
        hasReleasedAfterFirst = false;
      }
    }
  }

  // ========================================================
  // 点击
  // ========================================================
  function triggerClick() {
    if (lastHoverEl) {
      lastHoverEl.click();
      flashStatus('👌 已点击!', '#d4a844');
      return;
    }
    const el = document.elementFromPoint(smoothedX, smoothedY - window.pageYOffset);
    if (el) {
      const clickable = el.closest('a, button, [role="button"]');
      if (clickable) {
        clickable.click();
        flashStatus('👌 已点击!', '#d4a844');
      }
    }
  }

  // ========================================================
  // 悬停
  // ========================================================
  function updateHover(x, y) {
    const el = document.elementFromPoint(x, y);
    if (el !== lastHoverEl) {
      if (lastHoverEl) lastHoverEl.classList.remove('hover-highlight');
      lastHoverEl = null;
      if (el) {
        const target = el.closest('a') || el.closest('button') ||
                       el.closest('.culture-card') || el.closest('[role="button"]');
        if (target) {
          target.classList.add('hover-highlight');
          lastHoverEl = target;
        }
      }
    }
  }

  function clearHover() {
    if (lastHoverEl) {
      lastHoverEl.classList.remove('hover-highlight');
      lastHoverEl = null;
    }
  }

  // ========================================================
  // 绘制手部
  // ========================================================
  function drawHandLandmarks(lm) {
    if (!canvasCtx) return;
    const w = canvasEl.width, h = canvasEl.height;

    const connections = [
      [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
      [0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],
      [0,17],[17,18],[18,19],[19,20],[5,9],[9,13],[13,17]
    ];

    canvasCtx.strokeStyle = 'rgba(212,168,68,0.5)';
    canvasCtx.lineWidth = 1.5;
    connections.forEach(([a, b]) => {
      canvasCtx.beginPath();
      canvasCtx.moveTo(lm[a].x * w, lm[a].y * h);
      canvasCtx.lineTo(lm[b].x * w, lm[b].y * h);
      canvasCtx.stroke();
    });

    canvasCtx.fillStyle = 'rgba(212,168,68,0.7)';
    for (let i = 0; i < 21; i++) {
      canvasCtx.beginPath();
      canvasCtx.arc(lm[i].x * w, lm[i].y * h, 2.5, 0, Math.PI * 2);
      canvasCtx.fill();
    }

    // 食指尖
    canvasCtx.fillStyle = '#ff5050';
    canvasCtx.beginPath();
    canvasCtx.arc(lm[8].x * w, lm[8].y * h, 6, 0, Math.PI * 2);
    canvasCtx.fill();

    // 拇指尖
    canvasCtx.fillStyle = '#50c8ff';
    canvasCtx.beginPath();
    canvasCtx.arc(lm[4].x * w, lm[4].y * h, 6, 0, Math.PI * 2);
    canvasCtx.fill();
  }

  // ========================================================
  // 状态提示
  // ========================================================
  function flashStatus(text, color) {
    if (!statusTextEl) return;
    statusTextEl.textContent = text;
    statusTextEl.style.color = color || '#d4a844';
    setTimeout(() => { if (statusTextEl) statusTextEl.style.color = ''; }, 1500);
  }

  // ========================================================
  // 暴露 API
  // ========================================================
  window.GestureControl = {
    init: initUI,
    toggle: toggleGestureControl,
    stop: stopGestureControl,
    start: startGestureControl
  };

  // DOM 就绪后初始化 UI（不自动启动）
  function bootstrap() {
    initUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
