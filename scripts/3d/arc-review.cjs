// Usage: OUT=/tmp/arcs CHROMIUM=/usr/bin/chromium node scripts/3d/arc-review.cjs [chassis ...]
// Set FRONT=1 for forward contacts, MESA=1 for headless Linux software GL,
// POSE_ONLY=1 to test submitted rigs without saving or drawing pictures.
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  const out = process.env.OUT || 'arc-review';
  const poseOnly = process.env.POSE_ONLY === '1';
  const rear = process.env.FRONT !== '1';
  const seed = Number(process.env.SEED || 5);
  const bundle = buildSync({
    entryPoints:[path.join(__dirname,'arc-scene.js')], bundle:true,format:'esm',write:false,
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM,
    args:process.env.MESA ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'] : [],
  });
  try {
    const page = await browser.newPage({viewport:{width:416,height:252}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {if (m.type()==='error') errors.push(m.text());});
    await page.route('**/*', route => {
      const file = new URL(route.request().url()).pathname;
      if (file === '/') return route.fulfill({body:'<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>',contentType:'text/html'});
      if (file.startsWith('/assets/')) return route.fulfill({path:path.join(__dirname,'../../public',file)});
      return route.abort();
    });
    await page.goto('http://battle.test/?foundry=1');
    await page.addScriptTag({content:bundle,type:'module'});
    await page.waitForFunction(() => window.ready?.(),null,{timeout:180000});
    await page.waitForLoadState('networkidle');
    const selected = process.argv.slice(2);
    const ids = selected.length ? selected : await page.evaluate(() => window.ids);
    const results = [];
    for (const id of ids) {
      const {study,frames} = await page.evaluate(args => window.review(args),{id,seed,rear,poseOnly});
      if (errors.length) throw Error(errors.join('\n'));
      const dir = path.join(out,id);
      fs.mkdirSync(dir,{recursive:true});
      for (const f of frames) {
        if(!f.image) continue;
        fs.writeFileSync(path.join(dir,f.tick+'.jpg'),Buffer.from(f.image.split(',')[1],'base64'));
        delete f.image;
      }
      results.push({...study,frames});
      fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(results,null,2));
      const fired = frames.flatMap(f => f.fired);
      console.log(id,study.bearingDegrees+'°',study.targetRange.toFixed(2),
        study.rejected.length ? 'retried '+study.rejected.length : '',
        ...fired.map(f => [f.weapon,f.blocked && 'veto',f.obstruction].filter(Boolean).join('/')));
      const held=new Set(frames.flatMap(f=>f.withheld));
      if (held.size) console.log(id,'withheld',...held);
      // A veto may prevent a bad render but still means sim and rig
      // disagree. Do not let a successful retry conceal that failure.
      if (!study.weapon || !fired.length || study.rejected.length || held.size ||
          fired.some(e=>e.obstruction || e.blocked)) process.exitCode=1;
    }
  } finally { await browser.close(); }
}

run().catch(e => {console.error(e);process.exitCode=1;});
