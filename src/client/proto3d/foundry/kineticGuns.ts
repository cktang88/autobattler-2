// Stations and travel are in the gun's own normalized coordinates. All
// subassemblies bake into an existing receiver, recoil or spindle batch.
import type { Group, Mesh } from 'three';
import type { Surface } from './hulls.ts';

interface Tools {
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
