// Machined optical trains. All dimensions are in the same millistations
// as projectorWorks. X=1000 is the lip and the point where the ray exits.
// The coloured source lives behind the stop, even on the short barrels.
import { Group } from 'three';
import { projectorWorks } from './projectorWorks.ts';

const spectrum:Record<string,number>={
  laser:0xff6738, twinlaser:0x327bff, prism:0x75d3ff, leech:0xff2a5a,
  heatray:0xff8a2a, entropy:0xc8e83a, slowbeam:0x5ec8ff, disarm:0xffb02a,
};
const pi=Math.PI;
type Shop=ReturnType<ReturnType<typeof projectorWorks>['section']>;
type Gun=Pick<Group,'userData'>;

// A coated, aspheric objective held behind a threaded light trap. Leave
// the inside wall matte. Even at full charge the outside bezel stays dark.
function stop(w:Shop,y:number,z:number,x:number,r:number,hue:number){
  const seat=x-r*.18;
  const stop=w.turn('recess',y,z,[[seat,r],[x+2,r],[x+2,r*.75],[seat,r*.64]],28);
  // Two grazing returns from the bowl. The thread valley sees far less
  // of the source than the glass edge above it.
  stop.userData.excited=hue;
  stop.userData.spill=[seat-4,x+5];
  const lens=w.turn('glass',y,z,[[seat-1,.7*r],[seat+r*.075,.54*r],
    [seat+r*.124,.36*r],[seat+r*.147,.18*r],[seat+r*.15,0]],28);
  lens.userData.excited=hue;
  lens.userData.aperture=.0007*r;
  const ring=w.turn('glass',y,z,[[x+1,r*.75],[x+1.4,r*.706],[x-1,r*.69]],28);
  ring.userData.excited=hue;
  ring.userData.spill=[x-2,x+8];
  const retainer=w.turn('copper',y,z,[[x-2,r*.91],[x+3,r*.9],[x+3,r*.81],[x-1,r*.8]],28);
  retainer.userData.excited=hue;
  retainer.userData.spill=[seat,x+10];
}

// Flush socket fastener through the crown of a cylindrical fixture.
// Leave the dark counterbore larger than the silver head at tactical scale.
function lockPin(w:Shop,x:number,y:number,z:number,a:number,d:number,r:number) {
  const v=(k:number):[number,number,number]=>[x,y+k*Math.cos(a),z+k*Math.sin(a)];
  w.rod('carbide',v(d-1.6*r),v(d),r,r*.93,12);
  w.rod('machined',v(d-.1*r),v(d+.18*r),r*.67,r*.61,8);
  w.rod('recess',v(d+.17*r),v(d+.2*r),r*.32,r*.32,6);
}

// Five parallel return lines under one oxide jacket. On discharge the
// blade guards withdraw to uncover the copper before the collar cools.
function waterJacket(w:Shop,slide:Group,r:number) {
  const shroud=projectorWorks(false).section(slide,[5,-.023,0,0]);
  w.turn('blued',0,0,[[793,r*.9],[814,r*1.15],[843,r*1.173],
    [857,r*1.067],[935,r*1.067],[959,r*1.104],[974,r*1.113],[979,r*1.064]],38);
  w.band('copper',0,0,823,839,r*1.192,2,36);
  w.band('titanium',0,0,854,864,r*1.18,2,36);
  w.band('copper',0,0,938,955,r*1.149,3,38);
  for(let i=0;i<5;i++){
    const a=i*2*pi/5;
    const p=(x:number,rad:number,t:number):[number,number,number]=>[x,rad*Math.cos(a+t),rad*Math.sin(a+t)];
    // Swept ends enter both manifolds. Retaining saddles straddle the tube.
    w.conduit('copper',r*.047,[p(831,r*1.105,0),p(853,r*1.16,0),p(874,r*1.179,0),
      p(922,r*1.16,0),p(942,r*1.107,0),p(949,r*1.072,0)],12);
    w.rod('titanium',p(859,r*1.172,0),p(872,r*1.179,0),r*.066,r*.066,10);
    const b=a+pi/5;
    shroud.casing('carbide',0,0,b,.926,[[822,r*1.157],[848,r*1.223],[903,r*1.28],
      [952,r*1.244],[977,r*1.151],[960,r*1.124],[874,r*1.123]],12,10);
    shroud.casing('titanium',0,0,b,.29,[[847,r*1.215],[870,r*1.277],[948,r*1.28],
      [965,r*1.181],[950,r*1.169],[868,r*1.171]],4,4);
    lockPin(shroud,934,0,0,b,r*1.285,6);
    // Slanted refractory crown, interrupted where the lines turn in.
    w.casing('blued',0,0,b,.986,[[953,r*1.115],[972,r*1.16],[994,r*1.131],
      [998,r*1.041],[984,r*1.031],[964,r*1.049]],5,10);
  }
  shroud.seal();
}

