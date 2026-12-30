import * as T from 'three';
import {payloadBay} from './payloadBay.ts';
import {collar,sides,travel,turn,type Bench} from './storeMachining.ts';

const aft=-.139,length=1-aft;

// Keep the underside of the shoe clear. The two pairs of adjustable
// clamps retreat above the casing before its centre crosses the doors.
function ejector(t:Bench,far:boolean,r:number,bomb:boolean,wing:boolean){
  const {plate,tube,loom}=t;
  const top=r+.102;
  plate('steel',-.283,.627,r+.047,0,.075,.174,.84,-.44);
  plate('armor',-.251,.27,top,0,.072,.191,.77,-.72);
  plate('steel',.238,.546,r+.086,0,.05,.139,.61,-.32);
  if(!bomb){
    // Aircraft mount ahead of the cross pin, artillery in the centre.
    const x=wing?-.2:0;
    for(const s of sides){
      const z=s*(r+.052);
      plate('steel',x-.071,x+.141,.064,z,.237,.052,.88,-.26);
      plate('armor',x-.089,x+.073,.047,z+s*.014,.173,.05,.71,-.44);
      tube('steel',x-.028,x+.028,0,z+s*.023,.069,.068,far?8:20).rotation.y=Math.PI/2;
      if(!far){
        tube('trim',x-.007,x+.007,0,z+s*.052,.047,.045,14).rotation.y=Math.PI/2;
        tube('recess',x-.004,x+.004,0,z+s*.06,.026,.026,12).rotation.y=Math.PI/2;
        plate('steel',x-.069,x+.244,top-.033,z*.69,.074,.115,.51,-.52);
        loom('recess',.01,[x-.012,.02,z],[x+.075,.072,z+s*.026],[x+.109,.157,z+s*.021],[x+.17,top,z*.63]);
      }
    }
    plate('steel',x-.07,x+.114,top-.044,0,.074,2*r+.132,.81,-.31);
  }
  for(const s of sides){
    const z=s*(r*.63+.013);
    tube('steel',-.175,.579,r+.046,z,.026,.024,far?7:16);
    if(!far){
      tube('trim',-.174,.598,r+.072,z,.009,.008,10);
      plate('armor',-.143,.158,top-.013,z,.056,.046,.73,-.39);
      for(const x of [-.06,.191,.353,.527])tube('steel',x,x+.026,r+.049,z,.037,.035,16);
      // The inspection plate uncovers the high pressure return line.
      travel(plate('armor',.263,.409,r+.054,z,.073,.067,.86,-.14),5,.089);
      loom('brass',.005,[-.147,top,z*.6],[.205,top+.001,z*.72],[.238,r+.071,z],[.37,r+.056,z]);
    }
    for(const x of [.211,.506]){
      const contact=r*.767;
      plate('steel',x-.051,x+.047,r+.047,z,.077,.079,.86,-.21);
      travel(plate('steel',x-.03,x+.041,(contact+r+.041)/2,z,r+.05-contact,.037,.79,-.23),5,0,.033,.011*s);
      if(far)continue;
      const pad=plate('rubber',x-.041,x+.041,contact,z,.025,.046);
      pad.rotation.x=s*.67;
      travel(pad,5,0,.033,.011*s);
      tube('steel',x-.021,x+.018,r+.039,z+s*.025,.026,.025,14).rotation.y=Math.PI/2;
      tube('trim',x-.006,x+.005,r+.039,z+s*.048,.015,.015,12).rotation.y=Math.PI/2;
      travel(tube('trim',x-.024,x+.022,r+.011,z,.009,.009,10),5,0,.041,.011*s);
    }
  }
  if(far)return;
  plate('recess',-.175,.152,top+.034,0,.02,.111,.9,-.34);
  for(let k=0;k<7;k++){
    const x=-.161+k*.041;
    const part=plate('steel',x,x+.031,top+.045,0,.011,.105,.972,-.3);
    part.userData.machine=[3,x,top+.045,.735];
  }
  tube('steel',.442,.632,top-.029,0,.049,.039,18);
  tube('glass',.629,.649,top-.029,0,.035,.029,18);
}

// Fluted doors fit the same two hinge pins as the common gravity bay.
// Give the heavy cassette its own transversely stiffened external skin.
function blastDoors(t:Bench,far:boolean,r:number){
  payloadBay(t,far,r,.024,false);
  if(far)return;
  const {plate,tube,loom}=t;
  const hinge=-r-.044;
  for(const s of sides){
    const z=s*(r+.095);
    const door=(m:T.Mesh)=>{m.userData.machine=[6,hinge,z,s*Math.PI/2];};
    // Fixed service pipe and two return cylinders.
    loom('steel',.011,[-.124,hinge+.048,z+s*.041],[.014,hinge+.156,z+s*.088],
      [.514,hinge+.147,z+s*.111],[.672,hinge+.048,z+s*.046]);
    tube('steel',.177,.377,hinge+.051,z+s*.06,.019,.019,14);
    tube('trim',.348,.701,hinge+.051,z+s*.06,.009,.009,12);
    for(const x of [.148,.35,.69]){
      plate('armor',x-.021,x+.019,hinge+.049,z+s*.044,.068,.061,.9,-.18);
      tube('trim',x-.007,x+.007,hinge+.053,z+s*.078,.013,.013,10).rotation.y=Math.PI/2;
    }
    const outside=z+s*.026;
    for(const [a,b] of [[-.156,.129],[.19,.659],[.731,.95]]){
      door(plate('steel',a,b,hinge-.136,outside,.155,.014,.82,-.249));
      door(plate('recess',a+.035,b-.026,hinge-.135,outside+s*.008,.069,.006,.64,-.37));
      door(plate('armor',a+.048,b-.033,hinge-.129,outside+s*.013,.046,.007,.63,-.39));
      door(tube('steel',a+.013,b-.015,hinge-.192,outside,.008,.008,9));
    }
    for(const x of [.152,.694,.956]){
      door(plate('steel',x,x+.036,hinge-.115,outside,.203,.032,.92,.057));
      for(const h of [.046,.161])
        door(tube('trim',x+.014,x+.024,hinge-h,outside+s*.013,.008,.008,8));
    }
    door(plate('team',.27,.354,hinge-.072,outside+s*.01,.023,.009,.95,.37));
  }
}

