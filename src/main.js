import * as THREE from 'three';
import { THEME_ORDER } from './scene/themes.js';
import { ChristmasWorld } from './scene/ChristmasWorld.js';
import { ShowcaseDirector, SHOWCASE_DURATION } from './director/ShowcaseDirector.js';
import { MusicBoxAudio } from './interaction/MusicBoxAudio.js';
import { HandGestureController } from './interaction/HandGesture.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';
const aspectParam = params.get('aspect') || '';

if (isRenderMode) {
  document.body.classList.add('render-mode');
  if (aspectParam === '9:16' || window.innerHeight > window.innerWidth) {
    document.body.classList.add('vertical-mode');
  }
}

const root = document.getElementById('canvas-root');
const brandBlockEl = document.querySelector('.brand-block');
const countdownCardEl = document.getElementById('countdown-card');
const controlDockEl = document.getElementById('control-dock');
const btnToggleHudEl = document.getElementById('btn-toggle-hud');
const stageBadgeEl = document.getElementById('stage-badge');
const termEl = document.getElementById('code-terminal');
const termBodyEl = document.getElementById('term-body');
const finaleEl = document.getElementById('finale-overlay');
const bridgeEl = document.getElementById('demo-bridge-overlay');
const bridgeBarEl = document.getElementById('bridge-bar');
const heroSubEl = document.getElementById('hero-sub');
const toastEl = document.getElementById('toast');

let hudAllHidden = false;
const hudVisibility = {
  brand: true,
  countdown: true,
  terminal: true,
  dock: true,
  camera: true,
};

const gesturePanelEl = document.getElementById('gesture-panel');
const btnToggleCamEl = document.getElementById('btn-toggle-cam');

function syncHudVisibility() {
  document.body.classList.toggle('hud-all-hidden', hudAllHidden);
  brandBlockEl?.classList.toggle('hud-element-hidden', !hudVisibility.brand);
  countdownCardEl?.classList.toggle('hud-element-hidden', !hudVisibility.countdown);
  termEl?.classList.toggle('hud-element-hidden', !hudVisibility.terminal);
  controlDockEl?.classList.toggle('hud-element-hidden', !hudVisibility.dock);
  gesturePanelEl?.classList.toggle('cam-hidden', !hudVisibility.camera);

  const camCheckbox = document.getElementById('toggle-camera');
  if (camCheckbox) camCheckbox.checked = hudVisibility.camera;
  if (btnToggleCamEl) {
    btnToggleCamEl.textContent = hudVisibility.camera ? '📷 隐藏镜头' : '📷 显示镜头';
    btnToggleCamEl.classList.toggle('active', !hudVisibility.camera);
  }

  if (btnToggleHudEl) {
    const icon = btnToggleHudEl.querySelector('.hud-toggle-icon');
    const label = btnToggleHudEl.querySelector('.hud-toggle-label');
    if (icon) icon.textContent = hudAllHidden ? '✦' : '👁';
    if (label) label.textContent = hudAllHidden ? '展开界面 (H)' : '隐藏界面 (H)';
  }
}

function toggleAllHud(forceState) {
  hudAllHidden = typeof forceState === 'boolean' ? forceState : !hudAllHidden;
  if (hudAllHidden) {
    document.getElementById('custom-drawer')?.classList.remove('open');
  }
  syncHudVisibility();
}

const world = new ChristmasWorld(root);
const audio = new MusicBoxAudio();