// An ion trap with three independent carriers. Each ceramic tongue
// slides along a pair of guide pins. The wide gaps expose the backing
// rings on the flanks while leaving a long triangular planform above.
function ionTrap(w:Shop,slide:Group,r:number) {
  w.turn('blued',0,0,[[781,r*.89],[818,r*1.012],[837,r*1.074],[936,r*1.037],
    [965,r*1.055],[978,r*1.007]],38);
  w.band('copper',0,0,836,850,r*1.091,2,34);
  w.band('titanium',0,0,920,935,r*1.091,2,34);
  for(let i=0;i<3;i++){
    const a=i*2*pi/3,c=Math.cos(a),s=Math.sin(a);
    const carrier=projectorWorks(false).section(slide,[5,.014,c*.009,s*.009]);
    const p=(x:number,d:number,b:number):[number,number,number]=>[x,c*d-s*b,s*d+c*b];
    w.casing('carbide',0,0,a,1.716,[[734,r*.86],[779,r*1.126],[832,r*1.235],
      [876,r*1.148],[956,r*1.108],[958,r*1.061],[858,r*1.054],[776,r*.916]],-24,12);
    for(const side of [-1,1]){
      const b=side*47;
      w.rod('blued',p(795,131,b),p(902,133,b),11,10,14);
      w.rod('machined',p(887,133,b),p(949,131,b),6,6,12);
      carrier.rod('titanium',p(915,132,b),p(950,131,b),10,11,12);
      carrier.rod('blued',p(950,131,b),p(956,131,b),10,7,9);
    }
    // The broad ridge splits into a chamfered nose and two narrow feet.
    carrier.casing('titanium',0,0,a,.919,[[776,r*1.087],[818,r*1.329],[908,r*1.351],
      [958,r*1.237],[979,r*1.087],[921,r*1.111],[854,r*1.143]],-9,9);
    carrier.casing('ceramic',0,0,a,.538,[[829,r*1.329],[861,r*1.376],[906,r*1.367],
      [954,r*1.269],[973,r*1.122],[940,r*1.167],[855,r*1.256]],-8,7);
    carrier.casing('blued',0,0,a,.24,[[802,r*1.23],[825,r*1.36],[895,r*1.398],
      [934,r*1.318],[896,r*1.304],[829,r*1.264]],4,4);
    lockPin(carrier,850,0,0,a,r*1.39,8);
    carrier.seal();
  }
}

// A split ferrule takes up the axial motion of a focus rod. The short
// clamp holds the end of the polished piston inside its pressure sleeve.
function focusDrive(w:Shop,y:number,z:number,x:number,d:number,r:number) {
  w.turn('blued',y,z,[[x,r*.51],[x+5,r],[x+d*.49,r],[x+d*.57,r*.82],[x+d*.57,r*.51]],16);
  w.band('titanium',y,z,x+d*.42,x+d*.51,r*1.161,1,15);
  w.rod('machined',[x+d*.47,y,z],[x+d*.921,y,z],r*.52,r*.52,12);
  w.band('carbide',y,z,x+d*.78,x+d*.93,r*.986,1,14);
  w.turn('copper',y,z,[[x+d*.91,r*.763],[x+d*.979,r*.764],[x+d,r*.638],[x+d,0]],12);
}

