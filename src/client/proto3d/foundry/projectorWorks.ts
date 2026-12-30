import * as T from 'three';
import { makeShell, type Point, type Surface } from './hulls.ts';
import { millShell } from './bipedShell.ts';

type Metal=Surface|'ion';
type Lathe=[x:number,radius:number];
const tau=Math.PI*2;

// Axial dimensions are thousandths of the weapon's reach. Both radial
// axes are thousandths of its bearing diameter, so the glass stays round.
export function projectorWorks(far:boolean){
  const gun=new T.Group(), slide=new T.Group();
  slide.name='recoil';
  gun.add(slide);

  function terminal(y:number,z:number){
    const o=new T.Object3D();
    o.name='muzzle';
    o.position.set(1,y*.001,z*.001);
    slide.add(o);
  }
  // Flat plates have broken edges baked at assembly time. Keep turned
  // surfaces indexed, with continuous normals around the circumference.
  function section(parent:T.Group,act?:number[]){
    const {tools,finish}=makeShell(far);
    const {sides}=millShell(tools,far);
    function fit(o:T.Object3D){
      if(act && !far)o.userData.machine=act;
      parent.add(o);
    }
    function mesh(tag:Metal,g:T.BufferGeometry,y=0,z=0){
      const obj=new T.Mesh(g);
      obj.name=tag;
      obj.position.set(0,.001*y,.001*z);
      fit(obj);
      return obj;
    }
    function turn(tag:Metal,y:number,z:number,profile:Lathe[],n=32,center=0,span=tau){
      const pts=profile.map(([x,r])=>new T.Vector2(r*.001,x*.001));
      const seg=far ? Math.max(3,Math.ceil(n*.3)) : n;
      const g=new T.LatheGeometry(pts,seg,center-span/2,span).rotateZ(-Math.PI/2);
      return mesh(tag,g,y,z);
    }
    function band(tag:Metal,y:number,z:number,x:number,b:number,r:number,lip=2,n=28){
      const d=Math.min((b-x)*.28,lip);
      turn(tag,y,z,far?[[x,r-4],[x,r],[b,r],[b,r-4]]:
        [[x,r-5],[x,r-d],[x+d,r],[b-d,r],[b,r-d],[b,r-5]],n);
    }
    // Cast a free-standing crescent. End sections include the machined
    // return lips. The two axial ends can have quite different rake.
    function casing(tag:Surface,y:number,z:number,a:number,span:number,profile:Lathe[],
                    skew=0,n=Math.ceil(span*7)){
      const steps=far?Math.max(2,Math.ceil(n*.34)):n;
      // The profiles can start on either return lip. A clockwise loop
      // in (x,r) swept in increasing angle would face into the jacket,
      // hiding the entire outer wall with the field's front-side paint.
      let area=0;
      for(let j=0;j<profile.length;j++){
        const [x,r]=profile[j],[nextX,nextR]=profile[(j+1)%profile.length];
        area+=x*nextR-r*nextX;
      }
      const reverse=area*span<0;
      tools.shell(tag,Array.from({length:steps+1},(_,j)=>{
        const i=reverse ? steps-j : j;
        const angle=a+(i/steps-.5)*span,c=Math.cos(angle),s=Math.sin(angle);
        const shift=skew*(i/steps-.5);
        return profile.map(([x,r])=>[(x+shift)*.001,(y+r*c)*.001,(z+r*s)*.001]);
      }));
    }
    function conduit(tag:Metal,r:number,pts:Point[],n=pts.length*2){
      if(far)return;
      const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p).multiplyScalar(.001)));
      mesh(tag,new T.TubeGeometry(path,n,r*.001,8));
    }
    function seal(){
      for(const obj of [...finish().children]){
        if(obj.name==='light') obj.name='ion';
        fit(obj);
      }
    }
    return {...sides(),sides,turn,band,mesh,casing,conduit,seal};
  }
  return {gun,slide,far,terminal,section};
}
export type Projector=ReturnType<typeof projectorWorks>;