function updateTerminalUI({
  visibleLines,
  stageBadge,
  terminalOpacity,
  finaleOpacity,
  transitionOpacity = 0,
  transitionProgress = 0,
}) {
  if (stageBadgeEl && stageBadge) stageBadgeEl.textContent = stageBadge;
  if (termEl) {
    termEl.style.opacity = hudAllHidden || !hudVisibility.terminal ? '0' : String(terminalOpacity);
  }
  if (finaleEl) finaleEl.style.opacity = String(finaleOpacity);
  if (bridgeEl) {
    bridgeEl.style.opacity = String(transitionOpacity);
    const card = bridgeEl.querySelector('.bridge-card');
    if (card) {
      const sc = 0.94 + 0.06 * transitionOpacity;
      card.style.transform = `scale(${sc.toFixed(4)})`;
    }
  }
  if (bridgeBarEl) {
    bridgeBarEl.style.width = `${Math.round(Math.min(1, Math.max(0, transitionProgress)) * 100)}%`;
  }
  if (termBodyEl && visibleLines) {
    termBodyEl.innerHTML = visibleLines
      .map(
        (line, idx) =>
          `<div class="term-line"><span class="prompt">❯</span>${line
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}${idx === visibleLines.length - 1 ? '<span class="term-cursor"></span>' : ''}</div>`
      )
      .join('');
  }
}

const director = new ShowcaseDirector(world, { onFrame: updateTerminalUI });

// Toast helper
let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

// Live Christmas countdown
function updateCountdown() {
  const now = new Date();
  let target = new Date(now.getFullYear(), 11, 25, 0, 0, 0);
  if (now > target) target = new Date(now.getFullYear() + 1, 11, 25, 0, 0, 0);
  const diff = Math.max(0, target - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const dEl = document.getElementById('cd-days');
  if (dEl) {
    dEl.textContent = pad(days);
    document.getElementById('cd-hours').textContent = pad(hours);
    document.getElementById('cd-mins').textContent = pad(mins);
    document.getElementById('cd-secs').textContent = pad(secs);
  }
}
updateCountdown();
setInterval(updateCountdown, 1000);

// Interactive Demo Cinema Mode vs Free Exploration
let demoPlaying = false;
let demoTime = 0;

function setMorphUI(mode) {
  world.closeInteractiveCard();
  world.setMorphMode(mode);
  document.querySelectorAll('[data-morph]').forEach((b) => {
    b.classList.toggle('active', b.dataset.morph === mode);
  });
  const btnCard = document.getElementById('btn-card');
  if (btnCard) btnCard.textContent = '💌 展开3D立体贺卡';
}

// Bind Dock Controls
document.querySelectorAll('[data-morph]').forEach((btn) => {
  btn.addEventListener('click', () => {
    demoPlaying = false;
    finaleEl.style.opacity = '0';
    setMorphUI(btn.dataset.morph);
  });
});

document.querySelectorAll('[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    world.setTheme(btn.dataset.theme, true);
    world.tree.triggerShockwave();
    document.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b === btn));
    showToast(`已切换流光主题：${btn.textContent}`);
  });
});

document.getElementById('btn-card')?.addEventListener('click', (e) => {
  demoPlaying = false;
  finaleEl.style.opacity = '0';
  if (world.cardInteractiveMode) {
    world.closeInteractiveCard();
    e.currentTarget.textContent = '💌 展开3D立体贺卡';
  } else {
    world.setMorphMode('galaxy');
    world.openInteractiveCard();
    audio.playWaxSparkSfx();
    e.currentTarget.textContent = '✕ 收起3D贺卡';
    showToast('✨ 3D 纸雕立体贺卡正在翻转展开');
  }
});

document.getElementById('btn-lantern')?.addEventListener('click', () => {
  const wish = document.getElementById('input-wish')?.value?.trim() || '平安喜乐';
  world.lanterns.spawn(wish);
  world.tree.triggerShockwave();
  audio.playWaxSparkSfx();
  showToast(`已放飞祈愿星灯「${wish}」`);
});

document.getElementById('btn-firework')?.addEventListener('click', () => {
  for (let k = 0; k < 3; k++) {
    setTimeout(() => {
      world.fireworks.launch(
        new THREE.Vector3((Math.random() - 0.5) * 7.5, 7.2 + Math.random() * 2.5, -3.5 - Math.random() * 3),
        k
      );
    }, k * 260);
  }
  world.tree.triggerShockwave();
});

