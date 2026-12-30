import type { Group } from 'three';
import { projectorWorks, type Projector } from './projectorWorks.ts';

type Head=ReturnType<Projector['section']>;
const pi=Math.PI;

// The insulating bush sits in a short, counterbored steel cup. Keep the
// hot surface down inside the cup, completely outside the stream. The
// return picks up a little light at the back and is cold at the cut lip.
function pilot(w:Head,y:number,z:number,far:boolean) {
  w.turn('blued',y,z,far?[[852,19],[975,19],[975,8],[946,8]]:
    [[821,18],[897,20],[942,18],[967,21],[977,19],[978,14],[967,13],[943,13]],18);
  if(far)return;
  w.band('ceramic',y,z,888,926,21,3,16);
  const cup=w.turn('copper',y,z,[[970,13],[951,12],[947,7]],18);
  cup.userData.excited=0xfa5315;
  cup.userData.spill=[950,970];
  w.turn('carbide',y,z,[[946,9],[956,7],[957,4]],16);
  w.turn('copper',y,z,[[955,5],[963,6],[966,4],[967,0]],16).userData.excited=0xffbc61;
}

// Narrow, tapered lance. The socket and pressure regulator live on the
// cradle. The line below runs into a sliding joint in the lance shoe.
function lance(rig:Projector,fixed:Head,w:Head,slide:Group) {
  const {far}=rig;
  fixed.turn('blued',0,0,[[204,135],[296,144],[333,124],[368,98],[368,81]],24);
  fixed.stock('armor',[[159,54,152,94],[276,77,159,78],[386,47,114,43]],.35);
  fixed.turn('composite',-3,-156,[[-128,0],[-109,56],[-72,72],[245,72],[297,59],[325,31],[325,0]],20);
  fixed.turn('titanium',-3,-156,[[309,42],[334,41],[356,23],[356,0]],8);
  fixed.stock('steel',[[99,-121,-55,95],[316,-137,-67,71],[409,-120,-84,38]],.28);
  fixed.rod('blued',[336,-106,0],[531,-106,0],18,18);
  w.turn('titanium',0,0,[[278,87],[453,84],[542,70],[744,52],[853,55]],28);
  w.stock('carbide',[[439,-121,-41,32],[527,-132,-46,33],[582,-123,-52,24]],.24);
  w.turn('titanium',-106,0,[[521,24],[581,21],[816,13],[873,18]],16);
  w.stock('blued',[[754,-108,-35,19],[798,-117,-42,26],[911,-116,-53,19]],.31);
  // The end of the lance carries a replaceable liner and three individual
  // shroud fingers. See daylight between each finger and the hot core.
  w.turn('blued',0,0,[[807,54],[853,68],[934,61],[969,65],[989,64],[997,59],
    [997,51],[992,44],[909,44],[802,46]],32);
  w.turn('machined',0,0,[[989,55],[999,53],[1000,51],[1000,46],[996,44],[991,45]],32);
  w.turn('recess',0,0,[[807,47],[788,44],[787,0]],22);
  pilot(w,-98,0,far);
  for(const a of [0,2*pi/3,-2*pi/3]){
    w.casing('titanium',0,0,a,.96,[[756,59],[789,85],[899,96],[941,87],
      [952,77],[934,76],[876,82],[801,74],[787,54]],0,7);
  }
  if(far)return;
  fixed.band('machined',0,0,324,338,130,3,22);
  for(const x of [-41,195])fixed.band('steel',-3,-156,x,x+34,79,5,18);
  fixed.conduit('rubber',15,[[344,-3,-156],[381,-12,-148],[396,-67,-101],[387,-96,-37],[373,-104,0]]);
  fixed.conduit('copper',7,[[192,115,-46],[270,98,-63],[281,80,-124],[278,49,-166]]);
  fixed.turn('machined',-106,0,[[384,20],[408,25],[429,21],[429,16]],10);
  w.band('machined',-106,0,582,605,21,3,8);
  w.band('ceramic',-106,0,778,824,18,3,18);
  w.band('carbide',0,0,416,451,97,5,12);
  w.band('machined',0,0,468,489,86,3,24);
  w.turn('carbide',0,0,[[721,55],[728,63],[773,64],[787,57],[790,50]],24);
  w.band('ceramic',0,0,735,754,65,2,24);
  w.band('copper',0,0,759,766,65,1,24);
  w.band('machined',0,0,932,953,66,3,26);
  w.turn('carbide',0,0,[[985,44],[977,42],[949,42],[942,43]],28);
  const returnLip=w.turn('copper',0,0,[[924,44],[920,42],[906,42],[901,44]],28);
  returnLip.userData.excited=0xb03709;
  returnLip.userData.spill=[901,931];
  // The ferrule withdraws to uncover three vent windows under pressure.
  w.turn('carbide',0,0,[[514,78],[686,70],[711,60],[714,52]],24);
  w.turn('copper',0,0,[[658,72],[683,72],[689,68]],26).userData.excited=0x69260b;
  const sleeve=rig.section(slide,[5,-.066,0,0]);
  sleeve.turn('composite',0,0,[[564,74],[579,89],[591,93],[673,86],[702,76],[702,69]],24);
  sleeve.band('titanium',0,0,576,605,97,4,12);
  sleeve.band('machined',0,0,675,685,87,2,24);
  for(const a of [0,2*pi/3,-2*pi/3]){
    w.casing('carbide',0,0,a,.38,[[790,83],[810,90],[883,97],[893,94],[877,90],[806,84]],0,4);
    w.rod('machined',[819,86*Math.cos(a),86*Math.sin(a)],[819,92*Math.cos(a),92*Math.sin(a)],7,7,6);
  }
  sleeve.seal();
}

