import * as THREE from 'three';

/**
 * 3D Multi-Layer Paper-Cut Christmas Card (Direct Hero Reveal & Physical Paper-Bend Flip)
 * - Cold-press cotton paper micro-grain normal map
 * - Metallic gold-foil specular roughness/metalness baking
 * - Arched die-cut window with recessed storybook artwork, warm cottage glow & live falling snow
 * - Physically raised 3D paper-cut ornaments (golden bow, crescent moon)
 * - Arc-length-preserving curved paper bending (bow) along the hinge while flipping open
 * - Progressive calligraphy blessing reveal & pop-up 3D golden origami star
 */

const CARD_W = 1.68;
const CARD_H = 2.34;
const CARD_T = 0.024;
const BEND_SEGMENTS = 24;
const OPEN_MAX = Math.PI * 0.88; // ~158 deg graceful settle
const BOW_AMP = 0.46;

function captureBendBuffers(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  pos.setUsage(THREE.DynamicDrawUsage);
  nor.setUsage(THREE.DynamicDrawUsage);
  return {
    basePositions: new Float32Array(pos.array),
    baseNormals: new Float32Array(nor.array),
  };
}

function applyBow(geo, width, bend, buffers) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const pa = pos.array;
  const na = nor.array;
  const { basePositions, baseNormals } = buffers;

  if (Math.abs(bend) < 5e-4) {
    let dirty = false;
    for (let i = 0; i < pa.length; i++) {
      if (pa[i] !== basePositions[i]) {
        pa[i] = basePositions[i];
        dirty = true;
      }
      na[i] = baseNormals[i];
    }
    if (dirty) {
      pos.needsUpdate = true;
      nor.needsUpdate = true;
    }
    return;
  }

  const k = bend / width;
  const half = width / 2;
  const count = pa.length / 3;
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const x0 = basePositions[i3];
    const y0 = basePositions[i3 + 1];
    const z0 = basePositions[i3 + 2];
    const th = k * (x0 + half);
    const s = Math.sin(th);
    const c = Math.cos(th);
    pa[i3] = s / k - s * z0 - half;
    pa[i3 + 1] = y0;
    pa[i3 + 2] = (1 - c) / k + c * z0;

    const nx = baseNormals[i3];
    const ny = baseNormals[i3 + 1];
    const nz = baseNormals[i3 + 2];
    na[i3] = nx * c - nz * s;
    na[i3 + 1] = ny;
    na[i3 + 2] = nx * s + nz * c;
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

