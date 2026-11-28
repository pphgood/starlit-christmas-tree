import * as THREE from 'three';

/**
 * Deterministic 26.6-second 16:9 Cinema Promo Director
 * Timed to the musical arc of 背景音乐.mp3:
 * - Act 1 (0.0s - 4.6s): Code Summon -> Golden Comet -> 32,000-Particle Tree + 3D Code Rings
 * - Act 2 (4.6s - 8.6s): Aurora Theme Shockwave + Swirling 3D Galaxy & Orbiting Gifts
 * - Act 3 (8.6s - 16.4s): Direct 3D Paper-Cut Christmas Card Hero Reveal -> Smooth Physical Flip & Calligraphy (NO envelope!)
 * - Act 4 (16.4s - 20.0s): 3D Beating Starlight Heart Morph
 * - Act 5 (20.0s - 23.8s): Celestial Tree Return + Rising Wish Lanterns + 3D Fireworks
 * - Act 6 (23.8s - 26.6s): Starlight Warp & "LIVE DEMO · 实机交互演示" Cinema Transition Card
 */

export const SHOWCASE_DURATION = 26.6;

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

const CODE_SEQUENCE = [
  { at: 0.15, text: 'import { StarlightTree, PaperCard3D } from "noel-atelier";' },
  { at: 0.72, text: 'const tree = await StarlightTree.summon({ particles: 32000 });' },
  { at: 4.75, text: 'tree.shiftTheme("aurora-crystal", { ripple: true });' },
  { at: 6.55, text: 'await tree.morph("galaxy-vortex", { orbitGifts: true });' },
  { at: 8.70, text: 'const card = await PaperCard3D.present({ to: "特别的你" });' },
  { at: 11.35, text: 'card.flipOpen({ angle: "158°", paperBow: "physical" });' },
  { at: 16.50, text: 'await tree.morph("starlight-heart", { pulse: "heartbeat" });' },
  { at: 20.10, text: 'wishLanterns.release(["平安喜乐", "星光常伴", "圣诞快乐"]);' },
  { at: 21.55, text: 'fireworks.finale({ mode: "LIVE_INTERACTIVE_DEMO" });' },
];

export class ShowcaseDirector {
  constructor(world, uiHooks = {}) {
    this.world = world;
    this.uiHooks = uiHooks;
    this.triggeredEvents = new Set();
    this.lastTime = -1;
  }

  reset() {
    this.triggeredEvents.clear();
    this.lastTime = -1;
    this.world.setTheme('celestial', false);
    this.world.lanterns.clear();
    this.world.fireworks.clear();
  }

  triggerOnce(key, fn) {
    if (!this.triggeredEvents.has(key)) {
      this.triggeredEvents.add(key);
      fn();
    }
  }

