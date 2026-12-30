// Heavy artillery and guided stores. All dimensions are in the same
// pitch frame as the muzzle markers. No changes to the carrier footprint.
import * as T from 'three';
import type { Surface } from './hulls.ts';

interface Bench {
  gun:T.Group;
  recoil:T.Group;
  mount(g:T.Group):void;
  markMuzzle(x:number,y:number,z:number):void;
  mesh(t:Surface,g:T.BufferGeometry,x:number,y:number,z:number):T.Mesh;
  plate(t:Surface,a:number,b:number,y:number,z:number,h:number,w:number,taper?:number,rake?:number,cut?:number):T.Mesh;
  tube(t:Surface,a:number,b:number,y:number,z:number,r:number,tip?:number,n?:number):T.Mesh;
  cover(t:Surface,a:number,b:number,y:number,z:number,r:number,angle:number,sweep:number,taper?:number):void;
  loom(t:Surface,r:number,...points:number[][]):void;
}
const sides=[-1,1];
const locked=(m:T.Mesh,travel:number)=>{ m.userData.machine=[4,travel,0,0]; };
const release=(m:T.Mesh,y:number,z:number)=>{ m.userData.machine=[5,0,y,z]; };

// Turn the entire contour including the return through the bore. Open
// parts have visible wall thickness even looking through the brake.
function turned(t:Bench,tag:Surface,y:number,z:number,n:number,...profile:[number,number][]) {
  const points=profile.map(([x,r])=>new T.Vector2(r,x));
  return t.mesh(tag,new T.LatheGeometry(points,n).rotateZ(-Math.PI/2),0,y,z);
}
function sleeve(t:Bench,tag:Surface,y:number,z:number,x0:number,x1:number,r:number,front:number,inside:number,n=24) {
  const fillet=Math.min(.003,(x1-x0)*.22,(Math.min(r,front)-inside)*.43);
  return turned(t,tag,y,z,n,[x0,inside],[x0,r-fillet],[x0+fillet,r],
    [x1-fillet,front],[x1,front-fillet],[x1,inside],[x0,inside]);
}

// Each shoe has an independent slide behind a fixed dog. The upper
// cylinders stay on the carriage while their rods follow the crossheads.
function recoilBed(t:Bench,far:boolean,heavy:boolean,side:number) {
  const {plate,tube,loom,cover}=t;
  const z=side*.088, top=heavy?.137:.121, out=side*(heavy?.128:.099);
  const end=heavy?.404:.339;
  plate('steel',-.261,.205,.008,z,.175,.164,.914,-.24);
  plate('armor',-.226,.148,.092,z,.096,.146,.73,-.49);
  tube('steel',-.215,end,top,out,.053,.04,far?8:24);
  if (far) return;
  // The gland stays on the fixed cylinder and surrounds the sliding rod.
  sleeve(t,'armor',top,out,-.177,.093,.062,.056,.046);
  sleeve(t,'steel',top,out,.197,end-.016,.05,.044,.041);
  sleeve(t,'steel',top,out,end-.037,end+.003,.048,.044,.022);
  sleeve(t,'trim',top,out,end-.016,end-.002,.0485,.0485,.044);
  sleeve(t,'steel',top,out,-.236,-.19,.049,.064,.037);
  tube('recess',-.239,-.236,top,out,.038);
  for(const a of [-.174,.084,end-.062]){
    plate('steel',a-.017,a+.013,top*.8,out,.113,.117,.93,-.14);
    tube('steel',a-.014,a+.014,top,out,.063,.065,24);
    tube('trim',a-.012,a-.005,top+.063,out,.007,.007,8).rotation.z=Math.PI/2;
  }
  const line=side*(heavy?.19:.155);
  loom('steel',.009,[-.226,.077,line],[-.091,.155,line],[.136,.168,line],[end-.029,top,out]);
  loom('brass',.005,[-.218,.055,line],[-.164,.127,line],[.151,.137,line],[.198,top,out]);
  const post=side*.051;
  // Sight hood looking past the recoiling jacket.
  if (side>0) {
    plate('steel',-.062,.094,.147,post,.082,.089,.76,-.27);
    tube('recess',.076,.188,.161,post,.034,.029);
    tube('glass',.188,.191,.161,post,.022);
    cover('armor',.025,.199,.161,post,.039,0,3.51,.91);
    tube('trim',.152,.162,.161,post,.041,.041);
    tube('light',.185,.19,.176,post,.003,.003,8);
  } else {
    // Plate seals leave the inspection glass and hinge ends exposed.
    plate('armor',-.125,.144,.153,post,.058,.064,.69,-.31);
    plate('recess',-.109,.07,.181,post,.007,.046,.92,-.13);
    for(let i=0;i<6;i++){
      const x=-.087+.024*i;
      plate('steel',x,x+.012,.187,post,.013,.044,.77,-.32);
    }
  }
}

