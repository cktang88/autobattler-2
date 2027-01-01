// Build-time book of transparent starter portraits. Keep unit art tied
// to actual loadouts, including their magazine and current running gear.
import * as T from 'three';
import { CHASSIS, MODULES } from '../../src/shared/parts.ts';
import { frameDrive } from '../../src/shared/frames.ts';
import { serviceFits } from './service-fits.ts';
import { STARTER_DESIGNS } from '../../src/shared/starters.ts';
import { limitPitch } from '../../src/client/proto3d/pitchStops.ts';
import { cast } from '../../src/client/proto3d/foundry/metal.ts';
import { equipment } from '../../src/client/proto3d/foundry/equipment.ts';
import { buildGun } from '../../src/client/proto3d/foundry/guns.ts';
import { buildFoundryUnit } from '../../src/client/proto3d/foundry/index.ts';
import { loadSurfaceTextures, surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';

const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const sheet=new URLSearchParams(location.search).get('sheet');
const weapons=sheet==='weapons', parts=weapons||sheet==='equipment';
// An empty frame keeps its own running gear. No fitted gun should
// suggest that a payload is already included in the frame price.
const chassis=sheet==='chassis';
const items=chassis ? CHASSIS.map(c=>({
  id:c.id,name:c.name,chassis:c.id,mobility:frameDrive(c.id),mounts:c.mounts.map(()=>null),
})) : parts ? MODULES.filter(m=>(m.kind==='weapon')===weapons && !m.retired) : STARTER_DESIGNS;
const width=chassis?216:parts?320:288, height=parts?190:216, columns=weapons?9:7;
renderer.setSize(width*3,height*3,false);
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
camera.position.z=40;
const scene=new T.Scene();
const key=new T.DirectionalLight(0xffecd0,4.7);
key.position.set(4,7,3);
key.castShadow=true;
key.shadow.mapSize.set(1024,1024);
key.shadow.normalBias=.0035;
key.shadow.bias=-.00035;
const rim=new T.DirectionalLight(0xc5e7ff,5.9);
rim.position.set(-3,3,-4);
scene.add(key,rim,new T.HemisphereLight(0xdaebff,0xbbafb0,2.03));
const book=document.createElement('canvas');
book.width=columns*width;
book.height=Math.ceil(items.length/columns)*height;
const paper=book.getContext('2d',{willReadFrequently:true});
paper.imageSmoothingQuality='high';
const frames={};

// Extract the production gun after fitting. A raw, unmounted buildGun
// is missing the shaped mantlet, moving slide and class-specific scaling.
const preferred={
  shotgun:'riot',grenade:'riot',minigun:'riot',tesla:'riot',flechette:'riot',
  avenger:'goliath',annihilator:'citadel',massdriver:'citadel',stormcore:'arachne',
  atgm:'hunter',siege240:'broodmother',mlrs:'centipede',cannon:'warden',
};
function equipmentPortrait(m){
  const root=equipment(m.id,0);
  root.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(3,2.7,4),new T.Vector3(),root.up)).invert();
  return root;
}

function assembly(m){
  const choices=serviceFits.filter(d=>d.mounts.includes(m.id) && d.mounts.filter(Boolean).length===1);
  const d=choices.find(d=>d.chassis===preferred[m.id]) ?? choices[0];
  if(!d)throw Error('Missing production fit for '+m.id);
  const root=new T.Group();
  if (m.category==='bomb') {
    // Photograph the release cassette on its own. The hinged underside
    // and recessed doors belong to the airplane and conceal the stores.
    const cassette=cast(buildGun(m.id,0,false),0,false,'payload');
    cassette.scale.x=1.34;
    root.add(cassette);
  } else {
    const unit=buildFoundryUnit(d,0,false,()=>new T.Mesh());
    unit.animate(0,0,0);
    const part=unit.turrets[0].pitch;
    part.removeFromParent();
    part.position.set(0,0,0);
    part.rotation.set(0,0,0);
    root.add(part);
  }
  // View the front port quarter so launch tubes and the receiver are
  // both clear. Look slightly up into the release doors of a bomb rack.
  const rack=m.projectile==='rocket' || m.projectile==='missile';
  const slim=['mg','twinmg','hmg','autocannon','cannon75','sniper','lightrail'].includes(m.id);
  const view=new T.Vector3(rack?4.4:slim?5.64:3.5,m.category==='bomb'?-2.2:2.3,-4);
  root.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(view,new T.Vector3(),root.up)).invert();
  root.rotateOnWorldAxis(new T.Vector3(0,0,1),.11);
  return root;
}

