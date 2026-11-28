/**
 * Local Offline AI Hand-Gesture Controller (MediaPipe Hands served from ./mediapipe/hands/)
 * Zero external CDN dependency, distance-invariant finger-count gesture recognition, live skeleton canvas overlay.
 *
 * Gestures (clean non-overlapping finger counts):
 * - ✊ 0 Fingers (Closed Fist)        -> Assemble Christmas Tree (and close card if open)
 * - ✌️ 2 Fingers (Index+Middle)       -> Morph into 3D Beating Starlight Heart
 * - 🤟 3 Fingers (Index+Middle+Ring)  -> Shift Aurora Theme + Release Wish Lantern
 * - ✋ 4 Fingers (Thumb tucked in)    -> Open / Close 3D Wax-Seal Paper-Cut Card
 * - 🖐 5 Fingers (Full Open Palm)     -> Explode into 3D Swirling Galaxy (never auto-opens card)
 * - 👋 Hand Movement                  -> Smooth 360° camera orbit & pitch
 */

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const GESTURE_LABELS = {
  none: '请将手抬到镜头前',
  idle: '追踪中 · 移动手掌可旋转视角',
  fist: '✊ 握拳 · 圣诞树',
  palm: '🖐 五指张开 · 星河炸裂',
  card: '✋ 四指 · 3D立体贺卡',
  heart: '✌️ 两指比耶 · 星尘爱心',
  magic: '🤟 三指 · 极光换装 & 星灯',
};