function loadingBay(t:Bench,far:boolean,heavy:boolean,side:number) {
  const {plate,tube,loom}=t;
  const z=side*.18;
  // Tapered rear bustle with a protected ammunition path underneath.
  plate('steel',-.33,.091,-.012,z,.191,.088,.82,-.24);
  plate('armor',-.306,.061,.066,z,.143,.096,.71,-.34);
  if(heavy) {
    plate('steel',.04,.377,.053,z,.174,.082,.61,-.44);
    plate('armor',.063,.26,.047,z*1.1,.138,.072,.71,-.56);
  } else if (side<0) {
    // Port cassette shows successive loaded rounds between the end
    // frames. Rounds and carrier links advance with the same feed stroke.
    plate('steel',-.284,.092,.028,-.228,.176,.102,.83,-.18);
    plate('armor',-.291,-.231,.094,-.216,.133,.128,.84,-.52);
    plate('armor',.033,.112,.068,-.219,.124,.125,.76,-.56);
    if(!far) {
      plate('recess',-.24,.063,.071,-.252,.098,.072,.87,-.11);
      for(let i=0;i<4;i++) {
        const x=-.209+i*.061;
        const casePart=tube('steel',x-.057,x+.041,.124,-.206,.027,.027,22);
        casePart.rotation.y=Math.PI*.5;
        locked(casePart,.048);
        const cap=tube('brass',x-.032,x+.016,.124,-.268,.027,.021,20);
        cap.rotation.y=Math.PI*.5;
        locked(cap,.048);
        const disk=tube('recess',x-.011,x-.005,.124,-.291,.014,.014,12);
        disk.rotation.y=Math.PI*.5;
        locked(disk,.048);
        locked(plate('steel',x-.019,x+.005,.15,-.242,.021,.058,.935,-.21),.048);
      }
      tube('steel',-.263,.069,.083,-.278,.011);
      tube('trim',-.266,.067,.154,-.258,.006,.006,10);
    }
  }
  if(far)return;
  const edge=side*.226;
  // The trunnion carries bearing load through the webs on both sides.
  for(const [depth,outer,inner,w] of [[.211,.067,.067,.036],[.231,.051,.046,.017],[.242,.027,.024,.009]]) {
    tube('steel',-w/2,w/2,0,side*depth,outer,inner,24).rotation.y=Math.PI/2;
  }
  if(heavy || side>0) {
    plate('recess',-.241,-.047,.097,edge,.045,.016,.93,-.17);
    for (let i=0;i<6;i++){
      const x=-.229+i*.029;
      plate('steel',x,x+.012,.097,edge*1.02,.044,.014,.89,-.39);
    }
    plate('armor',-.288,-.182,-.033,edge,.126,.023,.842,-.22);
    plate('team',-.212,-.181,-.024,edge*1.018,.112,.015,.92,-.16);
    loom('steel',.009,[-.132,.004,edge],[-.097,-.055,edge*1.06],[.084,-.082,edge*.99],[.19,.045,edge*.88]);
  }
  // The transfer rack at the rear resets while the breech is open.
  const rail=side*.092;
  plate('steel',-.355,-.021,-.089,rail,.069,.102,.85,-.31);
  tube('recess',-.367,-.065,-.105,rail,.032,.035);
  locked(tube('trim',-.378,-.169,-.105,rail,.022,.022),.092);
  locked(plate('steel',-.382,-.342,-.058,rail,.11,.075,.82,-.23),.092);
  for(const i of [-1,1]) {
    const pos=rail+i*.037;
    tube('steel',-.375,-.057,-.084,pos,.008,.009,10);
  }
  plate('steel',-.367,-.285,.015,side*.164,.18,.041,.93,-.32);
  tube('trim',-.384,-.331,.08,side*.164,.011,.011,10);
  tube('steel',-.381,-.338,-.043,side*.173,.031,.027,18);
  tube('recess',-.384,-.378,-.043,side*.173,.019);
}

// The long gun's cradles carry two exposed gas accumulators. The outer
// shells stop short of the gland so its return line still clears the rod.
function accumulator(t:Bench,far:boolean,side:number) {
  const {tube,plate,cover,loom}=t;
  const z=side*.179,y=.148;
  tube('steel',-.138,.362,y,z,.057,.044,far?8:24);
  tube('armor',-.126,.178,y,z,.064,.059,far?8:24);
  plate('armor',.138,.381,.113,z,.147,.113,.49,-.44);
  plate('steel',-.153,.05,.212,z*.69,.04,.075,.755,-.19);
  if(far)return;
  turned(t,'steel',y,z,30,[-.158,.024],[-.152,.045],[-.137,.055],[-.096,.066],
    [-.09,.066],[-.083,.054],[-.082,.044],[-.136,.04],[-.158,.024]);
  tube('recess',-.159,-.154,y,z,.029);
  tube('brass',-.164,-.158,y,z,.013,.019,16);
  for(const x of [-.099,.116,.218,.296]){
    const r=x<.2?.066:.054;
    sleeve(t,'steel',y,z,x,x+.026,r,r+.001,r-.016);
    const axis=y+r+.003;
    plate('steel',x-.002,x+.027,axis,z,.018,.056,.89);
    for (const d of sides)
      tube('trim',x+.011,x+.017,axis+.009,z+.018*d,.005,.005,8).rotation.z=Math.PI/2;
  }
  cover('armor',-.069,.107,y,z,.071,side*.61,1.595,.965);
  cover('steel',.145,.31,y,z,.061,side*.61,1.695,.871);
  sleeve(t,'steel',y,z,.339,.388,.05,.042,.023,28);
  tube('recess',.348,.387,y,z,.032,.032,20);
  sleeve(t,'trim',y,z,.363,.374,.05,.049,.044);
  // Brake manifold spans the two pressure circuits on this shoe.
  const inner=side*.082;
  plate('steel',.045,.308,.168,inner,.07,.052,.68,-.42);
  for(const d of sides){
    const from=.064+d*.038,out=inner+d*.014;
    tube('steel',from-.063,from+.133,.201,out,.015,.011,18);
    sleeve(t,'trim',.201,out,from+.123,from+.146,.016,.014,.009,12);
    loom(d<0?'steel':'brass',.006,[from+.139,.201,out],[.266,.192,out],
      [.322,.178,z*.663],[.346,y+.039,z]);
  }
  loom('steel',.009,[-.155,.146,z],[-.174,.212,z],[-.107,.226,z*.772],[.053,.226,z*.79],[.09,.19,inner]);
  plate('armor',-.144,.018,.228,z*.72,.024,.063,.818,-.29);
  for(const x of [-.145,-.017]) {
    plate('steel',x,x+.027,.234,z*.73,.017,.073,.91);
    for(const d of sides) tube('trim',x+.009,x+.014,.242,z*.73+d*.024,.005,.005,8).rotation.z=Math.PI*.5;
  }
}

