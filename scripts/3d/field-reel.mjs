// Record sets of three drill vehicles with simultaneous close and overhead
// cameras. Uses the same gameplay replay and inspection lenses as roster.cjs.
// OUT=/tmp/roster node scripts/3d/field-reel.mjs capture [1 2 ... 15]
// OUT=/tmp/roster node scripts/3d/field-reel.mjs check
// OUT=/tmp/roster node scripts/3d/field-reel.mjs encode
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../../src/shared/parts.ts';

const rows=[
  ['plains','scout petrel raider'],
  ['bastion','mantis crab riot'],
  ['basin','carriage jackal mastiff'],
  ['plains','aegis hunter striker'],
  ['bastion','strider arachnid monitor'],
  ['steppe','warden bastion juggernaut'],
  ['basin','longarm centipede siegeplat'],
  ['bastion','warlord colossus scorpion'],
  ['plains','drone saucer interceptor'],
  ['steppe','gunship heavyheli strikejet'],
  ['basin','deltawing bomberhull stratobomber'],
  ['bastion','strategic superfortress carrier'],
  ['plains','goliath broodmother leviathan'],
  ['steppe','dreadnought lance monolith'],
  ['bastion','citadel arachne titan'],
];
const root=fileURLToPath(new URL('../..',import.meta.url));
const fits=fs.readFileSync(path.join(root,'docs/wip/roster.txt'),'utf8').trim().split(/\s+/);
const byChassis=new Map(fits.map(k=>[k.split(':')[0],k]));
const shots=rows.map(([map,ids])=>({map,keys:ids.split(' ').map(id=>byChassis.get(id))}));
assert.deepEqual(shots.flatMap(s=>s.keys).sort(),[...fits].sort(),'Include each inspection fit once');

const width=576, height=324, ticks=66, sub=2, fps=sub*20, count=ticks*sub;
const indices=process.argv.slice(3).map(i=>Number(i)-1);
if(!indices.length)indices.push(...shots.keys());
for(const i of indices)assert.ok(Number.isInteger(i) && shots[i],'Use rows 1 through '+shots.length);
const action=process.argv[2];
if(!process.env.OUT || !['capture','check','encode'].includes(action))
  throw Error('Set OUT to a work directory. Choose capture, check or encode.');
const out=path.resolve(process.env.OUT);
fs.mkdirSync(out,{recursive:true});
const folder=key=>path.join(out,key,'0');

function record({map,keys}){
  const env={...process.env,MAP:map,WIDTH:String(width),FRAMES:String(ticks),SUBFRAMES:String(sub),AFTER:'9',
    TEAM:'0',VIEWS:'close,top',SEED:'5',QUALITY:'1',OUT:out,VERBOSE:'1'};
  execFileSync(process.execPath,['scripts/3d/roster.cjs',...keys],{cwd:root,env,stdio:'inherit'});
}

const total={frames:0,triggers:0,launches:0,maxError:0};
function inspect({map,keys}){
  return keys.map(key=>{
    const dir=folder(key);
    const {close,top}=JSON.parse(fs.readFileSync(path.join(dir,'stats.json'),'utf8'));
    const shotLog=s=>s.frames.map(f=>[f.tick,f.offset,f.shot]);
    assert.deepEqual(shotLog(close),shotLog(top),key+' changed between lenses');
    for(const view of [close,top]){
      assert.equal(view.map,map,key);
      assert.equal(view.fps,fps,key);
      assert.equal(view.frames.length,count,key);
      assert.equal(view.lead,48,key);
      for(const [i,f] of view.frames.entries()){
        const label=key+' '+view.angle+' '+i;
        assert.ok(Math.abs(f.pixelsPerCell-view.frames[0].pixelsPerCell)<.0001,'Lens drift '+label);
        assert.ok(!f.clipped && f.extent.every(x=>Math.abs(x)<=1),'Out of view '+label);
        assert.ok(!f.withheld.length && !f.shot.some(s=>s.blocked),'Blocked '+label);
        if(process.env.POSE_ONLY!=='1'){
          const file=path.join(dir,view.angle,String(i).padStart(4,'0')+'.jpg');
          assert.ok(fs.statSync(file).size>1024,'Missing frame '+label);
        }
        total.frames++;
        if(view===close)total.triggers+=f.shot.length;
        for(const p of f.launches)if(Number.isFinite(p.error)){
          assert.ok(p.error<.0001,'Bore error '+label);
          total.maxError=Math.max(total.maxError,p.error);
          if(view===close)total.launches++;
        }
      }
    }
    const chassis=CHASSIS_BY_ID.get(close.design.chassis);
    const weapons=new Map();
    for(const m of close.design.mounts){
      const def=MODULE_BY_ID.get(m);
      if(def?.kind==='weapon')weapons.set(def.name,(weapons.get(def.name)??0)+1);
    }
    const size=chassis.footprint??[chassis.size,chassis.size];
    return {name:chassis.name, footprint:size.map(n=>n*5).join(' × ')+' m',
      loadout:[...weapons].map(([label,n])=>(n>1?n+'× ':'')+label).join('  ·  ')};
  });
}