/** Procedural tileable cold-press cotton paper normal map */
function createPaperNormalTexture(size = 256) {
  const h = new Float32Array(size * size);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed & 0xffff) / 0xffff;
  };
  for (let i = 0; i < h.length; i++) h[i] = rand();

  const smooth = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const sx = (x + dx + size) % size;
          const sy = (y + dy + size) % size;
          sum += h[sy * size + sx];
        }
      }
      smooth[y * size + x] = sum / 9 + (h[y * size + x] - 0.5) * 0.35;
    }
  }

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const strength = 2.4;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = smooth[y * size + ((x - 1 + size) % size)];
      const r = smooth[y * size + ((x + 1) % size)];
      const u = smooth[((y - 1 + size) % size) * size + x];
      const d = smooth[((y + 1) % size) * size + x];
      let nx = (l - r) * strength;
      let ny = (u - d) * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const k = (y * size + x) * 4;
      img.data[k] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[k + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[k + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

/** Paint the front paper-cut cover frame + gold foil metallic mask + recessed art */
function createCoverTextures(windowImage) {
  const W = 940;
  const H = 1316;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const sc = document.createElement('canvas');
  sc.width = W;
  sc.height = H;
  const sctx = sc.getContext('2d');
  sctx.fillStyle = 'rgb(0, 224, 12)';
  sctx.fillRect(0, 0, W, H);

  // 1) Warm luxury parchment-ivory cotton paper base
  const paperGrad = ctx.createLinearGradient(0, 0, W, H);
  paperGrad.addColorStop(0, '#efe3cf');
  paperGrad.addColorStop(0.5, '#e8d9c0');
  paperGrad.addColorStop(1, '#dfd0b4');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 197) % W;
    const y = (i * 431) % H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,155,125,0.035)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 6, 4);
  }

  // Arched window cutout geometry
  const archX = 192;
  const archW = 556;
  const archTopY = 148;
  const archBottomY = 895;
  const archR = archW / 2;
  const archCenterX = archX + archR;
  const archCenterY = archTopY + archR;

  const traceArch = (context, inset = 0) => {
    const r = archR - inset;
    context.beginPath();
    context.arc(archCenterX, archCenterY, r, Math.PI, 0, false);
    context.lineTo(archCenterX + r, archBottomY - inset);
    context.lineTo(archCenterX - r, archBottomY - inset);
    context.closePath();
  };

  // 2) Recessed artwork inside the arched window
  ctx.save();
  traceArch(ctx, 0);
  ctx.clip();
  if (windowImage) {
    const imgRatio = windowImage.width / windowImage.height;
    const boxW = archW;
    const boxH = archBottomY - archTopY;
    const boxRatio = boxW / boxH;
    let dw = boxW;
    let dh = boxH;
    let dx = archX;
    let dy = archTopY;
    if (imgRatio > boxRatio) {
      dw = boxH * imgRatio;
      dx = archCenterX - dw / 2;
    } else {
      dh = boxW / imgRatio;
      dy = archTopY + (boxH - dh) * 0.35;
    }
    ctx.drawImage(windowImage, dx, dy, dw, dh);
  } else {
    const nightGrad = ctx.createLinearGradient(0, archTopY, 0, archBottomY);
    nightGrad.addColorStop(0, '#101638');
    nightGrad.addColorStop(0.65, '#25305a');
    nightGrad.addColorStop(1, '#ede6dc');
    ctx.fillStyle = nightGrad;
    ctx.fillRect(archX, archTopY, archW, archBottomY - archTopY);
  }
  ctx.lineWidth = 28;
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.55)';
  ctx.shadowColor = 'rgba(10, 8, 22, 0.72)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 10;
  traceArch(ctx, -10);
  ctx.stroke();
  ctx.restore();

  // Metallic gold-foil painter
  const goldGrad = ctx.createLinearGradient(0, 0, W, H);
  goldGrad.addColorStop(0, '#b88326');
  goldGrad.addColorStop(0.35, '#e0b758');
  goldGrad.addColorStop(0.65, '#9d6b18');
  goldGrad.addColorStop(1, '#d8aa45');

  const drawGold = (fn) => {
    ctx.save();
    ctx.strokeStyle = goldGrad;
    ctx.fillStyle = goldGrad;
    fn(ctx, false);
    ctx.restore();

    sctx.save();
    sctx.strokeStyle = 'rgb(0, 58, 236)';
    sctx.fillStyle = 'rgb(0, 58, 236)';
    fn(sctx, true);
    sctx.restore();
  };

  // 3) Double Gold-Foil Arch Rim + Outer Filigree Frame
  drawGold((g) => {
    g.lineWidth = 7;
    traceArch(g, -4);
    g.stroke();

    g.lineWidth = 2.5;
    traceArch(g, -18);
    g.stroke();

    g.lineWidth = 4;
    g.strokeRect(46, 46, W - 92, H - 92);
    g.lineWidth = 1.8;
    g.strokeRect(62, 62, W - 124, H - 124);

    const corners = [
      [62, 62, 1, 1],
      [W - 62, 62, -1, 1],
      [62, H - 62, 1, -1],
      [W - 62, H - 62, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      g.save();
      g.translate(cx, cy);
      g.scale(sx, sy);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 54);
      g.quadraticCurveTo(18, 18, 54, 0);
      g.moveTo(14, 42);
      g.quadraticCurveTo(26, 26, 42, 14);
      g.stroke();
      g.beginPath();
      g.arc(16, 16, 4.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

  // 4) Embossed Gilded Title & Snowflake Medallion below the arch
  drawGold((g) => {
    const sy = 1090;
    const sx = W / 2;
    g.lineWidth = 3;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const len = k % 2 === 0 ? 52 : 34;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      g.stroke();
      g.beginPath();
      g.arc(sx + Math.cos(a) * (len + 6), sy + Math.sin(a) * (len + 6), 3.2, 0, Math.PI * 2);
      g.fill();
    }

    g.font = 'italic 600 54px "Georgia", "Times New Roman", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Merry Christmas', W / 2, 995);

    g.font = '500 24px "Georgia", serif';
    g.fillText('✦   NOËL ATELIER · 2026   ✦', W / 2, 1192);

    const stars = [
      [126, 210, 18],
      [814, 210, 16],
      [115, 360, 11],
      [825, 390, 12],
      [130, 810, 14],
      [810, 810, 14],
    ];
    for (const [tx, ty, tr] of stars) {
      g.beginPath();
      for (let p = 0; p < 8; p++) {
        const a = (p * Math.PI) / 4;
        const rr = p % 2 === 0 ? tr : tr * 0.32;
        if (p === 0) g.moveTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr);
        else g.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    }
  });

  const colorTex = new THREE.CanvasTexture(c);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;

  const surfaceTex = new THREE.CanvasTexture(sc);
  surfaceTex.anisotropy = 8;

  return { colorTex, surfaceTex };
}

function createRaisedBowTexture() {
  const w = 512;
  const h = 220;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = 96;

  ctx.save();
  ctx.shadowColor = 'rgba(42, 26, 12, 0.35)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;

  const grad = ctx.createLinearGradient(60, 20, w - 60, h - 20);
  grad.addColorStop(0, '#f9f2e4');
  grad.addColorStop(0.5, '#fffaf0');
  grad.addColorStop(1, '#eadbc2');

  const gold = '#d8a84a';
  ctx.fillStyle = grad;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.moveTo(cx - 24, cy + 12);
  ctx.quadraticCurveTo(cx - 115, cy + 52, cx - 185, cy + 92);
  ctx.lineTo(cx - 155, cy + 50);
  ctx.quadraticCurveTo(cx - 95, cy + 28, cx - 18, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 24, cy + 12);
  ctx.quadraticCurveTo(cx + 115, cy + 52, cx + 185, cy + 92);
  ctx.lineTo(cx + 155, cy + 50);
  ctx.quadraticCurveTo(cx + 95, cy + 28, cx + 18, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx + side * 65, cy - 66, cx + side * 155, cy - 42, cx + side * 140, cy + 8);
    ctx.bezierCurveTo(cx + side * 126, cy + 48, cx + side * 52, cy + 28, cx, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(cx - 24, cy - 20, 48, 44, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRaisedMoonTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  const grad = ctx.createLinearGradient(30, 30, 220, 220);
  grad.addColorStop(0, '#fff4cc');
  grad.addColorStop(0.5, '#e6b856');
  grad.addColorStop(1, '#c48d2b');

  ctx.save();
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0.35, Math.PI * 1.65, false);
  ctx.arc(162, 114, 68, Math.PI * 1.48, 0.52, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fff9df';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Inside left page: embossed golden snowflake & constellation art */
function createInsideLeftTexture() {
  const W = 820;
  const H = 1140;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f0e4ce');
  bg.addColorStop(1, '#e4d3b6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(150, 104, 34, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(48, 48, W - 96, H - 96);

  const cx = W / 2;
  const cy = H * 0.46;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#b4822c';
  ctx.fillStyle = '#c89b44';
  ctx.lineWidth = 3.8;

  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(180, 130, 44, 0.38)';
  ctx.stroke();

  ctx.strokeStyle = '#b4822c';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -145);
    ctx.moveTo(0, -55);
    ctx.lineTo(-28, -82);
    ctx.moveTo(0, -55);
    ctx.lineTo(28, -82);
    ctx.moveTo(0, -100);
    ctx.lineTo(-24, -124);
    ctx.moveTo(0, -100);
    ctx.lineTo(24, -124);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -152, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.fillStyle = '#755320';
  ctx.font = 'italic 600 34px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.fillText('Written in Starlight & Code', W / 2, H * 0.74);

  ctx.fillStyle = 'rgba(117, 83, 32, 0.78)';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('return winter.warmth(∞);', W / 2, H * 0.80);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Inside right page: customizable warm calligraphy letter sheet */
function createInsideRightCanvas(recipient, message, signature, revealRatio = 1) {
  const W = 820;
  const H = 1140;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f0e4ce');
  bg.addColorStop(1, '#e4d3b6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(150, 104, 34, 0.58)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = 'rgba(150, 104, 34, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  ctx.fillStyle = '#9e6b1d';
  ctx.font = '700 40px "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', W / 2, 126);

  ctx.strokeStyle = 'rgba(130, 96, 56, 0.24)';
  ctx.lineWidth = 1.5;
  for (let y = 320; y <= 760; y += 78) {
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.lineTo(W - 96, y);
    ctx.stroke();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 160 + (H - 160) * Math.min(1, revealRatio));
  ctx.clip();

  ctx.fillStyle = '#26170d';
  ctx.textAlign = 'left';
  ctx.font = '700 50px "Noto Serif SC", "Microsoft YaHei", "Songti SC", serif';
  ctx.fillText(`To ${recipient || '特别的你'}：`, 98, 234);

  ctx.fillStyle = '#332014';
  ctx.font = '600 40px "Noto Serif SC", "Microsoft YaHei", "Kaiti SC", serif';
  const lines = [];
  const rawParagraphs = (message || '愿今夜的星光与代码，\n都为你温柔绽放。\n平安喜乐，圣诞快乐！').split('\n');
  for (const para of rawParagraphs) {
    let cur = '';
    for (const ch of Array.from(para)) {
      if (ctx.measureText(cur + ch).width > W - 196) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) lines.push(cur);
  }

  lines.slice(0, 7).forEach((line, idx) => {
    ctx.fillText(line, 98, 316 + idx * 78);
  });

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7d5214';
  ctx.font = 'italic 700 42px "Georgia", "Noto Serif SC", serif';
  ctx.fillText(signature || '— From 星穹工坊', W - 98, 895);

  ctx.fillStyle = 'rgba(110, 74, 28, 0.85)';
  ctx.font = '600 24px "Georgia", monospace';
  ctx.fillText('2026.12.25 · MERRY CHRISTMAS', W - 98, 955);

  ctx.restore();
  return c;
}

export class PaperCutCard3D {
  constructor(options = {}) {
    this.root = new THREE.Group();
    this.root.visible = false;

    this.recipient = options.recipient || '特别的你';
    this.message = options.message || '愿今夜的星光与代码，\n都为你温柔绽放。\n平安喜乐，圣诞快乐！';
    this.signature = options.signature || '— From 星穹工坊';
    this.lastRevealBucket = -1;

    this.paperNormalTex = createPaperNormalTexture(256);

    // Build 3D Paper-Cut Card directly (no envelope)
    this.card = this.buildCard();
    this.root.add(this.card.outer);

    // Balanced local studio lights so cotton paper relief & gold foil catch warm glint
    this.cardKeyLight = new THREE.PointLight('#fff1d6', 1.35, 9.5, 1.6);
    this.cardKeyLight.position.set(1.8, 1.8, 3.2);
    this.root.add(this.cardKeyLight);

    this.cardRimLight = new THREE.PointLight('#90ccff', 0.55, 8.0, 1.6);
    this.cardRimLight.position.set(-2.2, -0.6, 2.4);
    this.root.add(this.cardRimLight);

    this.loadWindowArtwork('./assets/card-window-art.jpg');
  }

  loadWindowArtwork(url) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const { colorTex, surfaceTex } = createCoverTextures(img);
      this.card.coverMat.map = colorTex;
      this.card.coverMat.roughnessMap = surfaceTex;
      this.card.coverMat.metalnessMap = surfaceTex;
      this.card.coverMat.needsUpdate = true;
    };
    img.src = url;
  }

  buildCard() {
    const outer = new THREE.Group();
    const center = new THREE.Group();
    outer.add(center);

    const edgeMat = new THREE.MeshPhysicalMaterial({
      color: '#e5dac7',
      roughness: 0.88,
      metalness: 0.02,
      normalMap: this.paperNormalTex,
    });

    const { colorTex, surfaceTex } = createCoverTextures(null);
    const coverMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      roughnessMap: surfaceTex,
      metalnessMap: surfaceTex,
      roughness: 0.9,
      metalness: 0.88,
      normalMap: this.paperNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });

    const insideLeftMat = new THREE.MeshPhysicalMaterial({
      map: createInsideLeftTexture(),
      roughness: 0.86,
      metalness: 0.05,
      normalMap: this.paperNormalTex,
      normalScale: new THREE.Vector2(0.7, 0.7),
    });

    const rightCanvas = createInsideRightCanvas(this.recipient, this.message, this.signature, 0);
    const insideRightTex = new THREE.CanvasTexture(rightCanvas);
    insideRightTex.colorSpace = THREE.SRGBColorSpace;
    insideRightTex.anisotropy = 8;

    const insideRightMat = new THREE.MeshPhysicalMaterial({
      map: insideRightTex,
      roughness: 0.84,
      metalness: 0.04,
      normalMap: this.paperNormalTex,
      normalScale: new THREE.Vector2(0.65, 0.65),
    });

    const backMat = new THREE.MeshStandardMaterial({
      color: '#efe5d6',
      roughness: 0.88,
      metalness: 0.02,
      normalMap: this.paperNormalTex,
    });

    // Right page
    const rightGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_T, BEND_SEGMENTS, 1, 1);
    const rightMesh = new THREE.Mesh(rightGeo, [edgeMat, edgeMat, edgeMat, edgeMat, insideRightMat, backMat]);
    rightMesh.position.set(CARD_W / 2, 0, 0);
    center.add(rightMesh);

    // Front cover pivot at left spine (x = 0)
    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0, CARD_T * 0.5 + 0.016);
    center.add(frontPivot);

    const frontGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_T, BEND_SEGMENTS, 1, 1);
    const frontBend = captureBendBuffers(frontGeo);
    const frontMesh = new THREE.Mesh(frontGeo, [edgeMat, edgeMat, edgeMat, edgeMat, coverMat, insideLeftMat]);
    frontMesh.position.set(CARD_W / 2, 0, 0);
    frontPivot.add(frontMesh);

    // Raised 3D paper-cut cover ornaments
    const liftedGroup = new THREE.Group();
    liftedGroup.position.set(CARD_W / 2, 0, CARD_T * 0.5 + 0.032);
    frontPivot.add(liftedGroup);

    const bowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.39),
      new THREE.MeshStandardMaterial({
        map: createRaisedBowTexture(),
        transparent: true,
        alphaTest: 0.08,
        roughness: 0.62,
        metalness: 0.28,
        normalMap: this.paperNormalTex,
      })
    );
    bowMesh.position.set(0, -0.44, 0.014);
    liftedGroup.add(bowMesh);

    const moonMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      new THREE.MeshStandardMaterial({
        map: createRaisedMoonTexture(),
        transparent: true,
        alphaTest: 0.08,
        roughness: 0.25,
        metalness: 0.85,
        emissive: '#b5842a',
        emissiveIntensity: 0.25,
      })
    );
    moonMesh.position.set(-0.56, 0.78, 0.02);
    liftedGroup.add(moonMesh);

    // Live falling snow inside the cover arch window
    const snowCount = 70;
    const snowPos = new Float32Array(snowCount * 3);
    const snowSpeed = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 0.88;
      snowPos[i * 3 + 1] = -0.32 + Math.random() * 1.15;
      snowPos[i * 3 + 2] = 0.008 + Math.random() * 0.018;
      snowSpeed[i] = 0.16 + Math.random() * 0.22;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: '#ffffff',
        size: 0.026,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    liftedGroup.add(snowPoints);

    const glowDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 20),
      new THREE.MeshBasicMaterial({
        color: '#ffcf70',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowDot.position.set(-0.08, -0.08, 0.006);
    liftedGroup.add(glowDot);

    // Pop-up 3D Golden Origami Star at top spine arch
    const popupGroup = new THREE.Group();
    popupGroup.position.set(0.02, 0.0, 0.04);
    center.add(popupGroup);

    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.22 : 0.095;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();
    const popupStar = new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008 }),
      new THREE.MeshStandardMaterial({
        color: '#ffe08a',
        emissive: '#d49a35',
        emissiveIntensity: 0.55,
        metalness: 0.82,
        roughness: 0.22,
      })
    );
    popupStar.position.set(0, 1.18, 0.16);
    popupGroup.add(popupStar);

    // Golden sparkles drifting out when card opens
    const dustCount = 48;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 2.8;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 2.2;
      dustPos[i * 3 + 2] = 0.08 + Math.random() * 0.85;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: '#ffe299',
        size: 0.032,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    center.add(dustPoints);

    return {
      outer,
      center,
      frontPivot,
      frontGeo,
      frontBend,
      coverMat,
      insideRightMat,
      insideRightTex,
      liftedGroup,
      bowMesh,
      moonMesh,
      snowGeo,
      snowPos,
      snowSpeed,
      glowDot,
      popupGroup,
      popupStar,
      dustPoints,
      dustPos,
    };
  }

  setMessage(recipient, message, signature) {
    this.recipient = recipient;
    this.message = message;
    this.signature = signature;
    this.lastRevealBucket = -1;
    this.redrawInsideMessage(1.0);
  }

  redrawInsideMessage(revealRatio) {
    const bucket = Math.round(revealRatio * 36);
    if (bucket === this.lastRevealBucket) return;
    this.lastRevealBucket = bucket;
    const canvas = createInsideRightCanvas(this.recipient, this.message, this.signature, revealRatio);
    this.card.insideRightTex.image = canvas;
    this.card.insideRightTex.needsUpdate = true;
  }

  /**
   * Direct 3D Paper-Cut Card Hero Reveal -> Smooth Physical Flip -> Progressive Calligraphy
   */
  update(dt, time, state) {
    this.root.visible = Boolean(state.visible) && state.scale > 0.005;
    if (!this.root.visible) return;

    this.root.scale.setScalar(state.scale);
    this.root.position.set(0, state.posY, state.posZ);
    this.root.rotation.set(state.heroPitch, state.heroYaw, Math.sin(time * 0.9) * 0.016);

    const open = THREE.MathUtils.clamp(state.cardOpen || 0, 0, 1);
    this.card.outer.visible = true;
    this.card.outer.position.set(0, Math.sin(time * 1.4) * 0.035, 0);

    // Center smoothly as the cover opens into a two-page spread
    this.card.center.position.x = THREE.MathUtils.lerp(-CARD_W / 2, 0, open);

    // Hinge rotation + realistic arc-length paper bowing (peaks mid-flip!)
    const easedOpen = open < 0.5 ? 2 * open * open : 1 - Math.pow(-2 * open + 2, 2) / 2;
    this.card.frontPivot.rotation.y = -easedOpen * OPEN_MAX;
    const bow = Math.sin(easedOpen * Math.PI) * BOW_AMP;
    applyBow(this.card.frontGeo, CARD_W, bow, this.card.frontBend);

    // Raised 3D cover ornaments follow cover until folded past 125 deg
    this.card.liftedGroup.visible = easedOpen < 0.72;
    this.card.bowMesh.position.z = 0.014 + Math.sin(time * 2.1) * 0.004;
    this.card.moonMesh.rotation.z = Math.sin(time * 1.3) * 0.05;
    this.card.glowDot.material.opacity = 0.34 + 0.14 * Math.sin(time * 3.8);

    // Animate falling snow inside cover window
    for (let i = 0; i < this.card.snowSpeed.length; i++) {
      let y = this.card.snowPos[i * 3 + 1] - this.card.snowSpeed[i] * dt;
      let x = this.card.snowPos[i * 3] + Math.sin(time * 1.8 + i) * 0.04 * dt;
      if (y < -0.34) {
        y = 0.84;
        x = Math.sin(i * 12.9898) * 0.5 * 0.85;
      }
      this.card.snowPos[i * 3] = x;
      this.card.snowPos[i * 3 + 1] = y;
    }
    this.card.snowGeo.attributes.position.needsUpdate = true;

    // Pop-up 3D golden origami star at top spine arch
    const popScale = Math.max(0.001, THREE.MathUtils.smoothstep(easedOpen, 0.25, 0.92)) * 0.78;
    this.card.popupGroup.visible = popScale > 0.01;
    this.card.popupGroup.scale.setScalar(popScale);
    this.card.popupStar.rotation.y = Math.sin(time * 1.7) * 0.32;
    this.card.popupStar.position.y = 1.18 + Math.sin(time * 2.2) * 0.03;

    // Golden dust drifting out when open
    this.card.dustPoints.material.opacity = THREE.MathUtils.smoothstep(easedOpen, 0.35, 0.95) * 0.78;
    if (easedOpen > 0.3) {
      for (let i = 0; i < this.card.dustPos.length / 3; i++) {
        this.card.dustPos[i * 3 + 1] += dt * 0.22;
        if (this.card.dustPos[i * 3 + 1] > 1.35) this.card.dustPos[i * 3 + 1] = -1.1;
      }
      this.card.dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    this.redrawInsideMessage(state.textReveal ?? 1);

    // Subtle moving key light so metallic gold foil catches real specular glint
    this.cardKeyLight.position.x = Math.cos(time * 1.1) * 2.2;
    this.cardKeyLight.position.y = 1.4 + Math.sin(time * 0.8) * 0.7;
  }
}
