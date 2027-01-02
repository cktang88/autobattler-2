// Requires Playwright. Example: CHROMIUM=/usr/bin/chromium OUT=/tmp/war node scripts/3d/battle.cjs bastion
// WIDTH=414 HEIGHT=736 records a phone view. Without HEIGHT the viewport is 16:9.
// SUBFRAMES=3 with --giants samples the game at 60 Hz, including between simulation ticks.
// QUICK=1 with --giants records only the four frames around first discharge.
// --torchbug records the README knee ignition drill at 40 fps by default.
// --status crossfire and --status crossfire-matriarch test four fire
// streams plus bullets and beams on a moving target.
// --status collapse follows a Titan from first impact through the fall.
// --status gunship-pass or jet-pass follows a live approach, volley and
// break. Set FRAMES=150, AFT=1 for a close rear view or TOP=1 for a
// stationary overhead reference. TICK=185 follows the return pass.
// --status gunship-shift checks a handoff between opposite flanks.
// --status advance-line follows three one-shot contacts with a loaded
// Jackal. WIDTH=960 HEIGHT=360 FRAMES=262 SUBFRAMES=2 covers all
// three shots and the next one after reloading. Compare stats.drive.
// --status tracks-pass or wheels-pass follows a moving shooter. Each
// saved sample records the guns' world positions and bore directions.
// --status suppress, burn-line, rotary-line, focus-line or ramp-line
// follows a live traverse across one squad. Set TOP=1 for the same play overhead.
// Use FRAMES=72 SUBFRAMES=3 for a complete sequence at 60 Hz.
// --status overlap records a Titan under four different effects. TOP=1
// looks down on the same drill. Use --status <heavy chassis id> to
// test a --giants loadout under simultaneous stun and slow fire.
// Set FRAMES for the number of ticks per angle, SEED and TICK for the engagement.
// FORMATION=1 runs the fixed low-quality benchmark at 640 × 360.
// For normal matches, PREROLL=40 carries two seconds of motion, trails,
// ripples and smoke into the first saved frame. VIEWS=1,2.15,11,director
// selects the camera takes. SUBFRAMES=3 records each tick at 60 Hz.
// TOP=1 gives a vertical view. WATCH=116,168 records the selected
// vehicles' simulated and rendered poses on the game playback clock.
// SAMPLES=0,1,6,8 saves only those zero-based video frames. Other
// frames still step the full camera, events, rig and particle systems.
// DPR changes capture resolution without changing the CSS camera span.
// For a low Action Cam pass, set VIEWS=director WIDTH=1024 DPR=1.125
// QUALITY=1 PREROLL=141 TICK=501 SUBFRAMES=3 FRAMES=140.
// VIEWS=valley TICK=261 PREROLL=24 SUBFRAMES=3 FRAMES=72 pans
// across the snow line in the steppe match at the onset of the attack.
// SURVEY=lenses TICK=290 PREROLL=16 records the four-map camera study
// for the given map. SURVEY=lanes TICK=210 PREROLL=11 FRAMES=220
// VIEWS=2.15 checks projectile and beam paths against its terrain.
// ARMIES='riot*5/buzzsaw*5' selects opposing lineups of named starter
// blocks. Commas combine fits, e.g. 'riot*2,skywall/nightfall*2'.
// WIDTH, QUALITY (0–3) and FOCUS=x,y override the normal match defaults.
// To use software Mesa on Linux, set MESA=1 EGL_PLATFORM=surfaceless LIBGL_ALWAYS_SOFTWARE=1.
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const out = process.env.OUT || 'battle-review';
  const giants = process.argv[2] === '--giants';
  const torchbug = process.argv[2] === '--torchbug';
  const status = process.argv[2] === '--status' ? require('./status-drill.cjs')(process.argv[3]) : undefined;
  const map = giants || torchbug || status ? 'bastion' : process.argv[2] || 'bastion';
  const formation = !torchbug && !status && process.env.FORMATION === '1';
  const frames = Number(process.env.FRAMES || (torchbug ? 187 : status ? 60 : formation ? 5 : 4));
  const seed = torchbug || status ? 13 : Number(process.env.SEED || 5);
  const tick = torchbug ? 4 : Number(process.env.TICK ?? status?.start ?? (formation ? 265 : 350));
  if (![frames, seed, tick].every(Number.isSafeInteger) || frames < 1 || tick < 0) throw Error('Invalid frame count, seed or tick');
  const standard = !giants && !formation && !torchbug && !status;
  const survey = process.env.SURVEY;
  const samples=process.env.SAMPLES?.split(',').map(Number);
  if(samples && (survey || giants || formation))throw Error('SAMPLES expects a match or drill');
  if(survey && (!standard || !['lenses','lanes'].includes(survey)))throw Error('Use SURVEY=lenses or lanes with a map');
  const armies = process.env.ARMIES?.split('/');
  if (armies && (!standard || armies.length !== 2)) throw Error('ARMIES needs two lineups in a normal battle');
  const width = torchbug ? 960 : standard || status ? Number(process.env.WIDTH || (status ? 832 : 1280)) : giants ? 800 : 640;
  const quality = torchbug || status ? Number(process.env.QUALITY ?? 1) : standard ? Number(process.env.QUALITY || 0) : 3;
  const preroll = torchbug || status ? tick : standard ? Number(process.env.PREROLL || 0) : 0;
  const focus = standard && process.env.FOCUS ? process.env.FOCUS.split(',').map(Number) : null;
  const top = standard && process.env.TOP==='1';
  if(process.env.WATCH && !/^\d+(,\d+)*$/.test(process.env.WATCH))throw Error('Expected comma-separated unit IDs for WATCH');
  const watch = standard && process.env.WATCH ? process.env.WATCH.split(',').map(Number) : undefined;
  if(watch?.some(id=>!Number.isSafeInteger(id) || id<0))throw Error('Expected unit IDs for WATCH');
  const isTake=v=>v==='director' || v==='valley';
  const views = standard && process.env.VIEWS ? process.env.VIEWS.split(',').map(v=>isTake(v)?v:Number(v))
    : status ? [status.zoom] : torchbug ? [3.38] : formation ? [1.18, 3.5, 10] : [1, 2.15, 11, 'director'];
  if (!Number.isInteger(width) || width<200 || !Number.isInteger(quality) || quality<0 || quality>3 ||
      !Number.isInteger(preroll) || preroll<0 || preroll>tick ||
      (focus && (focus.length!==2 || !focus.every(Number.isFinite))) ||
      views.some(v=>!isTake(v) && (!Number.isFinite(v) || v<=0))) throw Error('Invalid camera or replay settings');
  const src = buildSync({
    entryPoints: [path.join(__dirname, giants ? 'giants-scene.js' : survey ? 'field-study.js' : 'battle-scene.js')], bundle: true, format: 'esm', write: false,
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: process.env.MESA ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] : [],
  });
  try {
    const dpr=Number(process.env.DPR ?? 1);
    if(!(dpr>0 && dpr<=2))throw Error('Expected 0 < DPR <= 2');
    const height=Number(process.env.HEIGHT || Math.round(width*9/16));
    if(!Number.isInteger(height) || height<200)throw Error('Invalid viewport height');
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor:dpr });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/*', route => {
      const file = new URL(route.request().url()).pathname;
      if (file === '/') return route.fulfill({ body: '<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>', contentType: 'text/html' });
      if (file.startsWith('/assets/')) return route.fulfill({ path: path.join(__dirname, '../../public', file) });
      return route.abort();
    });
    await page.goto(giants || formation || status ? 'http://battle.test/?foundry=1' : 'http://battle.test/');
    await page.addScriptTag({ content: src, type: 'module' });
    await page.waitForFunction(() => !!window.prepare, null, { timeout: 180000 });
    if (giants) {
      const ids = await page.evaluate(args => window.prepare(...args), [map, seed, process.argv.slice(3)]);
      await page.waitForFunction(() => window.ready(), null, { timeout: 180000 });
      await page.waitForLoadState('networkidle');
      await page.exposeFunction('storeFrame', (id, i, data) => {
        const file = path.join(out, id, String(i).padStart(4, '0') + '.jpg');
        fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      });
      const sub = Number(process.env.SUBFRAMES || 1);
      if (!Number.isInteger(sub) || sub < 1 || sub > 12) throw Error('Expected 1..12 subframes');
      for (const id of ids) {
        fs.mkdirSync(path.join(out, id), { recursive: true });
        const quick = process.env.QUICK === '1';
        const angle = process.env.GIANT_VIEW || 'profile';
        if (!['profile','front','overhead','mechanism'].includes(angle)) throw Error('Invalid GIANT_VIEW');
        const stats = await page.evaluate(args => window.film(...args), [id, seed, quick, sub, angle]);
        if (errors.length) throw Error(errors.join('\n'));
        fs.writeFileSync(path.join(out, id, 'stats.json'), JSON.stringify(stats, null, 2));
        console.log(id, stats[(quick ? 1 : 10)*sub]);
      }
      return;
    }
    const units = await page.evaluate(args => window.prepare(...args), [map, seed, tick, formation, {preroll, quality, focus, armies, torchbug, status, survey, top, watch}]);
    if(watch?.some(id=>id>=units))throw Error('WATCH includes a unit outside this lineup');
    await page.waitForFunction(() => window.ready(), null, { timeout: 180000 });
    await page.waitForLoadState('networkidle');
    fs.mkdirSync(out, { recursive: true });
    const results = [];
    if(survey==='lenses'){
      for(const name of await page.evaluate(()=>window.studyLenses())) {
        const {stats,data}=await page.evaluate(args=>window.recordLens(...args),[name,preroll]);
        if(errors.length)throw Error(errors.join('\n'));
        fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
        results.push({name,...stats});
        console.log(name,stats.tick,stats.camera);
      }
      fs.writeFileSync(path.join(out,'stats.json'),JSON.stringify({map,seed,units,width,height,dpr,quality,preroll,results},null,2));
      return;
    }
    const sub = formation ? 1 : Number(process.env.SUBFRAMES || (torchbug ? 2 : 1));
    if (!Number.isInteger(sub) || sub < 1 || sub > 12) throw Error('Expected 1..12 subframes');
    if (preroll) await page.evaluate(args=>window.roll(...args),[views[0],preroll]);
    if(survey==='lanes'){
      const report=await page.evaluate(n=>window.surveyClearance(n),frames);
      if(errors.length)throw Error(errors.join('\n'));
      fs.writeFileSync(path.join(out,'lanes.json'),JSON.stringify({map,seed,units,tick,frames,...report},null,2));
      console.log(report);
      if(!report.projectiles || report.failures)throw Error('Empty or obstructed fire lanes');
      return;
    }
    const keep=samples && new Set(samples);
    if(keep && samples.some(i=>!Number.isSafeInteger(i) || i<0 || i>=views.length*frames*sub))
      throw Error('Sample outside the requested footage');
    let index=0;
    for (const zoom of views) {
      if (formation) await page.evaluate(z => { window.capture(z, true); window.capture(z, true); }, zoom);
      for (let i = 0; i < frames*sub; i++) {
        const n=index++;
        const frame=await page.evaluate(args => window.capture(...args),
          [(i || (preroll && !n)) && !formation && zoom!=='valley' ? null : zoom, false, i%sub, sub, !keep || keep.has(n)]);
        if (errors.length) throw Error(errors.join('\n'));
        if(!frame)continue;
        const {stats,data}=frame;
        if(keep)stats.frame=n;
        fs.writeFileSync(path.join(out, String(n).padStart(4, '0') + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
        results.push(stats);
        console.log(stats);
      }
    }
    fs.writeFileSync(path.join(out, 'stats.json'), JSON.stringify({ map, seed, units, formation, preroll, quality, width, height, dpr, sub, views, focus, armies, torchbug, status, top, watch, results }, null, 2));
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