// Cased cargo rounds enter an indexing drum through the link belt on
// the port side. Its inspection gap shows the transfer stroke. The
// opposite cheek carries the programming and tracking optics.
function fuzeStation(t:Bench,far:boolean) {
  const {tube,plate,cover,loom}=t;
  const z=-.19,y=.163;
  tube('steel',-.169,.291,y,z,.069,.065,far?8:26);
  tube('armor',-.174,-.087,y,z,.078,.076,far?8:26);
  tube('armor',.187,.269,y,z,.076,.078,far?8:26);
  plate('armor',-.094,.29,.116,.157,.119,.125,.68,-.56);
  tube('steel',.086,.424,.17,.162,.046,.036,far?7:22);
  if(far)return;
  for(const x of [-.18,-.098,.167,.231]) {
    sleeve(t,'steel',y,z,x,x+.027,.08,.079,.062);
  }
  tube('recess',-.191,-.181,y,z,.049,.048,24);
  turned(t,'steel',y,z,28,[.264,.064],[.284,.069],[.303,.067],[.312,.054],
    [.312,.048],[.31,.044],[.298,.044],[.298,.023],[.312,.023],[.32,.014],[.32,.011]);
  tube('recess',.289,.298,y,z,.047);
  for(let i=0;i<7;i++){
    const a=1.51-i*.433, h=y+.066*Math.cos(a),offset=z+.066*Math.sin(a);
    tube('recess',-.08,.176,h,offset,.014,.014,12);
    locked(tube('steel',-.073,.073,h,offset,.013,.013,16),.067);
    locked(tube('brass',.071,.093,h,offset,.013,.011,12),.067);
    locked(tube('steel',.093,.113,h,offset,.011,.005,12),.067);
  }
  cover('armor',-.075,.16,y,z,.082,.7,1.05,.979);
  tube('trim',-.104,.219,.21,-.253,.006,.006,9);
  tube('steel',-.163,.25,.156,-.264,.01,.01,14);
  loom('steel',.008,[.28,.121,z],[.323,.111,z],[.371,.106,-.136],[.338,.132,-.106]);
  const optic=.162;
  for(const x of [.15,.254,.352]){
    sleeve(t,'steel',.17,optic,x,x+.017,.048,.049,.034);
    plate('steel',x-.015,x+.022,.114,optic,.093,.062,.69,-.42);
  }
  // Field stop, mask and lens set back from a raised armored eyebrow.
  cover('armor',.122,.357,.17,optic,.05,.019,3.34,.9);
  cover('steel',.346,.442,.17,optic,.045,.053,3.43,.942);
  sleeve(t,'trim',.17,optic,.404,.417,.041,.041,.034);
  sleeve(t,'steel',.17,optic,.414,.431,.041,.038,.029);
  tube('glass',.424,.426,.17,optic,.03);
  tube('light',.426,.427,.175,optic-.011,.005,.005,10);
  loom('steel',.009,[-.106,.104,.21],[-.167,.183,.219],[-.065,.197,.219],[.123,.182,.209],[.156,.172,optic]);
}

// Replaceable brake vanes expose the inside of both expansion chambers.
// The lighter howitzer uses a short brake with a separate programming
// collar for the timed cargo instead of an extended blast cage.
function muzzleBrake(t:Bench,far:boolean,heavy:boolean,z:number) {
  const {plate,tube,markMuzzle,cover}=t;
  const start=heavy?.805:.885, r=heavy?.061:.055, bore=.031836;
  if(far){
    turned(t,'steel',0,z,10,[start,bore],[start,r*.94],[1,r],[1,bore],[start,bore]);
    markMuzzle(1,0,z);
    return;
  }
  const stations=heavy ? [start,.866,.926,.976] : [start,.932,.976];
  for(const x of stations) {
    const out=x===.976 ? 1 : x+.018;
    turned(t,'steel',0,z,40,[x,bore],[x,r-.003],[x+.003,r],
      [out-.005,r],[out,r*.92],[out,bore+.003],[out-.004,bore],[x,bore]);
    sleeve(t,'recess',0,z,x+.003,out-.006,bore+.002,bore+.002,bore-.0003,32);
  }
  // Split retaining bush has its own hard wear lip. Two lock dogs
  // carry the removable face ring, clear of the vent windows.
  const n=heavy?36:26;
  turned(t,'blued',0,z,n,[.974,r*.967],[.977,r*1.06],[.984,r*1.06],[.987,r*.982]);
  turned(t,'machined',0,z,n,[.997,r*.947],[1,r*.929],[1,r*.889]);
  turned(t,'recess',0,z,n,[.998,bore*1.061],[.994,bore],[.977,bore]);
  for(const s of sides){
    const y=s*(r-.011);
    plate('steel',.931,.983,y,z,.023,r*.57,.912,-s*.211);
    tube('recess',.99,.999,y,z,.005,.005,12);
    tube('trim',.998,1,y,z,.003,.0028,6);
  }
  for (const s of sides) {
    // Machined upper and lower webs. Leave the side windows open.
    const y=s*(r-.007);
    cover('steel',start-.004,.98,0,z,r+.002,s>0?0:Math.PI,1.42);
    plate('steel',start-.001,.97,y,z,.014,r*1.34,.834,-.2);
    plate('trim',start+.021,.955,y*1.16,z,.003,.012,.81);
    for(const x of [start+.009,.94]) {
      for(const sign of sides){
        tube('steel',x-.004,x+.006,y*1.08,z+sign*.019,.005,.005,9).rotation.z=Math.PI/2;
      }
    }
  }
  markMuzzle(1,0,z);
}

