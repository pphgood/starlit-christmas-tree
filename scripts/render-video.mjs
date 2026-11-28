import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(PROJECT_DIR, 'output');
const PREVIEW_DIR = path.join(OUTPUT_DIR, 'preview_frames');

const CHROME_PATH =
  process.env.CHROME_PATH ||
  path.join(
    process.env.LOCALAPPDATA || '',
    'ms-playwright',
    'chromium-1193',
    'chrome-win',
    'chrome.exe'
  );

const args = new Set(process.argv.slice(2));
const previewOnly = args.has('--preview');
const aspect = args.has('--landscape') ? '16:9' : '9:16';
const WIDTH = aspect === '16:9' ? 1920 : 1080;
const HEIGHT = aspect === '16:9' ? 1080 : 1920;
const FPS = 30;
const DURATION = 32.0;

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

async function main() {
  console.log(`[Render] Mode=${previewOnly ? 'PREVIEW' : 'FULL VIDEO'} | ${WIDTH}x${HEIGHT} (${aspect}) @ ${FPS}fps`);

  const server = await preview({
    root: PROJECT_DIR,
    preview: { host: '127.0.0.1', port: 4189, strictPort: false },
  });
  const addr = server.httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 4189;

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

    const url = `http://127.0.0.1:${port}/?render=1&aspect=${aspect}`;
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__ready === true, { timeout: 20000 });
    await page.waitForTimeout(700);

    if (previewOnly) {
      const sampleTimes = [3.8, 5.7, 7.9, 10.6, 12.1, 14.3, 17.6, 22.3, 25.4, 29.6];
      let prev = 0;
      for (const t of sampleTimes) {
        const subSteps = Math.max(1, Math.ceil((t - prev) * 12));
        for (let k = 1; k <= subSteps; k++) {
          const st = prev + ((t - prev) * k) / subSteps;
          await page.evaluate((time) => window.__renderAt(time), st);
        }
        prev = t;
        const outPath = path.join(PREVIEW_DIR, `frame_${aspect.replace(':', 'x')}_${t.toFixed(1).padStart(4, '0')}s.png`);
        await page.screenshot({ path: outPath, type: 'png' });
        console.log(`Saved preview: ${path.basename(outPath)}`);
      }
      return;
    }

    const totalFrames = Math.round(DURATION * FPS);
    const audioPath = path.join(OUTPUT_DIR, 'soundtrack.wav');
    const outFile = path.join(
      OUTPUT_DIR,
      aspect === '16:9' ? '星穹圣诞树-3D贺卡-16x9横屏版.mp4' : '星穹圣诞树-3D贺卡-9x16抖音竖屏版.mp4'
    );

    const ffArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-i', audioPath,
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '17',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      outFile,
    ];

    const ffmpeg = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ffmpeg.stderr.on('data', (d) => {
      ffErr += d.toString().slice(-600);
    });

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / FPS;
      await page.evaluate((time) => window.__renderAt(time), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }
      if (f % 120 === 0 || f === totalFrames - 1) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`[Render] Frame ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%) — ${elapsed}s`);
      }
    }

    ffmpeg.stdin.end();
    await new Promise((resolve, reject) => {
      ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
    });
    console.log(`[Render] DONE! Video saved to: ${outFile}`);
  } finally {
    await browser.close();
    server.httpServer.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
