// Fixed lenses over a single seeded deployment. Step a tick per camera
// and keep all launches and landings on the normal battle clock.
import { Vector3 } from 'three';
import { view, battle } from './battle-scene.js';
import { DT } from '../../src/shared/sim/types.ts';

const canvas=document.querySelector('canvas');
const eyes={
  board:[1,48,46,0], boardmed:[2.2,48,69,0], boardclose:[8.5,47,65,-.6],
  fit:[1,48,46,0], top:[1.06,48,46,0], tactical:[2.15,48,46,0],
  close:[5.2,48,53,-.5], hero:[11,43,59,.24], edge:[5.1,8,52,-1.4],
  horizon:[8,34,56,.1,.86,1.65], rim:[8,11,55,.86,.90,1.4],
  sun:[8,40,45,-.955,1,2.1], cross:[8,55,54,1.51,1,1.61],
  advance:[11,32,50,-.88,.8,.7], deck:[15,50,57,1.98,.93,1.3],
  keys:[10,58,51,2.16,.9,1.4], west:[7,41,42,-.56,.36,1.2],
};
window.studyLenses=()=>Object.keys(eyes);
window.recordLens=(name,preroll)=>{
  if(name==='fit' && preroll)window.roll(2.15,preroll);
  const [zoom,x,z,yaw,low=0,height=0]=eyes[name];
  view.setDirector(false);
  view.setTilt(name!=='top');
  view.cam.tyaw=view.cam.yaw=yaw;
  view.focusOn(x,z,zoom,true);
  let frame;
  if(name.startsWith('board')) {
    view.drawBoard(window.formationAtStart,{showZone:true},1.35);
    frame={data:canvas.toDataURL('image/jpeg',.97),stats:{units:window.formationAtStart.length}};
  } else {
    view.lowTake=low;
    view.lensHeight=height;
    view.camAt[0]=NaN;
    frame=window.capture(null);
  }
  frame.stats.camera=view.camera.position.toArray();
  frame.stats.k=view.cam.k;
  return frame;
};

// Survey the submitted projectile centers and 21 positions along every
// visible beam against the same triangulated bed under the wheels.
window.surveyClearance=(ticks)=>{
  const report={projectiles:0,beams:0,minimum:null,failures:0,examples:[]};
  const ground=(x,z)=>view.surface?.height(x,z)??0;
  const check=(kind,id,x,y,z)=>{
    const margin=y-ground(x,z);
    if (!Number.isFinite(margin))throw Error('Invalid elevation at tick '+battle.tick);
    report.minimum=Math.min(margin,report.minimum??Infinity);
    if (margin>=-.002)return;
    report.failures++;
    if(report.examples.length<20)report.examples.push({tick:battle.tick,kind,id,x,y,z,margin});
  };
  const render=view.render;
  const beams=view.fx.group.getObjectByName('beam-ribbons');
  if(!beams)throw Error('Cannot find beam ribbon batch');
  const a=new Vector3(),b=new Vector3(),p=new Vector3();
  view.render=()=>{view.syncCamera();view.layer.flush(view.camera);};
  try {
    for(let n=0;n<ticks&&!battle.done;n++) {
      battle.step();
      view.pushEvents(battle.events);
      view.drawBattle(battle,DT);
      for(const [id,r] of view.projRec) {
        report.projectiles++;
        check(r.mod??r.kind,id,r.px,r.lastH,r.py);
      }
      if(!beams.visible)continue;
      const g=beams.geometry;
      for(let i=0;i<g.instanceCount;i++) {
        a.fromBufferAttribute(g.getAttribute('iA'),i);
        b.fromBufferAttribute(g.getAttribute('iB'),i);
        report.beams++;
        for(let j=0;j<=20;j++) {
          p.lerpVectors(a,b,j/20);
          check('beam',i,p.x,p.y,p.z);
        }
      }
    }
  } finally { view.render=render; }
  return report;
};
