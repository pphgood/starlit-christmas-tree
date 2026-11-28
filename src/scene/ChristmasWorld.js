import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { THEMES } from './themes.js';
import { ParticleTree } from './ParticleTree.js';
import { CodeRings } from './CodeRings.js';
import { PaperCutCard3D } from './PaperCutCard3D.js';
import { WishLanterns } from './WishLanterns.js';
import { Fireworks3D } from './Fireworks3D.js';

function createLakeGlowTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const cx = s / 2;
  const grad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255, 224, 150, 0.42)');
  grad.addColorStop(0.28, 'rgba(255, 170, 210, 0.16)');
  grad.addColorStop(0.55, 'rgba(90, 195, 255, 0.08)');
  grad.addColorStop(1, 'rgba(10, 12, 30, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ChristmasWorld {
  constructor(container) {
    this.container = container;
    this.themeId = 'celestial';
    this.theme = THEMES.celestial;
    this.time = 0;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.90;
    container.appendChild(this.renderer.domElement);

    // Scene & subtle depth fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.bgTop);
    this.scene.fog = new THREE.FogExp2(this.theme.fogColor, 0.022);

    // Subtle metallic reflection environment (makes gold foil, wax & star shine!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 160);
    this.camera.position.set(0, 4.1, aspect < 1 ? 15.8 : 11.8);

    // Orbit controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 26;
    this.controls.target.set(0, 3.65, 0);

    // Post-processing with calibrated high-threshold UnrealBloom (only bright stars/glints bloom, paper stays crisp!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight),
      0.56,
      0.48,
      0.74
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Lighting
    this.ambient = new THREE.AmbientLight('#c6ceef', 0.58);
    this.scene.add(this.ambient);

    this.keyLight = new THREE.DirectionalLight('#ffefd6', 1.05);
    this.keyLight.position.set(6, 11, 8);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#6ec8ff', 0.65);
    this.rimLight.position.set(-7, 6, -6);
    this.scene.add(this.rimLight);

    this.treeCoreLight = new THREE.PointLight('#ffd88a', 1.8, 14, 1.6);
    this.treeCoreLight.position.set(0, 3.4, 0);
    this.scene.add(this.treeCoreLight);

    // Environment layers
    this.skyDome = this.buildSkyDome();
    this.scene.add(this.skyDome);

    this.aurora = this.buildAuroraRibbons();
    this.scene.add(this.aurora.group);

    this.lake = this.buildFrozenLake();
    this.scene.add(this.lake.group);

    this.snow = this.buildAmbientSnow();
    this.scene.add(this.snow.points);

    this.bgStars = this.buildStarfield();
    this.scene.add(this.bgStars);

    // Hero actors
    this.tree = new ParticleTree(this.theme);
    this.scene.add(this.tree.group);

    this.codeRings = new CodeRings();
    this.scene.add(this.codeRings.group);

    this.card3D = new PaperCutCard3D();
    this.scene.add(this.card3D.root);

    this.lanterns = new WishLanterns();
    this.scene.add(this.lanterns.group);

    this.fireworks = new Fireworks3D();
    this.scene.add(this.fireworks.group);

    // Interactive state
    this.targetMorph = { galaxy: 0, heart: 0, year: 0 };
    this.currentMorph = { galaxy: 0, heart: 0, year: 0 };
    this.growth = 1.0;
    this.cometProgress = 0;
    this.showCodeRings = true;
    this.showAurora = true;
    this.autoRotate = true;
    this.cardInteractiveMode = false; // 'closed' | 'opening' | 'open'
    this.cardInteractiveStage = 0; // 0 hidden, 1 envelope, 2 open card
    this.cardInteractiveTimer = 0;

    window.addEventListener('resize', () => this.resize());
  }

  buildSkyDome() {
    const geo = new THREE.SphereGeometry(78, 32, 24);
    this.skyUniforms = {
      uTop: { value: new THREE.Color(this.theme.bgTop) },
      uMid: { value: new THREE.Color(this.theme.bgMid) },
      uBottom: { value: new THREE.Color(this.theme.bgBottom) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBottom;
        varying vec3 vPos;
        void main() {
          float h = clamp(vPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBottom, uMid, smoothstep(0.38, 0.58, h));
          col = mix(col, uTop, smoothstep(0.58, 0.92, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return new THREE.Mesh(geo, mat);
  }

  buildAuroraRibbons() {
    const group = new THREE.Group();
    this.auroraUniforms = {
      uTime: { value: 0 },
      uColorA: { value: this.theme.auroraA.clone() },
      uColorB: { value: this.theme.auroraB.clone() },
      uColorC: { value: this.theme.auroraC.clone() },
      uOpacity: { value: 0.72 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.auroraUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float wave = sin(uv.x * 9.0 + uTime * 0.45) * 1.4 + cos(uv.x * 4.5 - uTime * 0.3) * 0.9;
          p.z += wave;
          p.y += sin(uv.x * 6.0 + uTime * 0.35) * 0.55;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        uniform float uOpacity;
        varying vec2 vUv;

        void main() {
          float curtain = sin(vUv.x * 26.0 + uTime * 0.8) * 0.5 + 0.5;
          float curtain2 = sin(vUv.x * 52.0 - uTime * 1.15) * 0.5 + 0.5;
          float streaks = mix(curtain, curtain2, 0.45);

          float verticalFade = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.65);
          float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

          vec3 col = mix(uColorB, uColorA, vUv.y);
          col = mix(col, uColorC, smoothstep(0.35, 0.85, sin(vUv.x * 5.0 + uTime * 0.25) * 0.5 + 0.5) * 0.55);

          float alpha = verticalFade * edgeFade * (0.35 + 0.65 * streaks) * uOpacity;
          gl_FragColor = vec4(col * (0.68 + streaks * 0.35), alpha);
        }
      `,
    });

    // Curved ribbon backdrop high behind the tree
    const geo1 = new THREE.CylinderGeometry(30, 32, 13, 120, 12, true, Math.PI * 0.68, Math.PI * 0.72);
    const mesh1 = new THREE.Mesh(geo1, mat);
    mesh1.position.set(0, 12.2, 0);
    group.add(mesh1);

    const geo2 = new THREE.CylinderGeometry(25, 27, 9.5, 100, 10, true, Math.PI * 0.82, Math.PI * 0.56);
    const mesh2 = new THREE.Mesh(geo2, mat);
    mesh2.position.set(0, 10.6, 0);
    mesh2.rotation.y = 0.25;
    group.add(mesh2);

    return { group, mat };
  }

  buildFrozenLake() {
    const group = new THREE.Group();

    // Glossy dark mirror ice surface
    const floorMat = new THREE.MeshStandardMaterial({
      color: this.theme.lakeTint,
      roughness: 0.18,
      metalness: 0.78,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(36, 96), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    group.add(floor);

    // Warm golden reflection caustic pool beneath the tree
    const glowMat = new THREE.MeshBasicMaterial({
      map: createLakeGlowTexture(),
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), glowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.015;
    group.add(glowPlane);

    return { group, floorMat, glowMat };
  }

  buildAmbientSnow() {
    const count = 1400;
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 32;
      speed[i] = 0.45 + Math.random() * 0.95;
      phase[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(24.0 / max(1.0, -mv.z), 1.5, 6.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = pow(1.0 - d * 2.0, 1.8) * 0.72;
          gl_FragColor = vec4(0.92, 0.96, 1.0, a);
        }
      `,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, geo, pos, speed, phase, count };
  }

  buildStarfield() {
    const count = 1600;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92); // upper hemisphere
      const r = 50 + Math.random() * 18;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) + 2;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#e8efff',
      size: 0.24,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  setTheme(themeId, animateWave = true) {
    const next = THEMES[themeId];
    if (!next) return;
    this.themeId = themeId;
    this.theme = next;

    this.scene.background.set(next.bgTop);
    this.scene.fog.color.set(next.fogColor);
    this.skyUniforms.uTop.value.set(next.bgTop);
    this.skyUniforms.uMid.value.set(next.bgMid);
    this.skyUniforms.uBottom.value.set(next.bgBottom);
    this.auroraUniforms.uColorA.value.copy(next.auroraA);
    this.auroraUniforms.uColorB.value.copy(next.auroraB);
    this.auroraUniforms.uColorC.value.copy(next.auroraC);
    this.lake.floorMat.color.copy(next.lakeTint);
    this.treeCoreLight.color.copy(next.primary);

    this.tree.setTheme(next, animateWave);
    this.codeRings.setColor(next.codeColor);
  }

  setMorphMode(mode) {
    this.targetMorph = {
      galaxy: mode === 'galaxy' ? 1 : 0,
      heart: mode === 'heart' ? 1 : 0,
      year: mode === 'year' ? 1 : 0,
    };
  }

  openInteractiveCard() {
    this.cardInteractiveMode = true;
    this.cardInteractiveStage = 1;
    this.cardInteractiveTimer = 0;
  }

  closeInteractiveCard() {
    this.cardInteractiveMode = false;
    this.cardInteractiveStage = 0;
  }

  resize(width, height) {
    const w = width || this.container.clientWidth || window.innerWidth;
    const h = height || this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  step(dt, audioEnergy = 0, directorFrame = null) {
    this.time += dt;
    const t = directorFrame ? directorFrame.time : this.time;

    // Snow drift
    const sn = this.snow;
    for (let i = 0; i < sn.count; i++) {
      sn.pos[i * 3 + 1] -= sn.speed[i] * dt;
      sn.pos[i * 3] += Math.sin(t * 0.7 + sn.phase[i]) * 0.22 * dt;
      if (sn.pos[i * 3 + 1] < 0.05) {
        sn.pos[i * 3 + 1] = 15.8;
      }
    }
    sn.geo.attributes.position.needsUpdate = true;

    // Aurora
    this.aurora.group.visible = this.showAurora;
    this.auroraUniforms.uTime.value = t;
    this.auroraUniforms.uOpacity.value = directorFrame ? directorFrame.auroraOpacity : 0.30;

    if (directorFrame) {
      // Deterministic cinema director control
      this.controls.enabled = false;
      this.camera.position.copy(directorFrame.cameraPos);
      this.camera.lookAt(directorFrame.cameraTarget);

      this.bloomPass.strength = directorFrame.bloomStrength;
      this.tree.update(dt, t, {
        growth: directorFrame.growth,
        morphGalaxy: directorFrame.morphGalaxy,
        morphHeart: directorFrame.morphHeart,
        morphYear: directorFrame.morphYear,
        audioEnergy: directorFrame.audioEnergy,
        cometProgress: directorFrame.cometProgress,
        cardFocus: directorFrame.cardFocus || 0,
      });

      // Push swirling galaxy gently behind the hero 3D card so zero particles block the card face!
      this.tree.group.position.z = -(directorFrame.cardFocus || 0) * 5.2;

      this.codeRings.update(t, directorFrame.codeRingsOpacity, directorFrame.audioEnergy);
      this.card3D.update(dt, t, directorFrame.cardState);
    } else {
      // Live interactive mode
      this.controls.enabled = !this.cardInteractiveMode;
      const damp = 1 - Math.exp(-dt * 3.6);
      this.currentMorph.galaxy += (this.targetMorph.galaxy - this.currentMorph.galaxy) * damp;
      this.currentMorph.heart += (this.targetMorph.heart - this.currentMorph.heart) * damp;
      this.currentMorph.year += (this.targetMorph.year - this.currentMorph.year) * damp;

      if (this.autoRotate && !this.cardInteractiveMode) {
        const radius = Math.hypot(this.camera.position.x, this.camera.position.z);
        const curAngle = Math.atan2(this.camera.position.z, this.camera.position.x) + dt * 0.14;
        this.camera.position.x = Math.cos(curAngle) * radius;
        this.camera.position.z = Math.sin(curAngle) * radius;
      }
      this.controls.update();

      this.tree.update(dt, t, {
        growth: this.growth,
        morphGalaxy: this.currentMorph.galaxy,
        morphHeart: this.currentMorph.heart,
        morphYear: this.currentMorph.year,
        audioEnergy,
        cometProgress: 0,
      });

      const morphSum = this.currentMorph.galaxy + this.currentMorph.heart + this.currentMorph.year;
      this.codeRings.update(t, this.showCodeRings ? Math.max(0, 1 - morphSum * 1.4) : 0, audioEnergy);

      // Interactive 3D Card direct entrance & smooth physical flip (no envelope!)
      if (this.cardInteractiveMode) {
        this.cardInteractiveTimer += dt;
        const ct = this.cardInteractiveTimer;
        const aspect = this.camera.aspect;
        const dist = aspect < 1 ? 6.9 : 5.1;

        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        const cardPos = this.camera.position.clone().addScaledVector(forward, dist);

        const appear = Math.min(1, ct / 0.85);
        const easeAppear = 1 - Math.pow(1 - appear, 3);
        const cardOpen = THREE.MathUtils.clamp((ct - 1.15) / 1.45, 0, 1);
        const textReveal = THREE.MathUtils.clamp((ct - 1.75) / 1.5, 0, 1);

        // Gently push background galaxy behind card so particles stay clean bokeh
        this.tree.group.position.z += (-3.6 - this.tree.group.position.z) * damp;

        this.card3D.update(dt, t, {
          visible: true,
          cardOpen,
          textReveal,
          heroYaw: Math.sin(ct * 0.75) * 0.24 * (1 - cardOpen * 0.6),
          heroPitch: -0.04,
          scale: (aspect < 1 ? 0.94 : 1.06) * easeAppear,
          posY: cardPos.y,
          posZ: cardPos.z,
        });
        this.card3D.root.position.copy(cardPos);
        this.card3D.root.lookAt(this.camera.position);
        this.card3D.root.rotateY(Math.sin(ct * 0.75) * 0.24 * (1 - cardOpen * 0.6));
        this.bloomPass.strength = THREE.MathUtils.lerp(0.56, 0.08, appear);
      } else {
        this.tree.group.position.z += (0 - this.tree.group.position.z) * damp;
        this.card3D.update(dt, t, { visible: false, scale: 0 });
        this.bloomPass.strength = 0.56;
      }
    }

    this.lanterns.update(dt, t);
    this.fireworks.update(dt);
    this.composer.render();
  }
}
