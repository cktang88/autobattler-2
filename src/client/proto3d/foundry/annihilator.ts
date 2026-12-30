import { projectorWorks, receiver, type Projector } from './projectorWorks.ts';

// The clear pupil is set by the inner edge of the focusing ring.
// Both the glass behind it and the flared outer bezel are wider.
const stopRatio=.473;

// Long paired objectives and fluted, outward-opening sleeves from the
// observatory study. Only the upper and outer sectors carry armor. The
// coolant lines and the focusing rails need the space underneath.
export function annihilator(far:boolean,chassis:string) {
  const rig=projectorWorks(far);
  const {gun,slide,terminal,section}=rig;
  gun.name='annihilator';
  const compact=chassis==='titan';
  const pitch=compact?76:89;
  const r=pitch-6;
  gun.userData.boreDiameter=r*stopRatio*.002;
  if(far)return fieldOptics(rig,pitch,r);
  receiver(rig,'lens');
  const root=section(gun),m=section(slide);
  // A fork in the pressure case opens out around the two beamlines.
  root.stock('steel',[[-81,-109,122,129],[53,-144,137,158],[219,-103,112,142],[311,-49,64,107]],.31);
  root.stock('composite',[[65,-87,81,153],[197,-96,93,163],[342,-73,78,159],[453,-58,58,125]],.26);
  root.stock('armor',[[19,82,171,80],[167,88,149,94],[324,68,111,63],[402,51,86,33]],.29);
  {
    root.stock('steel',[[86,134,173,37],[207,109,149,44],[309,83,122,28]]);
    root.stock('recess',[[115,139,170,23],[264,118,137,19]]);
    root.rod('steel',[126,168,0],[246,140,0],9,8,10);
    // Optical bench datum runs between the scopes, clear of each iris.
    m.stock('steel',[[356,-41,43,16],[573,-34,45,19],[843,-16,13,14]]);
    m.rod('trim',[369,42,0],[797,20,0],6,4,10);
  }
  for(const side of [-1,1]){
    const z=side*pitch;
    terminal(0,z);
    const a=root.sides(side),b=m.sides(side);
    a.stock('steel',[[43,-88,99,37,132],[164,-112,116,36,151],
      [289,-77,89,30,159],[372,-58,74,25,144]],.31);
    a.stock('armor',[[42,14,137,55,107],[123,19,139,54,130],
      [283,6,114,46,146],[378,20,79,34,136]],.29);
    // The sloped upper covers step down to two exchangers whose
    // discharge faces the rear. Keep an open channel around each lens.
    a.stock('steel',[[316,-66,42,35,143],[391,-88,62,36,132],
      [533,-69,63,35,127],[612,-39,47,19,129]],.27);
    b.stock('steel',[[251,-111,-53,64,pitch],[484,-109,-61,58,pitch],
      [619,-94,-44,49,pitch],[859,-80,-43,35,pitch]],.3);
    b.stock('armor',[[484,-106,-61,27,pitch+35],[595,-118,-59,21,pitch+38],
      [788,-99,-56,21,pitch+33],[874,-76,-39,14,pitch+24]],.27);

    // Side access to separate high-voltage and coolant connections.
    a.panel('recess',179,11,[[137,-34],[159,-64],[245,-45],[281,-15],[266,49],[152,51]]);
    a.panel('steel',189,7,[[156,-16],[175,-41],[231,-35],[267,-10],[253,33],[171,38]]);
    for(const x of [195,231]){
      a.rod('recess',[x,1,192],[x,1,201],18,18,15);
      a.rod('trim',[x,1,199],[x,1,207],13,11,12);
      a.rod('steel',[x,1,205],[x,1,211],8,8,8);
    }
    a.stock('team',[[106,110,141,42,124],[133,104,141,42,128],[168,97,135,37,131]]);
    a.panel('recess',161,10,[[332,-48],[378,-71],[511,-52],[547,-10],[529,35],[371,49],[336,18]]);
    for(let j=0;j<11;j++){
      const x=356+j*15,top=37-j*.9;
      a.panel('steel',168,11,[[x,-43],[x+6,-43],[x+24,top],[x+16,top]],.054);
    }
    a.panel('trim',175,6,[[365,-12],[517,-12],[518,-7],[365,-7]],.022);
    // The heat spreaders extend on parallel links as focus builds.
    const door=section(gun,[5,-.05,.036,side*.027]);
    const c=door.sides(side);
    c.stock('armor',[[298,56,94,63,109],[377,49,114,72,105],
      [518,34,89,69,103],[568,24,70,48,108],[592,14,59,34,115]],.32);
    c.stock('steel',[[342,61,95,15,155],[493,48,80,16,156],[567,28,66,13,154]]);
    c.stock('recess',[[374,97,115,31,91],[524,72,90,27,97]]);
    for(let j=0;j<6;j++){
      const x=388+j*19,y=115-j*3.2;
      c.stock('steel',[[x,y-7,y-1,23,96],[x+10,y-4,y+2,23,96]],.16);
    }
    for(const x of [363,498]){
      c.rod('steel',[x,72,110],[x+17,55,142],12,10,12);
      c.rod('trim',[x+12,61,135],[x+25,42,155],6,6,9);
      c.rod('steel',[x+23,43,146],[x+23,43,165],9,9,9);
    }
    door.seal();
    // Return loop protected by the lower longeron. Segments at both
    // ends disappear under the manifold, leaving a visible service bend.
    root.conduit('rubber',11,[[91,-31,side*154],[166,-84,side*171],[257,-88,side*179],
      [371,-99,side*156],[471,-91,side*157],[571,-68,side*149],[626,-42,side*121]]);
    root.conduit('trim',6,[[113,-58,side*144],[168,-112,side*149],[279,-109,side*157],
      [395,-116,side*138],[491,-107,side*145],[602,-84,side*134],[672,-56,side*(pitch+30)]]);
    for(const [x,y,w] of [[248,-90,177],[391,-98,155],[534,-78,153]]){
      a.rod('steel',[x,y+21,w-42],[x,y,w],11,16,10);
      a.rod('trim',[x-9,y,w],[x+6,y,w],13,13,10);
      a.rod('steel',[x+6,y,w],[x+11,y,w],15,15,10);
    }
    m.turn('composite',0,z,[[208,75],[329,75],[563,51],[728,53],[948,r-5]],32);
    for(let j=0;j<3;j++){
      const x=452+55*j, radius=65-j*2;
      m.turn('copper',0,z,[[x,radius-7],[x+3,radius],[x+25,radius],[x+29,radius-7]],28);
      m.band('steel',0,z,x+4,x+13,radius+4);
      m.band('recess',0,z,x+16,x+20,radius+1);
      m.turn('glass',0,z,[[x+23,radius-2],[x+25,radius],[x+27,radius-2]],24).userData.excited=0x14316d;
    }
    objective(rig,side,pitch,r);
  }
  root.seal();
  m.seal();
  return gun;
}