// Hinged return jaws fold over the induction loop. The red beam itself
// stays centred in the cup throughout the recovery stroke.
function collectorJaws(w:Shop,slide:Group,tip:number) {
  const hingeX=tip-96;
  for(const s of [-1,1]){
    const m=w.sides(s);
    m.rod('copper',[tip-115,18,77],[hingeX,17,89],6,7);
    m.rod('copper',[hingeX,17,89],[tip-37,-4,106],7,6);
    m.rod('titanium',[tip-49,0,103],[tip-36,-4,107],9,8);
    m.rod('blued',[tip-37,-4,106],[tip-16,-4,100],8,7);
    m.panel('blued',101,10,[[tip-75,-28],[tip-36,-19],[tip-25,14],[tip-58,24],[tip-82,5]]);
    m.rod('machined',[tip-52,-5,111],[tip-52,-5,114],10,9,16);
    m.rod('recess',[tip-52,-5,114],[tip-52,-5,115],5,5,6);
    m.rod('blued',[hingeX,35,78],[hingeX,35,105],11,11,16);
    m.rod('titanium',[hingeX,35,105],[hingeX,35,109],8,6,12);
    const jaw=projectorWorks(false).section(slide,[3,hingeX*.001,.035,.265]);
    const a=jaw.sides(s);
    a.stock('carbide',[[hingeX-7,34,41,10,92],[hingeX+7,29,46,15,92],
      [tip-42,21,41,14,86],[tip-16,15,29,9,82]],.15);
    a.stock('ceramic',[[hingeX+7,40,47,12,93],[hingeX+18,38,51,14,93],
      [tip-34,31,44,13,87],[tip-15,21,31,9,82]],.23);
    a.rod('machined',[tip-70,47,93],[tip-70,52,93],4,4,6);
    jaw.seal();
  }
}

// The four outgoing rays are split in front of a three-lens collimator.
// Bond its three focus trains to a radially keyed barrel, not one another.
function prismIndex(w:Shop,y:number,z:number,r:number,a:number) {
  w.casing('titanium',y,z,a,2.68,[[771,r],[783,r*1.238],[798,r*1.245],
    [805,r*1.098],[802,r*.92]],0,16);
  const c=Math.cos(a),s=Math.sin(a);
  const p=(x:number,d:number,b:number):[number,number,number]=>[x,y+c*d-s*b,z+s*d+c*b];
  for(const h of [-1,1]){
    const b=h*r*.56;
    w.rod('composite',p(733,r*.94,b),p(789,r*.973,b),5,8,12);
    w.rod('machined',p(791,r*.97,b),p(807,r*.989,b),6,6,9);
  }
  w.casing('carbide',y,z,a,.395,[[801,r*.957],[811,r*1.142],
    [887,r*1.119],[934,r*.966],[875,r*.873]],-6,4);
  w.casing('copper',y,z,a,.2,[[817,r*1.096],[841,r*1.169],[883,r*1.128],
    [927,r*.976],[877,r*1.042]],-4,4);
  for(const sign of [-1,1])lockPin(w,889,y,z,a+sign*.78,r*1.217,4.6);
}