document.getElementById('btn-music')?.addEventListener('click', (e) => {
  const playing = audio.toggle();
  e.currentTarget.classList.toggle('active', playing);
  showToast(playing ? '🎵 星穹八音盒已开启' : '🔇 音乐已静音');
});

const gestureCtrl = new HandGestureController({
  onStatus: (msg) => showToast(msg),
  onGesture: (g) => {
    demoPlaying = false;
    finaleEl.style.opacity = '0';
    if (g === 'fist') {
      setMorphUI('tree');
      showToast('✊ 握拳识别：粒子聚拢圣诞树');
    } else if (g === 'palm') {
      setMorphUI('galaxy');
      showToast('🖐 五指张开：星河旋涡炸裂');
    } else if (g === 'card') {
      if (world.cardInteractiveMode) {
        world.closeInteractiveCard();
        const btnCard = document.getElementById('btn-card');
        if (btnCard) btnCard.textContent = '💌 展开3D立体贺卡';
        showToast('✋ 四指识别：收起 3D 立体贺卡');
      } else {
        world.setMorphMode('galaxy');
        world.openInteractiveCard();
        audio.playWaxSparkSfx();
        const btnCard = document.getElementById('btn-card');
        if (btnCard) btnCard.textContent = '✕ 收起3D贺卡';
        showToast('✋ 四指识别：展开 3D 立体贺卡');
      }
    } else if (g === 'heart') {
      setMorphUI('heart');
      showToast('✌️ 两指比耶：星尘爱心变形');
    } else if (g === 'magic') {
      const idx = (THEME_ORDER.indexOf(world.themeId) + 1) % THEME_ORDER.length;
      const nextTheme = THEME_ORDER[idx];
      world.setTheme(nextTheme, true);
      world.tree.triggerShockwave();
      document.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b.dataset.theme === nextTheme));
      const wish = document.getElementById('input-wish')?.value?.trim() || '平安喜乐';
      world.lanterns.spawn(wish);
      audio.playWaxSparkSfx();
      showToast('🤟 三指魔法：极光换装 + 放飞星灯！');
    }
  },
  onHandMove: (dx, dy) => {
    world.autoRotate = false;
    if (!world.cardInteractiveMode) {
      const r = Math.hypot(world.camera.position.x, world.camera.position.z);
      const targetAngle = dx * Math.PI * 1.6;
      const curAngle = Math.atan2(world.camera.position.x, world.camera.position.z);
      const nextAngle = curAngle + (targetAngle - curAngle) * 0.14;
      world.camera.position.x = Math.sin(nextAngle) * r;
      world.camera.position.z = Math.cos(nextAngle) * r;
      const targetY = THREE.MathUtils.clamp(4.1 - dy * 4.5, 1.8, 7.2);
      world.camera.position.y += (targetY - world.camera.position.y) * 0.1;
    }
  },
  onHandLost: () => {
    world.autoRotate = true;
  },
});

document.getElementById('btn-gesture')?.addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const panelEl = document.getElementById('gesture-panel');
  const videoEl = document.getElementById('gesture-video');
  const canvasEl = document.getElementById('gesture-canvas');
  const statusEl = document.getElementById('gesture-status');

  panelEl.classList.add('active');
  const res = await gestureCtrl.toggle({ videoEl, canvasEl, statusEl });
  panelEl.classList.toggle('active', res.active);
  btn.classList.toggle('active', res.active);
  if (btnToggleCamEl) btnToggleCamEl.style.display = res.active ? '' : 'none';
  if (res.active) {
    hudVisibility.camera = true;
    syncHudVisibility();
  }
  showToast(res.message);
});

function toggleCameraPreview() {
  if (!gestureCtrl.active) return;
  hudVisibility.camera = !hudVisibility.camera;
  syncHudVisibility();
  showToast(hudVisibility.camera ? '📷 已显示手势摄像头小窗' : '📷 已隐藏摄像头小窗（手势仍在后台运行）');
}