// Camera elevation and azimuth, turret traverse and gun elevation, in radians.
// On a 55 px card the guns disappear against the roof. Show the Scouts'
// barrels in profile, separate paired weapons and elevate the AA batteries.
const starterPoses={
  'starter-buzzsaw':     [ .38,  .56,  1.08,  .13],
  'starter-torchbug':    [ .27,  .43,   .24,  .08],
  'starter-bulwark':     [ .28,  .79,   .53,  .13],
  'starter-skyguard':    [ .26,  .38,   .40,  .76],
  'starter-lancer':      [ .40,  .57,   .29,  .08],
  'starter-hunter':      [ .36,  .89,  -.05,  .32],
  'starter-riot':        [ .54,  .60,  -.54,  .27],
  'starter-skywall':     [ .27,  .34,   .77,  .73],
  'starter-dynamo':      [ .47,  .70,   .90,  .19],
  'starter-quake':       [ .37,  .41,   .65,  .04],
  'starter-rotary':      [ .41,  .43,   .91,  .12],
  'starter-darts':       [ .55,  .51,   .24,  .09],
  'starter-barrage':     [ .43,  .49,  1.17,  .45],
  'starter-firestorm':   [ .27,  .61,  -.23,  .71],
  'starter-stormcaller': [ .53,  .32,   .36,  .08],
  'starter-ironclad':    [ .53,  .32,   .36,  .08],
  'starter-aegiswall':   [ .35,  .85,   .44,  .16],
  'starter-mastiff':     [ .26,  .37,   .24,  .02],
  'starter-specter':     [ .49,  .81,   .37,  .07],
};

function starter(d){
  const shadow=new T.Mesh();
  const unit=buildFoundryUnit(d,0,false,()=>shadow);
  shadow.removeFromParent();
  unit.animate(0,0,0);
  const {root}=unit;
  const pose=starterPoses[d.id];
  if (pose) {
    const [tilt,quarter,train,elevation]=pose;
    root.rotation.set(tilt,-quarter,0);
    for (const gun of unit.turrets) {
      if (!gun.muzzles.length) continue;
      // The second gun already follows the common race. Use the firing
      // joint so the Riot's receivers rise with their rocker arms.
      if (gun.host===undefined) gun.yaw.rotation.y=train;
      limitPitch(gun,elevation,true);
      const yaw=gun.yaw.rotation.y;
      if (gun.atStop || (gun.sweep && (yaw<gun.sweep[0] || yaw>gun.sweep[1])))
        throw Error('Portrait exceeds mount stops for '+d.id);
    }
  } else if (d.chassis==='riot') root.rotation.set(.65,-.56,0); // empty frame
  else root.rotation.set(.55,-.69,0);
  return root;
}

function portrait(d,i){
  const root=weapons?assembly(d):parts?equipmentPortrait(d):starter(d);
  root.traverse(o=>{
    if(o.isMesh && !o.material.transparent) o.castShadow=o.receiveShadow=true;
  });
  const box=new T.Box3().setFromObject(root,true);
  const size=box.getSize(new T.Vector3());
  const k=Math.min((width-10)/size.x,(height-10)/size.y);
  const center=box.getCenter(new T.Vector3());
  root.position.sub(center);
  root.scale.multiplyScalar(k/width);
  root.position.multiplyScalar(k/width);
  camera.left=-.5; camera.right=.5;
  camera.top=.5*height/width; camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
  const sun=key.shadow.camera;
  sun.left=sun.bottom=-1.25;sun.right=sun.top=1.25;
  sun.near=.01;sun.far=14;sun.updateProjectionMatrix();
  scene.add(root);
  renderer.render(scene,camera);
  const x=i%columns*width,y=Math.floor(i/columns)*height;
  paper.drawImage(renderer.domElement,x,y,width,height);
  const data=paper.getImageData(x,y,width,height).data;
  let l=width,r=0,t=height,b=0;
  for(let j=0;j<data.length;j+=4)if(data[j+3]>10){
    const u=(j/4)%width,v=Math.floor(j/(width*4));
    l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
  }
  if(l<1 || r>=width-1 || b>=height-1 || t<1 || r-l<10 || b-t<10)
    throw new Error('Invalid portrait bounds for '+d.id+' '+[l,t,r,b]);
  const id=chassis?'0:chassis:'+d.id:parts?'0:module:'+d.id:'0:unit:'+d.chassis+':'+d.mobility+':'+d.mounts.join(',');
  frames[id]=[x+l-1,y+t-1,r-l+3,b-t+3];
  scene.remove(root);
  root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
}

loadSurfaceTextures();
window.ready=surfaceDetailReady;
window.list=items.map(d=>d.id);
window.pose=i=>portrait(items[i],i);
window.sheet=()=>({frames,image:book.toDataURL('image/webp',.92)});
