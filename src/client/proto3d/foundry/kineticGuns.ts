// Stations and travel are in the gun's own normalized coordinates. All
// subassemblies bake into an existing receiver, recoil or spindle batch.
import { LatheGeometry, Vector2, type BufferGeometry, type Group, type Mesh } from 'three';
import type { Surface } from './hulls.ts';

interface Tools {
  mesh:(tag:Surface,geometry:BufferGeometry,x:number,y:number,z:number)=>Mesh;
  plate:(tag:Surface,a:number,b:number,y:number,z:number,h:number,w:number,
    taper?:number,rake?:number,cut?:number)=>Mesh;
  box:(tag:Surface,a:number,b:number,y:number,z:number,h:number,w:number)=>Mesh;
  tube:(tag:Surface,a:number,b:number,y:number,z:number,r:number,tip?:number,n?:number)=>Mesh;
  cover:(tag:Surface,a:number,b:number,y:number,z:number,r:number,angle:number,sweep:number,taper?:number)=>void;
  loom:(tag:Surface,r:number,...points:number[][])=>void;
  markMuzzle:(x:number,y:number,z:number)=>void;
  mount:(g:Group)=>void;
  gun:Group;
  recoil:Group;
}

function ram(m:Mesh,dx:number) {
  m.userData.machine=[4,dx,0,0];
}

function jaw(m:Mesh,z:number) {
  m.userData.machine=[5,0,0,z];
}

const sides=[-1,1];

/** Twin linear accelerators. The shoes close on charge and the straight
 * rail pairs slide back inside fixed tensioners. The old common core
 * had a solid fin in both firing axes. Each now has a clear air gap all
 * the way from the injection collar to the replaceable ceramic lips. */
