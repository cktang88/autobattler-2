// Capture the real garage after npm run build and PORT=8790 DATA_DIR=/tmp/gdata node src/server/main.ts.
// CHROMIUM=/usr/bin/chromium OUT=/tmp/shots node scripts/3d/garage-shots.cjs
// Override NAMES with comma-separated starter names. STAGE=1 crops to the interactive viewport.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: process.env.MESA ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1680, height: 990 } });
    p.setDefaultTimeout(180000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('pageerror', e => console.error(e.message.slice(0,180)));
    p.on('console', m => { if (m.type() === 'error' && /WebGL|shader/i.test(m.text())) errors.push(m.text()); });
    const out = process.env.OUT || '.';
    fs.mkdirSync(out, { recursive: true });
    await p.goto(`http://localhost:${process.env.PORT || 8790}/`, { waitUntil: 'load' });
    await p.getByRole('button', { name: 'Unit Designer', exact: true }).first().click();
    const stage = p.locator('.g-stage.is3d');
    console.log("Opened designer");
    await stage.waitFor({ state: 'visible' });
    const names = process.env.NAMES || 'Thunderhead,Hornet,Kronos,Buzzsaw,Strafer';
    for (const part of names.split(',')) {
      const name = part.trim();
      await p.locator('.g-row-main').getByText(name, {exact: true}).first().click();
      console.log("Inspecting", name);
      await p.mouse.move(112, 18);
      // Wait for several actual frames of camera easing, even on software GL.
      await p.evaluate(async () => {
        for(let i=0; i<3; i++) await new Promise(requestAnimationFrame);
      });
      await p.waitForTimeout(3200);
      const file = path.join(out, 'garage_' + name.replace(/\W/g, '') + '.png');
      if(process.env.STAGE === '1') await stage.screenshot({ path: file });
      else await p.screenshot({ path: file });
      if(errors.length) throw Error(errors.join('\n'));
      console.log(file);
    }
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
