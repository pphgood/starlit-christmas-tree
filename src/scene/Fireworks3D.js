import * as THREE from 'three';

const PALETTES = [
  ['#ffe399', '#ff9b54', '#fff7d6'],
  ['#ff88c2', '#ffd1e8', '#ffcf70'],
  ['#7cf7ff', '#9ec5ff', '#ffffff'],
  ['#ffe082', '#ff5e8e', '#76f7e8'],
];

export class Fireworks3D {
  constructor() {
    this.group = new THREE.Group();
    this.bursts = [];
    this.maxParticles = 3200;
    this.cursor = 0;

    this.positions = new Float32Array(this.maxParticles * 3);
    this.velocities = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.life = new Float32Array(this.maxParticles);
    this.maxLife = new Float32Array(this.maxParticles);
    this.sizes = new Float32Array(this.maxParticles);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.life, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aAlpha;
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (180.0 / max(1.0, -mv.z)) * (0.35 + 0.65 * aAlpha);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5 || vAlpha <= 0.005) discard;
          float core = exp(-d * 7.5);
          float halo = pow(1.0 - d * 2.0, 2.2) * 0.7;
          gl_FragColor = vec4(vColor * (1.2 + core * 0.9), (core + halo) * vAlpha);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  launch(origin, paletteIndex = Math.floor(Math.random() * PALETTES.length), count = 210, seedOffset = 0) {
    const palette = PALETTES[paletteIndex % PALETTES.length].map((h) => new THREE.Color(h));
    let s = Math.floor(origin.x * 137 + origin.y * 251 + origin.z * 389 + seedOffset * 97) & 0xffff;
    const rand = () => {
      s = (s * 16807 + 12345) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxParticles;

      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const speed = (2.2 + rand() * 3.8) * (k % 5 === 0 ? 0.55 : 1.0);

      this.positions[i * 3] = origin.x;
      this.positions[i * 3 + 1] = origin.y;
      this.positions[i * 3 + 2] = origin.z;

      this.velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      this.velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.6;
      this.velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      const col = palette[k % palette.length];
      this.colors[i * 3] = col.r;
      this.colors[i * 3 + 1] = col.g;
      this.colors[i * 3 + 2] = col.b;

      const ml = 1.45 + rand() * 1.05;
      this.maxLife[i] = ml;
      this.life[i] = 1.0;
      this.sizes[i] = 0.55 + rand() * 0.95;
    }
  }

  clear() {
    this.life.fill(0);
    this.points.geometry.attributes.aAlpha.needsUpdate = true;
  }

  update(dt) {
    let anyAlive = false;
    const drag = Math.pow(0.28, dt);
    for (let i = 0; i < this.maxParticles; i++) {
      if (this.life[i] <= 0) continue;
      anyAlive = true;
      this.life[i] = Math.max(0, this.life[i] - dt / Math.max(0.1, this.maxLife[i]));
      this.velocities[i * 3] *= drag;
      this.velocities[i * 3 + 1] = this.velocities[i * 3 + 1] * drag - 1.95 * dt;
      this.velocities[i * 3 + 2] *= drag;

      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
    }

    if (anyAlive) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.aColor.needsUpdate = true;
      this.points.geometry.attributes.aAlpha.needsUpdate = true;
      this.points.geometry.attributes.aSize.needsUpdate = true;
    }
  }
}
