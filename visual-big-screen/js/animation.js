/* ============================================
   穹脊守望者 · 指挥中心可视化大屏
   动画模块 - 预警动画 / 状态动画 / 过渡动画
   注：3D动画由three-init.js处理，本模块负责CSS+DOM动画
   ============================================ */

// --- Pulse Ring Animation (DOM elements) ---
export function startPulseRing(element, color = '#F4A261', duration = 1000) {
  element.style.animation = `pulse-ring ${duration}ms ease-out`;
  element.style.boxShadow = `0 0 0 0 ${color}`;

  const interval = setInterval(() => {
    element.style.animation = 'none';
    element.offsetHeight; // force reflow
    element.style.animation = `pulse-ring ${duration}ms ease-out`;
  }, duration);

  return {
    stop: () => {
      clearInterval(interval);
      element.style.animation = 'none';
    }
  };
}

export function startPulseRingDanger(element) {
  return startPulseRing(element, '#E63946', 500);
}

// --- Flash Screen Edge (danger alert) ---
export function flashScreenEdge() {
  const panel = document.getElementById('scenePanel');
  if (!panel) return;
  panel.classList.add('flash-danger');
  setTimeout(() => panel.classList.remove('flash-danger'), 500);
}

let flashInterval = null;

export function startFlashingScreenEdge() {
  flashScreenEdge();
  flashInterval = setInterval(flashScreenEdge, 600);
}

export function stopFlashingScreenEdge() {
  if (flashInterval) {
    clearInterval(flashInterval);
    flashInterval = null;
  }
}

// --- Breathe Animation ---
export function startBreathe(element, period = 1500) {
  element.style.animation = `breathe ${period}ms ease-in-out infinite`;
  return {
    stop: () => { element.style.animation = 'none'; }
  };
}

// --- Modal Show/Hide ---
export function showModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('active');
}

export function hideModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('active');
}

export function hideAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}

// --- Browser Vibration (if supported) ---
export function vibrate(pattern = 200) {
  if (navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

export function vibrateAlert() {
  // Strong alert vibration pattern
  if (navigator.vibrate) {
    navigator.vibrate([200, 100, 200, 100, 400]);
  }
}

// --- Alert Sound (Web Audio API - simple beep) ---
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

export function playBeep(freq = 800, duration = 150, type = 'square') {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration / 1000);
  } catch {
    // Silently fail if audio is not available
  }
}

export function playAlertSound() {
  // Alternating high-low beeps
  playBeep(1000, 120);
  setTimeout(() => playBeep(600, 180), 150);
  setTimeout(() => playBeep(1000, 120), 350);
}

export function playWarningSound() {
  playBeep(660, 200, 'triangle');
}

// --- Notification Toast ---
export function showToast(message, duration = 2000) {
  // Remove existing toast
  const existing = document.querySelector('.toast-message');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast-message';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 40px;
    left: 50%;
    transform: translateX(-50%);
    padding: 10px 24px;
    background: rgba(10, 36, 99, 0.92);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 159, 28, 0.4);
    border-radius: 8px;
    color: #EAEAEC;
    font-size: 14px;
    font-weight: 600;
    z-index: 300;
    animation: modal-in 0.3s ease-out;
    pointer-events: none;
  `;

  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// --- 3D Badge Animation Helpers ---
// These create DOM overlay elements that track 3D positions for status badges

const badgeContainer = document.createElement('div');
badgeContainer.className = 'scene-badge-container';
badgeContainer.style.cssText = `
  position: absolute; inset: 0; pointer-events: none; z-index: 6;
`;

let badgeContainerAttached = false;

function ensureBadgeContainer() {
  if (!badgeContainerAttached) {
    const scenePanel = document.getElementById('scenePanel');
    if (scenePanel) {
      scenePanel.appendChild(badgeContainer);
      badgeContainerAttached = true;
    }
  }
}

// Create a DOM badge that can be positioned via screen coords
export function createStatusBadge(text, color, screenPos) {
  ensureBadgeContainer();

  const badge = document.createElement('div');
  badge.textContent = text;
  badge.style.cssText = `
    position: absolute;
    left: ${screenPos.x}px;
    top: ${screenPos.y}px;
    padding: 3px 8px;
    background: ${color};
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    border-radius: 10px;
    transform: translate(-50%, -120%);
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 2px 8px rgba(0,0,0,0.4);
  `;

  badgeContainer.appendChild(badge);
  return badge;
}

export function updateBadgePosition(badge, screenPos) {
  badge.style.left = `${screenPos.x}px`;
  badge.style.top = `${screenPos.y}px`;
}

export function removeBadge(badge) {
  if (badge && badge.parentNode) {
    badge.remove();
  }
}

export function clearAllBadges() {
  while (badgeContainer.firstChild) {
    badgeContainer.removeChild(badgeContainer.firstChild);
  }
}

// --- Transition helpers ---
export function fadeTransition(element, visible, duration = 300) {
  return new Promise(resolve => {
    element.style.transition = `opacity ${duration}ms ease`;
    element.style.opacity = visible ? '1' : '0';
    setTimeout(resolve, duration);
  });
}

// --- Self-check progress animation ---
export function animateSelfCheck(durationMs = 3000) {
  return new Promise(resolve => {
    const startTime = Date.now();
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(100, (elapsed / durationMs) * 100);
      // Progress reporting handled by caller via callback pattern
      if (progress < 100) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
}
