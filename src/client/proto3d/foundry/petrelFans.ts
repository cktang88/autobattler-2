import * as T from 'three';
import { makeShell, type Frame, type Point, type Surface } from './hulls.ts';
import { rotaryTools } from './rotaryTools.ts';
import { petrelPads } from './repulsors.ts';
import type { GunCast } from './fitGun.ts';

const [{x:station,y:exit,z:shaftZ,r:radius},bow]=petrelPads;
const height=.243, tau=Math.PI*2;

// The field shoe hangs below the fan stators. Air can pass down its
// centre. Six ceramic pole pieces clamp the windings onto the return yoke.
function fieldShoe(far:boolean){
  const shoe=makeShell(far);
  function ring(tag:Surface,path:number[][],a=0,b=tau,n=far?12:36){
    const rows=Array.from({length:n+1},(_,i)=>{
      const v=a+(b-a)*i/n;
      return path.map(([r,h]):Point=>[r*Math.cos(v),h,r*Math.sin(v)]);
    });
    shoe.tools.shell(tag,rows);
  }
  ring('steel',[[.148,.006],[.161,-.003],[.202,-.002],[.215,.01],
    [.213,.03],[.193,.042],[.153,.037],[.143,.018]]);
  ring('light',[[.155,.001],[.165,-.005],[radius,-.004],[.198,.009],[.161,.009]]);
  if(!far){
    ring('recess',[[.21,.006],[.22,.005],[.22,.03],[.211,.033]]);
    ring('trim',[[.191,-.006],[.203,-.005],[.216,.004],[.201,.003]]);
    ring('light',[[.142,.014],[.15,.012],[.15,.025],[.143,.024]]);
    ring('light',[[.218,.009],[.223,.008],[.222,.016],[.217,.016]]);
    for(const h of [.018,.024,.03]){
      ring('brass',[[.216,h-.002],[.222,h-.002],[.224,h],[.222,h+.002],[.216,h+.002]]);
    }
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      ring('armor',[[.194,-.004],[.21,-.007],[.23,.004],[.232,.027],
        [.215,.041],[.196,.04],[.194,.03]],a-.212,a+.212,5);
      ring('steel',[[.226,.003],[.236,.009],[.235,.026],[.227,.028]],a-.108,a+.108,3);
    }
  }
  return shoe.finish();
}

// No rotor in the fork. The spar carries a compact closed field coil
// below each pitch link, leaving the observation window between them.
function bowShoe(tools:ReturnType<typeof makeShell>['tools'],aspect:number,far:boolean,s:number){
  const {loft,shell,disc}=tools;
  const {y,z,r}=bow,x=bow.x*aspect;
  const n=24;
  function turn(tag:Surface,path:number[][],a=0,b=tau,count=n){
    shell(tag,Array.from({length:count+1},(_,i)=>{
      const v=a+(b-a)*i/count;
      return path.map(([d,h]):Point=>[x+d*Math.cos(v),y+h,z+d*Math.sin(v)]);
    }),s);
  }
  loft('steel',[[x-.149,.144,.195,.034,z+.044],[x-.062,.129,.19,.067,z+.019],
    [x+.056,.128,.187,.07,z],[x+.134,.151,.181,.033,z-.021]],s,.29);
  if(far){
    disc('steel',x,y+.012,z,r,.036,10,s);
    disc('light',x,y,z,r,.013,10,s);
    return;
  }
  disc('recess',x,y+.009,z,r*.74,.043,n,s);
  turn('steel',[[.074,.003],[r,.003],[r+.006,.029],[.098,.055],[.072,.052]]);
  turn('light',[[.078,.006],[.086,-.003],[r,-.003],[r+.006,.01],[r,.016],[.093,.013]]);
  disc('trim',x,y+.006,z,.052,.006,n,s);
  disc('steel',x,y+.003,z,.045,.006,n,s);
  turn('brass',[[r,.019],[r+.008,.019],[r+.008,.024],[r,.024]]);
  for(let j=0;j<4;j++){
    const a=j*tau/4;
    turn('armor',[[.108,-.005],[.121,-.005],[.132,.006],[.13,.029],
      [.102,.056],[.092,.051],[.112,.023]],a-.26,a+.26,4);
    disc('steel',x+.114*Math.cos(a),y-.007,z+.114*Math.sin(a),.005,.005,6,s);
  }
}