export function director(gun:Gun,slide:Group,far:boolean,id:string,cy:number,cz:number,radius:number,
                         raider=false){
  const w=projectorWorks(far).section(slide);
  const y=cy*1000,z=cz*1000,r=radius*1000;
  const fork=id==='twinlaser'||id==='leech', prism=id==='prism';
  const hot=id==='heatray', fins=id==='entropy', slow=id==='slowbeam';
  const outer=(hot?1.11:fork||prism?1.02:slow?.97:1.08)*r;
  const throat=outer*(hot?.71:prism?.685:slow?.78:.645);
  const bearing=prism||fork?18:28;
  const stopX=fork?958:prism?962:hot?941:slow?948:952;
  gun.userData.boreDiameter=throat*.002;
  if(far){
    // A dark recessed pupil at field distance. Do not collapse the whole
    // face into one luminous pixel when the camera pulls back.
    w.turn('blued',y,z,[[761,.9*r],[892,outer],[995,outer],[1000,.91*outer],[1000,throat],[951,throat]],22);
    w.turn('recess',y,z,[[959,throat+1],[959,0]],20);
    if(hot||slow)w.turn('armor',y,z,[[795,r],[857,1.24*r],[907,1.24*r],[934,outer]],22);
    return;
  }
  const baffle=hot?976:985;
  w.turn('blued',y,z,[[758,r*.84],[806,r*.93],[839,r*.93],[888,outer*.945],
    [baffle-18,outer*.945],[baffle-12,outer],[993,outer],[999,outer-4],
    [1000,throat+3],[997,throat],[baffle,throat*.942]],bearing);
  const wall=w.turn('carbide',y,z,[[baffle+1,throat*.95],[baffle-12,throat*.82],[stopX-throat*.21,throat*.8],
    [stopX-throat*.22,0]],bearing);
  wall.userData.excited=spectrum[id];
  wall.userData.spill=[stopX,baffle+1];
  stop(w,y,z,stopX,throat*.88,spectrum[id]);
  // Narrow shoulders around the throat catch a real angular highlight.
  w.band('steel',y,z,808,832,r*.983,2,bearing);
  if(!prism)w.band('machined',y,z,821,827,r*.994,1,bearing);
  w.band('steel',y,z,baffle-31,baffle-20,outer*.98,2,bearing);
  if(raider)return; // its quartered external shield is part of the arm
  if(fork||prism){
    // Keep the inner passage clear between adjacent optical trains.
    // Pin the breech end of each shoe, free the nose for thermal growth.
    const theta=Math.atan2(z,y), deep=id==='leech';
    for(const side of [-1,1]){
      const a=theta+side*(prism?.548:.761);
      const lip=deep?986:prism?957:968;
      w.casing(deep?'steel':'armor',y,z,a,prism?.91:1.17,[
        [780,r*.91],[818,r*1.138],[lip-42,r*1.206],[lip-8,r*1.153],
        [lip,r*.955],[879,r*.936]],side*16);
      w.casing('machined',y,z,a,.235,[[827,r*1.11],[848,r*1.2],[lip-21,r*1.214],[lip-13,r*1.15]],side*7);
    }
    if(prism)prismIndex(w,y,z,r,theta);
    if(deep)w.casing('brass',y,z,theta,.243,[[802,r*.9],[858,r*1.056],
      [946,r*1.091],[960,r*.911]]);
  }else if(hot){
    waterJacket(w,slide,r);
  }else if(fins){
    ionTrap(w,slide,r);
  }else if(slow){
    // Clam-shell field concentrators around the wide concave objective.
    w.band('steel',y,z,846,906,r*1.112,6,32);
    for(const a of [0,pi]){
      w.casing('composite',y,z,a,2.718,[[783,r*.8],[813,1.066*r],[867,r*1.238],
        [922,r*1.238],[972,r*1.067],[976,r*.9],[906,r*1.056],[852,r*1.048]],9);
      w.casing('titanium',y,z,a,2.61,[[891,r*1.208],[895,r*1.262],[908,r*1.262],[912,r*1.211]]);
      // Guideways on the jaws surround the field relay. Keep their
      // adjusters away from the broad, thin-walled forward objective.
      for(const s of [-1,1]){
        const edge=a+s*.867;
        w.casing('blued',y,z,edge,.344,[[835,r*1.105],[862,r*1.268],[917,r*1.269],
          [947,r*1.179],[935,r*1.139],[867,r*1.123]],s*7,6);
        w.casing('carbide',y,z,edge,.126,[[857,r*1.221],[868,r*1.281],[918,r*1.279],[930,r*1.214]],0,4);
        for(const x of [874,916])lockPin(w,x,y,z,edge,r*1.286,6);
      }
    }
    for(const s of [-1,1]){
      const q=w.sides(s);
      q.stock('carbide',[[764,-32,22,17,119],[841,-26,25,17,123],
        [922,-22,13,15,125],[977,-10,8,9,111]],.16);
      focusDrive(w,-8,s*138,801,145,13);
      q.rod('titanium',[938,-7,134],[968,-4,117],9,5,16);
      q.rod('titanium',[814,-8,123],[814,-8,148],15,14,16);
      q.rod('machined',[814,-8,148],[814,-8,150],9,7,12);
    }
  }else{
    // A raked brow and a shorter drip ledge shield the pulse optics.
    // The exposed flank holds the focus motors on two removable rails.
    for(const s of [-1,1]){
      const end=s===1?986:916;
      w.casing(s===1?'armor':'steel',y,z,s===1?0:pi,1.737,
        [[742,r*.813],[781,r*1.061],[842,r*1.279],[end-38,r*1.233],
         [end,r*1.094],[end-12,r],[831,r*.956]],-s*13);
      w.casing('composite',y,z,s*pi/2,.898,[[807,r*.89],[836,r*1.159],
        [879,r*1.196],[931,r*1.083],[968,r*.98],[910,r*.942]],s*18);
      w.casing('machined',y,z,s*pi/2,.192,[[834,r*1.1],[851,r*1.223],[906,r*1.164],[921,r*1.081]]);
      const q=w.sides(s);
      const rail=r*1.141;
      q.stock('blued',[[709,-41,-29,8,rail],[744,-46,-14,12,rail],
        [802,-42,-8,10,rail],[869,-32,-22,8,rail*.911]],.18);
      focusDrive(w,-27,rail*s,733,143,9);
      q.rod('blued',[853,-27,rail*.821],[853,-27,rail+8],11,10,16);
      q.rod('machined',[853,-27,rail+8],[853,-27,rail+10],6,6,7);
      for(const x of [846,915])lockPin(w,x,y,z,s*.61,r*(x===846?1.28:1.258),5);
    }
  }
  w.seal();
}