// Plumb a sliding heat exchanger directly to its jacket. The tube, oil
// feed, inspection window and lock dogs all run back with their barrel.
function cooler(t:Bench,far:boolean,heavy:boolean,side:number) {
  const {plate,tube,loom,cover}=t;
  const z=side*(heavy?.183:.164), y=heavy?.043:.029;
  const x=heavy?.451:.339,end=heavy?.702:.573;
  plate('steel',x,end,y,z*.961,.083,.063,.71,-.398);
  tube('armor',x-.013,end,y,z,.038,.029,far?7:22);
  if(far)return;
  sleeve(t,'steel',y,z,x-.015,x+.018,.043,.044,.029);
  sleeve(t,'steel',y,z,end-.021,end+.01,.038,.033,.022);
  sleeve(t,'trim',y,z,end+.005,end+.016,.031,.028,.012);
  tube('recess',end,end+.015,y,z,.016,.016,18);
  tube('steel',x-.023,end-.018,y+.038,z*.93,.012,.009,14);
  const a=x+.028,b=end-.034;
  cover('armor',a,b,y,z,.043,-side*.425,1.83,.855);
  for(const d of sides) {
    const h=y+.013*d;
    tube('steel',a,b,h,z+side*.039,.006,.006,9);
    for(const q of [a-.009,b-.003])
      tube('steel',q-.005,q+.013,h,z+side*.039,.009,.009,9);
  }
  for(let j=0;j<6;j++){
    const p=a+.021+j*(b-a-.039)/5;
    const r=.041-j*.001;
    // Short thermal fins sit inside the guard rails, away from the bore.
    cover('steel',p,p+.009,y,z,r,side*1.51,1.87,.924);
  }
  for(const q of [x+.001,end-.022]){
    const pos=z*.887;
    plate('steel',q-.013,q+.013,y+.037,pos,.036,.071,.92,-.24);
    for(const d of sides) {
      tube('trim',q-.005,q+.001,y+.056,pos+d*.023,.006,.006,8).rotation.z=Math.PI/2;
    }
  }
  const u=side*(heavy?.128:.099), h=heavy?.137:.121;
  const pin=heavy?.595:.527;
  loom('steel',.007,[x-.017,y,z],[x-.035,y+.019,z],[pin-.065,h-.015,u+side*.036],[pin-.034,h,u]);
  loom('brass',.004,[x-.014,y-.013,z],[x-.049,y+.002,z],[pin-.053,h-.039,u+side*.039],[pin-.017,h-.038,u]);
  sleeve(t,'trim',h,u,pin-.059,pin-.052,.039,.04,.035,18);
  for(const d of sides) {
    tube('steel',pin-.016,pin+.025,h+d*.013,u+side*.012,.006,.006,9);
  }
  const up=h-.031, cheek=u+side*.036;
  plate('armor',pin-.033,pin+.013,up,cheek,.107,.034,.61,-.42);
  tube('steel',pin-.02,pin+.006,up,cheek+side*.016,.02,.017,17).rotation.y=-side*Math.PI/2;
  tube('trim',pin-.01,pin-.004,up,cheek+side*.028,.011,.011,10).rotation.y=-side*Math.PI/2;
}

// A pair of pop-up shields protect the recuperator glands in travel.
// They lift on their own guides in preparation for the delivery stroke.
function guard(t:Bench,heavy:boolean,side:number){
  const {plate,tube,loom}=t;
  const z=side*(heavy?.128:.099),y=heavy?.137:.121;
  const x=heavy?.403:.338;
  const raise=(part:T.Mesh)=>release(part,.029,0);
  raise(plate('armor',x-.11,x+.071,y+.047,z,.032,.101,.671,-.9));
  raise(plate('steel',x-.106,x+.022,y+.063,z,.014,.072,.76,-.61));
  raise(plate('recess',x-.046,x+.031,y+.068,z,.007,.032,.86,-.59));
  for(const d of sides) {
    const post=z+.04*d;
    for(const q of [x-.067,x-.015]){
      tube('recess',q-.019,q+.019,y+.016,post,.015,.014,14).rotation.z=Math.PI/2;
      const guide=sleeve(t,'steel',0,0,-.026,.026,.014,.013,.007,16);
      guide.rotation.z=Math.PI/2;
      guide.position.set(q,y+.014,post);
      const rod=tube('trim',q-.037,q+.037,y+.011,post,.007,.007,12);
      rod.rotation.z=Math.PI/2;
      raise(rod);
      raise(plate('steel',q-.013,q+.011,y+.054,post,.025,.03,.855,-.35));
      const lock=tube('trim',q-.006,q+.002,y+.067,post,.006,.006,10);
      lock.rotation.z=Math.PI/2;
      raise(lock);
    }
  }
  if(heavy) {
    const socket=z+side*.044;
    loom('steel',.005,[x-.12,y+.052,socket],[x-.13,y+.043,socket+side*.019],
      [x-.079,y+.021,socket+side*.014],[x-.064,y+.017,socket]);
  }
}

