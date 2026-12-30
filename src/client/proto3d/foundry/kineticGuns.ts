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
  // Both split guides accept the same .074 armature with running
  // clearance under the contact shoes (inside faces at ±.039).
  gun.userData.boreDiameter=.074;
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
    // Both pre-charge capacitors are jacketed. The return hoses
    // terminate at the fixed contacts above a sliding collector.
    plate('steel',.025,.309,.17,side*.141,.064,.063,.856,-.236);
    plate('recess',.051,.286,.199,side*.143,.018,.047,.968,-.112);
    tube('steel',.059,.282,.199,side*.141,.016,.016,16);
    for(const x of [.063,.112,.208,.253]){
      tube('steel',x,x+.012,.199,side*.141,.02,.018,16);
      tube('brass',x+.002,x+.007,.199,side*.141,.021,.021,14);
    }
    for(const x of [.013,.284]){
      plate('armor',x,x+.046,.194,side*.136,.053,.066,.857,-.24);
      tube('steel',x+.009,x+.027,.219,side*.135,.011,.011,6).rotation.z=Math.PI/2;
    }
    loom('rubber',.01,[.298,.198,side*.14],[.331,.194,side*.153],
      [.368,.172,side*.168],[.416,.127,side*.189],[.43,.104,side*.187]);
    plate('steel',.192,.444,.013,side*.225,.081,.034,.705,-.462);
    tube('steel',.226,.395,.017,side*.241,.016,.015,16);
    for(const x of [.236,.318,.376]){
      tube('steel',x,x+.022,.017,side*.241,.019,.018,14);
      tube('steel',x+.005,x+.017,.017,side*.257,.009,.009,6).rotation.y=Math.PI/2;
    }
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
      if(far){
        box('steel',.43,1,sign*.048,z,.014,.084);
      }else{
        // The armature bears on split contact shoes. Keep the channel
        // free of transverse plates all the way to the tips. A fine
        // insulating seam separates the two conductor strips on each pole.
        box('recess',.43,.995,sign*.051,z,.016,.086);
        for(const edge of sides){
          const track=z+edge*.023;
          box('carbide',.431,1,sign*.048,track,.014,.034);
          const shoe=box('copper',.787,.997,sign*.041,track,.004,.013);
          shoe.userData.excited=0x94b4e6;
          plate('steel',.917,.991,sign*.067,z+edge*.052,.035,.015,.72,-sign*.33);
        }
        box('recess',.907,.991,sign*.077,z,.025,.051);
        for(const x of [.92,.938,.956,.974]){
          box('steel',x,x+.006,sign*.077,z,.027,.047);
        }
      }
      if(far)continue;
      plate('recess',.589,.971,y,side*.136,.041,.022,.78,-.37);
      plate('steel',.767,.956,y,side*.144,.028,.017,.78,-.34);
      plate('steel',.729,.925,sign*.1,z,.048,.107,.53,-sign*.44);
      // Bus rises in two steps where the insulator ends. Stacked
      // retaining wedges leave the polished return conductor visible.
      box('brass',.445,.917,sign*.059,side*.143,.008,.009);
      plate('steel',.735,.804,sign*.081,side*.143,.058,.033,.766,-sign*.29);
      tube('steel',.78,.956,sign*.083,side*.15,.009,.008,14);
      for(const x of [.783,.844,.907]){
        tube('steel',x,x+.012,sign*.083,side*.15,.013,.013,12);
        tube('steel',x+.002,x+.011,sign*.083,side*.161,.006,.006,6).rotation.y=Math.PI/2;
      }
      // Service keys on the upper and lower jaws are removable as
      // one piece. The ceramic blade is captive beneath both keys.
      for(const x of [.739,.894]){
        const lock=plate('steel',x,x+.039,sign*.115,z,.033,.112,.881,-sign*.325);
        lock.rotation.x=sign*side*.096;
        tube('steel',x+.011,x+.025,sign*.137,z,.01,.01,6).rotation.z=Math.PI/2;
      }
      tube('steel',.759,.924,sign*.124,side*.111,.009,.007,12);
      tube('trim',.819,.854,sign*.124,side*.111,.01,.009,12);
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
        tube('machined',.997,1,y,u,.004,.003,8);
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
    // A raised busbar runs the length of the induction stages.
    // Breaks in its cover expose a pair of insulated branches and
    // the pressure fittings below each contact. The curved return
    // and its clamps on this side travel together with the carriage.
    plate('steel',.358,.584,.191,z,.047,.093,.833,-.318);
    plate('recess',.371,.574,.212,z,.02,.073,.897,-.127);
    for(const offset of sides){
      const zz=z+offset*.022;
      tube('steel',.361,.578,.214,zz,.011,.011,14);
      tube('brass',.4,.537,.214,zz,.012,.012,14);
      for(const x of [.384,.45,.527])tube('steel',x,x+.018,.214,zz,.014,.014,12);
    }
    for(const x of [.358,.424,.544]){
      plate('armor',x,x+.028,.217,z,.031,.093,.829,-.312);
      for(const offset of sides)tube('steel',x+.009,x+.021,.232,z+offset*.025,.007,.007,6).rotation.z=Math.PI/2;
    }
    for(const sign of sides){
      const z=side*.2,y=sign*.052;
      tube('steel',.46,.73,y,z,.015,.016,16);
      for(const x of [.476,.589,.689]){
        tube('steel',x,x+.02,y,z,.019,.019,16);
        tube('trim',x+.013,x+.019,y,z,.02,.02,12);
      }
    }
    loom('steel',.008,[.553,.219,side*.101],[.587,.217,side*.11],
      [.624,.186,side*.149],[.652,.164,side*.17],[.683,.147,side*.168]);
    // Insulated pole stack, connection lugs, sliding keepers and
    // branch conductors. Outboard offsets preserve the rail opening
    // even at full charge.
    plate('steel',.34,.774,0,side*.171,.122,.065,.62,-.37);
    plate('recess',.47,.738,.012,side*.198,.089,.016,.88,-.38);
    for(let i=0;i<7;i++) {
      const x=.49+.031*i;
      jaw(plate('steel',x,x+.019,.018,side*.208,.089,.03,.84,-.22),-side*.014);
      jaw(box('brass',x+.003,x+.015,.058,side*.21,.008,.021),-side*.014);
      const boss=tube('steel',x,x+.018,.01,side*.225,.015,.014,14);
      const contact=tube('steel',x+.003,x+.016,.01,side*.236,.009,.009,6);
      boss.rotation.y=contact.rotation.y=Math.PI/2;
      jaw(boss,-side*.014);
      jaw(contact,-side*.014);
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
    // Articulating rollers flank each actual link. The clips on
    // the spent side retain an open saddle where the shell was.
    for(const x of [start+.031,end-.039]){
      if(loaded)link(tube('steel',x,x+.014,y*.217,z*.217,.02,.02,12));
      const c=Math.cos(a+.094),d=out*Math.sin(a+.094);
      link(tube('steel',x-.006,x+.017,c*.212,d*.212,.009,.009,12));
      link(tube('trim',x+.015,x+.019,c*.212,d*.212,.005,.005,6));
      // A shouldered pin and locking tab sit above the link hinge.
      // Both follow the same tangential stroke as their saddle.
      const arm=plate('steel',x-.002,x+.018,c*.224,d*.224,.021,.012,.839,-.162);
      arm.rotation.x=out*(a+.094);
      link(arm);
      const pivot=tube('steel',x-.001,x+.016,c*.234,d*.234,.008,.008,12);
      const cap=tube('trim',x+.005,x+.011,c*.242,d*.242,.005,.005,6);
      pivot.rotation.set(out*(a+.094),0,Math.PI/2);
      cap.rotation.copy(pivot.rotation);
      link(pivot);
      link(cap);
    }
    if(loaded){
      link(tube('recess',end-.027,end-.021,y*.218,z*.218,.016,.016,10));
      link(tube('steel',start+.004,start+.012,y*.218,z*.218,.019,.019,12));
      // The loaded shoe bears against the extractor groove. Leave
      // a dark cut around the primer and a separate retaining rim.
      link(turn(t,'steel',y*.218,z*.218,[[start,.009],[start,.017],
        [start+.003,.019],[start+.006,.017],[start+.006,.009],[start,.009]],14));
      link(tube('steel',start-.001,start+.002,y*.218,z*.218,.007,.007,12));
    }else{
      // Empty links return through the opposite track. Their two
      // guide rollers still run under the stationary side channels.
      for(const x of [start+.027,end-.041])
        link(turn(t,'steel',y*.218,z*.218,[[x,.014],[x,.0185],
          [x+.003,.02],[x+.011,.02],[x+.013,.014],[x,.014]],12));
      const open=box('steel',start+.021,end-.012,y*.21,z*.21,.012,.018);
      open.rotation.x=a*out;
      link(open);
    }
  }
  // Slot ends disappear under the cheek and the upper steel guard.
  for(const angle of [.267,1.408]) {
    const y=Math.cos(angle), z=Math.sin(angle)*out;
    plate('steel',start-.024,end+.027,y*.217,z*.217,.054,.084,.932).rotation.x=angle*out;
  }
}