export function massDriver(t:Tools, far:boolean) {
  const {plate,box,tube,loom,cover,markMuzzle,mount,gun,recoil}=t;
  mount(gun);
  plate('steel',.047,.326,.008,0,.313,.329,.84,-.22);
  for (const side of sides) {
    const z=side*.194;
    // Staggered source modules. The cooling return enters from port,
    // while the opposite cassette carries the pulse switch and bus.
    plate('steel',-.179,.397,.008,z,.243,.111,.71,-.31);
    plate('armor',-.132,.354,.077,z,.203,.118,.77,-.33);
    plate('steel',.182,.515,.047,side*.179,.157,.112,.62,-.42);
    tube('steel',.092,.442,-.063,z,.044,.035,far?7:20);
    if (far) continue;
    const face=side*.241;
    plate('recess',-.083,.268,.067,face,.111,.021,.89,-.34);
    plate('armor',-.117,-.058,.071,side*.239,.143,.032,.95,-.25);
    plate('armor',.232,.293,.076,side*.226,.14,.042,.75,-.28);
    for (const x of [-.064,.078,.218]) {
      tube('rubber',x-.032,x+.029,.158,z,.042,.042,16);
      tube('steel',x-.026,x+.022,.158,z,.043,.043,20);
      tube('trim',x-.024,x-.015,.158,z,.044,.044,14);
    }
    if (side<0) {
      for(const y of [.045,.084]) {
        tube('steel',-.051,.227,y,face,.014,.014,12);
        for(const x of [-.046,.109,.199]) tube('trim',x,x+.015,y,face,.017,.017,12);
      }
      loom('steel',.013,[-.053,.058,face],[-.126,.09,side*.226],[-.17,.176,side*.18],
        [-.135,.197,side*.073],[-.089,.155,side*.064]);
    } else {
      for (let i=0;i<6;i++) {
        const x=-.038+i*.041;
        plate('steel',x,x+.034,.064,face,.09,.021,.97,.086);
        box('brass',x+.007,x+.027,.072,side*.252,.032,.005);
      }
      tube('steel',-.145,.306,.183,side*.132,.021,.017,14);
      loom('rubber',.012,[.292,.18,side*.13],[.349,.183,side*.127],
        [.398,.144,side*.149],[.416,.082,side*.165]);
    }
    // A sliding shoe drags each feed rod into the breech while the
    // main capacitor is isolated. End stops remain on the receiver.
    plate('recess',-.159,.176,.167,side*.084,.022,.062,.91);
    tube('trim',-.157,.166,.181,side*.082,.011,.011,12);
    ram(plate('steel',-.108,-.015,.184,side*.082,.052,.057,.9,-.22),.093);
    ram(tube('steel',-.092,-.05,.212,side*.083,.013,.013,10),.093);
    for(const x of [.098,.329,.413])tube('steel',x,x+.019,-.063,z,.047,.045,16);
    tube('recess',.435,.457,-.063,z,.034,.031,16);
    for(const x of [.233,.364,.404])tube('steel',x-.012,x+.012,.065,side*.204,.019,.019,8).rotation.y=Math.PI/2;
  }

  mount(recoil);
  // A hollow box spar joins the two independent channels. Keep the
  // exit pitch and marker order used by the fire controller.
  plate('steel',.21,.83,0,0,.254,.061,.54,-.21);
  for (const side of [1,-1]) {
    const z=side*.093;
    markMuzzle(1,0,z);
    tube('trim',.299,.568,-.063,side*.194,.018,.018,far?7:14);
    plate('steel',.516,.58,-.065,side*.161,.071,.096,.87,-.18);
    // Upper and lower rail with a pressure-relief slot along the
    // outer face. The paired steel cap and shoe keep a dark slit.
    for (const sign of sides) {
      const y=sign*.082;
      plate('steel',.269,.989,y,z,.069,.126,.748,-sign*.224);
      plate('steel',.306,.734,sign*.13,z,.08,.145,.56,-sign*.56);
      plate('armor',.285,.602,sign*.155,z,.09,.139,.71,-sign*.39);
      plate('team',.328,.357,sign*.16,z,.094,.144,.96,-sign*.39);
      box('trim',.43,1,sign*.048,z,.014,.084);
      if(far)continue;
      plate('recess',.589,.971,y,side*.136,.041,.022,.78,-.37);
      plate('steel',.767,.956,y,side*.144,.028,.017,.78,-.34);
      plate('steel',.729,.925,sign*.1,z,.048,.107,.53,-sign*.44);
      box('brass',.445,.917,sign*.059,side*.143,.008,.009);
      tube('steel',.605,.889,sign*.123,side*.064,.014,.009,14);
      for(const x of [.753,.858]) {
        plate('trim',x,x+.021,sign*.122,side*.064,.031,.029,.91,-.24);
        tube('steel',x+.004,x+.017,sign*.14,side*.064,.008,.008,6).rotation.z=Math.PI/2;
      }
      for(const x of [.756,.88,.945])tube('trim',x-.006,x+.006,y,side*.145,.008,.008,6).rotation.y=Math.PI/2;
      for(const x of [.708,.923])cover('steel',x,x+.042,0,z,.097,sign>0?0:Math.PI,1.64,.972);
      // Two split clamp forgings and their ceramic inserts retain
      // each pole tip. Bolt heads lie outside the open armature path.
      const a=sign>0?0:Math.PI;
      cover('recess',.872,.997,0,z,.068,a,2.13);
      cover('steel',.961,.997,0,z,.093,a,2.24,.888);
      cover('trim',.965,.973,0,z,.094,a,2.22,.962);
      for (const flank of sides) {
        const y=.064*sign, u=z+flank*.042;
        tube('recess',.984,.998,y,u,.013,.013,10);
        tube('steel',.989,.999,y,u,.008,.008,6);
      }
      // Conductive links lie under the insulating cap. Small shoe
      // connectors at either end slide as one with the same jacket.
      box('steel',.416,.772,sign*.133,z,.031,.083);
      for(let i=0;i<5;i++) {
        const x=.579+.028*i;
        plate('steel',x,x+.019,sign*.154,z,.047,.109,.927,-sign*.32);
        tube('trim',x+.003,x+.013,sign*.177,z,.006,.006,6).rotation.z=Math.PI/2;
      }
    }
    if(far)continue;
    // Insulated pole stack, connection lugs, sliding keepers and
    // branch conductors. Outboard offsets preserve the rail opening
    // even at full charge.
    plate('steel',.34,.774,0,side*.171,.122,.065,.62,-.37);
    plate('recess',.47,.738,.012,side*.198,.089,.016,.88,-.38);
    for(let i=0;i<7;i++) {
      const x=.49+.031*i;
      jaw(plate('steel',x,x+.019,.018,side*.208,.089,.03,.84,-.22),-side*.014);
      jaw(box('brass',x+.003,x+.015,.058,side*.21,.008,.021),-side*.014);
    }
    for(const x of [.423,.674]) {
      plate('armor',x,x+.052,.091,side*.172,.102,.077,.86,-.39);
      tube('steel',x+.006,x+.043,.147,side*.17,.021,.019,12);
      tube('trim',x+.029,x+.04,.147,side*.17,.023,.022,12);
    }
    loom('trim',.009,[.456,.149,side*.171],[.495,.16,side*.178],[.571,.125,side*.211],
      [.637,.113,side*.198],[.686,.147,side*.169]);
    // Two ceramic pads expose the blue-hot armature only through
    // the gap, with no luminous stripes on the exterior cladding.
    for(const x of [.642,.707])box('light',x,x+.039,0,side*.151,.011,.006);
  }
}