  evaluate(t, isVertical = false) {
    if (t < this.lastTime - 0.05) {
      this.reset();
    }
    this.lastTime = t;

    // 1) Discrete Cinema Events
    if (t >= 0.0) {
      this.triggerOnce('init-theme', () => this.world.setTheme('celestial', false));
    }
    if (t >= 4.85) {
      this.triggerOnce('theme-aurora', () => {
        this.world.setTheme('aurora', true);
        this.world.tree.triggerShockwave();
      });
    }
    if (t >= 6.25) {
      this.triggerOnce('theme-celestial-back', () => {
        this.world.setTheme('celestial', true);
      });
    }
    if (t >= 8.75) {
      this.triggerOnce('card-spark-burst', () => {
        this.world.fireworks.launch(new THREE.Vector3(0, 3.85, 3.2), 0, 85, 7);
      });
    }
    if (t >= 16.55) {
      this.triggerOnce('heart-shock', () => {
        this.world.tree.triggerShockwave();
      });
    }
    if (t >= 20.05) {
      this.triggerOnce('lanterns-1', () => {
        this.world.tree.triggerShockwave();
        this.world.lanterns.spawn('平安喜乐', { angle: 0.4, radius: 2.5, startY: 0.8, riseSpeed: 0.95, scale: 0.96 });
        this.world.lanterns.spawn('星光常伴', { angle: 2.3, radius: 2.9, startY: 1.2, riseSpeed: 0.9, scale: 0.88 });
        this.world.lanterns.spawn('圣诞快乐', { angle: 4.3, radius: 2.6, startY: 0.6, riseSpeed: 1.0, scale: 0.92 });
      });
    }
    if (t >= 21.05) {
      this.triggerOnce('lanterns-2', () => {
        this.world.lanterns.spawn('岁岁欢愉', { angle: 1.3, radius: 3.1, startY: 0.7, riseSpeed: 0.92, scale: 0.88 });
        this.world.lanterns.spawn('万事胜意', { angle: 3.4, radius: 2.8, startY: 1.0, riseSpeed: 0.96, scale: 0.9 });
      });
    }

    const fwSchedule = [
      { at: 21.55, pos: [-3.8, 7.8, -4.4], pal: 0, count: 230 },
      { at: 22.15, pos: [3.9, 8.4, -4.8], pal: 1, count: 240 },
      { at: 22.75, pos: [0.2, 9.2, -5.6], pal: 2, count: 260 },
      { at: 23.35, pos: [-4.4, 7.2, -4.0], pal: 3, count: 230 },
      { at: 23.95, pos: [4.0, 8.0, -4.6], pal: 0, count: 240 },
    ];
    fwSchedule.forEach((fw, idx) => {
      if (t >= fw.at) {
        this.triggerOnce(`fw-${idx}`, () => {
          this.world.fireworks.launch(new THREE.Vector3(...fw.pos), fw.pal, fw.count, idx + 1);
          if (idx % 2 === 0) this.world.tree.triggerShockwave();
        });
      }
    });

    // 2) Continuous Curves for Tree Growth, Comet, & Morphing
    const cometProgress = t >= 0.72 && t <= 2.25 ? (t - 0.72) / 1.53 : 0;
    const growth = smoothstep(0.92, 3.55, t);

    // Galaxy Vortex: swells 6.65..8.1, holds softly behind Direct 3D Card until 16.4
    const morphGalaxy =
      smoothstep(6.65, 8.05, t) * (1 - smoothstep(16.25, 17.25, t));

    // 3D Starlight Heart: 16.45..20.1
    const morphHeart =
      smoothstep(16.45, 17.55, t) * (1 - smoothstep(19.65, 20.75, t));

    const morphYear = 0;

    // 3) Direct 3D Paper-Cut Card Hero Reveal & Physical Flip (Act 3: 8.6s - 16.4s, NO envelope!)
    const cardActive = t >= 8.55 && t <= 16.5;
    const cardAppear = easeOutCubic((t - 8.65) / 1.15);
    const cardVanish = 1 - smoothstep(15.55, 16.45, t);
    const cardOpen =
      smoothstep(11.35, 12.95, t) * (1 - smoothstep(15.1, 15.85, t));
    const textReveal = smoothstep(12.05, 14.05, t);

    // Gentle luxury 3D inspection turn showing gold-foil cover before flipping open
    const coverTurnYaw =
      t < 11.35
        ? Math.sin((t - 9.2) * 1.15) * 0.34 * smoothstep(8.7, 9.6, t)
        : Math.sin((t - 11.35) * 0.75) * 0.12;

    const cardScaleBase = isVertical ? 0.96 : 0.98;
    const spreadFit = isVertical
      ? THREE.MathUtils.lerp(1.0, 0.72, cardOpen)
      : THREE.MathUtils.lerp(1.0, 0.90, cardOpen);

    const cardState = {
      visible: cardActive,
      cardOpen,
      textReveal,
      heroYaw: coverTurnYaw,
      heroPitch: -0.04 + Math.sin(t * 0.85) * 0.02,
      scale: cardScaleBase * spreadFit * cardAppear * cardVanish,
      posY: 3.74 + (1 - cardAppear) * -1.25 + (1 - cardVanish) * 1.45,
      posZ: 6.4,
    };

    // 4) Cinematic Camera Choreography
    const distMul = isVertical ? 1.32 : 1.0;
    let camPos = new THREE.Vector3();
    let camTarget = new THREE.Vector3(0, 3.65, 0);

    if (t < 4.6) {
      const u = smoothstep(0, 4.6, t);
      const angle = -0.35 + u * 0.65;
      const dist = THREE.MathUtils.lerp(13.2, 11.4, u) * distMul;
      camPos.set(Math.sin(angle) * dist, THREE.MathUtils.lerp(2.4, 4.0, u), Math.cos(angle) * dist);
      camTarget.set(0, THREE.MathUtils.lerp(2.8, 3.75, u), 0);
    } else if (t < 8.6) {
      const u = (t - 4.6) / 4.0;
      const angle = 0.3 + u * 1.35;
      const dist = (11.4 + smoothstep(0.42, 1.0, u) * 2.1) * distMul;
      camPos.set(Math.sin(angle) * dist, 4.0 + Math.sin(u * Math.PI) * 1.0, Math.cos(angle) * dist);
      camTarget.set(0, 3.7, 0);
    } else if (t < 16.5) {
      // Front hero framing for Direct 3D Paper-Cut Card
      const enter = smoothstep(8.6, 9.65, t);
      const exit = smoothstep(15.65, 16.5, t);
      const cardCamDist = isVertical ? 12.1 : 10.7;
      const prevAngle = 1.65;
      const prevDist = 13.5 * distMul;
      const startPos = new THREE.Vector3(Math.sin(prevAngle) * prevDist, 4.0, Math.cos(prevAngle) * prevDist);
      const heroPos = new THREE.Vector3(Math.sin((t - 9.6) * 0.38) * 0.42, 3.76, cardCamDist);
      const endPos = new THREE.Vector3(-4.2, 4.0, 10.6 * distMul);

      if (t < 9.7) {
        camPos.lerpVectors(startPos, heroPos, enter);
      } else if (t > 15.65) {
        camPos.lerpVectors(heroPos, endPos, exit);
      } else {
        camPos.copy(heroPos);
      }
      camTarget.set(0, 3.74, THREE.MathUtils.lerp(0, 6.4, enter * (1 - exit)));
    } else if (t < 20.1) {
      // Dramatic orbit around 3D Beating Heart
      const u = (t - 16.5) / 3.6;
      const angle = -0.38 + u * 0.88;
      const dist = 10.8 * distMul;
      camPos.set(Math.sin(angle) * dist, 3.95 + Math.sin(u * Math.PI) * 0.45, Math.cos(angle) * dist);
      camTarget.set(0, 3.9, 0);
    } else if (t < 24.0) {
      // Wish Lanterns & Fireworks hero reveal
      const u = smoothstep(20.1, 24.0, t);
      const angle = 0.50 - u * 0.50;
      const dist = THREE.MathUtils.lerp(11.4, 12.6, u) * distMul;
      camPos.set(Math.sin(angle) * dist, THREE.MathUtils.lerp(3.85, 4.35, u), Math.cos(angle) * dist);
      camTarget.set(0, THREE.MathUtils.lerp(3.85, 4.15, u), 0);
    } else {
      // Act 6 (24.0s - 26.6s): Smooth forward starlight glide into Live Demo Transition Card!
      const u = smoothstep(24.0, 26.6, t);
      const dist = THREE.MathUtils.lerp(12.6, 8.2, u) * distMul;
      camPos.set(0, THREE.MathUtils.lerp(4.35, 3.95, u), dist);
      camTarget.set(0, 3.95, 0);
    }

    const beatPhase = (t * 1.6) % 1.0;
    const synthAudio = Math.pow(Math.max(0, 1 - beatPhase * 3.2), 2.0) * 0.55 + 0.12 * Math.sin(t * 3.2) ** 2;

    const cardFocus = smoothstep(8.7, 9.55, t) * (1 - smoothstep(15.65, 16.4, t));
    const bridgeProgress = smoothstep(24.0, 25.4, t);
    const bloomStrength = THREE.MathUtils.lerp(0.58, 0.08, cardFocus) + bridgeProgress * 0.32;

    const codeRingsOpacity =
      smoothstep(1.8, 3.3, t) * (1 - smoothstep(6.5, 7.4, t)) +
      smoothstep(20.3, 21.4, t) * (1 - smoothstep(24.2, 25.0, t)) * 0.88;

    // 5) Drive Cinema Overlays (Terminal, Stage Badge, Finale, and Live Demo Bridge Card)
    if (this.uiHooks.onFrame) {
      const visibleLines = CODE_SEQUENCE.filter((l) => t >= l.at)
        .slice(-3)
        .map((l) => {
          const elapsed = t - l.at;
          const chars = Math.min(l.text.length, Math.floor(elapsed * 44));
          return l.text.slice(0, chars);
        });

      let stageBadge = '✦ 01 · CODE SUMMON';
      if (t >= 4.6 && t < 8.6) stageBadge = '✦ 02 · AURORA RIPPLE & GALAXY';
      else if (t >= 8.6 && t < 16.4) stageBadge = '✦ 03 · 3D PAPER-CUT CARD';
      else if (t >= 16.4 && t < 20.0) stageBadge = '✦ 04 · STARLIGHT HEART';
      else if (t >= 20.0 && t < 23.9) stageBadge = '✦ 05 · LANTERNS & FIREWORKS';
      else if (t >= 23.9) stageBadge = '✦ 06 · LIVE INTERACTIVE DEMO';

      const terminalOpacity =
        t < 8.6
          ? 1 - smoothstep(8.1, 8.6, t)
          : smoothstep(16.5, 17.1, t) * (1 - smoothstep(23.1, 23.8, t));

      const finaleOpacity = 0; // Replaced by dedicated Live Demo bridge card in 26.6s promo!
      const transitionOpacity = smoothstep(24.15, 25.1, t);

      this.uiHooks.onFrame({
        time: t,
        visibleLines,
        stageBadge,
        terminalOpacity,
        finaleOpacity,
        transitionOpacity,
        transitionProgress: smoothstep(24.2, 26.5, t),
      });
    }

    return {
      time: t,
      cameraPos: camPos,
      cameraTarget: camTarget,
      growth,
      cometProgress,
      morphGalaxy,
      morphHeart,
      morphYear,
      audioEnergy: synthAudio,
      bloomStrength,
      cardFocus,
      auroraOpacity: THREE.MathUtils.lerp(0.32, 0.14, cardFocus),
      codeRingsOpacity: THREE.MathUtils.clamp(codeRingsOpacity, 0, 1),
      cardState,
    };
  }
}
