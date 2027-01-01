// OUT=/tmp/beams node scripts/3d/beam-drill.cjs annihilator laser plasma
// SAMPLES=-1,0,2,5 or SAMPLES=-3:18 selects 60 Hz frames relative to the
// first firing tick. Default: pre-fire, release, active and next shot/fade.
// Set SCALE, YAW (radians), SEED or WIDTH to repeat a specific camera.
// SPAN=30 fixes the view width in field cells across different guns.
// ORBIT=.4 turns through .4 radians about YAW. PUSH=1.2 ends at 1.2x
// zoom. CLEAN=1 hides the HUD. LOW=.5 blends toward the action lens.
// --all covers the optical and rail fixtures, --arsenal every live weapon.
// HULL=bastion or TARGET=warlord:,plasma,cannon overrides the loadout.
// MAP=plains ORIGIN=30,68 checks contact across the western shoulder.
// SEPARATION=9 puts the opponent nine cells upfield for a close duel.
// TIMING=hit or kill offsets SAMPLES from the first contact or takedown.
// TAKE=muzzle, exchange, overhead or impact. QUALITY=0..3 checks bloom
// against the game's cheaper direct path as well as the full HDR view.
const { chromium }=require('playwright');
const { buildSync }=require('esbuild');
const fs=require('node:fs'), path=require('node:path');

function selection(spec){
  if(!spec)return;
  if(/^-?\d+:-?\d+$/.test(spec)){
    const [lo,hi]=spec.split(':').map(Number);
    if(hi>=lo && hi-lo<=600)return Array.from({length:hi-lo+1},(_,i)=>lo+i);
  }else if(/^-?\d+(,-?\d+)*$/.test(spec))return spec.split(',').map(Number);
  throw Error('SAMPLES requires integer frame offsets or an inclusive range');
}

async function main(){
  const env=process.env, out=env.OUT||'beam-review', width=Number(env.WIDTH||704);
  const take=env.TAKE||'muzzle', quality=Number(env.QUALITY??1);
  if(!['muzzle','exchange','overhead','impact'].includes(take)||![0,1,2,3].includes(quality))throw Error('Invalid TAKE or QUALITY');
  const seed=Number(env.SEED||13), yaw=Number(env.YAW||(take==='muzzle'?-2.13:take==='impact'?-.89:-1.47)), scale=Number(env.SCALE||1);
  const samples=selection(env.SAMPLES);
  const setup={hull:env.HULL,enemy:env.TARGET,timing:env.TIMING??'fire',level:Number(env.LEVEL??1),
    map:env.MAP,origin:env.ORIGIN?.split(',').map(Number),
    separation:env.SEPARATION===undefined ? undefined : Number(env.SEPARATION)};
  if(setup.origin && (setup.origin.length!==2 || !setup.origin.every(Number.isFinite)))
    throw Error('ORIGIN needs x,y in field cells');
  if(setup.separation!==undefined && !(setup.separation>0 && setup.separation<=(setup.origin?.[1]??52)))
    throw Error('SEPARATION must put the opponent on the field');
  if(!['fire','hit','kill'].includes(setup.timing) || !Number.isSafeInteger(setup.level) || setup.level<1)
    throw Error('Invalid TIMING or LEVEL');
  const span=env.SPAN===undefined?undefined:Number(env.SPAN);
  const lens={orbit:Number(env.ORBIT??0),push:Number(env.PUSH??1),low:Number(env.LOW??0),clean:env.CLEAN==='1'};
  if(!Number.isFinite(lens.orbit)||!Number.isFinite(lens.push)||lens.push<=0||
    !(lens.low>=0&&lens.low<=1))throw Error('Invalid ORBIT, PUSH or LOW');
  if(span!==undefined && !(span>0&&Number.isFinite(span)))throw Error('Invalid SPAN');
  if(!Number.isInteger(width)||width<200||!Number.isSafeInteger(seed)||!Number.isFinite(yaw)||
     !(scale>0&&Number.isFinite(scale))||samples?.some(f=>!Number.isSafeInteger(f)||f>600))throw Error('Invalid capture settings');
  const src=buildSync({entryPoints:[path.join(__dirname,'beam-scene.js')],bundle:true,format:'esm',write:false}).outputFiles[0].text;
  const browser=await chromium.launch({executablePath:env.CHROMIUM,
    args:env.MESA?['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']:[]});
  try{
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{
      if(msg.type()==='error'&&/shader|webgl/i.test(msg.text()))errors.push(msg.text());
    });
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname;
      if(file==='/')return route.fulfill({body:'<!doctype html><body style="margin:0"><canvas style="display:block;width:100vw;height:100vh"></canvas>',contentType:'text/html'});
      if(file.startsWith('/assets/'))return route.fulfill({path:path.join(__dirname,'../../public',file)});
      return route.abort();
    });
    await page.goto('http://battle.test/?foundry=1');
    await page.addScriptTag({content:src,type:'module'});
    await page.waitForFunction(()=>window.weapons);
    const weapons=await page.evaluate(()=>window.weapons);
    const ids=process.argv[2]==='--all'?await page.evaluate(()=>window.optics):
      process.argv[2]==='--arsenal'?weapons:process.argv[2]?process.argv.slice(2):['laser'];
    await page.exposeFunction('saveShot',(id,f,data)=>{
      fs.writeFileSync(path.join(out,id,String(f)+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
    });
    for(const id of ids){
      if(!weapons.includes(id))throw Error('Choose a weapon from '+weapons.join(', '));
      fs.mkdirSync(path.join(out,id),{recursive:true});
      const plan=await page.evaluate(args=>window.lineup(...args),[id,seed,setup]);
      await page.waitForFunction(()=>window.ready(),null,{timeout:180000});
      if(id===ids[0])await page.waitForLoadState('networkidle');
      // The ram approaches the outside of the far foot. A gun-side lens
      // shoots through the opposite ankle and hides the entire Scout.
      const angle=id==='ram'&&take==='muzzle'&&!env.YAW?1.17:yaw;
      const frames=await page.evaluate(args=>window.record(...args),[id,plan,samples,angle,scale,take,quality,span,false,lens]);
      if(errors.length)throw Error(errors.join('\n'));
      fs.writeFileSync(path.join(out,id,'stats.json'),JSON.stringify({id,seed,width,yaw:angle,scale,span,take,quality,lens,...plan,frames},null,2));
      console.log(id,plan.chassis,'tick',plan.first,'frames',frames.map(f=>f.f).join(', '));
    }
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