/** The nose cage is a trussed wheel and seven locking sockets. Each
 * tube passes straight through its socket and is bored back beyond it.
 * Two spokes at the sides of a socket leave room to pull its key. */
function rotorNose(t:Tools,compact:boolean) {
  const {box,plate,tube,cover,markMuzzle,gun}=t;
  const pitch=compact?.086:.103, bore=compact?.023:.024, barrel=compact?.029:.031;
  const nose=compact?.923:.871, mid=compact?.738:.711, hub=compact?.034:.046;
  const radius=pitch+barrel*1.25;
  gun.userData.boreDiameter=bore*2;
  const hoop=(x:number,w:number,d:number,tag:Surface)=>{
    turn(t,tag,0,0,[[x,d-.008],[x,d-.003],[x+.003,d],[x+w-.003,d],
      [x+w,d-.003],[x+w,d-.008],[x,d-.008]],35);
  };
  hoop(mid,.015,compact?radius:.138,'steel');
  hoop(nose,.031,radius+.002,'steel');
  hoop(nose+.005,.006,radius+.003,'trim');
  tube('steel',nose-.048,nose+.026,0,0,hub,hub*1.203,24);
  tube('recess',nose+.024,nose+.049,0,0,hub,hub*.89,24);
  tube('steel',nose+.033,nose+.056,0,0,hub*.74,hub*.52,14);
  tube('trim',nose+.053,nose+.059,0,0,hub*.316,hub*.295,6);
  for(let i=0;i<7;i++){
    const a=i*2*Math.PI/7,sy=Math.sin(a),cz=Math.cos(a);
    const y=sy*pitch,z=cz*pitch;
    markMuzzle(1,y,z);
    tube('steel',compact?.226:.146,.824,y,z,barrel*1.036,barrel*.932,18);
    tube('recess',.284,.507,y,z,barrel*1.064,barrel*1.048,14);
    tube('steel',.579,.665,y,z,barrel*1.143,barrel*1.035,16);
    tube('recess',.624,.632,y,z,barrel*1.127,barrel*1.127,14);
    tube('steel',.656,.684,y,z,barrel*1.102,barrel*1.047,16);
    // Each hard-chromed liner continues through the nose cage. The
    // exposed tip has a turned recess and a short crown bevel.
    const outer=barrel*1.11, key=barrel*1.218;
    turn(t,'recess',y,z,[[.825,bore],[.825,0]],16);
    turn(t,'recess',y,z,[[.818,bore],[.818,bore+.002],[.996,bore+.002],
      [.996,bore],[.818,bore]],16);
    turn(t,'blued',y,z,[[.81,bore+.001],[.81,barrel*.962],
      [nose-.022,barrel],[nose-.011,outer],[nose+.035,outer],[nose+.043,barrel],
      [.974,barrel],[.982,outer],[.995,outer],[1,barrel],[1,bore+.003],
      [.993,bore],[.993,bore+.001],[.81,bore+.001]],18);
    turn(t,'steel',y,z,[[nose-.004,barrel],[nose,key-.002],[nose+.023,key],
      [nose+.034,key-.002],[nose+.036,barrel],[nose-.004,barrel]],16);
    turn(t,'machined',y,z,[[.966,barrel-.002],[.966,outer],[.973,outer],
      [.975,barrel-.002],[.966,barrel-.002]],16);
    // An individual locking wedge per socket and a recessed head,
    // visible on the outside as the cage rolls under grazing light.
    const ag=Math.PI/2-a;
    // The first shoe and socket double as a timing witness.
    const keyMetal=i===0?'brass':'steel';
    cover(keyMetal,nose-.002,nose+.029,0,0,radius+.011,ag,.422,.975);
    box('recess',nose+.007,nose+.021,sy*(radius+.009),cz*(radius+.009),.029,.009).rotation.x=-a;
    const pin=tube('steel',nose+.007,nose+.021,sy*(radius+.013),cz*(radius+.013),.009,.009,6);
    pin.rotation.set(-a,Math.PI/2,0);
    // Replaceable heat shoes sit on the outboard faces of the
    // tubes, leaving the inside of the cage open to air. Each
    // bridge carries a keeper and a positive locking pin.
    cover(keyMetal,mid-.011,mid+.025,y,z,barrel*1.182,ag,2.84,.987);
    cover('steel',.624,mid-.017,y,z,barrel*1.238,ag,1.943,.911);
    cover('steel',mid+.026,mid+.066,y,z,barrel*1.181,ag,2.27,.893);
    const keyway=plate('recess',.636,mid-.028,sy*(pitch+barrel*1.179),
      cz*(pitch+barrel*1.179),.015,.007,.86);
    keyway.rotation.x=-a;
    for(const x of [.641,mid+.03]){
      const d=pitch+barrel*1.16;
      const wedge=plate('steel',x-.011,x+.014,sy*d,cz*d,.044,.011,.797,-.144);
      wedge.rotation.x=-a;
      const screw=tube('trim',x-.004,x+.006,sy*(d+.008),cz*(d+.008),.006,.006,6);
      screw.rotation.set(-a,Math.PI/2,0);
    }
    turn(t,'steel',y,z,[[nose-.026,barrel-.002],[nose-.024,barrel*1.106],
      [nose-.017,barrel*1.133],[nose-.011,barrel-.002],[nose-.026,barrel-.002]],16);
    const heat=box('steel',mid+.05,nose-.01,sy*(pitch+barrel*.946),cz*(pitch+barrel*.946),.017,.007);
    heat.rotation.x=-a;
    for(const s of sides) {
      const k=a+s*.372,c=Math.sin(k),d=Math.cos(k);
      const rib=plate('steel',nose+.002,nose+.025,c*pitch*.743,d*pitch*.743,.012,pitch*.795,.92);
      rib.rotation.x=-k;
      const f=a+s*.215;
      box('steel',.669,mid-.003,sy*pitch+Math.sin(f)*barrel,cz*pitch+Math.cos(f)*barrel,.006,.006).rotation.x=-f;
      box('steel',mid+.024,nose-.026,sy*pitch+Math.sin(f)*barrel,cz*pitch+Math.cos(f)*barrel,.007,.006).rotation.x=-f;
    }
    const k=a+Math.PI/7,c=Math.sin(k),d=Math.cos(k);
    const collar=hub+.013;
    tube('steel',nose-.009,nose+.039,c*collar,d*collar,.012,.011,12);
    tube('trim',nose+.034,nose+.044,c*collar,d*collar,.007,.007,6);
    tube('steel',mid-.008,mid+.027,c*(pitch+.003),d*(pitch+.003),.01,.009,12);
    const web=plate('steel',mid,mid+.014,c*pitch*.844,d*pitch*.844,.011,pitch*.884,.84);
    web.rotation.x=-k;
  }
}