// A transportable canister carries its own nozzle ring and rear blind.
// The common launchCell adds the open mouth and indexed round at the
// other end, keeping this frame aligned with the flight model.
function canister(t:Bench,y:number,z:number,r:number,end:number) {
  const {tube}=t;
  const tip=end-.001;
  turned(t,'steel',y,z,24,[.126,.034],[.126,r],[.351,r],[.367,r*.958],
    [.582,r*.958],[.61,r],[tip,r],[tip,r*.95],[.126,.034]);
  sleeve(t,'steel',y,z,.317,.38,r*1.088,r*1.081,r*.952,20);
  sleeve(t,'armor',y,z,.414,.587,r*1.017,r*1.009,r*.928,22);
  sleeve(t,'steel',y,z,.665,.709,r*1.085,r*1.084,r*.945,22);
  sleeve(t,'trim',y,z,.714,.728,r*1.021,r*1.019,r*.977,18);
  // Stepped aft diffuser with a shallow shadow behind the opening.
  turned(t,'steel',y,z,18,[-.386,r*.674],[-.386,r*.926],[-.369,r*1.05],
    [-.331,r],[-.24,r],[-.24,r*.84],[-.351,r*.761],[-.379,r*.674],[-.386,r*.674]);
  tube('recess',-.353,-.348,y,z,r*.82,r*.82,16);
  tube('steel',-.372,-.347,y,z,r*.179,r*.244,12);
}

// Each independent four-cell cassette can slide out between the cross
// webs. Its forward end is tied back to the root by two guide rails.
function quad(t:Bench,far:boolean,y:number,z:number,step:number,r:number,end:number) {
  const {plate,tube,loom}=t;
  const outer=Math.sign(z),vertical=Math.sign(y-.062);
  plate('steel',-.303,far?end-.001:.286,y,z,.202,.201,.984,far?0:-.084);
  if(!far)plate('armor',-.246,.233,y,z,.211,.207,.93,-.344);
  plate('steel',.583,.63,y,z,.215,.215,.964,-.04);
  if(far)return;
  for(const row of sides)for(const col of sides) {
    canister(t,y+row*step*.5,z+col*step*.5,r,end);
  }
  plate('steel',-.333,-.275,y,z,.21,.207,.942,-.146);
  plate('steel',.183,.252,y,z,.223,.212,.943,-.127);
  const flank=z+outer*.104,deck=y+vertical*.102;
  // The longitudinal tie has a captive hexagonal fastener at the end.
  tube('steel',-.373,.735,y,z,.022,.019,18);
  sleeve(t,'steel',y,z,.628,.683,.029,.025,.019,18);
  tube('steel',-.384,-.361,y,z,.025,.026,14);
  tube('trim',-.386,-.381,y,z,.016,.015,8);
  tube('steel',.723,.753,y,z,.027,.024,14);
  tube('recess',.753,.755,y,z,.016,.016,12);
  tube('trim',.752,.758,y,z,.012,.012,6);
  plate('armor',.236,.591,y,flank,.102,.017,.697,-.36);
  plate('steel',.097,.703,deck,z,.023,.078,.62,-.41);
  for(const side of sides) {
    const position=z+side*.041;
    tube('steel',.175,.67,deck,position,.011,.01,12);
    tube('trim',.287,.598,y+side*.027,flank+outer*.009,.005,.006,10);
    for(const x of [.205,.573]) {
      plate('steel',x,x+.061,deck,position,.037,.041,.875,-.33);
      tube('trim',x+.028,x+.038,deck+vertical*.018,position,.007,.007,8).rotation.z=Math.PI*.5;
    }
  }
  // The outboard safety catches uncover the feedthroughs before a
  // salvo. Their sliding pins remain inside the circular guide bosses.
  const bracket=flank+outer*.021;
  const unlock=(m:T.Mesh)=>release(m,0,outer*.015);
  const axis=deck-vertical*.043;
  tube('steel',.287,.591,axis,bracket,.018,.018,16);
  sleeve(t,'steel',axis,bracket,.297,.347,.026,.026,.016,17);
  sleeve(t,'steel',axis,bracket,.509,.551,.026,.025,.016,17);
  tube('trim',.328,.533,axis,bracket,.014,.014,14);
  for(const x of [.312,.534]) {
    tube('recess',x-.023,x+.023,y,bracket,.043,.042,18).rotation.y=-outer*Math.PI*.5;
    tube('steel',x-.019,x+.019,y,bracket+outer*.01,.03,.029,18).rotation.y=-outer*Math.PI*.5;
    const lock=tube('trim',x-.016,x+.016,y,bracket+outer*.021,.012,.012,10);
    lock.rotation.y=Math.PI*.5;
    unlock(lock);
  }
  unlock(plate('armor',.293,.551,y,bracket+outer*.037,.061,.018,.81,-.55));
  unlock(plate('recess',.351,.481,y,bracket+outer*.044,.022,.009,.81,-.55));
  loom('steel',.007,[.412,axis,bracket],[.418,deck,bracket],[.485,deck+vertical*.009,z+outer*.061],[.571,deck,z]);
  // Lock lever and pressure equalizer at the aft service connection.
  const f=flank+outer*.011;
  plate('steel',-.211,.091,y,f,.14,.034,.872,-.31);
  plate('armor',-.17,.037,y,f+outer*.009,.118,.037,.781,-.58);
  tube('steel',-.182,.046,y+vertical*.046,f+outer*.029,.013,.012,16);
  loom('steel',.009,[-.171,y+vertical*.037,f],[-.214,y+vertical*.066,f],
    [-.144,deck+vertical*.006,z+outer*.071],[.062,deck+vertical*.014,z+outer*.071],[.183,deck,z]);
}