// The gel projector has two protected feed vessels with different jobs.
// The accumulator stays fixed to the starboard cheek. Both return pipes
// terminate in the stationary manifold behind the moving bell.
function deluge(rig:Projector,fixed:Head,w:Head,slide:Group) {
  const {far}=rig;
  fixed.turn('steel',0,0,[[215,145],[347,147],[405,137],[435,112],[473,112],[473,87]],24);
  fixed.stock('armor',[[151,66,164,114],[303,57,180,102],[465,44,121,74],[543,33,89,41]],.28);
  fixed.turn('composite',14,157,[[-182,0],[-158,53],[-104,83],[268,83],[329,68],[370,39],[370,0]],22);
  fixed.turn('titanium',14,157,[[350,46],[373,44],[395,30],[395,0]],10);
  fixed.stock('armor',[[-153,-58,70,33,-172],[169,-84,98,48,-181],[314,-77,84,41,-172],
    [394,-51,66,24,-129]],.36);
  fixed.rod('blued',[351,-58,-138],[428,-96,-34],28,23);
  // A stepped pressure casting narrows to the venturi. The dark joint
  // under the armour passes through the broad rear gland on recoil.
  w.turn('composite',0,0,[[383,97],[543,99],[615,104],[711,96],[802,102]],24);
  w.turn('blued',0,0,[[746,93],[836,112],[881,106],[919,87],[965,82],[987,79],
    [996,75],[996,68],[983,66],[900,66],[781,67]],36);
  w.turn('titanium',0,0,[[968,81],[978,90],[989,90],[999,84],[1000,80],[1000,71],
    [997,69],[987,69],[984,73]],36);
  w.turn('recess',0,0,[[788,68],[767,63],[767,0]],30);
  // Split shields leave the outlet exposed above and below. Each curved
  // return protects one pilot. Both glow in the shadow behind the lip.
  for(const s of [-1,1]){
    pilot(w,-36,s*110,far);
    const cheek=w.sides(s);
    cheek.stock('blued',[[682,-39,43,18,96],[831,-67,54,24,105],[919,-54,-19,20,109]],.32);
    w.casing('carbide',0,0,s*1.62,1.58,[[779,105],[829,139],[909,159],[949,158],
      [978,142],[975,132],[927,143],[866,134],[815,109]],s*22,12);
    w.casing('titanium',0,0,s*1.56,1.23,[[829,133],[852,156],[891,164],
      [904,161],[902,149],[859,136]],s*15,10);
    if(far)continue;
    // Recessed fasteners clamp the split shield to two reinforcing ribs.
    for(const a of [1.12,1.96]){
      const y=Math.cos(a), z=Math.sin(a);
      cheek.rod('machined',[875,149*y,149*z],[875,167*y,167*z],12,10,8);
      cheek.rod('carbide',[875,166*y,166*z],[875,169*y,169*z],5,5,6);
      w.casing('titanium',0,0,s*a,.135,[[896,153],[915,162],[947,160],[957,152],[949,147]],s*7,3);
    }
    w.conduit('copper',9,[[553,35,s*88],[585,41,s*110],[658,31,s*118],
      [764,-29,s*116],[811,-36,s*110],[843,-36,s*110]]);
    w.band('machined',-36,s*110,834,859,25,4,8);
  }
  if(far)return;
  fixed.band('steel',14,157,-64,-32,89,5,22);
  fixed.band('steel',14,157,179,214,89,5,22);
  fixed.band('copper',14,157,286,301,82,3,22);
  fixed.conduit('titanium',18,[[378,14,157],[422,14,152],[453,-12,132],[450,-54,105],[412,-64,55]]);
  fixed.conduit('copper',8,[[175,99,104],[267,119,118],[319,107,158],[322,63,166]]);
  fixed.conduit('rubber',14,[[237,61,-176],[284,104,-169],[363,123,-92],[397,91,-47]]);
  fixed.sides(-1).panel('steel',224,12,[[-32,-38],[177,-53],[234,-20],[224,41],[2,62],[-26,43]]);
  for(const x of [17,161])fixed.rod('titanium',[x,6,-231],[x,6,-241],14,12,8);
  fixed.vent(283,178,0,99,94);
  w.band('titanium',0,0,507,545,113,5,14);
  w.band('machined',0,0,568,580,106,3,26);
  w.band('carbide',0,0,674,725,109,7,26);
  w.band('ceramic',0,0,757,800,112,4,28);
  w.band('carbide',0,0,899,933,102,5,30);
  w.band('ceramic',0,0,907,917,105,2,30);
  // A scalloped shroud leaves the lubricated joint in shadow. The narrow
  // lip catches a highlight across the two open sectors of the bell.
  for(const a of [0,pi]){
    w.casing('blued',0,0,a,1.27,[[809,108],[869,129],[903,114],
      [944,112],[975,105],[982,96],[975,94],[903,102],[856,114]],0,11);
    for(const j of [-1,0,1])w.casing('carbide',0,0,a+j*.38,.23,
      [[877,115],[906,119],[937,118],[942,110],[901,110]],0,3);
    w.casing('machined',0,0,a,1.12,[[951,108],[958,112],[967,108],[967,101]],0,10);
  }
  w.band('machined',0,0,946,964,86,2,32);
  w.turn('carbide',0,0,[[974,66],[963,64],[944,64],[937,66]],36);
  const returnLip=w.turn('titanium',0,0,[[917,66],[908,64],[895,64],[887,66]],36);
  returnLip.userData.excited=0xd4510e;
  returnLip.userData.spill=[886,936];
  // Paired pressure shutters pivot about their own cross pins. The
  // cylinder and the copper bands underneath stay on the sleeve.
  for(const s of [-1,1]){
    const a=s>0?0:pi;
    const shutter=rig.section(slide,[3,.556,.107*s,.136*s]);
    shutter.casing('titanium',0,0,a,1.76,[[497,101],[538,121],[581,137],[674,124],
      [764,117],[789,104],[741,102],[658,111],[578,122],[531,105]],0,13);
    shutter.casing('armor',0,0,a,1.37,[[538,115],[579,144],[623,143],[694,126],
      [703,119],[598,132]],0,10);
    w.rod('blued',[556,s*105,-78],[556,s*105,78],21,21,14);
    for(const side of [-1,1])w.rod('machined',[556,s*105,side*75],[556,s*105,side*86],14,13,8);
    shutter.seal();
  }
  w.turn('copper',0,0,[[716,98],[727,104],[753,104],[759,99]],28).userData.excited=0x612005;
}

export function burnerHead(gun:Group,slide:Group,far:boolean,gel:boolean) {
  const rig=projectorWorks(far);
  const fixed=rig.section(gun), w=rig.section(slide);
  gun.userData.boreDiameter=gel?.126:.082;
  if(gel)deluge(rig,fixed,w,slide);
  else lance(rig,fixed,w,slide);
  fixed.seal();
  w.seal();
}