function objective({section,slide}:Projector,side:number,pitch:number,r:number){
  const z=pitch*side,m=section(slide),a=m.sides(side);
  const flared=r-9;
  m.turn('recess',0,z,[[572,53],[621,49],[727,49],[915,flared],[974,r-5]],44);
  // The fin roots flare towards the objective, tightening behind the
  // last retaining band. Only cut the exposed arc of each heat sink.
  for(let j=0;j<18;j++){
    const phi=side*(-1.26+j*.302);
    m.casing('steel',0,z,phi,.109,[[564,44],[922,flared-2],[922,flared+5],[885,flared+6],
      [608,56],[563,53]],0,2);
  }
  m.turn('steel',0,z,[[577,61],[582,68],[611,68],[624,56],[626,47]],32);
  m.turn('steel',0,z,[[815,flared-4],[817,flared+7],[825,flared+11],[859,flared+11],
    [861,flared+9],[865,flared]],40);
  m.band('trim',0,z,831,838,flared+12);
  a.rod('recess',[846,-3,pitch+r-5],[846,-3,pitch+r+10],13,10,12);
  a.rod('steel',[846,-3,pitch+r+7],[846,-3,pitch+r+16],8,6,8);
  // A travelling outer clamp and its three arc segments move on the
  // fixed runners. The glass and both firing points remain stationary.
  const carriage=section(slide,[5,.058,0,0]);
  carriage.turn('steel',0,z,[[652,48],[658,66],[669,71],[691,71],[697,63],[701,53]],36);
  carriage.band('brass',0,z,668,672,71.6);
  for(let i=0;i<3;i++){
    const theta=side*(.552+i*2.094);
    carriage.casing('armor',0,z,theta,1.85,[[662,68],[711,65],[718,71],
      [699,78],[677,81],[663,76]],5);
  }
  carriage.seal();
  // Keep a split sightline between both hoods. The slanted edge of
  // each hood breaks into two linked segments above the fluted jacket.
  m.casing('armor',0,z,side*.523,1.324,[[604,61],[646,69],[630,79],[568,98],[522,86],[524,67]],-24);
  m.casing('titanium',0,z,side*.632,1.468,[[768,64],[824,r-4],[824,r+3],[801,r+9],[777,71]],-13);
  a.stock('steel',[[557,-62,-36,13,pitch+57],[649,-69,-43,18,pitch+61],
    [833,-66,-35,15,pitch+61],[901,-53,-32,11,pitch+57]],.25);
  a.rod('trim',[595,-51,pitch+68],[855,-51,pitch+69],5,5,10);
  a.rod('steel',[808,-51,pitch+69],[892,-51,pitch+66],9,9,12);
  m.conduit('steel',5,[[545,26,side*(pitch+55)],[614,22,side*(pitch+79)],[790,18,side*(pitch+84)],
    [849,17,side*(pitch+83)],[890,13,side*(pitch+75)],[902,5,side*(pitch+50)]]);
  for(const x of [625,826]){
    a.stock('steel',[[x,6,26,9,pitch+76],[x+13,5,30,10,pitch+76]],.23);
    a.rod('trim',[x+5,20,pitch+80],[x+5,20,pitch+89],4,4,6);
  }
  // A returned bezel is machined from one annular section. The actual
  // glass sits behind the ring. No end cap across either firing line.
  m.turn('blued',0,z,[[914,flared],[917,r],[927,r+4],[976,r+4],[993,r+1],
    [1000,r-5],[1000,r-10],[994,r-12],[944,r-12]],48);
  m.band('machined',0,z,926,932,r+4.8,1,40);
  const lining=m.turn('carbide',0,z,[[987,r-11],[984,r-17],[961,r-21],[942,r-21]],40);
  m.turn('trim',0,z,[[994,r-12],[992,r-14],[988,r-14]],40);
  // The objective has a dark field stop, a stepped focusing cell and
  // three kinematic retainers. The source is just inside its rear edge.
  // The central working surface has a passive annulus of reflective
  // glass. It keeps the hot focal spot clear of the retaining ring.
  m.turn('glass',0,z,[[952,r*.65],[958,r*.582],[963,r*.502],[967,r*.408],
    [970,r*.335]],48).userData.excited=0x0d2050;
  const lens=m.turn('glass',0,z,[[970,r*.335],[972,r*.216],[973,r*.131],[973.4,0]],48);
  lens.userData.aperture=r*stopRatio*.0005;
  lens.userData.excited=0x477dff;
  lining.userData.excited=0x3d6bdb;
  lining.userData.spill=[955,987];
  m.turn('machined',0,z,[[956,r*.52],[964,r*.55],[968,r*.49],[966,r*stopRatio]],39);
  m.turn('glass',0,z,[[959,r*.68],[964,r*.624],[962,r*.54]],36).userData.excited=0x153882;
  m.turn('titanium',0,z,[[944,r-17],[971,r-17],[977,r-20],[972,r*.63],[961,r*.616]],44);
  for(let j=0;j<3;j++){
    const a=(j*2*Math.PI/3+.43)*side;
    m.casing('machined',0,z,a,.38,[[960,r*.64],[973,r*.603],[983,r-21],[979,r-17],[962,r-16]],2,5);
  }
  // A pair of slotted interlocks lives on the outer half of each bezel.
  // Leave most of the polished lip as uninterrupted steel.
  for(const angle of [.69,2.5]){
    m.casing('recess',0,z,side*angle,.45,[[943,r+2],[972,r+2],[967,r+6],[945,r+6]]);
    for(const x of [948,959])m.casing('trim',0,z,side*angle,.25,[[x,r+4],[x+5,r+4],[x+5,r+7],[x,r+7]]);
  }
  // Recessed guides above the moving clamp. These run from the
  // receiver into the fixed front collar, rather than riding the clamp.
  const offset=pitch-32;
  a.rod('steel',[532,83,offset],[847,78,offset],9,8,16);
  a.rod('trim',[668,81,offset],[791,79,offset],10,10,14);
  a.rod('steel',[746,80,offset],[807,79,offset],12,12,16);
  for(const [x,y] of [[613,81],[819,78]]){
    a.stock('steel',[[x-13,y-32,y+7,13,offset],[x-3,y-28,y+15,14,offset],[x+15,y-37,y+10,13,offset]]);
    a.rod('trim',[x,y+12,offset],[x,y+16,offset],6,5,8);
    a.rod('recess',[x,y+16,offset],[x,y+17,offset],3,3,6);
  }
  // The mask shades the outer third of each lens. Three exposed dogs
  // work independently of the polished, unbroken inner retaining ring.
  m.turn('recess',0,z,[[983,r-16],[979,r-19],[972,r-20],[968,r-20]],44);
  for(const angle of [.5,2.59,4.68]){
    m.casing('steel',0,z,side*angle,.78,[[979,r-4],[994,r-5],[1000,r-3],[994,r+6],[982,r+6],[976,r+2]],0,8);
    m.casing('recess',0,z,side*angle,.63,[[995,r-9],[999,r-10],[999,r-5],[995,r-4]],0,8);
  }
  for(let j=0;j<10;j++){
    const theta=(j+.5)*Math.PI/5, c=Math.cos(theta),s=Math.sin(theta);
    const y=c*(r-7.2),w=s*(r-7.2)+z;
    m.rod('recess',[998,y,w],[1000,y,w],2.35,2.35,7);
  }
  for(const phi of [0,1.57,3.14]){
    m.casing('steel',0,z,side*phi,.43,[[935,r+2],[977,r+2],[981,r+6],[966,r+9],[943,r+9],[935,r+6]]);
    a.rod('trim',[955,(r+3)*Math.cos(phi),pitch+(r+3)*Math.sin(phi)],
      [955,(r+12)*Math.cos(phi),pitch+(r+12)*Math.sin(phi)],5,5,8);
  }
  m.seal();
}