export function battery(t:Bench,far:boolean,cy:number,step:number,r:number,end:number) {
  const {plate,tube,cover,loom}=t;
  for(const side of sides){
    for(const v of sides)quad(t,far,cy+v*step,side*step,step,r,end);
    const z=.215*side;
    plate('steel',-.181,.42,cy,z,.134,.084,.56,-.421);
    tube('steel',-.024,.042,cy,z+side*.039,.093,.09,far?8:24).rotation.y=-side*Math.PI/2;
    if(far){
      plate('armor',-.177,.501,cy+.233,side*.109,.071,.111,.623,-.61);
      plate('team',.571,.616,cy+.112,z,.176,.021,.981,-.11);
      continue;
    }
    tube('recess',-.009,.018,cy,z+side*.072,.078,.078,22).rotation.y=-side*Math.PI/2;
    tube('steel',-.011,.024,cy,z+side*.073,.065,.056,24).rotation.y=-side*Math.PI/2;
    tube('trim',.001,.011,cy,z+side*.089,.028,.027,18).rotation.y=-side*Math.PI/2;
    const y=cy+.232, post=side*.112;
    plate('steel',-.165,.405,y,post,.042,.108,.755,-.36);
    tube('steel',-.219,.485,y+.004,post,.029,.022,20);
    tube('trim',-.235,-.213,y+.004,post,.019,.021,14);
    sleeve(t,'steel',y+.004,post,.308,.351,.03,.03,.02);
    sleeve(t,'steel',y+.004,post,.42,.489,.029,.028,.016);
    tube('recess',.483,.497,y+.004,post,.02,.019,14);
    // The lead screws are shielded until a salvo is selected.
    const lift=(m:T.Mesh)=>release(m,.021,side*.018);
    lift(plate('armor',-.169,.301,y+.02,post,.029,.101,.74,-.6));
    lift(plate('steel',-.114,.118,y+.031,post,.019,.052,.817,-.63));
    for(const x of [-.148,.213]){
      plate('steel',x,x+.051,y-.003,post,.063,.102,.87,-.33);
      for(const d of sides) {
        const pin=post+.041*d;
        const rod=tube('trim',x+.002,x+.054,y+.008,pin,.009,.008,10);
        rod.rotation.z=Math.PI/2;
        lift(rod);
      }
      lift(plate('steel',x,x+.045,y+.031,post,.022,.102,.88,-.34));
    }
    loom('steel',.009,[-.221,y,post],[-.277,y-.015,post],[-.229,y-.014,side*.038],[.099,y-.006,side*.038]);
    loom('brass',.005,[.349,y+.009,post],[.43,y+.027,post*.784],[.487,y+.018,side*.07],[.561,y-.016,side*.044]);
    // Straps wrap the outer pair, keeping the center service slot open.
    for(const v of sides) {
      const h=cy+v*.158;
      plate('steel',.56,.644,h,z,.134,.044,.901,-.12);
      plate('team',.571,.603,h,z+side*.015,.122,.021,.902,-.11);
      tube('steel',.572,.611,h,z+side*.029,.022,.021,14).rotation.y=Math.PI*.5;
      tube('trim',.584,.594,h,z+side*.047,.012,.012,8).rotation.y=Math.PI*.5;
    }
  }
  const top=cy+.244;
  plate('steel',-.274,.572,top,0,.068,.119,.615,-.644);
  tube('steel',-.091,.564,top+.009,0,.045,.032,far?7:22);
  if(far)return;
  // A hooded optical unit sits between the two retraction drives.
  cover('armor',-.108,.385,top+.009,0,.052,0,3.61,.78);
  sleeve(t,'steel',top+.009,0,.302,.336,.047,.046,.036);
  sleeve(t,'steel',top+.009,0,.478,.573,.041,.037,.026);
  tube('glass',.551,.566,top+.009,0,.028,.027,24);
  tube('light',.563,.567,top+.018,.009,.005,.005,12);
  for(const x of [.248,.443]){
    plate('steel',x,x+.024,top-.028,0,.048,.143,.781,-.28);
    for(const s of sides)tube('trim',x+.014,x+.022,top-.003,.054*s,.006,.006,10).rotation.z=Math.PI/2;
  }
}