export class HandGestureController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.active = false;
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.ctx = null;
    this.statusEl = null;
    this.hands = null;
    this.rafId = null;
    this.inFlight = false;

    this.candidateGesture = 'idle';
    this.candidateFrames = 0;
    this.activeGesture = '';
    this.lastTriggerAt = 0;
    this.smoothHandX = 0;
    this.smoothHandY = 0;
    this.hasHand = false;
  }

  async loadScript(src) {
    if (window.Hands) return;
    const existing = document.querySelector(`script[data-mp-hands="1"]`);
    if (existing) {
      await new Promise((r) => setTimeout(r, 200));
      if (window.Hands) return;
    }
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.dataset.mpHands = '1';
      s.onload = resolve;
      s.onerror = () => reject(new Error(`无法加载本地手势引擎: ${src}`));
      document.head.appendChild(s);
    });
  }

  async toggle({ videoEl, canvasEl, statusEl }) {
    if (this.active) {
      this.stop();
      return { active: false, message: 'AI 手势控制已关闭' };
    }

    try {
      this.video = videoEl;
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
      this.statusEl = statusEl;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return {
          active: false,
          message: '当前浏览器环境不支持调用摄像头（请使用 Chrome/Edge 访问 localhost 或 127.0.0.1）',
        };
      }

      this.setBadge('正在加载本地 AI 手势模型...');
      this.callbacks.onStatus?.('正在加载本地 AI 手势模型...');

      const baseUrl = new URL('./mediapipe/hands/', window.location.href).href;
      await this.loadScript(`${baseUrl}hands.js`);

      this.setBadge('正在请求摄像头权限...');
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();

      if (this.canvas) {
        this.canvas.width = this.video.videoWidth || 320;
        this.canvas.height = this.video.videoHeight || 240;
      }

      if (!this.hands) {
        this.hands = new window.Hands({
          locateFile: (file) => `${baseUrl}${file}`,
        });
        this.hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.62,
          minTrackingConfidence: 0.55,
        });
        this.hands.onResults((res) => this.handleResults(res));
      }

      this.active = true;
      this.inFlight = false;
      this.activeGesture = '';
      this.candidateFrames = 0;
      this.setBadge(GESTURE_LABELS.none);

      const loop = () => {
        if (!this.active) return;
        if (!this.inFlight && this.video && this.video.readyState >= 2) {
          this.inFlight = true;
          this.hands
            .send({ image: this.video })
            .catch((e) => console.warn('[HandGesture]', e))
            .finally(() => {
              this.inFlight = false;
            });
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);

      return {
        active: true,
        message: 'AI 手势已开启！握拳=树 · 五指=星河 · 四指=3D贺卡 · 两指=爱心 · 三指=换装星灯',
      };
    } catch (err) {
      console.error('[HandGesture] init failed:', err);
      this.stop();
      const reason =
        err?.name === 'NotAllowedError'
          ? '摄像头权限被拒绝，请在浏览器地址栏允许摄像头权限后重试'
          : err?.name === 'NotFoundError'
            ? '未检测到可用摄像头设备'
            : `手势启动失败：${err?.message || err}`;
      return { active: false, message: reason };
    }
  }

  setBadge(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  drawSkeleton(lm) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.clearRect(0, 0, w, h);
    if (!lm) return;

    // Mirrored coordinates so skeleton matches mirrored selfie video
    const px = (i) => (1 - lm[i].x) * w;
    const py = (i) => lm[i].y * h;

    this.ctx.strokeStyle = 'rgba(255, 224, 153, 0.85)';
    this.ctx.lineWidth = 2.2;
    this.ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      this.ctx.moveTo(px(a), py(a));
      this.ctx.lineTo(px(b), py(b));
    }
    this.ctx.stroke();

    for (let i = 0; i < lm.length; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      this.ctx.fillStyle = isTip ? '#ff9ec7' : '#fff5d6';
      this.ctx.beginPath();
      this.ctx.arc(px(i), py(i), isTip ? 4.2 : 2.6, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  classifyGesture(lm) {
    const dist = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
    const palmSize = Math.max(0.06, dist(0, 9));

    // Distance-invariant finger extension test (tip clearly further from wrist than PIP joint)
    const isExtended = (tip, pip) => dist(0, tip) > dist(0, pip) * 1.15;
    const indexUp = isExtended(8, 6);
    const middleUp = isExtended(12, 10);
    const ringUp = isExtended(16, 14);
    const pinkyUp = isExtended(20, 18);
    const fourCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

    // Thumb open vs tucked into palm (works for both left & right hands at any distance)
    const thumbAwayFromIndexBase = dist(4, 5) / palmSize;
    const thumbAwayFromPinkyBase = dist(4, 17);
    const thumbMcpToPinkyBase = dist(2, 17);
    const thumbOpen = thumbAwayFromPinkyBase > thumbMcpToPinkyBase * 1.16 && thumbAwayFromIndexBase > 0.46;
    const thumbTucked = thumbAwayFromPinkyBase < thumbMcpToPinkyBase * 1.05 || dist(4, 9) / palmSize < 0.62;

    if (fourCount === 0) {
      return 'fist';
    }
    if (indexUp && middleUp && ringUp && pinkyUp) {
      if (thumbTucked && !thumbOpen) {
        return 'card'; // ✋ 4 fingers (thumb tucked in) -> Open / Close 3D Card
      }
      if (thumbOpen) {
        return 'palm'; // 🖐 5 fingers wide open -> Swirling Galaxy (never opens card)
      }
      return 'idle';
    }
    if (indexUp && middleUp && !ringUp && !pinkyUp) {
      return 'heart'; // ✌️ 2 fingers -> 3D Heart
    }
    if (indexUp && middleUp && ringUp && !pinkyUp) {
      return 'magic'; // 🤟 3 fingers -> Theme + Lantern
    }
    return 'idle';
  }

  handleResults(results) {
    const lm = results?.multiHandLandmarks?.[0];
    this.drawSkeleton(lm);

    if (!lm) {
      if (this.hasHand) {
        this.hasHand = false;
        this.callbacks.onHandLost?.();
      }
      this.candidateFrames = 0;
      this.setBadge(GESTURE_LABELS.none);
      return;
    }

    this.hasHand = true;
    const detected = this.classifyGesture(lm);

    // Require stable frames (6 frames for 4-finger card so it never triggers accidentally during palm transition!)
    if (detected === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = detected;
      this.candidateFrames = 1;
    }

    this.setBadge(GESTURE_LABELS[detected] || GESTURE_LABELS.idle);

    const neededFrames = detected === 'card' ? 6 : 4;
    const now = performance.now();
    if (
      detected !== 'idle' &&
      this.candidateFrames >= neededFrames &&
      (detected !== this.activeGesture || (detected === 'magic' && now - this.lastTriggerAt > 1800)) &&
      now - this.lastTriggerAt > 700
    ) {
      this.activeGesture = detected;
      this.lastTriggerAt = now;
      this.callbacks.onGesture?.(detected);
    }

    // Smooth palm X/Y position (-0.5..0.5) for camera orbit & elevation
    const rawX = 0.5 - lm[9].x; // mirrored right-is-positive
    const rawY = lm[9].y - 0.5;
    this.smoothHandX += (rawX - this.smoothHandX) * 0.22;
    this.smoothHandY += (rawY - this.smoothHandY) * 0.22;
    this.callbacks.onHandMove?.(this.smoothHandX, this.smoothHandY);
  }

  stop() {
    this.active = false;
    this.hasHand = false;
    this.inFlight = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((tr) => tr.stop());
      this.stream = null;
    }
    if (this.video) this.video.srcObject = null;
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    this.callbacks.onHandLost?.();
  }
}
