// Machined optical trains. All dimensions are in the same millistations
// as projectorWorks. X=1000 is the lip and the point where the ray exits.
// The coloured source lives behind the stop, even on the short barrels.
import type { Group } from 'three';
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
  w.turn('recess',y,z,[[seat,r],[x+2,r],[x+2,r*.75],[seat,r*.64]],28);
  const lens=w.turn('glass',y,z,[[seat-1,.7*r],[seat+r*.075,.54*r],
    [seat+r*.124,.36*r],[seat+r*.147,.18*r],[seat+r*.15,0]],28);
  lens.userData.excited=hue;
  lens.userData.aperture=.0007*r;
  const ring=w.turn('glass',y,z,[[x+1,r*.75],[x+1.4,r*.706],[x-1,r*.69]],28);
  ring.userData.excited=hue;
  ring.userData.spill=[x-2,x+8];
  w.turn('copper',y,z,[[x-2,r*.91],[x+3,r*.9],[x+3,r*.81],[x-1,r*.8]],28);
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
    if(deep)w.casing('brass',y,z,theta,.243,[[802,r*.9],[858,r*1.056],
      [946,r*1.091],[960,r*.911]]);
  }else if(hot||fins){
    // Heat rays need an annular liquid jacket. The entropy head instead
    // terminates in discrete longitudinal ceramic scavenger vanes.
    const n=hot?8:5;
    if(hot)w.turn('copper',y,z,[[808,r*.942],[866,1.124*r],[935,1.115*r],[959,outer*.935]],32);
    else for(const x of [844,911])w.band('copper',y,z,x,x+10,r*1.105,2,28);
    for(let i=0;i<n;i++){
      const a=(i+.5)*2*pi/n;
      w.casing(hot?'blued':'carbide',y,z,a,(hot?4.838:4.49)/n,hot?
        [[799,r*.92],[834,1.184*r],[912,1.244*r],[951,1.17*r],
         [965,r*.97],[915,r*1.048],[847,r*1.041]]:
        [[756,r*.89],[822,r*1.111],[882,r*1.26],[956,r*1.192],
         [984,r*1.02],[920,r*.966],[801,r*.914]],hot?12:-21);
    }
    if(hot)w.band('steel',y,z,847,867,1.241*r,3,32);
  }else if(slow){
    // Clam-shell field concentrators around the wide concave objective.
    w.band('steel',y,z,846,906,r*1.112,6,32);
    for(const a of [0,pi]){
      w.casing('composite',y,z,a,2.718,[[783,r*.8],[813,1.066*r],[867,r*1.238],
        [922,r*1.238],[972,r*1.067],[976,r*.9],[906,r*1.056],[852,r*1.048]],9);
      w.casing('titanium',y,z,a,2.61,[[892,r*1.208],[892,r*1.257],[911,r*1.257],[911,r*1.211]]);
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
    }
  }
  w.seal();
}

// The Outrider's arms and Scorpion spine are built directly in hull space.
// Give them their own castings without inheriting the generic slide's scale.
export function integralHead(slide:Group,far:boolean,id:string,tip:number,y:number,r:number,R:number){
  const w=projectorWorks(far).section(slide);
  const heavy=id==='entropy', thermal=id==='heatray', twin=id==='twinlaser';
  const bore=tip-(heavy?53:thermal?29:twin?17:24);
  const bevel=R*.068;
  const segments=heavy?44:twin?24:32;
  w.turn('blued',y,0,[[tip-R*1.43,R*.82],[tip-R*1.24,R*.948],[tip-R*.38,R*.951],
    [tip-R*.27,R],[tip-bevel,R],[tip,R-bevel],[tip,r+bevel],[tip-bevel,r],
    [bore,r*.926]],segments);
  if(far){
    w.turn('recess',y,0,[[bore+1,r],[bore+1,0]],segments);
    return;
  }
  const wall=w.turn('carbide',y,0,[[tip-bevel,r],[bore+3,r*.8],[bore-r*.21,r*.794],[bore-r*.21,0]],segments);
  wall.userData.excited=spectrum[id];
  wall.userData.spill=[bore,tip-bevel];
  stop(w,y,0,bore,r*.902,spectrum[id]);
  const lock=tip-.44*R;
  w.band('machined',y,0,lock,lock+R*.071,R*.984,1,segments);
  if(heavy){
    // Five independently keyed ion trap segments. The axial ceramic
    // pads carry the hot vanes out of the liquid-cooled return manifold.
    w.band('copper',y,0,tip-159,tip-98,R*1.022,4,40);
    for(let i=0;i<5;++i){
      const a=(.5+i)*2*pi/5;
      w.casing('titanium',y,0,a,.951,[
        [tip-213,148],[tip-159,179],[tip-91,181],[tip-30,169],
        [tip-28,155],[tip-78,149],[tip-201,139]],-29);
      w.casing('ceramic',y,0,a-.052,.318,[[tip-149,176],[tip-135,186],[tip-96,185],[tip-83,170]]);
      w.casing('blued',y,0,a+.598,.196,[[tip-162,169],[tip-133,184],[tip-86,178],[tip-66,151]]);
    }
  }else if(thermal){
    // The doubled copper water-jacket disappears under six heat shields.
    w.band('copper',0,0,tip-97,tip-49,74,3,36);
    for(let i=0;i<6;++i)w.casing('carbide',0,0,i*pi/3,.729,
      [[tip-101,66],[tip-94,76],[tip-59,82],[tip-22,77],[tip-14,70],[tip-51,64]],11);
    w.band('titanium',0,0,tip-78,tip-69,82,2,36);
  }else if(twin){
    // The vertical stack leaves four millimetres between optical tubes.
    // Each focusing motor is accessible from the outside of the stack.
    w.casing('composite',y,0,y>0?0:pi,2.76,[[tip-82,31],[tip-65,42],
      [tip-26,47],[tip-4,41],[tip-4,38],[tip-33,35]],3,14);
    for(const s of [-1,1])w.casing('titanium',y,0,s*pi/2,.64,
      [[tip-52,35],[tip-48,44],[tip-31,45],[tip-19,36]],-s*8);
  }else{
    // Leave the flanks of the split collector bare between the two jaws.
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
