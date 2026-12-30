// Build-time book of transparent starter portraits. Keep unit art tied
// to actual loadouts, including their magazine and current running gear.
import * as T from 'three';
import { STARTER_DESIGNS } from '../../src/shared/starters.ts';
import { buildFoundryUnit } from '../../src/client/proto3d/foundry/index.ts';
import { loadSurfaceTextures, surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';

const renderer = new T.WebGLRenderer({alpha:true,antialias:true});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const width=288, height=216, columns=7;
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
book.height=Math.ceil(STARTER_DESIGNS.length/columns)*height;
const paper=book.getContext('2d',{willReadFrequently:true});
paper.imageSmoothingQuality='high';
const frames={};

function portrait(d,i){
  const shadow=new T.Mesh();
  const unit=buildFoundryUnit(d,0,false,()=>shadow);
  shadow.removeFromParent();
  unit.animate(0,0,0);
  const {root}=unit;
  root.traverse(o=>{
    if(o.isMesh && !o.material.transparent) o.castShadow=o.receiveShadow=true;
  });
  // Look along the leading quarter. The open top of the weapon stays
  // readable between the far track and the nearer shoulder.
  if (d.chassis==='riot') {
    // Separate the two booms in projection. Pointing down the nose
    // hides both muzzles inside the outline of the glacis.
    root.rotation.set(.65,-.56,0);
    for (const gun of unit.turrets) {
      if (gun.host===undefined) gun.yaw.rotation.y=1.28;
      gun.pitch.rotation.z=.19;
    }
  } else root.rotation.set(.55,-.69,0);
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
  frames['0:unit:'+d.chassis+':'+d.mobility+':'+d.mounts.join(',')]=[x+l-1,y+t-1,r-l+3,b-t+3];
  scene.remove(root);
  root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
}

loadSurfaceTextures();
window.ready=surfaceDetailReady;
window.list=STARTER_DESIGNS.map(d=>d.id);
window.pose=i=>portrait(STARTER_DESIGNS[i],i);
window.sheet=()=>({frames,image:book.toDataURL('image/webp',.92)});
