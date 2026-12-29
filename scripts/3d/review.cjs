// Render production meshes in close and tactical views, without a running server.
// NODE_PATH=$(npm root -g) OUT=/tmp/review node scripts/3d/review.cjs [strider mg crab:drill ...]
// MESA=1 uses the Linux software GL driver, as in roster.cjs.
// Add SILHOUETTES=1 to export solid profiles alongside the lit views.
// Requires Playwright Chromium or CHROMIUM=/path/to/chromium.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

async function main() {
  const out = process.env.OUT || 'review';
  const selected = process.argv.slice(2);
  const src = buildSync({
    entryPoints: [path.join(__dirname, 'review-scene.js')],
    bundle: true, format: 'esm', write: false,
  }).outputFiles[0].text;
  const mesa = process.env.MESA === "1";
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    env: mesa ? {...process.env, EGL_PLATFORM:'surfaceless', LIBGL_ALWAYS_SOFTWARE:'1'} : process.env,
    args: mesa ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/*', route => {
      const file = new URL(route.request().url()).pathname;
      if (file === '/') return route.fulfill({ body: '<!doctype html><canvas></canvas>', contentType: 'text/html' });
      if (file.startsWith('/assets/')) return route.fulfill({ path: path.join(__dirname, '../../public', file) });
      return route.abort();
    });
    await page.goto('http://review.test/');
    await page.addScriptTag({ content: src, type: 'module' });
    await page.waitForFunction(() => window.ready?.(), null, { timeout: 180000 });
    const ids = await page.evaluate(() => window.ids);
    for (const id of selected) if (!ids.includes(id.split(":")[0])) throw Error('Unknown model ' + id);
    fs.mkdirSync(out, { recursive: true });
    for (const id of selected.length ? selected : ids) {
      const views = ['close', 'overhead'];
      if (process.env.INSPECT) views.push('side','underside','front');
      if (process.env.SILHOUETTES === '1') views.push('close-profile', 'overhead-profile');
      for (const view of views) {
        const data = await page.evaluate(([id, view]) => window.draw(id, view.startsWith('overhead'), view.endsWith('-profile'),view), [id, view]);
        if (errors.length) throw Error(errors.join('\n'));
        fs.writeFileSync(path.join(out, id + '-' + view + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
      }
      console.log(id);
    }
  } finally {
    await browser.close();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