// Keep the last rigid light trap circular but turn back its face well
// behind the shoe tips. These are load-bearing keys on the outside of
// the aperture, never a cover over the optical surface.
function keyedCrown(w:Shop,tip:number,r:number,R:number,thermal:boolean){
  const n=thermal?5:3, b=R*.061;
  w.turn('blued',0,0,[[tip-R*1.43,R*.82],[tip-R*1.24,R*.948],[tip-6*b,R*.951],
    [tip-4*b,R*.964],[tip-2.9*b,R*.932],[tip-2.8*b,r+1.65*b],[tip-b,r+1.05*b],
    [tip,r+.75*b],[tip,r+.26*b],[tip-.55*b,r],[tip-1.28*b,r]],44);
  w.turn('carbide',0,0,[[tip-1.22*b,r],[tip-2.5*b,r*.97],[tip-4*b,r*.93]],38);
  if(thermal)w.turn('copper',0,0,[[tip-3.7*b,R*.935],[tip-3.1*b,R*.951],[tip-2.68*b,R*.91],
    [tip-2.65*b,r+1.54*b],[tip-2.74*b,r+1.28*b]],38);
  else w.turn('machined',0,0,[[tip-3.43*b,r+2*b],[tip-2.63*b,r+1.72*b],
    [tip-2.59*b,r+1.58*b],[tip-2.82*b,r+1.49*b]],44);
  for(let i=0;i<n;i++){
    const a=(i+(thermal?.5:0))*2*pi/n;
    if(thermal){
      w.casing('blued',0,0,a,.862,[[tip-4.3*b,.979*R],[tip-2.1*b,1.055*R],
        [tip-.9*b,1.026*R],[tip-.29*b,.97*R],[tip-.27*b,.887*R],
        [tip-1.11*b,.85*R],[tip-3.98*b,.877*R]],.41*b,12);
      w.casing('titanium',0,0,a,.37,[[tip-3.3*b,1.016*R],[tip-1.74*b,1.063*R],
        [tip-.57*b,1.016*R],[tip-.13*b,.965*R],[tip-.12*b,.936*R],[tip-.8*b,.974*R]],.12*b,7);
    }else{
      // The open sides between the three keys leave sightlines onto
      // the kinematic seat, instead of a single flat annular plate.
      w.casing('carbide',0,0,a,1.14,[[tip-5*b,.88*R],[tip-3*b,1.12*R],
        [tip-1.45*b,1.079*R],[tip-.31*b,.955*R],[tip-.3*b,.778*R],
        [tip-1.3*b,.723*R],[tip-3.22*b,.718*R]],.55*b,12);
      w.casing('titanium',0,0,a,.696,[[tip-3*b,1.04*R],[tip-2.38*b,1.16*R],
        [tip-.66*b,1.107*R],[tip-.05*b,1.01*R],[tip-.055*b,.825*R],
        [tip-1.92*b,.818*R]],0,8);
      for(const sign of [-1,1]){
        const h=a+sign*.197,y=R*.92*Math.cos(h),z=R*.92*Math.sin(h);
        w.turn('carbide',y,z,[[tip-b,b],[tip-.031*b,b*.95],[tip-.022*b,b*.73],[tip-.044*b,0]],14);
        w.turn('machined',y,z,[[tip-.067*b,b*.62],[tip-.021*b,b*.577],[tip-.019*b,b*.389]],6);
      }
    }
  }
}

