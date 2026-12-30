import { makeShell, type Frame, type Point, type Surface } from './hulls.ts';
import { rotaryTools } from './rotaryTools.ts';
import type { AirframeTools, FlightStation } from './aviation.ts';

/** The yaw motor is recessed between wing spars. A service spine runs from
 * the aft handhole into the pressure deck under both launch canisters. */
export function dorsalSaddle(t:AirframeTools,far:boolean,station:FlightStation,seat:number) {
  const {x,z,rootY}=station;
  const strike=station.chassis==='strikejet';
  const center=!z, width=strike?.079:.097;
  const {pod,jacket,shaft}=rotaryTools(t,far);
  const {disc,loft}=t;
  const aft=strike&&!center?.118:.194, nose=strike&&center?.16:.151;
  const profile=(u:number,h:number,w:number):Frame=>{
    const q=rootY+(seat-rootY)*h;
    return [x+u*(u<0?aft:nose),rootY-.003,q,width*w,z];
  };
  const shoulders=[
    profile(-1,.14,.13),profile(-.84,.47,.4),profile(-.54,.78,.719),profile(-.32,.969,.903),
    profile(-.116,1.043,1),profile(.16,1.034,.977),profile(.39,.956,.912),
    profile(.714,.643,.592),profile(.962,.246,.248),profile(1,.092,.124)];
  pod('steel',shoulders,1,.63,far?8:18);
  // A circular race on the swept wing, with the surrounding fixed
  // panels continuing fore and aft into the nacelle's longitudinal ribs.
  const n=far?12:26, aspect=strike?2/3:.5;
  const race=(tag:Surface,v:number,r:number,h:number,r2=r)=>{
    t.shell(tag,[r,r2].map((radius,k)=>Array.from({length:n},(_,i):Point=>{
      const a=(i+.5)*Math.PI*2/n;
      return [x+width*aspect*radius*Math.sin(a),seat+v+h*k,z+width*radius*Math.cos(a)];
    })));
  };
  race('armor',-.016,1.084,.022,.997);
  race('steel',.004,.984,.008,.908);
  for(const s of [-1,1]) {
    const band=(a:number,b:number,at:Frame[],offset:number,tag:Surface)=>
      jacket(tag,at,s>0?a:-b,s>0?b:-a,1,offset,.63);
    band(.75,1.683,shoulders.slice(1,-1),.006,'armor');
    const ridge=(at:number,h:number,b:number,lateral:number):Frame=>
      [x+at*width*aspect,seat+h-.021,seat+h,width*b,z+s*lateral*width];
    loft('armor',[ridge(-1.96,-.021,.039,.358),ridge(-1.56,.003,.179,.407),
      ridge(-1.05,.011,.274,.524),ridge(-.719,.012,.156,.806),
      ridge(-.34,.009,.062,.964)],1,.26);
    loft('armor',[ridge(.328,.009,.063,.961),ridge(.7,.012,.165,.803),
      ridge(1.079,.01,.274,.526),ridge(1.51,-.001,.148,.38),
      ridge(1.942,-.018,.038,.257)],1,.28);
    if(far) continue;
    band(.2,1.071,shoulders.slice(1,4),.008,'armor');
    band(.288,.923,shoulders.slice(6,9),.008,'armor');
    band(.944,1.387,shoulders.slice(2,4),.01,'team');
    const side=z+s*(width+.002);
    const seam:Frame[]=[
      [x-.052,seat-.031,seat-.024,.004,side-s*.009],
      [x-.004,seat-.023,seat-.013,.005,side],
      [x+.051,seat-.033,seat-.026,.003,side-s*.009]];
    loft('recess',seam,1,.28);
    shaft('trim',[x-.028,seat-.022,side+s*.003],[x+.005,seat-.019,side+s*.003],.0024,1,7);
    for(const dx of [-.061,.052])disc('trim',x+dx,seat-.021,z+s*width*.657,.003,.008,7);
  }
  if(far) return;
  race('trim',.011,.902,.004,.861);
  race('recess',.015,.86,.004);
  loft('steel',[[x-.104,seat-.017,seat-.009,.013,z],[x-.071,seat-.012,seat+.011,.022,z],
    [x-.054,seat-.009,seat+.012,.021,z]],1,.26);
}

/** Small parallel cheeks carry the elevation axle from the perimeter
 * of the azimuth race. Its center stays open for the canister heels. */
export function dorsalFork(hang:number,height:number,b:number,far:boolean){
  const {tools,finish}=makeShell(far);
  const {pod,shaft,jacket}=rotaryTools(tools,far);
  const h=hang*height/b;
  const n=far?10:24;
  const ring=(tag:Surface,lo:number,hi:number,r:number,inner:number)=>{
    const section=(i:number):Point[]=>{
      const a=i*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a);
      return [[inner*c,lo,inner*s],[r*c,lo,r*s],[r*c,hi,r*s],[inner*c,hi,inner*s]];
    };
    tools.shell(tag,Array.from({length:n+1},(_,i)=>section(i)));
  };
  ring('steel',-h+.021,-h+.073,.403,.214);
  if(!far) {
    ring('trim',-h+.038,-h+.052,.412,.398);
    ring('recess',-h+.071,-h+.084,.367,.209);
  }
  for(const s of [-1,1]){
    // The milled side plates wrap the lower journal. Keep the centre
    // clear for both tubes, even on the stroke of the aft gas generator.
    const profile:Frame[]=[
      [-.323,-.78*h,-.48*h,.021,.289],[-.204,-.88*h,-.159*h,.042,.312],
      [-.067,-.948*h,.084,.054,.329],[.053,-.942*h,.096,.055,.332],
      [.197,-.869*h,.029,.047,.328],[.335,-.722*h,-.271*h,.036,.321],
      [.469,-.536*h,-.41*h,.019,.309]];
    pod('steel',profile,s,.54,far?6:12);
    const pin=(tag:Surface,lo:number,hi:number,r:number,steps:number,rEnd=r)=>
      shaft(tag,[0,0,lo],[0,0,hi],r,s,far?8:steps,rEnd);
    pin('steel',.228,.389,.104,18,.101);
    if(far) continue;
    jacket('armor',profile.slice(1,6),.96,2.19,s,.017,.54);
    pod('armor',[[.068,-.702*h,.022,.014,.384],[.177,-.721*h,.005,.031,.382],
      [.318,-.61*h,-.337*h,.021,.363],[.443,-.525*h,-.411*h,.009,.332]],s,.54,11);
    pin('recess',.39,.402,.092,18);
    pin('trim',.399,.411,.081,16,.074);
    pin('steel',.408,.421,.053,12,.048);
    pin('trim',.42,.427,.022,6);
    shaft('steel',[-.214,-.742*h,.345],[-.091,-.22*h,.393],.029,s,10,.026);
    shaft('trim',[-.145,-.44*h,.371],[-.059,-.049,.401],.017,s,8);
    shaft('steel',[.166,-.288*h,.414],[.292,-.443*h,.387],.009,s,8);
  }
  const root=finish();
  root.scale.setScalar(b);
  return root;
}
