// OUT=/tmp/roster node scripts/3d/roster.cjs [scout warlord broodmother ...]
// TEAM=0 (blue), 1 (red), both. VIEWS=close,top (also side,rear,tactical,duel,belly). FRAMES=8, WIDTH=640,
// VIEWS=belly FRAMES=17 AFTER=6 follows a cold launch below the wing for 14 ticks.
// SUBFRAMES=3 draws the three 60 Hz samples within each simulation frame.
// AFTER=0 shifts the clip by N ticks from first fire, to inspect a lock or reload.
// LOCK_CHECK=1 enforces one uninterrupted Annihilator channel, with
// all live samples on the bore. A complete kill with its afterglow:
// LOCK_CHECK=1 FRAMES=174 AFTER=82 VIEWS=duel node scripts/3d/roster.cjs titan:annihilator
// MAP=bastion, SEED=5, QUALITY=1. Override gun slots with e.g. scout:mg.
// Optional POSE_ONLY=1 performs the replays without drawing. MESA=0 disables
// automatic Mesa software rendering on Linux. Requires Playwright Chromium.
// Images are in OUT/chassis/team/view/0000.jpg etc. Each stats.json lists
// the primary discharge index (lead), tick, shot events and clip extents.
// top is a fitted overhead inspection. tactical keeps the ordinary distant
// battle lens for smaller units and permits their lower-detail meshes.
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const env = process.env;
  const out = env.OUT || 'roster-review';
  const frames = Number(env.FRAMES || 8), width = Number(env.WIDTH || 640);
  const sub = Number(env.SUBFRAMES || 1), after = Number(env.AFTER || 0);
  if (!Number.isInteger(sub) || sub < 1 || sub > 12) throw Error('Expected 1..12 subframes');
  const seed = Number(env.SEED || 5), quality = Number(env.QUALITY || 1);
  const teams = env.TEAM === 'both' ? [0,1] : [Number(env.TEAM || 0)];
  const angles = (env.VIEWS || 'close,top').split(',');
  // Spawn closer to the opponent to inspect short-range lay and the
  // geometry over the nose. The simulation still drives every pose.
  const separation=Number(env.SEPARATION||0);
  if(!Number.isFinite(separation)||separation<0)throw Error('Invalid starting separation');
  const poseOnly = env.POSE_ONLY === '1';
  if (![frames,width,seed,quality,after].every(Number.isSafeInteger) || after<0 || frames<1 || width<200 || quality<0 || quality>3 ||
      teams.some(s=>![0,1].includes(s)) || angles.some(v=>!['close','top','rear','side','tactical','duel','belly'].includes(v))) throw Error('Invalid capture options');
  const mesa = env.MESA === '1' || (env.MESA !== '0' && process.platform==='linux');
  const script = buildSync({
    entryPoints:[path.join(__dirname,'roster-scene.js')], bundle:true,format:'esm',write:false,
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath:env.CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    env:mesa ? {...env, EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'} : env,
    args:mesa ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'] : [],
  });
  try {
    const page = await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
    await page.route('**/*',route=>{
      const file = new URL(route.request().url()).pathname;
      if (file === '/') return route.fulfill({body:'<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>',contentType:'text/html'});
      if (file.startsWith('/assets/')) return route.fulfill({path:path.join(__dirname,'../../public',file)});
      return route.abort();
    });
    await page.goto('http://battle.test/?foundry=1');
    await page.addScriptTag({content:script,type:'module'});
    await page.waitForFunction(()=>!!window.prepare,null,{timeout:180000});
    const ids = await page.evaluate(map=>window.prepare(map),env.MAP||'bastion');
    await page.waitForFunction(()=>window.ready(),null,{timeout:180000});
    await page.waitForLoadState('networkidle');
    const selected = process.argv.slice(2);
    for (const key of selected.length ? selected : ids) {
      if (!ids.includes(key.split(':')[0]) || !/^[a-z0-9]+(:[a-zA-Z0-9,]+)?$/.test(key)) throw Error('Unknown chassis '+key);
      for (const team of teams) {
        const dir = path.join(out,key,String(team)), result = {};
        const start = Date.now();
        for (const angle of angles) {
          if (env.VERBOSE) console.log('Recording',key,team,angle);
          const args = {key,team,angle,seed,quality,frames,sub,poseOnly,after,separation,zoom:1};
          let shot = await page.evaluate(o=>window.film(o),args);
          // Long strides and moving barrels can leave the initial frame.
          // Retry the entire take at a single wider focal length so the
          // camera never pumps in time with the operator or gun recoil.
          if (angle !== 'tactical') {
            const reach = Math.max(...shot.frames.flatMap(f=>f.extent.map(Math.abs)));
            if (reach > .96) {
              args.zoom = .90 / reach;
              shot = await page.evaluate(o=>window.film(o),args);
            }
          }
          if (errors.length) throw Error(errors.join('\n'));
          if (env.LOCK_CHECK==='1') {
            let streak=0, last, seed;
            for(const [i,f] of shot.frames.entries()) {
              if(!f.cutter)throw Error('LOCK_CHECK requires an Annihilator primary');
              if(f.cutter.lock===undefined || f.targetHp<=0)continue;
              const rays=f.cutter.beams.filter(r=>r.power>0);
              const ray=rays[0];
              if(rays.length!==1 || ray.power<.88 || ray.error>.0001 || ray.alignment<.99999 ||
                (last!==undefined && (last+1!==i || ray.seed!==seed)))
                throw Error(key+' '+angle+' lost lock at tick '+f.tick+': '+JSON.stringify(f.cutter));
              last=i; seed=ray.seed; streak++;
            }
            if (!streak) throw Error(key+' no live beam in clip');
            console.log(key,angle,streak,'frames of uninterrupted lock');
          }
          result[angle] = shot;
          fs.mkdirSync(path.join(dir,angle),{recursive:true});
          shot.frames.forEach((f,i)=>{
            if (!f.image) return;
            fs.writeFileSync(path.join(dir,angle,String(i).padStart(4,'0')+'.jpg'),Buffer.from(f.image.split(',')[1],'base64'));
            delete f.image;
          });
        }
        fs.writeFileSync(path.join(dir,'stats.json'),JSON.stringify(result,null,2));
        const samples = Object.values(result).flatMap(r=>r.frames);
        const held = samples.filter(f=>f.withheld.length || f.shot.some(e=>e.blocked)).length;
        const cropped = samples.filter(f=>f.clipped || f.extent.some(x=>Math.abs(x)>1)).length;
        const offsets = samples.flatMap(f=>f.launches.map(p=>p.error)).filter(Number.isFinite);
        const miss = offsets.length ? Math.max(...offsets).toFixed(5) : 'n/a';
        console.log(key,'team',team,'tick',result[angles[0]].tick,'held',held,'cropped',cropped,'marker error',miss,((Date.now()-start)/1e3).toFixed(2)+'s');
      }
    }
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