/** A stretch of the endless ammunition chain is visible under the feed
 * hood. Cartridges advance across the receiver on the return stroke.
 * Unloaded links on the opposite side return to the drum. */
function chain(t:Tools, start:number, out:number, loaded:boolean) {
  const {box,tube,plate,cover}=t;
  const end=start+.127;
  for (const x of [start-.019,end-.004]) {
    cover('steel',x,x+.026,0,0,.242,.82*out,1.22,.994);
    cover('trim',x+.005,x+.012,0,0,.245,.82*out,1.23,.982);
  }
  cover('recess',start,end,0,0,.206,.82*out,1.27);
  // Each shoe follows its local tangent under a fixed cover. Incoming
  // rounds move towards the drum, spent links travel up and out.
  for(let j=0;j<5;j++) {
    const a=.338+j*.2, y=Math.cos(a), z=out*Math.sin(a);
    const advance=loaded?.037:-.037;
    const link=(m:Mesh)=>{m.userData.machine=[4,0,-z*out*advance,y*out*advance];};
    link(box('steel',start+.021,end-.021,y*.205,z*.205,.022,.032));
    if(loaded) {
      link(tube('steel',start+.001,end-.017,y*.218,z*.218,.017,.015,12));
      link(tube('brass',start+.011,start+.024,y*.218,z*.218,.018,.018,12));
      link(tube('trim',end-.019,end+.01,y*.218,z*.218,.015,.005,12));
    }
    link(tube('steel',end-.071,end-.057,y*.218,z*.218,.021,.021,12));
  }
  // Slot ends disappear under the cheek and the upper steel guard.
  for(const angle of [.267,1.408]) {
    const y=Math.cos(angle), z=Math.sin(angle)*out;
    plate('steel',start-.024,end+.027,y*.217,z*.217,.054,.084,.932).rotation.x=angle*out;
  }
}

/** The rifled tubes and their cooling collars rotate. Feed links,
 * reduction gear, service lines and overhung bearing stay stationary. */
export function rotary(t:Tools, spin:Group, compact:boolean, flank:number) {
  const {plate,tube,box,mount,loom,cover,gun}=t;
  const r=compact?.086:.103, front=compact?.939:.849;
  mount(spin);
  for(let i=0;i<7;i++) {
    const a=i*2*Math.PI/7, y=Math.sin(a), z=Math.cos(a);
    const radius=compact?.029:.031;
    // Slender quick-change sockets end in a machined shoulder. A dark
    // flute and an axial wear strip pick up the motion at glancing angles.
    tube('steel',.59,.686,r*y,r*z,radius*1.11,radius,16);
    tube('recess',.622,.633,r*y,r*z,radius*1.12,radius*1.12,12);
    tube('steel',front-.059,front+.008,r*y,r*z,radius,radius*1.14,16);
    tube('trim',front-.026,front-.016,r*y,r*z,radius*1.13,radius*1.13,14);
    cover('steel',.635,front-.041,r*y,r*z,radius*1.09,Math.PI/2-a,1.49,.913);
    box('recess',.674,front-.064,y*(r+radius*1.042),z*(r+radius*1.042),.006,.008).rotation.x=-a;
    tube('steel',front+.014,front+.039,y*r*.55,z*r*.55,.01,.009,8);
    tube('trim',front+.036,front+.041,y*r*.55,z*r*.55,.006,.006,6);
  }
  mount(gun);
  const bay=compact?.123:.134;
  chain(t,bay,-flank,true);
  chain(t,bay,flank,false);
  // Return oil cooler bolted to the crown. A curved bifurcation joins
  // two pressure lines to the forward deflection bearing.
  plate('steel',.128,.522,.154,0,.077,.157,.683,-.358);
  plate('armor',.209,.402,.191,0,.072,.163,.816,-.337);
  plate('recess',.239,.37,.218,0,.028,.119,.944,-.29);
  for(let i=0;i<6;i++) {
    const x=.24+.022*i;
    box('steel',x,x+.009,.233,0,.014,.126).rotation.z=-.32;
  }
  for (const s of sides) {
    const z=.146*s;
    plate('steel',.28,.374,.068,z,.148,.089,.892,-.36);
    plate('armor',.308,.474,.071,z,.126,.09,.56,-.53);
    plate('steel',.459,.535,.027,z,.137,.046,.73,-.224);
    tube('steel',.315,.495,.044,.179*s,.021,.016,14);
    tube('trim',.381,.453,.044,.179*s,.022,.018,12);
    loom('steel',.008,[.238,.19,s*.085],[.289,.191,s*.114],[.378,.168,s*.135],
      [.442,.128,s*.162],[.458,.049,s*.181]);
    for(const x of [.303,.465]) {
      tube('steel',x-.022,x+.019,.09,.168*s,.022,.019,14).rotation.y=Math.PI/2;
      tube('trim',x-.008,x+.008,.09,.188*s,.012,.012,6).rotation.y=Math.PI/2;
    }
  }
  for (let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    cover('steel',.505,.535,0,0,.155,a,.97,1.01);
    tube('steel',.528,.54,.151*Math.cos(a),.151*Math.sin(a),.01,.008,6);
  }
}

