import * as THREE from 'three';

const RING_CODE_LINES = [
  '  const starlight = summonChristmasTree({ particles: 32000, bloom: "celestial" });  ✦  ',
  '  async function unsealWaxLetter(to: "特别的你") { return openPaperCutCard(160°); }  ❄  ',
  '  while (winter.isHere()) { aurora.dance(); wishLanterns.fly(); love.glow(∞); }  ★  ',
];

function createCodeStripTexture(text, color = '#ffe099', glowColor = '#ffb347') {
  const w = 2048;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Subtle holographic track lines
  ctx.strokeStyle = 'rgba(255, 224, 153, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(w, 14);
  ctx.moveTo(0, h - 14);
  ctx.lineTo(w, h - 14);
  ctx.stroke();

  // Crisp glowing monospace typography repeated seamlessly
  ctx.font = '600 34px "JetBrains Mono", "Cascadia Code", "Consolas", monospace';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;

  const fullText = text + text + text;
  ctx.fillText(fullText, 24, h / 2 + 2);
  ctx.shadowBlur = 4;
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.65;
  ctx.fillText(fullText, 24, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class CodeRings {
  constructor() {
    this.group = new THREE.Group();
    this.rings = [];
    this.visibility = 1;

    const specs = [
      { radius: 4.55, height: 0.42, y: 0.55, speed: 0.16, tiltX: 0.04, tiltZ: 0.03, text: RING_CODE_LINES[0], opacity: 0.78 },
      { radius: 3.35, height: 0.34, y: 2.35, speed: -0.22, tiltX: -0.08, tiltZ: 0.06, text: RING_CODE_LINES[1], opacity: 0.64 },
      { radius: 2.15, height: 0.28, y: 4.35, speed: 0.28, tiltX: 0.06, tiltZ: -0.07, text: RING_CODE_LINES[2], opacity: 0.55 },
    ];

    for (const s of specs) {
      const geo = new THREE.CylinderGeometry(s.radius, s.radius, s.height, 120, 1, true);
      const tex = createCodeStripTexture(s.text);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: s.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        color: new THREE.Color('#ffe099'),
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = s.y;
      mesh.rotation.x = s.tiltX;
      mesh.rotation.z = s.tiltZ;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, tex, baseOpacity: s.opacity, speed: s.speed, baseY: s.y });
    }

    // Subtle concentric luminous floor rings
    this.floorRings = [];
    [4.4, 5.2, 6.2].forEach((r, idx) => {
      const g = new THREE.RingGeometry(r - 0.015, r + 0.015, 128);
      const m = new THREE.MeshBasicMaterial({
        color: idx === 0 ? '#ffd98a' : '#80e5ff',
        transparent: true,
        opacity: 0.24 - idx * 0.06,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(g, m);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      this.group.add(ring);
      this.floorRings.push({ mesh: ring, mat: m, baseOpacity: 0.24 - idx * 0.06 });
    });
  }

  setColor(hex) {
    const c = new THREE.Color(hex);
    for (const r of this.rings) {
      r.mat.color.copy(c);
    }
    if (this.floorRings[0]) this.floorRings[0].mat.color.copy(c);
  }

  update(time, visibility = 1, audioEnergy = 0) {
    this.visibility = visibility;
    this.group.visible = visibility > 0.01;
    if (!this.group.visible) return;

    const pulse = 1 + audioEnergy * 0.28;
    this.rings.forEach((r, i) => {
      r.mesh.rotation.y = time * r.speed + i * 1.1;
      r.mesh.position.y = r.baseY + Math.sin(time * 0.8 + i * 2.1) * 0.08;
      r.mat.opacity = r.baseOpacity * visibility * (0.85 + 0.15 * Math.sin(time * 1.7 + i)) * Math.min(1.25, pulse);
    });

    this.floorRings.forEach((fr, i) => {
      const s = 1 + Math.sin(time * 1.1 + i * 1.4) * 0.015 + audioEnergy * 0.03;
      fr.mesh.scale.set(s, s, 1);
      fr.mat.opacity = fr.baseOpacity * visibility;
    });
  }
}