// Folded control vanes fit below the cradle until the store has left.
// Their roots follow radial pockets in the pressure casing.
function vanes(t:Bench,far:boolean,r:number,bomb:boolean){
  for(let k=0;k<4;k++){
    const a=.25*Math.PI+k*.5*Math.PI;
    const c=Math.cos(a),s=Math.sin(a),reach=bomb?1.17:1.012;
    const tab=t.plate('steel',-.122,bomb?.061:.103,r*reach*c,r*reach*s,
      r*(bomb?.514:.077),.016,.328,-.605,.126);
    tab.rotation.x=a;
    if(far)continue;
    t.tube('steel',-.127,.087,r*.94*c,r*.94*s,.014,.011,12);
    t.tube('trim',-.111,-.024,r*.986*c,r*.986*s,.008,.007,10);
    if(bomb)continue;
    const cover=t.plate('steel',.295,.538,r*c,r*s,.009,.032,.489,-.68);
    cover.rotation.x=a;
    t.tube('recess',.306,.527,r*.934*c,r*.934*s,.011,.009,12);
  }
}

export function dropStore(t:Bench,far:boolean,bomb:boolean,chassis:string,aspect:number){
  const {gun,recoil,mount,markMuzzle,tube}=t;
  const r=bomb?.166:Math.min(.119,length*aspect/18);
  const n=far?10:30;
  if(bomb){
    // Bay doors are part of the aircraft. A loose cassette on the
    // armory bench only carries the ejector and suspension shoes.
    if(chassis)blastDoors(t,far,r);
    gun.userData.shoeHeight=r+.109;
  }
  ejector(t,far,r,bomb,chassis==='stratobomber');
  gun.userData.store={length,diameter:r*2,exposed:true};
  mount(recoil);
  // A bomb separates at its centre of mass. A guided rail uses the
  // nose station so the flight object begins on the very same shoe.
  markMuzzle(bomb?1-length/2:1,0,0);
  const load=new T.Group();
  load.name='payload';
  recoil.add(load);
  mount(load);
  const xt=(u:number)=>aft+length*u;
  turn(t,'steel',0,0,n,[aft,r*.625],[xt(.026),r*.86],[xt(.063),r*.98],
    [xt(.122),r],[xt(.761),r],[xt(.795),r*.963]);
  tube('steel',aft,aft+.009,0,0,r*.61,r*.66,n);
  if(bomb){
    turn(t,'armor',0,0,n,[.091,r*.994],[.096,r*1.012],[.747,r*1.011],[.806,r]);
    turn(t,'steel',0,0,n,[.772,r],[.816,r],[.873,r*.831],[.916,r*.619],
      [.967,r*.291],[.987,r*.185],[1,r*.151]);
    tube('steel',.99,1,0,0,r*.19,r*.146,n);
    tube('brass',.722,.741,0,0,r*1.02,r*1.02,n);
    if(!far){
      collar(t,'steel',0,0,30,.049,.11,r*1.038,r*1.06,r*.973);
      collar(t,'trim',0,0,24,.105,.117,r*1.067,r*1.046,r);
      for(const s of sides){
        t.plate('steel',.048,.59,-.027,s*r,.059,.03,.611,-.53);
        t.plate('armor',.071,.354,-.03,s*(r+.014),.046,.021,.623,-.713);
        tube('trim',.119,.314,-.029,s*(r+.027),.006,.004,8);
      }
      for(const x of [.207,.499,.755])
        collar(t,'steel',0,0,24,x,x+.033,r*1.026,r*1.018,r);
    }
  }else{
    turn(t,'armor',0,0,n,[xt(.563),r*.998],[xt(.574),r*1.019],[xt(.74),r*1.011],[xt(.789),r*.98]);
    turn(t,'steel',0,0,n,[xt(.776),r],[xt(.807),r*.99],[xt(.889),r*.832],
      [xt(.918),r*.767],[xt(.935),r*.69]);
    turn(t,'glass',0,0,n,[xt(.91),r*.761],[xt(.946),r*.641],[xt(.979),r*.45],[xt(.997),r*.211]);
    tube('steel',xt(.995),1,0,0,r*.243,r*.154,n);
    tube('brass',xt(.671),xt(.693),0,0,r*1.03,r*1.03,n);
    if(!far){
      for(const u of [.085,.245,.742])
        collar(t,'trim',0,0,24,xt(u),xt(u+.011),r*1.024,r*1.018,r*.99);
      collar(t,'steel',0,0,24,xt(.91),xt(.928),r*.79,r*.768,r*.723);
      for(const s of sides){
        t.cover('armor',.059,.597,0,0,r*1.027,s*1.568,.43,.992);
        tube('trim',.193,.495,0,s*r*1.019,.004,.005,8);
      }
      turn(t,'recess',0,0,26,[aft-.001,r*.569],[aft+.002,r*.519],[aft+.071,r*.347]);
      turn(t,'steel',0,0,26,[aft-.002,r*.676],[aft+.011,r*.71],[aft+.019,r*.752]);
    }
  }
  vanes(t,far,r,bomb);
  mount(gun);
  return gun;
}