/** Turn a profile about the bore. Pairs are axial station and radius.
 * Partial sectors leave real light paths through the compensator. */
function turn(t:Tools,tag:Surface,y:number,z:number,profile:number[][],
              segments=24,start=0,sweep=Math.PI*2) {
  const lathe=new LatheGeometry(profile.map(([x,r])=>new Vector2(r,x)),segments,start,sweep);
  return t.mesh(tag,lathe.rotateZ(-Math.PI/2),0,y,z);
}

/** Skyfortress uses a short flash suppressor after its time-fuze coils.
 * The siege rifle instead has a wide three-stage brake. Neither carries
 * a solid disk across the opening where the shell starts. */
export function portBrake(t:Tools,sky:boolean,a:number,y:number,z:number,r:number) {
  const {tube,box,gun,markMuzzle}=t;
  const lip=sky?.977:.968, inR=r*.758, outR=r*(sky?1.285:1.372);
  const n=sky?18:32, k=sky?.003:.006;
  gun.userData.boreDiameter=inR*2;
  markMuzzle(1,y,z);
  const collar=(x0:number,x1:number,d:number)=>{
    turn(t,'steel',y,z,[[x0,inR],[x0,d-k],[x0+k,d],[x1-k,d],[x1,d-k],
      [x1,inR],[x0,inR]],n);
  };
  collar(a+.005,a+.024,outR);
  collar(lip,1-k,outR);
  const split=sky?.943:.914;
  if(sky){
    collar(split-k,split+k,outR*.961);
    // Two insulated coil windings. The short metal keepers remain
    // visible through the breaks in the outer weather shield.
    const sign=Math.sign(y);
    for(const x of [.77,.816]){
      tube('recess',x,x+.043,y,z,r*1.487,r*1.487,16);
      tube('brass',x+.01,x+.032,y,z,r*1.529,r*1.529,18);
      tube('steel',x+.019,x+.024,y,z,r*1.548,r*1.548,18);
      for(const side of sides)t.cover('steel',x-.004,x+.046,y,z,r*1.704,
        sign>0?side*1.16:Math.PI+side*1.16,1.55,.98);
    }
    box('steel',.709,.837,y+sign*r*1.51,z,.011,.017);
    tube('steel',a-.012,a+.011,y,z,r*1.49,outR,18);
  }else{
    for(const x of [split-.021,split+.022])collar(x-.0075,x+.0075,outR*1.046);
    tube('steel',a-.036,a-.011,y,z,r*1.068,outR,32);
    tube('steel',a-.011,a+.012,y,z,outR,outR,32);
    tube('trim',a-.014,a-.007,y,z,outR*1.015,outR*1.015,32);
  }
  const half=sky?.861:.998;
  for(const side of sides) {
    const x0=a+.022,x1=lip+.002;
    const outer=outR*.953;
    turn(t,'steel',y,z,[[x0,inR],[x0,outer],[x1,outer],[x1,inR],[x0,inR]],
      n/2,side*Math.PI/2-half,2*half);
    // Square closure faces on each cut edge of the sector.
    for(const edge of sides){
      const c=side*Math.cos(half),s=edge*Math.sin(half),mid=(outer+inR)*.5;
      box('steel',x0,x1,y+c*mid,z+s*mid,outer-inR,r*.071).rotation.x=side*edge*half;
    }
    if(!sky){
      box('steel',x0-.004,x1+.005,y+side*outR*.947,z,.012,.05);
      for(const x of [x0+.012,x1-.01])tube('steel',x-.005,x+.005,y+side*outR,z,.006,.006,6).rotation.z=Math.PI/2;
    }
  }
  turn(t,'trim',y,z,[[1-k,inR],[1-k,r*1.066],[1,r*.997],[1,inR+k*.64],[1-k,inR]],n);
  if(!sky)for(let i=0;i<8;i++){
    const b=i*Math.PI/4, w=y+outR*.859*Math.sin(b),v=z+outR*.859*Math.cos(b);
    tube('recess',.988,.995,w,v,.0068,.0068,10);
    tube('steel',.992,.996,w,v,.0041,.0041,6);
  }
}

