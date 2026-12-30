import * as T from 'three';
import {collar,sides,travel,turn,type Bench} from './storeMachining.ts';

/** Index the complete nose assembly, including latch and seeker, by
 * muzzle order. Midpoints keep the test stable after 8-bit packing. */
export function loadRocket(payload:T.Group,round:T.Group,index:number,count:number){
  payload.userData.ripple=true;
  round.traverse(o=>{
    if(o instanceof T.Mesh)o.userData.machine=[7,(index+.5)/count,0,0];
  });
  payload.add(round);
}

// The convoy mounts paired six-packs. A leading and trailing tie bind
// each six-pack separately so the whole cassette can slide out aft.
export function rocketPack(t:Bench,far:boolean,aspect:number){
  const {plate,tube,gun,recoil,loom}=t;
  const rows=3,cols=4,step=.414/cols,outer=step*.452,cy=.062;
  const exit=.89,length=.976,radius=Math.min(outer*.706,length*aspect/25);
  const payload=new T.Group();
  payload.name='payload';
  payload.userData.ram=.255;
  recoil.add(payload);
  gun.userData.store={length,diameter:2*radius,exposed:false};
  plate('steel',-.325,.178,.031,0,.239,.364,.92,-.12);
  plate('steel',-.108,.625,-.098,0,.065,.211,.7,-.3);
  for(const s of sides){
    const c=s*step;
    plate('steel',-.238,.634,cy-.042,c,.218,.199,1,.08);
    plate('armor',-.282,.071,cy,c,.358,.217,.958,-.21);
    plate('steel',-.307,.221,.105,s*.204,.198,.083,.74,-.49);
    plate('armor',-.229,.17,.13,s*.213,.132,.078,.63,-.42);
    // Longitudinal spars flank the elevated cell row, with a clear
    // opening between the canisters instead of a flat rectangular lid.
    for(const d of sides){
      const z=c+d*.09;
      plate('steel',-.256,.771,.135,z,.17,.026,.77,-.18);
      tube('steel',-.172,.722,.21,z,.017,.014,far?6:12);
      if(!far){
        tube('trim',.134,.693,.217,z,.011,.009,10);
        for(const x of [.111,.496,.652])tube('steel',x,x+.027,.216,z,.018,.018,12);
      }
    }
    for(const x of [-.127,.548,.716]){
      plate('steel',x,x+.039,cy,c,.345,.214,.986,.035);
      plate('armor',x+.004,x+.031,cy+.117,c,.128,.219,.947,-.094);
    }
    // Removable double-skin flanks, backed by a lifting piston and a
    // moving latch. These parts cannot enter the departing rocket path.
    const z=s*.216;
    plate('steel',.104,.754,.038,z,.202,.028,.885,-.284);
    plate('armor',.157,.483,.051,z*1.072,.183,.035,.833,-.411);
    plate('armor',.489,.714,.049,z*1.058,.151,.029,.82,-.257);
    tube('steel',-.033,.033,.018,s*.227,.087,.084,far?8:20).rotation.y=Math.PI/2;
    if(far)continue;
    tube('trim',-.008,.008,.018,s*.262,.058,.058,18).rotation.y=Math.PI/2;
    tube('steel',-.005,.005,.018,s*.27,.049,.049,16).rotation.y=Math.PI/2;
    plate('recess',.247,.454,.055,s*.248,.094,.013,.86,-.32);
    for(const a of [.247,.27,.293,.316,.339,.362]){
      const fin=plate('steel',a,a+.011,.055,s*.256,.086,.009,.85,-.29);
      fin.rotation.z=.03;
    }
    plate('team',.51,.562,.056,s*.249,.128,.008,.88,-.28);
    tube('steel',.092,.332,.153,s*.233,.019,.018,14);
    tube('trim',.283,.606,.153,s*.233,.01,.01,12);
    travel(plate('steel',.526,.592,.152,s*.232,.051,.041,.87,-.15),5,-.077);
    for(const a of [-.218,-.12,.693]){
      plate('steel',a,a+.041,.137,s*.219,.12,.054,.88,-.21);
      tube('trim',a+.014,a+.028,.163,s*.246,.011,.011,8).rotation.y=Math.PI/2;
    }
    // Two insulated firing lines run back under the split breech cover.
    loom('steel',.009,[-.238,.208,c],[-.18,.254,c],[.007,.251,c],[.105,.202,c]);
    loom('brass',.005,[-.205,.205,c+s*.044],[-.154,.248,c+s*.036],[.023,.245,c+s*.036],[.085,.223,c+s*.037]);
    plate('armor',-.241,.094,.236,c,.048,.163,.69,-.57);
    for(let j=0;j<4;j++){
      const a=-.174+j*.044;
      const part=plate('steel',a,a+.039,.261,c,.009,.085,.9,-.114);
      // The actuator tracks the number of fired tubes as the external
      // loader unlocks the pack, with its detent at the rear stop.
      travel(part,4,-.043);
    }
    travel(plate('steel',-.296,-.229,.204,c,.057,.177,.89),4,-.057);
  }
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const y=cy+(i-1)*step,z=(j-1.5)*step,n=far?8:16;
    // The barrel stays hollow behind the lip. The loader returns from
    // inside the tube through the same clear bore as the live round.
    const inside=radius*1.13;
    t.mount(gun);
    turn(t,'steel',y,z,n,[-.337,outer*.81],[-.304,outer],[.773,outer],
      [.832,outer*.92],[.871,outer],[exit,outer*.946],[exit,inside],[.541,inside]);
    tube('recess',.528,.543,y,z,outer*.94,outer*.94,n);
    tube('recess',-.339,-.332,y,z,outer*.67,outer*.67,n);
    if(!far){
      collar(t,'steel',y,z,n,-.346,-.327,outer,outer,outer*.71);
      collar(t,'trim',y,z,n,.841,.851,outer*1.027,outer*1.027,inside);
      collar(t,'recess',y,z,n,.861,.874,outer*1.036,outer*1.036,inside);
      if(i===2){
        collar(t,'trim',y,z,n,.19,.503,outer*1.025,outer*1.04,outer*.99);
        for(const a of [.204,.467])collar(t,'steel',y,z,n,a,a+.027,outer*1.082,outer*1.08,outer);
      }
    }
    t.markMuzzle(exit,y,z);
    const round=new T.Group();
    t.mount(round);
    turn(t,'armor',y,z,n,[.69,radius],[.829,radius],[.854,radius*.88],[.871,radius*.59],[.883,radius*.18]);
    tube('steel',.878,.885,y,z,radius*.37,radius*.16,n);
    if(!far)tube('brass',.845,.852,y,z,radius*.967,radius*.946,n);
    loadRocket(payload,round,i*cols+j,rows*cols);
  }
  t.mount(gun);
  return gun;
}