/** The barrels and cooling collars rotate as the links advance.
 * The reduction casing, service lines and outer bearing stay put. */
export function rotary(t:Tools, spin:Group, compact:boolean, flank:number) {
  const {plate,tube,box,mount,loom,cover,gun}=t;
  mount(spin);
  rotorNose(t,compact);
  // Inner race and its drive dogs turn inside a captive stationary
  // shield. The oil feed clears both collars at full recoil.
  const race=compact?.126:.14;
  for(const x of [.496,.538]) {
    turn(t,'steel',0,0,[[x,race-.009],[x,race+.004],[x+.011,race+.005],
      [x+.018,race],[x+.018,race-.009],[x,race-.009]],35);
  }
  for(let i=0;i<14;i++) {
    const a=i*Math.PI/7, y=Math.cos(a),z=Math.sin(a);
    const dog=plate('steel',.498,.547,y*race,z*race,.018,.028,.925,-.221);
    dog.rotation.x=a;
    tube('steel',.543,.554,y*race,z*race,.009,.009,6);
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
  // Steel cheeks take thrust from the flange and guard the
  // detachable race. A channel in each guard reveals the feed rod.
  for (const side of sides) {
    const z=side*.188;
    plate('steel',.287,.487,.017,z,.082,.026,.773,-.36);
    plate('recess',.302,.457,.022,z,.05,.028,.718,-.389);
    tube('steel',.304,.475,.018,z,.014,.012,16);
    tube('steel',.319,.387,.018,z,.019,.018,16);
    for (const x of [.32,.365,.438]){
      tube('steel',x-.006,x+.012,.018,z,.02,.02,12);
      tube('trim',x,x+.006,.018,z,.021,.021,12);
    }
    plate('armor',.24,.353,-.038,side*.171,.069,.053,.732,-.264);
    plate('steel',.293,.505,-.068,side*.155,.036,.073,.81,-.42);
    tube('steel',.269,.438,-.054,side*.192,.012,.012,12);
    const end=side*.159;
    loom('steel',.007,[.159,.115,side*.194],[.228,.094,side*.211],
      [.28,.065,side*.219],[.316,.027,side*.199],[.338,.016,side*.196]);
    loom('rubber',.01,[.436,.02,z],[.475,.022,side*.21],
      [.509,.038,side*.197],[.505,.034,end]);
    // The fuse reader sits over the belt transfer wheel. Stepped
    // swages and the outer cover follow the split feed channels.
    tube('steel',.038,.129,.116,side*.163,.03,.032,20);
    tube('recess',.072,.1,.116,side*.163,.032,.033,18);
    tube('steel',.082,.094,.116,side*.163,.034,.034,16);
    for(const x of [.05,.109]){
      tube('steel',x,x+.015,.116,side*.163,.037,.036,18);
      plate('steel',x-.005,x+.022,.117,side*.199,.041,.022,.83,-.25);
      tube('steel',x,x+.014,.115,side*.211,.009,.009,6).rotation.y=Math.PI/2;
    }
    tube('steel',.255,.416,.149,side*.109,.015,.013,16);
    for(const x of [.272,.368]){
      const support=plate('steel',x,x+.032,.155,side*.098,.064,.055,.842,-.269);
      support.rotation.x=side*.413;
      tube('steel',x+.012,x+.024,.175,side*.127,.01,.01,6).rotation.y=Math.PI/2;
    }
  }
  // A dry-break coupling and two bolted flanges on the reduction
  // motor sit above the backs of the first bearings.
  const drive=compact?.046:-.012;
  tube('steel',drive-.202,drive-.056,.036,flank*.2,.056,.045,20);
  for(const q of [-.191,-.105,-.071]){
    const x=drive+q;
    tube('steel',x,x+.015,.028,flank*.19,.063,.063,24);
    tube('steel',x+.006,x+.012,.028,flank*.19,.066,.066,24);
    for(const a of [.33,1.03,1.643,2.289,2.871]){
      tube('steel',x-.008,x+.016,.028+.059*Math.cos(a),flank*(.19+.059*Math.sin(a)),.007,.007,6);
    }
  }
  loom('steel',.009,[drive-.06,.056,flank*.228],[drive,.077,flank*.245],
    [drive+.063,.076,flank*.24],[.149,.046,flank*.217]);
  if(compact) {
    // The Warhulk's long bearing cage projects beyond the motor.
    // Bridge it with a split oil manifold and an inspection valve
    // on each side of the exposed feed hoses.
    for(const s of sides){
      const z=s*.135;
      plate('steel',.376,.478,.128,z,.031,.053,.713,-.257);
      tube('steel',.392,.452,.143,z,.018,.017,16);
      tube('steel',.414,.441,.145,z,.022,.021,16);
      tube('recess',.422,.437,.162,z,.016,.016,14).rotation.z=Math.PI/2;
      tube('steel',.424,.435,.17,z,.011,.011,6).rotation.z=Math.PI/2;
      loom('steel',.007,[.436,.144,z],[.475,.148,s*.126],
        [.498,.13,s*.114],[.509,.114,s*.101]);
      loom('steel',.007,[.398,.141,z],[.361,.153,s*.134],
        [.325,.147,s*.141],[.311,.125,s*.145]);
      for(const x of [.377,.454]){
        plate('steel',x,x+.021,.135,s*.15,.043,.024,.847,-.263);
        tube('steel',x+.005,x+.017,.134,s*.163,.008,.008,6).rotation.y=Math.PI/2;
      }
    }
  }
  const radius=compact?.156:.169;
  for (let i=0;i<6;i++) {
    const a=i*Math.PI/3,y=Math.cos(a),z=Math.sin(a);
    cover('steel',.498,.533,0,0,radius,a,.964,1.013);
    cover('steel',.51,.545,0,0,radius+.007,a,.608,.981);
    for(const j of sides){
      const b=a+j*.334;
      tube('steel',.526,.543,radius*Math.cos(b),radius*Math.sin(b),.011,.009,10);
      tube('trim',.539,.546,radius*Math.cos(b),radius*Math.sin(b),.007,.007,6);
    }
    const lock=plate('steel',.493,.521,y*(radius+.006),z*(radius+.006),.025,.047,.73,-.381);
    lock.rotation.x=a;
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
export function portBrake(t:Tools,sky:boolean,a:number,y:number,z:number,r:number,far=false) {
  const {tube,box,gun,markMuzzle}=t;
  const lip=sky?.977:.968, inR=r*.758, outR=r*(sky?1.285:1.372);
  const n=sky?18:32, k=sky?.003:.006;
  gun.userData.boreDiameter=inR*2;
  markMuzzle(1,y,z);
  if(far){
    // Preserve the whole expansion chamber when the side ports merge.
    turn(t,'steel',y,z,[[a,outR*.86],[a+.012,outR],[.99,outR],[1,outR*.9],[1,inR]],10);
    turn(t,'recess',y,z,[[1,inR],[a+.014,inR],[a+.014,0]],10);
    return;
  }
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
  // A narrow honed witness edge on a heat-darkened insert. Keep
  // the compensator face darker than the outgoing shell.
  turn(t,'titanium',y,z,[[1-k,inR],[1-k,r*1.066],[1,r*.997],[1,inR+k*.64],[1-k,inR]],n);
  turn(t,'machined',y,z,[[1-k*.32,r*1.025],[1,r*1.004],[1,r*.978]],n);
  turn(t,'recess',y,z,[[1-k,inR],[lip,inR]],n);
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
    // split clamp. The tie runs between the two pairs.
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