export function heavyBallistics(t:Tools,sky:boolean,flank:number) {
  if(sky)airDefence(t,flank);
  else siegeCarriage(t,flank);
}

/** Four independent feed lanes in a shared elevating frame. Each outer
 * cassette shows the next rounds stepping down behind a fixed shield.
 * A separate ganged reader sits opposite the direct-view objective. */
function airDefence(t:Tools,flank:number) {
  const {tube,plate,box,mount,gun,recoil,loom,cover}=t;
  mount(gun);
  plate('steel',.039,.45,.116,0,.076,.165,.583,-.51);
  plate('armor',.051,.296,.152,0,.083,.178,.731,-.48);
  plate('recess',.064,.244,.189,0,.02,.135,.83,-.27);
  for(let j=0;j<6;j++) {
    const x=.073+.026*j;
    box('steel',x,x+.012,.199,0,.015,.119-j*.004).rotation.z=-.33;
  }
  for(const side of sides) {
    const z=side*.192;
    plate('steel',-.079,.126,.046,z,.181,.054,.84,-.27);
    plate('recess',.105,.352,.037,z,.164,.029,.91,-.22);
    for(const x of [.109,.313]) {
      plate('steel',x-.015,x+.039,.045,z,.211,.058,.847,-.33);
      plate('armor',x-.006,x+.027,.072,side*.208,.157,.037,.914,-.31);
      for(const y of [.02,.119])
        tube('steel',x,x+.021,y,side*.228,.009,.008,6).rotation.y=Math.PI/2;
    }
    for(const y of [.129,-.028]) {
      plate('steel',.134,.342,y,side*.201,.045,.064,.865,-.112);
      tube('steel',.126,.319,y,side*.228,.009,.009,10);
    }
    for(let i=0;i<4;i++){
      const y=.004+i*.037;
      const drop=(m:Mesh)=>{m.userData.machine=[4,0,-.037,0];};
      drop(tube('steel',.137,.249,y,side*.211,.016,.015,12));
      drop(tube('brass',.162,.177,y,side*.211,.017,.017,12));
      drop(tube('steel',.246,.27,y,side*.211,.015,.012,12));
      drop(tube('trim',.268,.303,y,side*.211,.012,.004,12));
      drop(box('steel',.193,.217,y,side*.224,.034,.012));
    }
    if(side!==flank) {
      plate('steel',.094,.239,.164,side*.133,.069,.096,.903,-.31);
      for(const sign of sides){
        const zz=side*.137+sign*.019;
        tube('recess',.191,.238,.175,zz,.019,.019,14);
        tube('glass',.229,.24,.175,zz,.013,.013,12);
        tube('steel',.132,.214,.201,zz,.012,.009,10);
      }
      plate('armor',.063,.25,.205,side*.129,.027,.1,.931,.18);
    }
    // The ratchet driving the strip and its spring cylinder retract
    // behind the magazine. A smaller impulse cylinder drives the next
    // link down. Its lock nut rides with the feed pawl.
    plate('steel',.335,.476,.042,side*.188,.105,.059,.494,-.44);
    plate('armor',.345,.424,.054,side*.205,.079,.04,.61,-.412);
    tube('steel',.332,.467,.041,side*.217,.016,.013,14);
    tube('trim',.367,.415,.041,side*.217,.017,.016,14);
    for(const x of [.352,.422]) {
      tube('steel',x-.011,x+.012,.041,side*.216,.021,.021,16);
      tube('steel',x-.006,x+.006,.041,side*.237,.008,.008,6).rotation.y=Math.PI/2;
    }
    for(const x of [.121,.324]) {
      const sign=x<.2?1:-1;
      const y=.116;
      tube('steel',x-.017,x+.017,y,side*.223,.026,.026,16).rotation.y=Math.PI/2;
      tube('recess',x-.006,x+.006,y,side*.241,.02,.02,12).rotation.y=Math.PI/2;
      const latch=tube('steel',x-.008,x+.008,y,side*.246,.013,.013,6);
      latch.rotation.y=Math.PI/2;
      latch.userData.machine=[4,0,-.013,0];
      const pawl=plate('steel',x-.013+sign*.01,x+.012+sign*.01,y,side*.24,.052,.011,.68,-.21);
      pawl.userData.machine=[4,0,-.013,0];
    }
    tube('steel',.26,.515,.101,side*.124,.039,.029,18);
    for(const x of [.288,.391,.483])tube('steel',x,x+.018,.101,side*.124,.042,.04,16);
    loom('rubber',.01,[.162,.153,side*.081],[.219,.193,side*.083],[.354,.184,side*.09],
      [.434,.142,side*.117],[.442,.118,side*.123]);
    loom('steel',.008,[.273,.121,side*.113],[.306,.148,side*.142],
      [.407,.141,side*.161],[.438,.095,side*.176]);
  }
  mount(recoil);
  // The sliding beam and forward barrel brace collect all four tube
  // bearings. Chrome guides telescope into the stationary shoulders.
  for(const side of sides) {
    // Load from each tube goes into a separate half of the
    // split clamp. Only the tie moves between the two pairs.
    plate('steel',.684,.721,0,side*.137,.126,.019,.793,-.207);
    box('recess',.692,.711,0,side*.145,.043,.012);
    for(const row of sides) {
      const y=row*.065;
      plate('steel',.672,.736,y,side*.131,.083,.033,.861,-.169);
      tube('steel',.685,.717,y,side*.146,.021,.022,16).rotation.y=Math.PI/2;
      tube('recess',.694,.71,y,side*.162,.016,.016,14).rotation.y=Math.PI/2;
      tube('steel',.692,.713,y,side*.167,.009,.009,6).rotation.y=Math.PI/2;
      tube('steel',.641,.669,row*.106,side*.076,.016,.016,14);
      tube('steel',.689,.717,row*.124,side*.073,.01,.01,6).rotation.z=Math.PI/2;
      tube('steel',.75,.775,row*.085,side*.085,.03,.031,18);
      tube('steel',.787,.832,row*.124,side*.085,.013,.011,12);
      loom('steel',.005,[.708,row*.112,side*.111],[.734,row*.136,side*.109],
        [.771,row*.138,side*.092],[.801,row*.129,side*.085]);
      // Coolant enters near the rear of the tubes. The short
      // hard line ends under the seat of the barrel brace.
      tube('steel',.401,.595,row*.076,side*.111,.02,.015,14);
      tube('steel',.452,.517,row*.081,side*.113,.021,.021,14);
      tube('trim',.476,.491,row*.081,side*.113,.022,.022,12);
      tube('steel',.54,.601,row*.076,side*.115,.019,.018,14);
      loom('steel',.007,[.56,row*.078,side*.117],[.602,row*.087,side*.134],
        [.657,row*.092,side*.139],[.688,row*.092,side*.128]);
    }
    tube('trim',.395,.704,.101,side*.124,.014,.014,12);
    tube('steel',.622,.707,.101,side*.124,.022,.025,14);
    plate('steel',.674,.731,0,side*.117,.202,.039,.914,-.15);
    for(const row of sides) {
      const z=side*.088,y=row*.075;
      tube('steel',.658,.73,y,z,.042,.044,20);
      tube('steel',.723,.746,y,z,.044,.03,18);
      tube('trim',.739,.747,y,z,.036,.033,14);
      cover('steel',.531,.677,y,z,.042,side*1.12,1.806,.901);
      tube('steel',.644,.669,y,z,.038,.041,16);
      tube('steel',.691,.73,row*.104,.127*side,.009,.009,6);
      plate('steel',.658,.726,row*.106,side*.045,.025,.106,.78,-.19);
      box('recess',.679,.709,row*.121,side*.049,.007,.066);
    }
  }
}