function barrel(t:Bench,far:boolean,heavy:boolean,side:number) {
  const {plate,tube,cover,loom}=t;
  const z=.088*side, r=heavy?.044:.039;
  const back=heavy?.411:.302, forward=heavy?.664:.531;
  const end=heavy?.805:.885;
  if(far) {
    turned(t,'steel',0,z,9,[.102,.032],[.102,r*1.6],[end,r],[end,.032],[.102,.032]);
    turned(t,'armor',0,z,8,[back,.039],[back,r*1.53],[forward,r*1.41],[forward,.039]);
  } else {
    // One continuous liner with a recessed wall visible between bands.
    turned(t,'steel',0,z,40,[.093,.032],[.093,.065],[.265,.064],[.34,.057],
      [back,.052],[forward,r*1.076],[end-.017,r],[end,r*1.21],[end,.032],[.093,.032]);
    sleeve(t,'steel',0,z,.185,.242,.069,.068,.063);
    sleeve(t,'trim',0,z,.211,.224,.071,.071,.068);
    sleeve(t,'recess',0,z,.237,.297,.064,.062,.056);
    sleeve(t,'steel',0,z,back-.02,back+.022,.072,.075,.053);
    sleeve(t,'steel',0,z,forward-.029,forward+.027,.073,.064,r*1.08);
    // Segmented ceramic protection leaves a service slot along the top.
    for(const s of sides) {
      cover('armor',back+.007,forward-.007,0,z,.072,1.51*s,2.51,.966);
      const edge=z+.055*s;
      plate('steel',back+.005,forward,.046,edge,.026,.018,.91,-.38);
      tube('trim',back+.005,forward-.02,.053,edge,.004,.004,12);
    }
    tube('steel',back-.035,forward+.018,.061,z,.012,.009,16);
    for(const x of [back+.012,forward-.026]) {
      plate('steel',x-.018,x+.022,.063,z,.027,.047,.918,-.28);
      for(const s of sides)tube('trim',x-.002,x+.003,.078,z+s*.014,.004,.004,8).rotation.z=Math.PI/2;
    }
    if(heavy) {
      // Sliding thermal shield and purge valves on the forward collar.
      for(const x of [.35,.476,.584]) {
        sleeve(t,'steel',0,z,x,x+.029,.076,.079,.056);
        sleeve(t,'trim',0,z,x+.018,x+.024,.08,.08,.074,20);
      }
      for(const s of sides) {
        const l=z+s*.061;
        plate('steel',.455,.646,-.051,l,.029,.022,.815,-.47);
        tube('steel',.478,.662,-.018,l+s*.013,.009,.007,14);
        for(const x of [.476,.58,.633])
          tube('trim',x-.005,x+.002,-.052,l+s*.009,.006,.006,8).rotation.y=Math.PI/2;
      }
      const optic=z+.033*side;
      plate('steel',forward-.048,forward+.061,.064,optic,.052,.053,.716,-.37);
      tube('steel',forward-.059,forward+.041,.069,optic,.019,.015,18);
      tube('glass',forward-.062,forward-.059,.069,optic,.012,.012,14);
      sleeve(t,'steel',0,z,.701,.754,.054,.047,r);
      for(const x of [.747,.775]){
        sleeve(t,'steel',0,z,x,x+.016,.053,.051,.044,36);
        sleeve(t,'trim',0,z,x+.006,x+.01,.054,.054,.051,24);
      }
      loom('steel',.005,[forward-.06,.051,z+.06*side],[forward+.007,.043,z+.067*side],[.739,.008,z+.047*side]);
    } else {
      // The annular reader is separated from the tube by ceramic spacers.
      sleeve(t,'steel',0,z,.694,.777,.05,.059,r);
      sleeve(t,'recess',0,z,.775,.846,.055,.054,r);
      for(let j=0;j<3;j++)sleeve(t,'brass',0,z,.782+j*.019,.79+j*.019,.056,.056,.054);
      sleeve(t,'steel',0,z,.84,.877,.061,.054,r);
      tube('steel',.74,.879,.05,z,.016,.014,16);
      cover('armor',.717,.848,0,z,.062,0,2.11);
    }
    sleeve(t,'trim',0,z,end-.021,end-.012,r*1.22,r*1.23,r);
  }
  // Sliding rod extends back into the stationary gland. Its forward
  // crosshead remains attached to the barrel at maximum recoil.
  const top=heavy?.137:.121, out=side*(heavy?.128:.099);
  const x=heavy?.595:.527;
  tube('trim',.217,x,top,out,.021,.022,far?7:22);
  plate('steel',x-.047,x+.032,.103,(out+z)*.5,.125,.077,.754,-.36);
  if(!far) {
    sleeve(t,'steel',top,out,x-.07,x,.037,.039,.021);
    tube('steel',x-.031,x+.019,top,out,.039,.029,21);
    sleeve(t,'steel',top,out,x+.015,x+.026,.03,.024,.012,20);
    tube('recess',x+.019,x+.024,top,out,.013,.012,16);
    tube('trim',x+.023,x+.027,top,out,.007,.007,8);
    for(const s of sides) {
      tube('trim',x-.007,x+.004,.092,(out+z)*.5+s*.037,.012,.012,10).rotation.y=Math.PI/2;
    }
  }
  cooler(t,far,heavy,side);
  muzzleBrake(t,far,heavy,z);
}

export function twinHowitzer(t:Bench,far:boolean,heavy:boolean) {
  const {gun,recoil,mount,plate,tube}=t;
  gun.userData.boreDiameter=.063672;
  const second=new T.Group();
  second.name='second';
  gun.add(second);
  mount(gun);
  plate('steel',-.346,.148,-.074,0,.154,.319,.91,-.315);
  plate('recess',-.317,.121,.047,0,.161,.322,.818,-.23);
  for(const side of sides) {
    loadingBay(t,far,heavy,side);
    recoilBed(t,far,heavy,side);
    if(!far)guard(t,heavy,side);
    if(heavy)accumulator(t,far,side);
  }
  if(!heavy)fuzeStation(t,far);
  if (!far) {
    // The vertical sliding block opens onto the transfer guides.
    for(const side of sides){
      tube('steel',-.367,-.244,0,side*.088,.073,.074,27);
      tube('recess',-.371,-.367,0,side*.088,.048,.048,24);
      plate('steel',-.394,-.342,.02,side*.157,.218,.034,.9,-.11);
      plate('trim',-.398,-.39,.02,side*.149,.199,.014);
    }
    const gate=new T.Group();
    gate.name='action';
    gun.add(gate);
    mount(gate);
    plate('steel',-.409,-.375,.009,0,.146,.307,.924,-.05);
    for(const side of sides){
      const z=side*.078;
      plate('armor',-.416,-.404,.026,z,.089,.131,.945,-.21);
      tube('steel',-.421,-.404,.008,z,.033,.029,18);
      tube('trim',-.423,-.418,.008,z,.021,.021,14);
      if(!heavy) {
        sleeve(t,'steel',.008,z,-.424,-.414,.04,.039,.028,22);
        for(const d of sides)tube('trim',-.422,-.406,.031,z+d*.045,.007,.007,8);
      }
    }
  }
  for(const side of sides) {
    mount(side<0 ? recoil : second);
    barrel(t,far,heavy,side);
  }
  return gun;
}