if(action==='capture')for(const i of indices)record(shots[i]);
const captions=indices.map(i=>inspect(shots[i]));
console.log(total);
if(action==='encode')await encode();

// Use the same shipped faces as the game. Each column has its own
// label on the gutter between the two views, leaving both images intact.
async function labels(){
  const { chromium }=await import('playwright');
  const faces=['barlow-condensed-latin-700-normal','barlow-latin-600-normal'].map(name=>
    fs.readFileSync(path.join(root,'public/assets/fonts',name+'.woff2')).toString('base64'));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM ||
    (fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
  try{
    const page=await browser.newPage();
    await page.evaluate(async fonts=>{
      for(const [i,font] of fonts.entries()){
        const face=new FontFace('label'+i,'url(data:font/woff2;base64,'+font+')');
        document.fonts.add(await face.load());
      }
    },faces);
    for(const [j,i] of indices.entries()){
      const image=await page.evaluate(({row,info,w})=>{
        const canvas=document.createElement('canvas');
        canvas.width=3*w+8;canvas.height=64;
        const ctx=canvas.getContext('2d');
        ctx.fillStyle='#090e12';ctx.fillRect(0,0,canvas.width,canvas.height);
        for(const [k,unit] of info.entries()){
          ctx.save();
          ctx.translate((w+4)*k,0);
          ctx.fillStyle='#121d25';ctx.fillRect(0,0,w,64);
          ctx.fillStyle='#dfad63';ctx.fillRect(0,0,4,64);
          ctx.font='31px label0';
          ctx.fillText(String(3*row+k+1).padStart(2,'0'),17,42);
          ctx.fillStyle='#3b484e';ctx.fillRect(59,12,1,40);
          ctx.font='28px label0';ctx.fillStyle='#f2f2ec';
          ctx.fillText(unit.name.toUpperCase(),76,29);
          ctx.font='17px label1';ctx.fillStyle='#afc8d7';
          ctx.fillText(unit.loadout,76,52,w-88);
          ctx.textAlign='right';ctx.fillStyle='#b9c5c7';
          ctx.fillText(unit.footprint,w-16,26);
          ctx.restore();
        }
        return canvas.toDataURL('image/png').split(',')[1];
      },{row:i,info:captions[j],w:width});
      fs.writeFileSync(path.join(out,'strip-'+i+'.png'),Buffer.from(image,'base64'));
    }
  }finally{await browser.close();}
}

async function encode(){
  await labels();
  const ffmpeg=args=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{cwd:out,stdio:'inherit'});
  const takes=[], chapters=[';FFMETADATA1','title=Ironclad Assembly · Chassis in motion'];
  const index=['| Start | Vehicle and weapon fit | Footprint |','| --- | --- | --- |'];
  for(const i of indices){
    const {keys}=shots[i];
    const units=captions[takes.length], start=takes.length*count;
    const title=units.map(unit=>unit.name).join(' · ');
    chapters.push('[CHAPTER]','TIMEBASE=1/'+fps,'START='+start,'END='+(start+count),'title='+title);
    for(const unit of units)index.push('| '+(start/fps).toFixed(1)+' s | **'+unit.name+'** · '+unit.loadout+' | '+unit.footprint+' |');
    const args=[],layout=[];
    for(const [line,angle] of ['close','top'].entries())for(const [j,key] of keys.entries()){
      args.push('-framerate',String(fps),'-threads','1','-i',path.join(folder(key),angle,'%04d.jpg'));
      layout.push((width+4)*j+'_'+(height+64)*line);
    }
    layout.push('0_'+height);
    const filter=layout.map((_,index)=>'['+index+':v]format=yuv420p,setsar=1[v'+index+']').join(';')+
      ';'+layout.map((_,index)=>'[v'+index+']').join('')+
      'xstack=inputs='+layout.length+':shortest=1:fill=0x090e12:layout='+layout.join('|')+'[v]';
    const file='assembly-'+i+'.mp4';
    ffmpeg([...args,'-framerate',String(fps),'-loop','1','-i','strip-'+i+'.png',
      '-filter_complex_threads','2','-filter_complex',filter,'-map','[v]','-frames:v',String(count),'-an',
      '-c:v','libx264','-crf',process.env.CRF||'25','-preset','medium','-threads','3','-pix_fmt','yuv420p',file]);
    takes.push('file '+file);
  }
  fs.writeFileSync(path.join(out,'assembly.txt'),takes.join('\n')+'\n');
  fs.writeFileSync(path.join(out,'chapters.txt'),chapters.join('\n')+'\n');
  fs.writeFileSync(path.join(out,'index.md'),index.join('\n')+'\n');
  ffmpeg(['-f','concat','-safe','0','-i','assembly.txt','-f','ffmetadata','-i','chapters.txt',
    '-map','0:v','-map_metadata','1','-map_chapters','1','-c','copy','-movflags','+faststart','field-reel.mp4']);
  console.log(path.join(out,'field-reel.mp4'));
}