/** The twin external recoil cylinders are clamped into a tension cradle.
 * A forked ram pushes the next charge between them, with its links and
 * transfer dogs returning together behind the sliding breech. */
function siegeCarriage(t:Tools,flank:number) {
  const {tube,plate,box,mount,gun,recoil,loom,cover}=t;
  mount(gun);
  plate('steel',.024,.398,.106,0,.089,.136,.75,-.317);
  plate('recess',.048,.344,.148,0,.019,.114,.926,-.24);
  plate('steel',.304,.398,.134,0,.072,.156,.83,-.332);
  ram(tube('steel',.035,.18,.159,0,.043,.044,22),.083);
  ram(tube('brass',.071,.092,.159,0,.045,.045,22),.083);
  ram(tube('trim',.175,.224,.159,0,.045,.016,18),.083);
  ram(plate('steel',.031,.06,.168,0,.078,.119,.931,-.22),.083);
  for(const s of sides) {
    const z=s*.151;
    tube('trim',.008,.329,.175,s*.062,.01,.01,12);
    ram(plate('steel',.023,.088,.181,s*.061,.052,.039,.936,-.145),.083);
    const pin=tube('steel',.043,.059,.207,s*.062,.009,.009,6);
    pin.rotation.z=Math.PI/2;
    ram(pin,.083);
    // Segmented burst shield and hinged inspection panels. The
    // caps and plumbing stay put when the moving head returns.
    plate('steel',.006,.19,.157,s*.098,.067,.074,.972,.214);
    plate('armor',.031,.157,.186,s*.101,.052,.071,.818,-.279);
    box('recess',.056,.125,.211,s*.099,.006,.04);
    for(const x of [.051,.117]){
      tube('steel',x,x+.021,.203,s*.128,.009,.01,12);
      tube('steel',x,x+.014,.215,s*.106,.008,.008,6).rotation.z=Math.PI/2;
    }
    tube('steel',.199,.359,.161,s*.087,.025,.023,16);
    tube('steel',.246,.303,.161,s*.087,.027,.028,18);
    tube('trim',.249,.258,.161,s*.087,.028,.029,18);
    loom('steel',.008,[.347,.162,s*.087],[.369,.181,s*.096],
      [.384,.174,s*.123],[.379,.151,s*.147]);
    cover('steel',.026,.331,.075,z,.097,s*.652,2.136,.89);
    cover('armor',.04,.236,.075,z,.102,s*.54,1.842,.91);
    plate('steel',-.006,.326,.153,z,.046,.069,.791,-.34);
    for(const x of [.022,.209,.311,.373]){
      const r=.099-.021*x/.373;
      tube('steel',x,x+.021,.075,z,r,r*.982,24);
      tube('trim',x+.011,x+.017,.075,z,r*1.012,r*1.012,22);
      plate('steel',x-.004,x+.031,.075+r*.906,z,.039,.07,.856,-.224);
      for(const side of sides)tube('steel',x+.004,x+.019,.075+r*1.1,z+side*.017,.009,.009,6).rotation.z=Math.PI/2;
    }
    tube('steel',.404,.427,.075,z,.076,.065,24);
    tube('recess',.419,.436,.075,z,.055,.055,24);
    tube('steel',.431,.448,.075,z,.046,.044,24);
    tube('rubber',.442,.451,.075,z,.038,.038,20);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      tube('steel',.421,.435,.075+Math.sin(a)*.058,z+Math.cos(a)*.058,.006,.006,6);
    }
    // Return line runs outside each cylinder. Both ends are retained
    // under split saddles and terminate in hexagonal compression nuts.
    tube('steel',.045,.341,.092,s*.243,.013,.009,14);
    for(const x of [.067,.202,.293]){
      plate('steel',x,x+.023,.091,s*.228,.044,.053,.914,-.233);
      tube('steel',x+.002,x+.019,.089,s*.256,.009,.009,6).rotation.y=Math.PI/2;
    }
    loom('steel',.009,[.326,.092,s*.242],[.365,.092,s*.24],[.391,.121,s*.208],[.388,.132,s*.182]);
    loom('rubber',.011,[.065,.093,s*.242],[.003,.083,s*.24],[-.033,.067,s*.208],[-.095,.062,s*.17]);
    if(s!==flank) {
      tube('steel',-.119,.162,.183,s*.123,.039,.037,20);
      tube('steel',.151,.184,.183,s*.123,.04,.028,16);
      for(const x of [-.068,.097])plate('steel',x,x+.031,.172,s*.123,.115,.091,.957,-.151);
      loom('steel',.01,[.17,.186,s*.124],[.218,.192,s*.124],[.248,.162,s*.148],[.248,.121,s*.184]);
    }
  }
  mount(recoil);
  for(const s of sides){
    const z=s*.151;
    for (const x of [.523,.593]){
      tube('steel',x,x+.021,.075,z,.048,.048,22);
      tube('trim',x+.001,x+.007,.075,z,.049,.049,18);
    }
    cover('steel',.538,.603,.075,z,.055,s*1.583,1.676,.939);
    tube('steel',.552,.574,.08,s*.203,.018,.019,16).rotation.y=Math.PI/2;
    tube('recess',.554,.571,.08,s*.214,.014,.014,14).rotation.y=Math.PI/2;
    tube('steel',.557,.567,.08,s*.222,.01,.01,6).rotation.y=Math.PI/2;
    for(const x of [.532,.59]){
      tube('steel',x,x+.023,.12,z,.025,.025,12);
      tube('trim',x+.016,x+.021,.12,z,.0255,.0255,12);
      tube('steel',x,x+.021,.141,z,.011,.011,6).rotation.z=Math.PI/2;
    }
    // The cushion line loops over the clevis rather than through it.
    loom('steel',.009,[.545,.122,s*.163],[.555,.15,s*.182],
      [.585,.149,s*.182],[.604,.123,s*.161]);
    tube('steel',.598,.625,.075,z,.038,.032,18);
    tube('steel',.619,.632,.075,z,.02,.021,6);
    plate('steel',.591,.635,.05,s*.096,.136,.096,.693,-.26);
    tube('steel',.601,.628,.026,s*.135,.019,.019,6).rotation.y=Math.PI/2;
    loom('steel',.009,[.578,.114,s*.146],[.582,.137,s*.14],
      [.61,.141,s*.092],[.627,.103,s*.063],[.622,.074,s*.062]);
    // Rupture disc and its low-pressure connection sit proud of the
    // forward extractor sleeve and recoil with the mirror head.
    cover('steel',.64,.736,0,0,.085,s*1.245,1.655,.96);
    tube('steel',.645,.751,.037,s*.076,.013,.01,14);
    for(const x of [.667,.712]){
      plate('steel',x,x+.023,.038,s*.068,.044,.046,.793,-.245);
      tube('steel',x+.005,x+.018,.037,s*.093,.009,.009,6).rotation.y=Math.PI/2;
    }
    tube('steel',.749,.79,.055,s*.045,.013,.013,14);
  }
  // Forward check valve and burst cap. The short armoured line
  // joins the collector below the mirror seat.
  plate('steel',.648,.716,.081,0,.035,.064,.938,-.246);
  tube('steel',.657,.684,.099,0,.022,.021,20).rotation.z=Math.PI/2;
  tube('recess',.661,.68,.114,0,.016,.016,16).rotation.z=Math.PI/2;
  tube('steel',.663,.679,.12,0,.012,.012,6).rotation.z=Math.PI/2;
  for(const side of sides) {
    loom('steel',.006,[.677,.09,.026*side],[.684,.091,.047*side],
      [.703,.068,.068*side],[.721,.042,.076*side]);
    for(const x of [.648,.728]){
      cover('steel',x,x+.015,0,0,.089,side*1.198,1.88,.98);
      tube('steel',x+.001,x+.012,.065,.061*side,.01,.01,6).rotation.y=Math.PI/2;
    }
  }
  tube('steel',.723,.753,0,0,.084,.078,28);
  tube('steel',.689,.707,0,0,.086,.086,28);
  tube('steel',.768,.785,0,0,.078,.082,28);
  tube('steel',.741,.797,.095,0,.027,.027,14);
  tube('recess',.733,.742,.095,0,.021,.023,14);
  tube('glass',.731,.737,.095,0,.018,.018,14);
  plate('steel',.758,.805,.119,0,.019,.069,.836,.17);
}