// The Outrider's arms and Scorpion spine are built directly in hull space.
// Give them their own castings without inheriting the generic slide's scale.
export function integralHead(slide:Group,far:boolean,id:string,tip:number,y:number,r:number,R:number){
  const w=projectorWorks(far).section(slide);
  const heavy=id==='entropy', thermal=id==='heatray', twin=id==='twinlaser';
  const bore=tip-(heavy?53:thermal?29:twin?17:24);
  const bevel=R*.068;
  const segments=heavy?44:twin?24:32;
  if(!far&&(thermal||heavy))keyedCrown(w,tip,r,R,thermal);
  else w.turn('blued',y,0,[[tip-R*1.43,R*.82],[tip-R*1.24,R*.948],[tip-R*.38,R*.951],
    [tip-R*.27,R],[tip-bevel,R],[tip,R-bevel],[tip,r+bevel],[tip-bevel,r],
    [bore,r*.926]],segments);
  if(far){
    w.turn('recess',y,0,[[bore+1,r],[bore+1,0]],segments);
    return;
  }
  const wall=w.turn('carbide',y,0,[[tip-bevel,r-.03],[bore+3,r*.8],[bore-r*.21,r*.794],[bore-r*.21,0]],segments);
  wall.userData.excited=spectrum[id];
  wall.userData.spill=[bore,tip-bevel];
  stop(w,y,0,bore,r*.902,spectrum[id]);
  const lock=tip-.44*R;
  w.band('machined',y,0,lock,lock+R*.071,R*.984,1,segments);
  if(heavy||thermal){
    // The Scorpion and Outrider drawings are in hull coordinates. Fit
    // the collar over their own optical tube without moving its pupil.
    const sleeve=new Group(), jacket=projectorWorks(false).section(sleeve);
    const scale=R/(120*(heavy?1.08:1.11));
    sleeve.scale.setScalar(scale);
    sleeve.position.x=tip*.001-scale;
    if(heavy)ionTrap(jacket,sleeve,120);
    else waterJacket(jacket,sleeve,120);
    jacket.seal();
    for(const part of sleeve.children){
      const d=part.userData.machine;
      if(d?.[0]===5)part.userData.machine=[5,d[1]*scale,d[2]*scale,d[3]*scale];
    }
    slide.add(sleeve);
  }else if(twin){
    // The vertical stack leaves four millimetres between optical tubes.
    // Each focusing motor is accessible from the outside of the stack.
    w.casing('composite',y,0,y>0?0:pi,2.76,[[tip-82,31],[tip-65,42],
      [tip-26,47],[tip-4,41],[tip-4,38],[tip-33,35]],3,14);
    for(const s of [-1,1]){
      w.casing('titanium',y,0,s*pi/2,.64,[[tip-52,35],[tip-48,44],[tip-31,45],[tip-19,36]],-s*8);
      const m=w.sides(s);
      m.rod('blued',[tip-109,y,29],[tip-109,y,49],7,9,10);
      m.rod('titanium',[tip-109,y,49],[tip-109,y,52],6,5,10);
      focusDrive(w,y,s*43,tip-106,78,5.5);
      lockPin(w,tip-37,y,0,s*pi/2,46,4.4);
      m.rod('blued',[tip-76,y,31],[tip-76,y,46],7,6);
      m.rod('machined',[tip-76,y,46],[tip-76,y,48],4,3,6);
    }
  }else{
    // Leave the flanks of the split collector bare between the two jaws.
    collectorJaws(w,slide,tip);
    for(const s of [-1,1]){
      w.casing('blued',0,0,s>0?0:pi,1.925,[[tip-125,49],[tip-93,69],
        [tip-60,72],[tip-11,62],[tip-10,55],[tip-106,51]],s*16);
      w.casing('copper',0,0,s>0?0:pi,.647,[[tip-96,65],[tip-84,72],
        [tip-53,74],[tip-37,66]],s*11);
      w.band('steel',0,0,tip-54+s*8,tip-50+s*8,71,1,28);
    }
  }
  w.seal();
}
