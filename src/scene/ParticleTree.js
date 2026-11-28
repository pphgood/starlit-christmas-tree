import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleYear2026Points(count, rand) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 280;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = '800 205px "Georgia", "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2026', canvas.width / 2, canvas.height / 2 + 8);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const lit = [];
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      if (img[(y * canvas.width + x) * 4] > 120) {
        lit.push([x, y]);
      }
    }
  }

  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    if (i < count * 0.84 && lit.length > 0) {
      const p = lit[Math.floor(rand() * lit.length)];
      const nx = (p[0] / canvas.width - 0.5) * 8.4 + (rand() - 0.5) * 0.06;
      const ny = (0.5 - p[1] / canvas.height) * 3.1 + 3.45 + (rand() - 0.5) * 0.06;
      const nz = (rand() - 0.5) * 0.55;
      out[i * 3] = nx;
      out[i * 3 + 1] = ny;
      out[i * 3 + 2] = nz;
    } else {
      // Orbiting constellation ring framing "2026"
      const a = rand() * Math.PI * 2;
      const rx = 5.1 + (rand() - 0.5) * 0.9;
      const ry = 2.4 + (rand() - 0.5) * 0.5;
      out[i * 3] = Math.cos(a) * rx;
      out[i * 3 + 1] = Math.sin(a) * ry + 3.45;
      out[i * 3 + 2] = (rand() - 0.5) * 1.4;
    }
  }
  return out;
}

function createStarFlareTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.16, 'rgba(255,244,205,0.92)');
  grad.addColorStop(0.45, 'rgba(255,205,120,0.28)');
  grad.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Anamorphic star spikes
  ctx.save();
  ctx.translate(cx, cx);
  for (let k = 0; k < 4; k++) {
    ctx.rotate(Math.PI / 4);
    const len = k % 2 === 0 ? 118 : 74;
    const w = k % 2 === 0 ? 5.5 : 3.2;
    const lg = ctx.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,240,190,0)');
    lg.addColorStop(0.5, 'rgba(255,252,235,0.95)');
    lg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(-len, -w / 2, len * 2, w);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleTree {
  constructor(theme) {
    this.group = new THREE.Group();
    this.count = 32000;
    const rand = mulberry32(20261225);

    const posTree = new Float32Array(this.count * 3);
    const posGalaxy = new Float32Array(this.count * 3);
    const posHeart = new Float32Array(this.count * 3);
    const posYear = sampleYear2026Points(this.count, rand);
    const aRole = new Float32Array(this.count); // 0=foliage/body, 1=garland ribbon, 2=jewel ornament, 3=ambient starlight
    const aSeed = new Float32Array(this.count);
    const aSize = new Float32Array(this.count);

    const TREE_H = 6.95;
    const BASE_Y = 0.22;
    const BASE_R = 2.65;

    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const seed = rand();
      aSeed[i] = seed;

      // 1) Sculpted Multi-Tier Pine Christmas Tree
      if (i < this.count * 0.16) {
        // Double spiral champagne-gold light ribbons wrapping the tree
        aRole[i] = 1.0;
        const strand = i % 2;
        const u = rand();
        const y = BASE_Y + u * TREE_H;
        const coneR = Math.pow(1 - u, 0.88) * (BASE_R + 0.18) + 0.05;
        const turns = 6.2;
        const theta = u * Math.PI * 2 * turns + strand * Math.PI + (rand() - 0.5) * 0.22;
        const spread = (rand() - 0.5) * 0.12;
        posTree[i3] = Math.cos(theta) * (coneR + spread);
        posTree[i3 + 1] = y + (rand() - 0.5) * 0.08;
        posTree[i3 + 2] = Math.sin(theta) * (coneR + spread);
        aSize[i] = 0.9 + rand() * 1.15;
      } else if (i < this.count * 0.24) {
        // Luminous jewel ornaments studded across the boughs
        aRole[i] = 2.0;
        const u = Math.pow(rand(), 0.82);
        const y = BASE_Y + u * (TREE_H - 0.3);
        const coneR = Math.pow(1 - u, 0.88) * BASE_R * (0.88 + rand() * 0.18);
        const theta = rand() * Math.PI * 2;
        posTree[i3] = Math.cos(theta) * coneR;
        posTree[i3 + 1] = y;
        posTree[i3 + 2] = Math.sin(theta) * coneR;
        aSize[i] = 1.45 + rand() * 1.45;
      } else if (i < this.count * 0.92) {
        // Tiered evergreen pine boughs with realistic scallops & soft interior volume
        aRole[i] = 0.0;
        const u = Math.pow(rand(), 0.78);
        const tierCount = 9.0;
        const tierPhase = (u * tierCount) % 1.0;
        const tierFlare = 0.74 + 0.34 * Math.pow(1.0 - tierPhase, 0.75);
        const radialBias = Math.pow(rand(), 0.38); // denser near outer needles
        const coneR = Math.pow(1 - u, 0.86) * BASE_R * tierFlare * radialBias;
        const theta = rand() * Math.PI * 2;
        const boughWave = 1.0 + 0.09 * Math.sin(theta * 7.0 + u * 18.0);
        const droop = -0.14 * radialBias * (1 - u);
        posTree[i3] = Math.cos(theta) * coneR * boughWave;
        posTree[i3 + 1] = BASE_Y + u * TREE_H + droop + (rand() - 0.5) * 0.08;
        posTree[i3 + 2] = Math.sin(theta) * coneR * boughWave;
        aSize[i] = 0.52 + rand() * 0.92;
      } else {
        // Ethereal outer stardust aura hugging the tree
        aRole[i] = 3.0;
        const u = rand();
        const r = (1.1 + rand() * 3.8) * (1.15 - u * 0.45);
        const theta = rand() * Math.PI * 2;
        posTree[i3] = Math.cos(theta) * r;
        posTree[i3 + 1] = 0.35 + u * 7.4;
        posTree[i3 + 2] = Math.sin(theta) * r;
        aSize[i] = 0.45 + rand() * 0.85;
      }

      // 2) 4-Arm 3D Swirling Galaxy Vortex
      const arm = i % 4;
      const gr = Math.pow(rand(), 0.65) * 7.4 + 0.35;
      const spin = gr * 0.82 + (arm * Math.PI) / 2;
      const scatter = (rand() - 0.5) * (0.45 + gr * 0.16);
      posGalaxy[i3] = Math.cos(spin) * gr + scatter;
      posGalaxy[i3 + 1] = 3.55 + Math.sin(gr * 0.9) * 0.42 + (rand() - 0.5) * (2.6 / (1 + gr * 0.25));
      posGalaxy[i3 + 2] = Math.sin(spin) * gr + scatter;

      // 3) Volumetric 3D Beating Starlight Heart (smooth organic fill without vertical seam)
      const t = rand() * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const fill = 0.25 + 0.75 * Math.pow(rand(), 0.55);
      const scaleH = 0.195;
      const thickness = Math.sqrt(Math.max(0.02, 1.0 - fill * fill)) * 1.35;
      const zSign = rand() > 0.5 ? 1 : -1;
      posHeart[i3] = hx * scaleH * fill + (rand() - 0.5) * 0.16;
      posHeart[i3 + 1] = hy * scaleH * fill + 3.95 + (rand() - 0.5) * 0.16;
      posHeart[i3 + 2] = zSign * thickness * (0.3 + 0.7 * rand());
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posTree, 3));
    geo.setAttribute('aPosGalaxy', new THREE.BufferAttribute(posGalaxy, 3));
    geo.setAttribute('aPosHeart', new THREE.BufferAttribute(posHeart, 3));
    geo.setAttribute('aPosYear', new THREE.BufferAttribute(posYear, 3));
    geo.setAttribute('aRole', new THREE.BufferAttribute(aRole, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGrowth: { value: 1.0 },
      uMorphGalaxy: { value: 0.0 },
      uMorphHeart: { value: 0.0 },
      uMorphYear: { value: 0.0 },
      uAudio: { value: 0.0 },
      uShockY: { value: -5.0 },
      uShockStrength: { value: 0.0 },
      uColorPrimary: { value: theme.primary.clone() },
      uColorSecondary: { value: theme.secondary.clone() },
      uColorAccent: { value: theme.accent.clone() },
      uColorRibbon: { value: theme.ribbon.clone() },
      uPrevPrimary: { value: theme.primary.clone() },
      uPrevSecondary: { value: theme.secondary.clone() },
      uPrevAccent: { value: theme.accent.clone() },
      uThemeWaveY: { value: 20.0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aPosGalaxy;
        attribute vec3 aPosHeart;
        attribute vec3 aPosYear;
        attribute float aRole;
        attribute float aSeed;
        attribute float aSize;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uGrowth;
        uniform float uMorphGalaxy;
        uniform float uMorphHeart;
        uniform float uMorphYear;
        uniform float uAudio;
        uniform float uShockY;
        uniform float uShockStrength;
        uniform vec3 uColorPrimary;
        uniform vec3 uColorSecondary;
        uniform vec3 uColorAccent;
        uniform vec3 uColorRibbon;
        uniform vec3 uPrevPrimary;
        uniform vec3 uPrevSecondary;
        uniform vec3 uPrevAccent;
        uniform float uThemeWaveY;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vTwinkle;

        mat2 rot2(float a) {
          float c = cos(a), s = sin(a);
          return mat2(c, -s, s, c);
        }

        void main() {
          vec3 p = position;

          // Subtle tree spin & gentle vertical breathing
          float spinSpeed = mix(0.24, 0.55, uMorphGalaxy);
          p.xz = rot2(uTime * spinSpeed) * p.xz;

          // Morph to Galaxy
          if (uMorphGalaxy > 0.001) {
            vec3 g = aPosGalaxy;
            g.xz = rot2(uTime * 0.36 + length(g.xz) * 0.08) * g.xz;
            p = mix(p, g, uMorphGalaxy);
          }

          // Morph to 3D Beating Heart
          if (uMorphHeart > 0.001) {
            vec3 h = aPosHeart;
            float beat = 1.0 + 0.065 * pow(max(0.0, sin(uTime * 3.4)), 4.0) + uAudio * 0.09;
            h.xy = (h.xy - vec2(0.0, 3.95)) * beat + vec2(0.0, 3.95);
            h.z *= beat;
            h.xz = rot2(sin(uTime * 0.55) * 0.45) * h.xz;
            p = mix(p, h, uMorphHeart);
          }

          // Morph to 2026 Constellation
          if (uMorphYear > 0.001) {
            vec3 yr = aPosYear;
            yr.y += sin(uTime * 1.4 + aSeed * 6.2831) * 0.05;
            p = mix(p, yr, uMorphYear);
          }

          // Opening growth spiral reveal from bottom to top
          float normH = clamp(position.y / 7.2, 0.0, 1.0);
          float localReveal = smoothstep(normH * 0.85, normH * 0.85 + 0.22, uGrowth);
          float swirlAngle = (1.0 - localReveal) * 4.8;
          p.xz = rot2(swirlAngle) * p.xz * mix(0.06, 1.0, localReveal);
          p.y *= mix(0.18, 1.0, localReveal);

          // Resonance shockwave ring (wish lantern or theme switch)
          float distShock = abs(p.y - uShockY);
          float shockRing = exp(-distShock * distShock * 2.2) * uShockStrength;
          p.xz *= (1.0 + shockRing * 0.14);

          // Gentle floating shimmer
          p.y += sin(uTime * 1.6 + aSeed * 25.0) * 0.025;

          // Theme shockwave color blending
          float waveBlend = smoothstep(p.y - 0.9, p.y + 0.9, uThemeWaveY);
          vec3 colP = mix(uPrevPrimary, uColorPrimary, waveBlend);
          vec3 colS = mix(uPrevSecondary, uColorSecondary, waveBlend);
          vec3 colA = mix(uPrevAccent, uColorAccent, waveBlend);

          vec3 baseCol = mix(colP, colS, smoothstep(0.15, 0.95, aSeed));
          if (aRole > 0.5 && aRole < 1.5) {
            // Champagne gold spiral ribbons
            baseCol = mix(uColorRibbon, vec3(1.0, 0.97, 0.88), 0.35);
          } else if (aRole > 1.5 && aRole < 2.5) {
            // Jewel ornaments: vibrant secondary/accent/gold sparks
            float pick = fract(aSeed * 13.7);
            baseCol = pick < 0.34 ? colS : (pick < 0.68 ? colA : vec3(1.0, 0.88, 0.52));
          } else if (aRole > 2.5) {
            baseCol = mix(colA, vec3(1.0, 0.95, 0.86), 0.55);
          }

          // Heart mode warm rose-gold blush tint
          if (uMorphHeart > 0.01) {
            vec3 heartTint = mix(vec3(1.0, 0.48, 0.72), vec3(1.0, 0.86, 0.62), aSeed);
            baseCol = mix(baseCol, heartTint, uMorphHeart * 0.78);
          }

          // Shockwave luminous highlight
          baseCol += vec3(0.32, 0.38, 0.52) * shockRing;

          float twinkle = 0.58 + 0.42 * sin(uTime * (2.2 + aSeed * 4.5) + aSeed * 62.83);
          vTwinkle = twinkle;
          // Sweet-spot jewel brilliance: lush glittering pine & vibrant rose-gold heart without white-out
          float roleGain = aRole > 1.5 && aRole < 2.5 ? 1.55 : (aRole > 0.5 && aRole < 1.5 ? 1.25 : 0.98);
          float heartBoost = mix(1.0, 1.18, uMorphHeart);
          vColor = baseCol * roleGain * heartBoost * (0.82 + twinkle * 0.52 + uAudio * 0.28 + shockRing * 0.75);
          vAlpha = localReveal * (aRole > 2.5 ? 0.46 : (aRole > 0.5 ? 0.92 : 0.78));

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          float pointScale = aSize * (1.0 + uAudio * 0.24 + shockRing * 0.4 + uMorphHeart * 0.25);
          gl_PointSize = pointScale * uPixelRatio * (44.0 / max(1.4, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vTwinkle;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5 || vAlpha <= 0.005) discard;
          float core = exp(-d * d * 34.0);
          float halo = pow(1.0 - d * 2.0, 2.8) * 0.42;
          float crossGlint = exp(-abs(uv.x) * 28.0) * exp(-abs(uv.y) * 7.0) +
                             exp(-abs(uv.y) * 28.0) * exp(-abs(uv.x) * 7.0);
          float intensity = core * 0.88 + halo + crossGlint * 0.16 * vTwinkle;
          gl_FragColor = vec4(vColor * intensity, min(1.0, intensity) * vAlpha);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // Sculpted 3D Golden Star Topper + Astrolabe Rings
    this.starGroup = this.buildStarTopper(theme);
    this.starGroup.position.set(0, 7.42, 0);
    this.group.add(this.starGroup);

    // Dual Luminous Spiral Light Tubes around the tree
    this.ribbonGroup = this.buildRibbonTubes(theme);
    this.group.add(this.ribbonGroup);

    // Luxury 3D Gift Boxes around the base (orbit in Galaxy mode!)
    this.giftsGroup = new THREE.Group();
    this.gifts = [];
    this.buildGiftBoxes();
    this.group.add(this.giftsGroup);

    // Opening Golden Comet (rockets from code terminal into the tree!)
    this.cometGroup = this.buildOpeningComet();
    this.group.add(this.cometGroup);
  }

  buildStarTopper(theme) {
    const g = new THREE.Group();

    // 3D Octahedron-star core
    const starShape = new THREE.Shape();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 0.52 : 0.19;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    extrudeGeo.center();

    this.starMat = new THREE.MeshStandardMaterial({
      color: theme.star,
      emissive: theme.primary,
      emissiveIntensity: 1.65,
      metalness: 0.85,
      roughness: 0.18,
    });
    const starMesh = new THREE.Mesh(extrudeGeo, this.starMat);
    g.add(starMesh);

    // Astrolabe orbiting rings around star
    const ringGeo1 = new THREE.TorusGeometry(0.68, 0.015, 12, 64);
    const ringGeo2 = new THREE.TorusGeometry(0.84, 0.011, 12, 64);
    this.haloRingMat = new THREE.MeshBasicMaterial({
      color: theme.primary,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    this.astroRing1 = new THREE.Mesh(ringGeo1, this.haloRingMat);
    this.astroRing2 = new THREE.Mesh(ringGeo2, this.haloRingMat);
    g.add(this.astroRing1, this.astroRing2);

    // Anamorphic lens flare sprite
    const flareMat = new THREE.SpriteMaterial({
      map: createStarFlareTexture(),
      color: theme.star,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starFlare = new THREE.Sprite(flareMat);
    this.starFlare.scale.set(2.8, 2.8, 1);
    g.add(this.starFlare);

    return g;
  }

  buildRibbonTubes(theme) {
    const group = new THREE.Group();
    this.ribbonMats = [];
    for (let s = 0; s < 2; s++) {
      const pts = [];
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const y = 0.35 + u * 6.75;
        const r = Math.pow(1 - u, 0.88) * 2.82 + 0.08;
        const theta = u * Math.PI * 2 * 4.5 + s * Math.PI;
        pts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 180, s === 0 ? 0.026 : 0.018, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: s === 0 ? theme.ribbon : theme.accent,
        transparent: true,
        opacity: s === 0 ? 0.58 : 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tubeGeo, tubeMat);
      group.add(mesh);
      this.ribbonMats.push(tubeMat);
    }
    return group;
  }

  buildGiftBoxes() {
    const boxColors = [
      { body: '#9b1c36', ribbon: '#ffd884' },
      { body: '#1f3668', ribbon: '#f8d27d' },
      { body: '#d4a359', ribbon: '#fff2d0' },
      { body: '#245947', ribbon: '#ffd97d' },
      { body: '#6e2a5c', ribbon: '#ffc2dc' },
      { body: '#f0e6d8', ribbon: '#c72c48' },
    ];

    const count = 14;
    for (let i = 0; i < count; i++) {
      const spec = boxColors[i % boxColors.length];
      const w = 0.42 + (i % 3) * 0.14;
      const h = 0.36 + ((i + 1) % 3) * 0.13;
      const d = 0.42 + ((i + 2) % 3) * 0.12;

      const boxGroup = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: spec.body,
        roughness: 0.42,
        metalness: 0.25,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: spec.ribbon,
        emissive: spec.ribbon,
        emissiveIntensity: 0.18,
        roughness: 0.25,
        metalness: 0.78,
      });

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      boxGroup.add(body);

      const bandX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.025, h + 0.025, 0.07), ribMat);
      const bandZ = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.025, d + 0.025), ribMat);
      boxGroup.add(bandX, bandZ);

      // Decorative bow loops on top
      const bowGeo = new THREE.TorusGeometry(0.085, 0.022, 8, 18);
      const bowL = new THREE.Mesh(bowGeo, ribMat);
      bowL.position.set(-0.07, h / 2 + 0.06, 0);
      bowL.rotation.set(0.3, 0.4, 0.5);
      const bowR = new THREE.Mesh(bowGeo, ribMat);
      bowR.position.set(0.07, h / 2 + 0.06, 0);
      bowR.rotation.set(0.3, -0.4, -0.5);
      boxGroup.add(bowL, bowR);

      const angle = (i / count) * Math.PI * 2 + 0.2;
      const radius = 2.45 + (i % 2) * 0.65;
      const basePos = new THREE.Vector3(Math.cos(angle) * radius, h / 2 + 0.02, Math.sin(angle) * radius);
      const galaxyPos = new THREE.Vector3(
        Math.cos(angle * 1.4) * (4.2 + (i % 3) * 1.1),
        1.8 + (i % 5) * 1.05,
        Math.sin(angle * 1.4) * (4.2 + (i % 3) * 1.1)
      );

      boxGroup.position.copy(basePos);
      boxGroup.rotation.y = angle + 0.5;
      this.giftsGroup.add(boxGroup);
      this.gifts.push({ group: boxGroup, basePos, galaxyPos, angle, phase: i * 0.9 });
    }
  }

  buildOpeningComet() {
    const g = new THREE.Group();
    const flareMat = new THREE.SpriteMaterial({
      map: createStarFlareTexture(),
      color: '#ffe8a3',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.cometHead = new THREE.Sprite(flareMat);
    this.cometHead.scale.set(2.2, 2.2, 1);
    g.add(this.cometHead);
    g.visible = false;
    return g;
  }

  setTheme(theme, animateWave = true) {
    if (animateWave) {
      this.uniforms.uPrevPrimary.value.copy(this.uniforms.uColorPrimary.value);
      this.uniforms.uPrevSecondary.value.copy(this.uniforms.uColorSecondary.value);
      this.uniforms.uPrevAccent.value.copy(this.uniforms.uColorAccent.value);
      this.uniforms.uThemeWaveY.value = -1.2;
      this.themeWaveActive = true;
    } else {
      this.uniforms.uPrevPrimary.value.copy(theme.primary);
      this.uniforms.uPrevSecondary.value.copy(theme.secondary);
      this.uniforms.uPrevAccent.value.copy(theme.accent);
      this.uniforms.uThemeWaveY.value = 20.0;
      this.themeWaveActive = false;
    }

    this.uniforms.uColorPrimary.value.copy(theme.primary);
    this.uniforms.uColorSecondary.value.copy(theme.secondary);
    this.uniforms.uColorAccent.value.copy(theme.accent);
    this.uniforms.uColorRibbon.value.copy(theme.ribbon);

    this.starMat.color.copy(theme.star);
    this.starMat.emissive.copy(theme.primary);
    this.haloRingMat.color.copy(theme.primary);
    this.starFlare.material.color.copy(theme.star);
    if (this.ribbonMats[0]) this.ribbonMats[0].color.copy(theme.ribbon);
    if (this.ribbonMats[1]) this.ribbonMats[1].color.copy(theme.accent);
  }

  triggerShockwave() {
    this.uniforms.uShockY.value = 0.0;
    this.uniforms.uShockStrength.value = 1.0;
    this.shockActive = true;
  }

  update(dt, time, state) {
    this.uniforms.uTime.value = time;
    this.uniforms.uGrowth.value = state.growth;
    this.uniforms.uMorphGalaxy.value = state.morphGalaxy;
    this.uniforms.uMorphHeart.value = state.morphHeart;
    this.uniforms.uMorphYear.value = state.morphYear;
    this.uniforms.uAudio.value = state.audioEnergy;

    if (this.themeWaveActive) {
      this.uniforms.uThemeWaveY.value += dt * 7.8;
      if (this.uniforms.uThemeWaveY.value > 11.5) {
        this.themeWaveActive = false;
        this.uniforms.uThemeWaveY.value = 20.0;
      }
    }

    if (this.shockActive) {
      this.uniforms.uShockY.value += dt * 6.5;
      this.uniforms.uShockStrength.value = Math.max(0, 1.0 - this.uniforms.uShockY.value / 8.5);
      if (this.uniforms.uShockStrength.value <= 0.001) {
        this.shockActive = false;
      }
    }

    // Tree-form visibility factor (hides ribbons & star topper during Galaxy/Heart/Year)
    const morphSum = Math.min(1, state.morphGalaxy + state.morphHeart + state.morphYear);
    const treeForm = Math.max(0, 1 - morphSum * 1.25) * Math.max(0, (state.growth - 0.35) / 0.65);

    this.starGroup.visible = treeForm > 0.01;
    if (this.starGroup.visible) {
      const s = Math.max(0.01, treeForm) * (1 + state.audioEnergy * 0.16);
      this.starGroup.scale.setScalar(s);
      this.starGroup.rotation.y = time * 0.72;
      this.astroRing1.rotation.x = time * 0.9;
      this.astroRing1.rotation.y = time * 0.45;
      this.astroRing2.rotation.x = -time * 0.65;
      this.astroRing2.rotation.z = time * 0.55;
      this.starFlare.material.opacity = 0.85 * treeForm * (0.85 + 0.15 * Math.sin(time * 4.2));
    }

    this.ribbonGroup.visible = treeForm > 0.01;
    if (this.ribbonGroup.visible) {
      this.ribbonGroup.rotation.y = time * 0.24;
      this.ribbonGroup.scale.set(1, Math.max(0.01, state.growth), 1);
      this.ribbonMats[0].opacity = 0.52 * treeForm;
      this.ribbonMats[1].opacity = 0.32 * treeForm;
    }

    // Gift boxes sit around tree base, float & orbit in Galaxy mode, hide softly during Card focus / Heart / Year
    const cardDim = state.cardFocus ? 1 - state.cardFocus * 0.92 : 1;
    const giftVis =
      Math.max(0, 1 - Math.max(state.morphHeart, state.morphYear) * 1.4) *
      Math.min(1, state.growth * 1.3) *
      cardDim;
    this.giftsGroup.visible = giftVis > 0.03;
    if (this.giftsGroup.visible) {
      for (const g of this.gifts) {
        const orbitAngle = g.angle + time * 0.25 * state.morphGalaxy;
        const gx = Math.cos(orbitAngle) * g.galaxyPos.length();
        const gz = Math.sin(orbitAngle) * g.galaxyPos.length();
        const gy = g.galaxyPos.y + Math.sin(time * 1.6 + g.phase) * 0.25;

        g.group.position.set(
          THREE.MathUtils.lerp(g.basePos.x, gx * 0.72, state.morphGalaxy),
          THREE.MathUtils.lerp(g.basePos.y, gy, state.morphGalaxy),
          THREE.MathUtils.lerp(g.basePos.z, gz * 0.72, state.morphGalaxy)
        );
        g.group.rotation.x = state.morphGalaxy * Math.sin(time * 0.9 + g.phase) * 0.5;
        g.group.rotation.y = g.angle + time * (0.15 + state.morphGalaxy * 0.65);
        g.group.scale.setScalar(Math.max(0.01, giftVis));
      }
    }

    // Opening Golden Comet animation (state.cometProgress 0..1)
    if (state.cometProgress > 0 && state.cometProgress < 1) {
      this.cometGroup.visible = true;
      const p = state.cometProgress;
      const theta = p * Math.PI * 3.5;
      const r = (1 - p) * 3.2;
      this.cometGroup.position.set(
        -2.2 * (1 - p) + Math.cos(theta) * r * 0.55,
        0.2 + p * 7.25,
        2.0 * (1 - p) + Math.sin(theta) * r * 0.55
      );
      this.cometHead.material.opacity = Math.sin(p * Math.PI) * 1.0;
      const sc = 1.6 + Math.sin(p * Math.PI) * 1.8;
      this.cometHead.scale.set(sc, sc, 1);
    } else {
      this.cometGroup.visible = false;
    }
  }
}