// Counter-rotating, rim-driven lift fans. The rotor and the structural
// stator have different pitch and blade counts. The throat stays open.
// The tip circle also clears the flats of the sixteen-sided distant lip.
export function petrelFans(body:T.Group,aspect:number,W:number,far:boolean,
    tools:ReturnType<typeof makeShell>['tools'],bake:GunCast) {
  const {shell,disc,loft}=tools;
  const {shaft}=rotaryTools(tools,far);
  const pivots:T.Group[]=[],shoes:T.Group[]=[];
  const x=station*aspect,source=fieldShoe(far);
  for(const s of [-1,1]){
    bowShoe(tools,aspect,far,s);
    const arm=new T.Group(), disk=makeShell(far);
    pivots.push(arm);
    arm.name='rotor';
    arm.position.set(x*W,height*W,s*shaftZ*W);
    body.add(arm);
    const at=(a:number,r:number,h:number):Point=>[x+r*Math.cos(a),height+h,shaftZ+r*Math.sin(a)];
    const pad=new T.Group();
    pad.name='fieldShoe';
    pad.position.set(x*W,exit*W,s*shaftZ*W);
    body.add(pad);
    shoes.push(pad);
    bake('field'+s,source,pad,W,W,W);
    // Three telescoping links around the throat leave room to trim
    // the thrust axis in a bank without occluding the rotor.
    for(let j=0;j<3;j++){
      const a=tau*j/3;
      const lower=at(a,.206,exit-height+.02);
      const upper=at(a,.221,-.042);
      shaft('steel',lower,upper,.014,s,far?6:12);
      if(!far){
        shaft('trim',lower,at(a,.213,-.076),.015,s,12);
        shaft('steel',at(a,.212,-.089),upper,.02,s,16);
        shaft('brass',at(a,.212,-.087),at(a,.214,-.082),.021,s,14);
      }
    }
    // Rectangular drive covers over the two motor sectors, swept back
    // to either side of the nozzle. The sidewall follows a tangent to
    // the open throat at each seam. It never crosses the blade tips.
    const cover=(u:number,inside:number,outside:number,y:number,t:number):Frame=>
      [x+u,y,t,(outside-inside)/2,(outside+inside)/2];
    const back=cover(-.271,.136,.302,.204,.263);
    const shoulder=cover(-.177,.392,.449,.18,.289);
    const rib=cover(-.064,.467,.5,.184,.293);
    const beam=cover(.089,.463,.494,.182,.294);
    const elbow=cover(.164,.397,.465,.172,.283);
    const cowl=cover(.24,.201,.394,.176,.282);
    loft('steel',[back,shoulder,rib,beam,elbow,cowl],s,.31);
    loft('armor',[back,cover(-.224,.253,.398,.199,.28),shoulder],s,.22);
    loft('armor',[shoulder,rib,beam],s,.24);
    loft('armor',[elbow,cowl,cover(.31,.198,.33,.179,.256)],s,.23);
    loft('armor',[cover(-.278,.057,.136,.216,.272),cover(-.219,.026,.178,.17,.295),
      cover(-.139,.031,.066,.182,.287)],s,.247);
    function collar(tag:Surface,path:number[][],start=0,end=tau,n=far?16:46){
      shell(tag,Array.from({length:n+1},(_,i)=>path.map(([r,h])=>at(start+(end-start)*i/n,r,h))),s);
    }
    // Split the outer cowl at the maintenance catches. The rounded lip
    // folds over a blackened liner above the exposed ends of the rotor.
    if(far){
      collar('armor',[[.199,-.069],[.224,-.055],[.238,.033],[.218,.062],[.198,.054]]);
      collar('recess',[[.196,-.064],[.202,-.064],[.203,.052],[.196,.054]]);
    }else{
      collar('steel',[[.196,-.061],[.199,-.082],[.213,-.081],[.23,-.061],
        [.236,.021],[.221,.056],[.203,.058],[.197,.048]]);
      collar('recess',[[.195,-.065],[.199,-.066],[.201,.046],[.195,.039]]);
      collar('trim',[[.195,.032],[.202,.042],[.208,.059],[.205,.064],[.199,.061],[.195,.053]]);
      collar('trim',[[.192,-.069],[.2,-.078],[.204,-.074],[.199,-.066]]);
      // The energized inner rail sits above the blade tips. Interrupt
      // the conductor at each of the six insulated field terminals.
      for(let k=0;k<6;k++){
        const a=k*tau/6;
        collar('brass',[[.192,.022],[.197,.023],[.197,.035],[.192,.033]],a-.012,a+.86,7);
        collar('light',[[.191,.024],[.193,.023],[.193,.031],[.191,.03]],a+.013,a+.831,7);
        collar('steel',[[.187,.022],[.197,.022],[.201,.043],[.191,.044],[.187,.038]],a+.898,a+1,2);
      }
      for(let k=0;k<8;k++){
        const a=k*tau/8;
        collar('armor',[[.217,-.052],[.237,-.047],[.241,-.034],[.241,.023],
          [.233,.045],[.219,.061],[.206,.06],[.225,.027]],a+.008,a+tau/8-.008,7);
        collar('steel',[[.234,-.04],[.242,-.038],[.242,-.027],[.233,-.026]],a+.038,a+.704,6);
        collar('trim',[[.222,.044],[.239,.025],[.232,.05],[.22,.062],[.213,.061]],a-.01,a+.025,2);
        const [px,py,pz]=at(a+.085,.215,.06);
        disc('recess',px,py-.001,pz,.005,.003,8,s);
        disc('trim',px,py+.001,pz,.003,.002,6,s);
      }
      // Hub power terminals and a pinned lock pass through the motor
      // cover. The dark side intake has angled guide fins at the mouth.
      loft('recess',[cover(-.077,.481,.493,.211,.266),cover(-.05,.487,.503,.21,.268),
        cover(.039,.484,.501,.21,.268)],s,.22);
      for(let k=0;k<6;k++){
        const u=-.05+.016*k;
        loft('steel',[cover(u-.003,.492,.507,.216,.248),
          cover(u+.003,.492,.506,.235,.265)],s,.13);
      }
      for(const u of [-.235,.197]){
        const z=u<0?.345:.431;
        shaft('steel',[x+u,.197,z-.052],[x+u,.197,z],.024,s,16);
        shaft('trim',[x+u,.197,z],[x+u,.197,z+.005],.017,s,14);
        shaft('recess',[x+u,.197,z+.005],[x+u,.197,z+.009],.011,s,10);
      }
      loft('team',[cover(-.156,.436,.456,.235,.275),cover(-.102,.469,.486,.235,.277)],s,.22);
      loft('steel',[cover(-.277,.121,.244,.215,.258),cover(-.268,.112,.31,.214,.257)],s,.16);
      for(let k=0;k<3;k++)
        loft('recess',[cover(-.282,.172,.24,.22+.011*k,.226+.011*k),
          cover(-.274,.17,.251,.22+.011*k,.226+.011*k)],s,0);
      // The drive stators mount to a load-bearing ring beneath the
      // fan. Their pitch recovers swirl before the air leaves the duct.
      for(let i=0;i<13;i++){
        const a=tau*i/13;
        const guide=(r:number,k:number):Point[]=>[at(a+k-.06,r,-.026),at(a+k+.057,r,-.056),
          at(a+k+.042,r,-.06),at(a+k-.069,r,-.029)];
        shell('steel',[guide(.034,0),guide(.123,.036),guide(.201,.105)],s);
      }
      // External pitch links run between the cowl and the keel.
      shaft('steel',[x+.05,.219,.033],[x+.211,.19,.105],.018,s,14);
      shaft('trim',[x+.133,.204,.071],[x+.231,.186,.12],.01,s,14);
    }
    disc('steel',x,height-.071,shaftZ,.044,.109,far?10:22,s);
    disc('armor',x,height+.031,shaftZ,.04,.014,far?10:22,s);
    if(!far){
      disc('trim',x,height+.043,shaftZ,.026,.004,20,s);
      disc('steel',x,height+.047,shaftZ,.019,.003,16,s);
      for(let k=0;k<5;k++){
        const [px,py,pz]=at(tau*k/5,.032,.045);
        disc('recess',px,py-.001,pz,.0027,.003,6,s);
      }
    }
    // Swept scimitar blades. The chord flattens as the tip speed rises.
    for(let i=0;i<11;i++){
      const a=tau*i/11;
      function blade(r:number,lag:number,width:number,dy:number):Point[]{
        const edge=(w:number,h:number):Point=>{
          const v=a+lag+w*width;
          return [r*Math.cos(v),dy*h,r*Math.sin(v)];
        };
        return [edge(-.5,.96),edge(-.06,.51),edge(.5,-.32),edge(.49,-.65),edge(-.12,.13),edge(-.5,.46)];
      }
      const rows=far?[blade(.04,0,.462,.016),blade(radius,.195,.38,.013)]:
        [blade(.039,0,.484,.016),blade(.094,-.014,.481,.016),
          blade(.158,.075,.443,.015),blade(radius,.195,.38,.013)];
      disk.tools.shell('steel',rows,s);
      if(!far)disk.tools.shell('trim',rows.map(([lead,face,,,,base]):Point[]=>[lead,
        [lead[0]*.917+face[0]*.083,lead[1]+.0003,lead[2]*.917+face[2]*.083],base]),s);
    }
    bake('lift'+s,disk.finish(),arm,W,W,W);
  }
  // A gimballed thrust reverser below the keel steers the horizontal
  // component of the exhaust. It has its own stator and tilt bearing.
  const throat=makeShell(far),tail=new T.Group();
  const nozzle=throat.tools;
  tail.name='vector';
  tail.position.set((x-.242)*W,.222*W,0);
  body.add(tail);
  loft('armor',[[x-.246,.173,.266,.043],[x-.16,.173,.292,.058],
    [x-.102,.209,.282,.035]],1,.229);
  nozzle.loft('steel',[[-.086,-.036,.033,.045],[-.058,-.039,.039,.046],
    [-.025,-.036,.037,.037],[.018,-.031,.031,.029]],1,.225);
  nozzle.block('recess',-.087,-.028,0,.008,.051,.073);
  if(!far){
    for(let i=-2;i<=2;i++){
      const y=i*.009;
      nozzle.loft('steel',[[-.095,y-.003,y,.033],[-.09,y,y+.004,.033]],1,0);
    }
    const link=rotaryTools(nozzle,false);
    for(const s of [-1,1]){
      link.shaft('steel',[-.032,0,.029],[-.032,0,.044],.024,s,14);
      link.shaft('trim',[-.032,0,.044],[-.032,0,.048],.014,s,12);
      link.shaft('recess',[-.032,0,.048],[-.032,0,.05],.009,s,8);
    }
  }
  bake('vectorDrive',throat.finish(),tail,W,W,W);
  return (time:number,forward:number,lateral:number)=>{
    // Keep either rotation visible at tactical frame rates.
    const angle=time*7.86;
    pivots[0].rotation.y=angle;
    pivots[1].rotation.y=-angle;
    tail.rotation.y=-lateral*.392;
    tail.rotation.z=forward*.148;
    for(const pad of shoes){
      pad.rotation.x=-.069*lateral;
      pad.rotation.z=.032*forward;
    }
  };
}