// The elevation bearing is continuous through the receiver. The rails on
// either side carry the current source, coolant couplings and fan decks.
export function receiver(rig:Projector,kind:'lens'|'fork'|'tower'){
  const {far,gun,section}=rig;
  const m=section(gun);
  const w=kind==='fork'?175:kind==='tower'?178:187;
  m.stock('recess',[[-329,-82,61,98],[-253,-137,117,w-26],[-55,-141,134,w-22],
    [136,-114,97,w-39],[313,-60,59,83]],.34);
  m.stock('steel',[[-291,-117,-55,97],[-147,-171,-83,w-32],
    [88,-154,-71,w-38],[231,-88,-55,86]],.31);
  m.rod('steel',[0,0,-w-5],[0,0,w+5],114,114,far?9:32);
  m.stock('armor',[[-327,39,79,102],[-253,77,162,w-57],
    [-88,112,184,w-69],[46,96,169,w-83],[141,81,123,68]],.25);
  for(const side of [-1,1]){
    const t=m.sides(side);
    t.stock('armor',[[-323,-48,68,31,99],[-215,-111,104,42,w-39],
      [-96,-104,131,44,w-36],[23,-66,142,37,w-43],[144,-41,88,31,w-49]],.34);
    t.stock('steel',[[-245,-102,-65,33,w-48],[-127,-146,-88,29,w-19],
      [62,-135,-80,32,w-42],[207,-62,-37,27,110]],.27);
    t.rod('steel',[0,0,w],[0,0,w+15],98,88,far?9:32);
    if(far) continue;
    t.rod('trim',[0,0,w+13],[0,0,w+19],74,70,28);
    t.rod('recess',[0,0,w+18],[0,0,w+23],59,54,26);
    t.rod('steel',[0,0,w+22],[0,0,w+26],39,37,20);
    for(let i=0;i<8;i++){
      const c=Math.cos(i*Math.PI/4)*82,s=Math.sin(i*Math.PI/4)*82;
      t.rod('recess',[c,s,w+14],[c,s,w+17],5,5,7);
    }
    // The rear plate slides into a return beneath the fan cover.
    t.panel('steel',w-2,8,[[-245,-59],[-128,-91],[-102,-40],[-123,76],[-205,81],[-244,45]]);
    t.panel('recess',w+5,5,[[-222,-38],[-138,-53],[-130,-34],[-146,52],[-202,55],[-220,32]]);
    for(let i=0;i<5;i++){
      const x=-211+14*i;
      t.panel('steel',w+8,10,[[x,-29],[x+7,-32],[x+14,39],[x+7,42]],.045);
    }
    t.rod('steel',[-336,-52,68],[-288,-52,68],34,38,19);
    t.rod('trim',[-344,-52,68],[-331,-52,68],24,29,19);
    t.rod('recess',[-346,-52,68],[-341,-52,68],18,18,18);
    // Hinge and latch sit below the service hatch, clear of the lift.
    t.stock('steel',[[-237,142,158,15,91],[-104,159,190,19,97],[21,141,168,16,88]]);
    t.rod('trim',[-185,167,95],[-72,179,95],7,7,10);
    for(const x of [-191,-78])t.rod('steel',[x,159+(x+190)*.1,95],[x+15,164+(x+190)*.1,95],13,12,12);
    m.conduit('rubber',9,[[-322,-48,side*99],[-279,-97,side*122],[-213,-112,side*151],[-142,-118,side*152],[-78,-90,side*156]]);
  }
  if(!far){
    m.stock('recess',[[-213,156,174,78],[-78,173,188,64]]);
    for(let j=0;j<8;j++){
      const x=-210+j*16,y=172+j*1.7;
      m.stock('steel',[[x,y-7,y,61],[x+9,y,y+7,61]],.12);
    }
  }
  m.seal();
}
