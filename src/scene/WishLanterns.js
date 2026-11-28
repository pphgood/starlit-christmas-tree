import * as THREE from 'three';

function createLanternTexture(text = '平安喜乐') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c94f1e');
  grad.addColorStop(0.48, '#e38834');
  grad.addColorStop(0.85, '#f2c166');
  grad.addColorStop(1, '#f7db8e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Delicate gold paper ribs
  ctx.strokeStyle = 'rgba(120, 42, 12, 0.36)';
  ctx.lineWidth = 4;
  for (let x = 64; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Ornamental top & bottom bands
  ctx.fillStyle = 'rgba(92, 22, 14, 0.62)';
  ctx.fillRect(0, 0, 512, 36);
  ctx.fillRect(0, 476, 512, 36);

  // Crisp dark-crimson calligraphy repeated on front & back
  ctx.fillStyle = '#4a0f08';
  ctx.font = '800 54px "Noto Serif SC", "Microsoft YaHei", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = Array.from(text).slice(0, 6);
  const startY = 256 - ((chars.length - 1) * 60) / 2;
  [128, 384].forEach((cx) => {
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, cx, startY + idx * 60);
    });
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WishLanterns {
  constructor() {
    this.group = new THREE.Group();
    this.lanterns = [];

    // Shared lantern silhouette (LatheGeometry)
    const points = [
      new THREE.Vector2(0.08, 0.0),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.24, 0.28),
      new THREE.Vector2(0.23, 0.50),
      new THREE.Vector2(0.15, 0.64),
      new THREE.Vector2(0.0, 0.68),
    ];
    this.lanternGeo = new THREE.LatheGeometry(points, 18);
    this.flameGeo = new THREE.SphereGeometry(0.065, 10, 10);
    this.flameMat = new THREE.MeshBasicMaterial({
      color: '#fff6cc',
    });

    // Trail spark particles
    this.maxSparks = 240;
    this.sparkPos = new Float32Array(this.maxSparks * 3);
    this.sparkAlpha = new Float32Array(this.maxSparks);
    this.sparkLife = new Float32Array(this.maxSparks);
    this.sparkVel = new Float32Array(this.maxSparks * 3);
    this.sparkCursor = 0;

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sparkAlpha, 1));
    const sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (28.0 / max(1.0, -mv.z)) * (0.4 + 0.6 * aAlpha);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.0);
          gl_FragColor = vec4(1.0, 0.84, 0.48, glow * vAlpha);
        }
      `,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.group.add(this.sparkPoints);
  }

  spawn(wishText = '圣诞快乐', opts = {}) {
    const tex = createLanternTexture(wishText);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(this.lanternGeo, mat);
    const flame = new THREE.Mesh(this.flameGeo, this.flameMat);
    flame.position.y = 0.08;

    const holder = new THREE.Group();
    holder.add(body);
    holder.add(flame);

    const angle = opts.angle ?? Math.random() * Math.PI * 2;
    const radius = opts.radius ?? (2.4 + Math.random() * 2.2);
    const startY = opts.startY ?? (0.5 + Math.random() * 1.1);
    const scale = opts.scale ?? (0.78 + Math.random() * 0.42);

    holder.position.set(Math.cos(angle) * radius, startY, Math.sin(angle) * radius);
    holder.scale.setScalar(0.01);
    this.group.add(holder);

    this.lanterns.push({
      holder,
      mat,
      tex,
      age: 0,
      maxAge: opts.maxAge ?? 11.5,
      angle,
      radius,
      startY,
      targetScale: scale,
      riseSpeed: opts.riseSpeed ?? (0.75 + Math.random() * 0.35),
      swirlSpeed: opts.swirlSpeed ?? (0.28 + Math.random() * 0.22),
      sparkTimer: 0,
    });
  }

  clear() {
    for (const l of this.lanterns) {
      this.group.remove(l.holder);
      l.mat.dispose();
      l.tex.dispose();
    }
    this.lanterns = [];
    this.sparkLife.fill(0);
    this.sparkAlpha.fill(0);
    this.sparkPoints.geometry.attributes.aAlpha.needsUpdate = true;
  }

  emitSpark(x, y, z) {
    const i = this.sparkCursor;
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    this.sparkPos[i * 3] = x + (Math.random() - 0.5) * 0.14;
    this.sparkPos[i * 3 + 1] = y;
    this.sparkPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.14;
    this.sparkVel[i * 3] = (Math.random() - 0.5) * 0.25;
    this.sparkVel[i * 3 + 1] = -0.25 - Math.random() * 0.25;
    this.sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 0.25;
    this.sparkLife[i] = 1.0;
    this.sparkAlpha[i] = 1.0;
  }

  update(dt, time) {
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += dt;
      if (l.age >= l.maxAge) {
        this.group.remove(l.holder);
        l.mat.dispose();
        l.tex.dispose();
        this.lanterns.splice(i, 1);
        continue;
      }

      const t = l.age;
      const enter = Math.min(1, t / 0.8);
      const exit = l.age > l.maxAge - 1.8 ? Math.max(0, (l.maxAge - l.age) / 1.8) : 1;
      const easeIn = 1 - Math.pow(1 - enter, 3);
      l.holder.scale.setScalar(l.targetScale * easeIn);
      l.mat.opacity = 0.96 * exit;

      const curAngle = l.angle + t * l.swirlSpeed;
      const curRadius = l.radius + t * 0.16;
      const y = l.startY + t * l.riseSpeed + Math.sin(t * 2.2 + l.angle) * 0.08;
      l.holder.position.set(Math.cos(curAngle) * curRadius, y, Math.sin(curAngle) * curRadius);
      l.holder.rotation.y = -curAngle + Math.PI * 0.5;
      l.holder.rotation.z = Math.sin(time * 2.4 + l.angle) * 0.07;

      l.sparkTimer += dt;
      if (l.sparkTimer > 0.06) {
        l.sparkTimer = 0;
        this.emitSpark(l.holder.position.x, l.holder.position.y - 0.05, l.holder.position.z);
      }
    }

    for (let i = 0; i < this.maxSparks; i++) {
      if (this.sparkLife[i] > 0) {
        this.sparkLife[i] = Math.max(0, this.sparkLife[i] - dt * 0.9);
        this.sparkPos[i * 3] += this.sparkVel[i * 3] * dt;
        this.sparkPos[i * 3 + 1] += this.sparkVel[i * 3 + 1] * dt;
        this.sparkPos[i * 3 + 2] += this.sparkVel[i * 3 + 2] * dt;
        this.sparkAlpha[i] = this.sparkLife[i];
      }
    }
    this.sparkPoints.geometry.attributes.position.needsUpdate = true;
    this.sparkPoints.geometry.attributes.aAlpha.needsUpdate = true;
  }
}
