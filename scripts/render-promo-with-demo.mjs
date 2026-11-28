import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(PROJECT_DIR, 'output');
const PREVIEW_DIR = path.join(OUTPUT_DIR, 'promo_preview');

const CHROME_PATH =
  process.env.CHROME_PATH ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright',
    'chromium-1193',
    'chrome-win',
    'chrome.exe'
  );

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const PROMO_DURATION = 26.6;
const DEMO_TRIM_START = Number(process.env.DEMO_START ?? 5.0);
const DEMO_TRIM_END = Number(process.env.DEMO_END ?? 46.8);
const XFADE_DURATION = 0.95;

const previewOnly = process.argv.includes('--preview');
const spliceOnly = process.argv.includes('--splice-only');

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

function runFfmpeg(args, label = 'ffmpeg') {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errBuf = '';
    proc.stderr.on('data', (d) => {
      errBuf = (errBuf + d.toString()).slice(-1200);
    });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} failed (code ${code}):\n${errBuf}`));
    });
  });
}

async function renderPromo16x9(promoOutPath) {
  const server = await preview({
    root: PROJECT_DIR,
    preview: { host: '127.0.0.1', port: 4198, strictPort: false },
  });
  const addr = server.httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 4198;

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--disable-gpu-sandbox',
      `--window-size=${WIDTH},${HEIGHT}`,
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on('pageerror', (err) => console.error('[PageError]', err.message));

    await page.goto(`http://127.0.0.1:${port}/?render=1&aspect=16:9`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__ready === true, { timeout: 20000 });
    await page.waitForTimeout(700);

    if (previewOnly) {
      const sampleTimes = [3.6, 9.8, 13.5, 18.2, 22.6, 25.6];
      let prev = 0;
      for (const t of sampleTimes) {
        const subSteps = Math.max(1, Math.ceil((t - prev) * 12));
        for (let k = 1; k <= subSteps; k++) {
          const st = prev + ((t - prev) * k) / subSteps;
          await page.evaluate((time) => window.__renderAt(time), st);
        }
        prev = t;
        const p = path.join(PREVIEW_DIR, `promo_16x9_${t.toFixed(1).padStart(4, '0')}s.png`);
        await page.screenshot({ path: p, type: 'png' });
        console.log(`Saved promo preview: ${path.basename(p)}`);
      }
      return;
    }

    const totalFrames = Math.round(PROMO_DURATION * FPS);
    console.log(`[Promo] Rendering ${totalFrames} frames (${PROMO_DURATION}s @ ${WIDTH}x${HEIGHT} ${FPS}fps)...`);

    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-framerate', String(FPS),
        '-i', 'pipe:0',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '15',
        '-pix_fmt', 'yuv420p',
        promoOutPath,
      ],
      { stdio: ['pipe', 'ignore', 'pipe'] }
    );
    let ffErr = '';
    ff.stderr.on('data', (d) => {
      ffErr = (ffErr + d.toString()).slice(-800);
    });

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / FPS;
      await page.evaluate((time) => window.__renderAt(time), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (f % 120 === 0 || f === totalFrames - 1) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`[Promo] Frame ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%) — ${elapsed}s`);
      }
    }

    ff.stdin.end();
    await new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`promo ffmpeg failed ${code}: ${ffErr}`))));
    });
    console.log(`[Promo] Saved raw promo: ${promoOutPath}`);
  } finally {
    await browser.close();
    server.httpServer.close();
  }
}

async function spliceWithLiveDemo(promoPath) {
  const demoInput = path.join(PROJECT_DIR, 'oCam 6.mp4');
  const bgmInput = path.join(PROJECT_DIR, '背景音乐.mp3');
  const finalOut = path.join(OUTPUT_DIR, '星穹圣诞树-完整宣传与实机演示-16x9.mp4');

  const demoDur = Math.max(1, DEMO_TRIM_END - DEMO_TRIM_START);
  const xfadeOffset = +(PROMO_DURATION - XFADE_DURATION).toFixed(3);
  const totalDuration = +(PROMO_DURATION + demoDur - XFADE_DURATION).toFixed(3);
  const fadeOutStart = +(totalDuration - 1.2).toFixed(3);
  const audioFadeOutStart = +(totalDuration - 2.6).toFixed(3);

  console.log(
    `[Splice] Promo(${PROMO_DURATION}s) --[circleopen ${XFADE_DURATION}s @ ${xfadeOffset}s]--> Demo(${DEMO_TRIM_START}s..${DEMO_TRIM_END}s, ${demoDur.toFixed(1)}s) | Total=${totalDuration}s`
  );

  // Convert 16:10 (2560x1600) live demo to 16:9 (1920x1080) with fast C-native soft-feathered starry edge fill & strict CFR for xfade
  const filterComplex = [
    `[0:v]setpts=PTS-STARTPTS,fps=${FPS},settb=1/${FPS},format=yuv420p[v0]`,
    `[1:v]trim=start=${DEMO_TRIM_START}:end=${DEMO_TRIM_END},setpts=PTS-STARTPTS,fps=${FPS},split=2[d_bg][d_fg]`,
    `[d_bg]scale=${WIDTH}:${HEIGHT},gblur=sigma=26,eq=brightness=-0.04:saturation=1.05[bg]`,
    `color=white:s=1672x${HEIGHT}:r=${FPS}:d=${(demoDur + 1).toFixed(2)},pad=1728:${HEIGHT}:28:0:black,boxblur=12:1,format=gray[mask]`,
    `[d_fg]scale=1728:${HEIGHT}:flags=lanczos,format=rgba[fg_rgb]`,
    `[fg_rgb][mask]alphamerge[fg]`,
    `[bg][fg]overlay=(W-w)/2:0:shortest=1,setpts=PTS-STARTPTS,fps=${FPS},settb=1/${FPS},format=yuv420p[v1]`,
    `[v0][v1]xfade=transition=circleopen:duration=${XFADE_DURATION}:offset=${xfadeOffset},fade=t=out:st=${fadeOutStart}:d=1.2,format=yuv420p[vout]`,
    `[2:a]atrim=0:${totalDuration},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.4,afade=t=out:st=${audioFadeOutStart}:d=2.6[aout]`,
  ].join(';');

  await runFfmpeg(
    [
      '-y',
      '-i', promoPath,
      '-i', demoInput,
      '-i', bgmInput,
      '-filter_complex', filterComplex,
      '-map', '[vout]',
      '-map', '[aout]',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '256k',
      '-ar', '48000',
      '-movflags', '+faststart',
      finalOut,
    ],
    'splice'
  );

  console.log(`[Splice] DONE! Final combined 16:9 video saved to: ${finalOut}`);
}

async function main() {
  const promoPath = path.join(OUTPUT_DIR, 'promo_16x9_clean.mp4');
  if (!spliceOnly) {
    await renderPromo16x9(promoPath);
  }
  if (!previewOnly) {
    await spliceWithLiveDemo(promoPath);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