btnToggleCamEl?.addEventListener('click', toggleCameraPreview);
document.getElementById('btn-hide-cam-mini')?.addEventListener('click', () => {
  hudVisibility.camera = false;
  syncHudVisibility();
  showToast('📷 已隐藏摄像头小窗（可点底部「显示镜头」或按 C 恢复）');
});

document.getElementById('btn-demo')?.addEventListener('click', (e) => {
  demoPlaying = !demoPlaying;
  e.currentTarget.classList.toggle('active', demoPlaying);
  if (demoPlaying) {
    demoTime = 0;
    director.reset();
    showToast('🎬 已进入 32 秒全自动大片演示模式');
  } else {
    finaleEl.style.opacity = '0';
    if (bridgeEl) bridgeEl.style.opacity = '0';
    if (termEl) termEl.style.opacity = '';
    world.card3D.root.visible = false;
    world.controls.enabled = true;
    showToast('已恢复自由探索模式');
  }
});

// Customizer Drawer & HUD Visibility Toggles
const drawer = document.getElementById('custom-drawer');
document.getElementById('btn-customize')?.addEventListener('click', () => drawer.classList.toggle('open'));
document.getElementById('btn-close-drawer')?.addEventListener('click', () => drawer.classList.remove('open'));

btnToggleHudEl?.addEventListener('click', () => {
  toggleAllHud();
});

[
  ['toggle-brand', 'brand'],
  ['toggle-countdown', 'countdown'],
  ['toggle-terminal', 'terminal'],
  ['toggle-dock', 'dock'],
  ['toggle-camera', 'camera'],
].forEach(([id, key]) => {
  document.getElementById(id)?.addEventListener('change', (e) => {
    hudVisibility[key] = Boolean(e.target.checked);
    if (hudAllHidden && e.target.checked) hudAllHidden = false;
    syncHudVisibility();
  });
});

// Keyboard shortcuts: H toggles all HUD, C toggles only gesture camera preview!
window.addEventListener('keydown', (e) => {
  const tag = (e.target?.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key === 'h' || e.key === 'H') {
    toggleAllHud();
  } else if (e.key === 'c' || e.key === 'C') {
    toggleCameraPreview();
  }
});

document.getElementById('btn-apply-custom')?.addEventListener('click', () => {
  const rec = document.getElementById('input-recipient').value.trim() || '特别的你';
  const msg = document.getElementById('input-message').value.trim();
  const sig = document.getElementById('input-signature').value.trim() || '— From 星穹工坊';
  world.card3D.setMessage(rec, msg, sig);
  heroSubEl.textContent = `致 ${rec} · 代码织就的冬夜星光`;
  drawer.classList.remove('open');
  showToast('✨ 专属 3D 贺卡内容已更新！');
});

// Deterministic frame renderer API for Playwright 1080p video capture!
if (isRenderMode) {
  director.reset();
  let prevRenderT = 0;
  window.__SHOWCASE_DURATION__ = SHOWCASE_DURATION;
  window.__renderAt = (t) => {
    const dt = Math.max(1 / 120, Math.min(0.05, t - prevRenderT || 1 / 30));
    prevRenderT = t;
    const isVertical = window.innerHeight > window.innerWidth;
    const frame = director.evaluate(t, isVertical);
    world.step(dt, frame.audioEnergy, frame);
  };
  window.__ready = true;
  // Render frame 0 immediately
  window.__renderAt(0);
} else {
  // Interactive 60fps loop
  let lastNow = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    if (demoPlaying) {
      demoTime += dt;
      if (demoTime >= SHOWCASE_DURATION) {
        demoTime = 0;
        director.reset();
      }
      const frame = director.evaluate(demoTime, window.innerHeight > window.innerWidth);
      world.step(dt, Math.max(frame.audioEnergy, audio.getEnergy()), frame);
    } else {
      world.step(dt, audio.getEnergy(), null);
    }
  }
  requestAnimationFrame(animate);
}