// At distance the bearing hides most of the heel. Spend the triangles
// on the three external bands, guide rails and split cooling deck.
function fieldOptics({gun,slide,section,terminal}:Projector,pitch:number,r:number){
  const root=section(gun),b=section(slide);
  root.stock('steel',[[-309,-76,72,112],[-154,-158,157,162],[97,-143,132,174],[284,-83,98,148]],.29);
  root.stock('armor',[[-291,38,92,116],[-164,102,176,121],[119,77,136,98],[275,53,97,75]],.3);
  root.stock('recess',[[-181,161,173,55],[117,132,152,53],[223,102,120,39]],0);
  root.stock('steel',[[-165,169,186,17],[153,135,151,13]],.21);
  root.rod('steel',[0,0,-199],[0,0,199],96,96,9);
  for(const s of [-1,1]){
    const z=s*pitch;
    terminal(0,z);
    const a=root.sides(s),track=b.sides(s);
    a.stock('armor',[[-80,-51,123,57,123],[97,-94,136,55,132],
      [198,-83,123,47,139],[331,-54,82,36,136]],.31);
    a.stock('team',[[94,116,138,40,124],[144,109,136,38,131]],.25);
    a.stock('steel',[[174,-94,76,53,111],[409,-79,83,49,114],[593,-65,57,47,109]],.28);
    a.stock('armor',[[261,67,86,52,105],[367,72,112,69,97],[538,48,87,57,104]],.288);
    a.stock('recess',[[329,94,113,42,98],[384,99,117,43,98],[502,72,97,34,99]],.12);
    for(const x of [364,421,478]){
      const h=121-(x-364)*.17;
      a.stock('steel',[[x,h-11,h-2,33,98],[x+18,h-9,h+4,32,98]],0);
    }
    a.stock('recess',[[298,-38,48,17,158],[511,-37,43,12,156]],0);
    a.rod('trim',[233,-93,165],[549,-83,141],8,7,5);
    b.turn('composite',0,z,[[302,70],[531,61],[809,r-7],[974,r-4]],27);
    b.turn('blued',0,z,[[906,r-2],[926,r+5],[989,r+5],[1000,r-3],[1000,r*.67],[968,r*.6]],26);
    b.turn('glass',0,z,[[966,r*.64],[977,0]],24);
    for(const [x,d,h] of [[529,58,76],[654,52,80],[812,39,r+2]]){
      b.turn('steel',0,z,[[x,h-21],[x+5,h],[x+d,h],[x+d+7,h-16]],23);
      b.turn('trim',0,z,[[x+10,h+2],[x+19,h+2]],23);
    }
    track.rod('steel',[423,78,pitch-32],[849,74,pitch-32],14,12,6);
    track.rod('trim',[547,91,pitch-32],[832,83,pitch-32],5,5,5);
    track.stock('steel',[[391,-105,-54,31,pitch+32],[672,-88,-58,27,pitch+32],
      [918,-72,-41,18,pitch+26]],.21);
  }
  root.seal(); b.seal();
  return gun;
}
