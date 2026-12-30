import {collar,sides,travel,turn,type Bench} from './storeMachining.ts';

// Three independently jacketed barrels around a common recuperator.
// The two lower guns straddle the swinging carriage, the upper gun
// fits in the notch between the two optical directors.
export function flakDirector(t:Bench,far:boolean){
  const {plate,tube,gun,recoil,loom}=t;
  const n=far?8:22;
  const liner=.023;
  gun.userData.boreDiameter=2*liner;
  plate('steel',-.322,.253,-.024,0,.226,.293,.82,-.27);
  plate('armor',-.288,.118,-.095,0,.106,.307,.73,.31);
  plate('steel',-.314,.191,.082,0,.138,.188,.68,-.34);
  plate('steel',-.217,.039,.145,0,.053,.358,.86,-.25);
  tube('steel',-.089,.119,0,0,.097,.105,n);
  for(const s of sides){
    const z=s*.181;
    // Cut the cheek down ahead of the loader. The trunnion flange
    // and the two axes of the telescoping lift are visible in profile.
    plate('steel',-.277,.18,-.012,z,.199,.124,.66,-.51);
    plate('armor',-.323,-.08,.028,z,.161,.152,.95,-.25);
    plate('armor',-.077,.121,.033,z,.136,.129,.73,-.38);
    tube('steel',-.042,.042,0,z*1.205,.081,.081,n).rotation.y=Math.PI/2;
    tube('trim',-.008,.008,0,z*1.407,.052,.052,n).rotation.y=Math.PI/2;
    tube('steel',-.006,.006,0,z*1.463,.041,.041,n).rotation.y=Math.PI/2;
    // One hooded thermal sight and a broad, canted radar head. The
    // slotted dorsal bar is a short-baseline optical rangefinder.
    const ey=.149,ez=s*.167;
    plate('steel',-.198,.071,ey-.013,ez,.142,.128,.71,-.23);
    plate('armor',-.221,.043,ey+.034,ez,.082,.145,.92,-.55);
    if(s<0){
      tube('steel',.015,.155,ey,ez,.061,.054,n);
      collar(t,'armor',ey,ez,n,.134,.182,.059,.056,.041);
      tube('glass',.151,.173,ey,ez,.045,.041,n);
      if(!far){
        collar(t,'trim',ey,ez,24,.121,.135,.058,.058,.049);
        collar(t,'steel',ey,ez,24,.169,.179,.039,.038,.026);
        tube('glass',.171,.178,ey,ez,.027,.024,24);
        tube('light',.178,.179,ey+.012,ez+s*.008,.005,.003,8);
        travel(plate('steel',.032,.189,ey+.056,ez,.025,.094,.69,-.38),5,-.042);
      }
    }else{
      plate('steel',.015,.133,ey,ez,.136,.128,.71,-.51);
      plate('armor',.081,.164,ey+.015,ez,.109,.151,.94,-.418);
      plate('recess',.156,.168,ey+.014,ez,.085,.123,.964,-.418);
      if(!far){
        plate('steel',.165,.17,ey+.014,ez,.071,.108,.96,-.418);
        for(const h of [-.01,.01,.03]){
          const x=.17-.418*(h-.014);
          plate('glass',x-.006,x+.003,ey+h,ez,.011,.088,.99,-.418);
        }
        tube('steel',.061,.143,.116,ez+.058,.018,.019,14);
        tube('trim',.126,.133,.116,ez+.058,.02,.02,12);
      }
    }
    if(far)continue;
    plate('recess',-.165,-.021,ey+.075,ez,.018,.094,.91,-.08);
    for(let k=0;k<5;k++){
      const a=-.163+k*.027;
      const part=plate('steel',a,a+.024,ey+.086,ez,.008,.085,.97,-.16);
      part.userData.machine=[3,a,ey+.085,.78];
    }
    // The feed lips expose the ends of the cased rounds on the side
    // opposite the hydraulic line. Advance the rounds by one pitch.
    const outside=s*.254;
    plate('recess',-.307,-.092,.034,outside,.088,.012,.85,-.21);
    for(let j=0;j<6;j++){
      const a=-.286+j*.027;
      const round=tube('steel',a-.037,a+.034,.03,outside,.012,.012,10);
      round.rotation.z=Math.PI/2;
      travel(round,4,.027);
      const rim=tube('brass',a-.006,a+.003,.055,outside,.013,.013,10);
      rim.rotation.z=Math.PI/2;
      travel(rim,4,.027);
    }
    plate('steel',-.324,-.288,.035,s*.26,.129,.024,.76,-.19);
    travel(plate('armor',-.179,-.089,.029,s*.267,.087,.025,.93,.23),4,.046);
    for(const x of [-.308,-.095])
      tube('trim',x-.006,x+.006,.092,s*.245,.009,.009,8).rotation.y=Math.PI/2;
    plate('team',-.243,-.158,.103,z,.021,.149,.93,-.28);
    loom('steel',.011,[-.276,-.072,z],[-.203,-.116,s*.223],[.057,-.079,s*.218],[.146,.049,s*.144]);
    loom('brass',.005,[-.252,.138,s*.159],[-.124,.134,s*.22],[.074,.102,s*.201],[.112,.044,s*.15]);
  }
  if(!far){
    plate('recess',-.274,.069,.163,0,.043,.168,.87,-.28);
    plate('armor',-.173,.054,.189,0,.026,.138,.88,-.17);
    travel(plate('steel',-.132,.118,.178,0,.033,.102,.87),5,.044);
    travel(plate('glass',.105,.12,.178,0,.022,.087,.82),5,.044);
    // Crosshead and two polished pistons slide under the fixed bridge.
    for(const s of sides){
      tube('steel',-.254,.264,.057,s*.076,.034,.032);
      tube('trim',.218,.242,.057,s*.076,.037,.037);
    }
  }
  t.mount(recoil);
  tube('steel',.184,.499,0,0,.045,.027,n);
  tube('steel',.452,.508,0,0,.036,.039,n);
  if(!far){
    tube('trim',.25,.464,0,0,.036,.029,16);
    tube('recess',.496,.511,0,0,.017,.015,16);
    for(const s of sides)tube('trim',.109,.34,.057,s*.076,.019,.018,16);
  }
  for(let i=0;i<3;i++){
    const angle=i*2*Math.PI/3+Math.PI/2;
    const y=.091*Math.sin(angle),z=.091*Math.cos(angle);
    tube('steel',-.087,.288,y,z,.062,.054,n);
    tube('steel',.281,.864,y,z,.042,.031,n);
    t.markMuzzle(1,y,z);
    if(far){
      collar(t,'steel',y,z,8,.828,1,.046,.037,liner);
      continue;
    }
    // Slotted heat shield bridging the cylinder bands. Leave daylight
    // through the outer segment so you can see the pressure tube inside.
    collar(t,'steel',y,z,22,.193,.227,.066,.064,.048);
    collar(t,'armor',y,z,22,.238,.337,.06,.053,.044);
    collar(t,'trim',y,z,20,.337,.351,.054,.054,.042);
    collar(t,'steel',y,z,22,.509,.536,.055,.052,.039);
    for(let j=0;j<5;j++)t.cover('steel',.346,.526,y,z,.053,j*Math.PI*.4,.64,.98);
    // Common triangular barrel retainer. Each arm comes to rest on
    // a split bushing. No solid disk fills the centre of the cluster.
    const saddle=plate('steel',.477,.506,y*.54,z*.54,.076,.035,.93);
    saddle.rotation.x=Math.PI/2-angle;
    tube('trim',.493,.51,y*1.46,z*1.46,.009,.009,8);
    collar(t,'trim',y,z,20,.547,.571,.044,.042,.038);
    collar(t,'steel',y,z,20,.646,.698,.046,.041,.034);
    collar(t,'steel',y,z,20,.797,.832,.037,.046,.031);
    // Airburst programmer. Split induction winding between two heavy
    // blast rings. A dark cylindrical liner continues to a hollow crown.
    turn(t,'recess',y,z,24,[.82,.033],[.98,.032],[1,.027],[1,liner],[.793,liner]);
    collar(t,'steel',y,z,22,.828,.865,.048,.046,.032);
    for(let j=0;j<3;j++){
      const a=.873+j*.014;
      collar(t,'brass',y,z,18,a,a+.009,.037,.037,.032);
    }
    for(let j=0;j<4;j++)t.cover('steel',.857,.961,y,z,.046,j*Math.PI*.5,1.074,.956);
    collar(t,'steel',y,z,24,.948,.982,.045,.042,.032);
    collar(t,'trim',y,z,24,.978,.992,.039,.037,.028);
    collar(t,'steel',y,z,24,.991,1,.036,.034,.026);
  }
  t.mount(gun);
  return gun;
}