// The exposed long store rides two double rails. Retractable shoes slide
// clear of the body during spin-up. Only the liner, folding-fin retainers
// and thrust cone leave with the round.
export function strategicLauncher(t:Bench,far:boolean,r:number,round:T.Group) {
  const {mount,tube,plate,cover,loom}=t;
  const y=r+.09;
  for(const d of sides) {
    const z=d*.129;
    plate('steel',-.25,.592,r+.04,z,.059,.068,.705,-.42);
    tube('steel',-.183,.558,y,z,.044,.028,far?7:24);
    tube('armor',-.126,.271,y,z,.05,.042,far?7:26);
    plate('armor',.25,.633,r+.043,z,.07,.061,.51,-.72);
    if(far)continue;
    turned(t,'steel',y,z,22,[-.214,.024],[-.206,.036],[-.174,.046],[-.119,.049],
      [-.102,.044],[-.102,.032],[-.179,.02],[-.214,.024]);
    tube('recess',-.215,-.21,y,z,.023);
    tube('trim',-.218,-.213,y,z,.012,.016,14);
    sleeve(t,'steel',y,z,.157,.214,.05,.048,.038,24);
    sleeve(t,'trim',y,z,.191,.204,.051,.05,.045,20);
    sleeve(t,'steel',y,z,.251,.313,.048,.039,.032);
    sleeve(t,'steel',y,z,.481,.521,.036,.036,.024);
    cover('armor',.326,.48,y,z,.037,d*.471,2.41,.932);
    tube('steel',.515,.619,y,z,.033,.027,24);
    sleeve(t,'steel',y,z,.594,.636,.032,.027,.022);
    tube('glass',.619,.627,y,z,.023,.021,22);
    const port=z+d*.042;
    loom('steel',.007,[-.211,y,z],[-.245,y+.021,port],[-.13,y+.029,port],
      [.047,y+.042,port],[.175,y+.042,z]);
    loom('brass',.004,[.225,y,z],[.315,y+.016,port],[.495,y+.013,port],[.498,y,z]);
    for(const x of [.213,.506]){
      // The rod remains engaged in the cylinder as the jaw retracts.
      const latch=(m:T.Mesh)=>release(m,.019,d*.022);
      plate('steel',x-.033,x+.031,r+.027,z,.073,.043,.874,-.27);
      const pos=d*(r*.72+.032),h=r*.78+.014;
      latch(plate('armor',x-.045,x+.048,h+.012,pos,.067,.043,.61,-.32));
      latch(tube('steel',x-.051,x+.054,h,pos,.015,.016,14));
      latch(tube('trim',x-.056,x-.047,h,pos,.009,.009,10));
      latch(tube('trim',x+.051,x+.058,h,pos,.009,.009,10));
      for(const offset of [-.023,.023]){
        const a=x+offset;
        const rod=tube('trim',a-.028,a+.028,h+.022,pos,.007,.007,12);
        rod.rotation.z=Math.PI/2;
        latch(rod);
        tube('steel',a-.028,a+.027,h+.068,pos,.014,.014,15).rotation.z=Math.PI/2;
      }
      plate('steel',x-.036,x+.041,y+.021,z,.039,.079,.878,-.31);
      for (const sign of sides)
        tube('trim',x-.003,x+.004,y+.041,z+sign*.025,.006,.006,10).rotation.z=Math.PI/2;
    }
    plate('steel',-.057,.231,y+.041,z*.576,.043,.078,.68,-.55);
    plate('recess',-.033,.185,y+.061,z*.576,.009,.045,.78,-.49);
    for(let j=0;j<5;j++) {
      const a=-.018+j*.038;
      plate('armor',a,a+.023,y+.067,z*.576,.014,.049,.92,-.49);
    }
  }
  if(far)return;
  const axis=r+.114;
  plate('steel',.042,.43,axis,0,.076,.089,.61,-.69);
  tube('steel',.184,.475,axis+.014,0,.034,.023,22);
  cover('armor',.107,.481,axis+.014,0,.045,.021,3.1,.726);
  sleeve(t,'steel',axis+.014,0,.43,.49,.032,.028,.021);
  tube('glass',.474,.479,axis+.014,0,.022);
  // Two retention tongues over the front shoes withdraw before launch.
  // Their guide tracks remain on the body after the store separates.
  for(const d of sides){
    const z=d*.082;
    plate('steel',.361,.506,r+.083,z,.059,.052,.91,-.63);
    tube('steel',.414,.635,r+.092,z,.021,.019,18);
    sleeve(t,'trim',r+.092,z,.591,.607,.024,.024,.018,16);
    const tongue=plate('armor',.469,.69,r+.066,z,.054,.061,.411,-.69);
    release(tongue,.017,d*.008);
    const runner=tube('steel',.477,.673,r+.089,z,.011,.009,12);
    release(runner,.017,d*.008);
  }
  mount(round);
  // Only thin skins around the datum. All profiles follow the same
  // longitudinal stations as the folded stores on shorter cradles.
  sleeve(t,'steel',0,0,-.139,-.111,r*.765,r*.881,r*.569,32);
  sleeve(t,'steel',0,0,-.051,-.027,r*1.024,r*1.027,r*.96,32);
  sleeve(t,'steel',0,0,.675,.704,r*1.022,r*1.016,r*.96,32);
  sleeve(t,'trim',0,0,.713,.724,r*1.013,r*1.014,r*.979,32);
  sleeve(t,'steel',0,0,.837,.865,r*.901,r*.85,r*.794,32);
  for(const d of sides){
    cover('armor',.163,.492,0,0,r*1.016,d*1.83,.891,.997);
    for(const p of [.177,.471]) {
      tube('steel',p,p+.019,-r*.286,d*r*.957,r*.055,r*.058,12);
      tube('trim',p+.005,p+.012,-r*.286,d*r*.998,r*.034,r*.032,8);
    }
  }
}
