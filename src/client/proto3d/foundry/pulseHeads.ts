// Electrode dressings and pulsed cavities. Lengths in millistations.
// A pin is solid at x=1000. A projector has a clear exit in that plane.
import type { Group } from 'three';
import { projectorWorks } from './projectorWorks.ts';

const pi=Math.PI;
type Shop=ReturnType<ReturnType<typeof projectorWorks>['section']>;

function eye(w:Shop,x:number,r:number,hue:number){
  const window=w.turn('glass',0,0,[[x-10,r],[x-4,r*.72],[x,r*.41],[x+2,r*.18],[x+2.6,0]],32);
  window.userData.aperture=r*.001;
  window.userData.excited=hue;
}

// The two feeds end in replaceable, rounded conducting studs. The light
// is the arc in the annular break behind the stud, not a painted end cap.
export function contacts(gun:Group,slide:Group,far:boolean,small:boolean){
  const {section}=projectorWorks(far), w=section(slide);
  const span=small?75:102, end=small?828:881, r=small?46:59;
  gun.userData.electrodes=[[0,span*.001],[0,-span*.001]];
  gun.userData.boreDiameter=small?.029:.041;
  for(const s of [-1,1]){
    const z=s*span, a=s*pi/2;
    w.turn('blued',0,z,[[353,54],[461,r+7],[569,r],[750,r-12],[887,r-20],[954,20],[978,18]],24);
    w.casing('armor',0,z,a,2.37,[[412,r-2],[445,r+20],[626,r+23],
      [small?686:725,r+11],[small?715:793,r-10],[622,r-8]],s*47,12);
    w.turn('machined',0,z,[[929,16],[963,17],[971,14],[993,11],[999,7],[1000,0]],22);
    if(far)continue;
    const n=small?4:6;
    w.turn('ceramic',0,z,[[558,r-5],[654,r-4],[end,r-17],[end+11,r-24]],23);
    for(let i=0;i<n;i++){
      const t=i/n,x=644+(end-655)*t,d=r-7-11*t;
      w.turn('ceramic',0,z,[[x,d],[x+4,d+9],[x+8,d+10],[x+13,d+8],[x+20,d-3]],23);
    }
    w.turn('copper',0,z,[[end-6,r-16],[end,r-10],[end+28,r-14],[930,r-20],[943,25]],24);
    w.turn('carbide',0,z,[[end+18,r-12],[end+23,r-6],[934,r-8],[949,r-16],
      [954,r-20],[950,21],[938,18]],28);
    const gap=w.turn('glass',0,z,[[947,30],[953,27],[958,24],[958,20],[951,14]],28);
    gap.userData.excited=small?0x67c1ff:0x7396ff;
    w.band('titanium',0,z,958,968,22,3,22);
    // Three guard lugs protect the insulator but clear the contact.
    for(let i=0;i<3;i++){
      w.casing('titanium',0,z,a+i*2*pi/3,1.28,[[end+25,r-10],[end+31,r-4],
        [928,r-3],[956,r-18],[967,23],[963,21],[938,r-14]],s*7,7);
    }
    w.casing('composite',0,z,a,1.95,[[428,r+12],[461,r+24],[548,r+29],
      [612,r+23],[654,r+9],[590,r+10]],s*29);
    w.band('titanium',0,z,543,564,r+29,4,25);
    w.conduit('copper',7,[[421,12,z+s*(r+8)],[459,25,z+s*(r+19)],
      [525,26,z+s*(r+21)],[571,24,z+s*(r+20)],[612,15,z+s*(r+18)]]);
    if(!small){
      w.casing('steel',0,z,a,1.32,[[463,r+20],[559,r+42],[718,r+37],[804,r+8],[616,r+8]],s*68);
      for(const x of [578,610,642,674]){
        w.casing('recess',0,z,a,.83,[[x,r+27],[x,r+43],[x+19,r+43],[x+23,r+31]],s*19);
      }
    }
  }
  w.seal();
}

// The scrambler is a feed horn between two horizontal waveguides. EMP
// carries a much fatter pair of staggered, ceramic-isolated pole pieces.
export function pulseHorn(gun:Group,slide:Group,far:boolean,emp:boolean){
  const shop=projectorWorks(far), w=shop.section(slide);
  const r=emp?89:56, hue=emp?0x519bff:0xffa123;
  gun.userData.boreDiameter=.002*r;
  w.turn('steel',0,0,[[318,114],[498,131],[651,127],[738,r+39],[871,r+20],[911,r+11]],32);
  w.turn('blued',0,0,[[802,r+6],[847,r+31],[936,r+32],[980,r+39],[998,r+29],
    [1000,r+7],[994,r],[974,r*.875],[920,r*.712],[911,r*.706]],36);
  if(far)w.turn('recess',0,0,[[933,r*.77],[933,0]],24);
  else{
    const lining=w.turn('titanium',0,0,[[984,r*.929],[955,r*.76],[929,r*.718],[916,r*.65]],36);
    lining.userData.excited=hue;
    lining.userData.spill=[925,979];
    w.turn('copper',0,0,[[910,r*.82],[927,r*.71],[938,r*.63],[936,r*.55],[921,r*.55]],32);
    eye(w,929,r*.614,hue);
    for(const x of [817,889,915])w.band('copper',0,0,x,x+8,r+33,2,31);
    w.band('titanium',0,0,947,960,r+37,3,36);
    w.turn('glass',0,0,[[644,128],[688,128],[735,r+36],[782,r+33]],30);
    if(emp)w.turn('glass',0,0,[[674,128],[684,129],[692,128]],30).userData.excited=0x1a4d94;
    else{
      // Insulate the bell along its entire length. Only the narrow return
      // windows between the pole pieces see the microwave discharge.
      w.turn('composite',0,0,[[615,134],[689,135],[767,106],[817,91],[865,83]],30);
      w.band('copper',0,0,703,719,132,4,30);
      for(const a of [0,pi]){
        w.casing('titanium',0,0,a,1.85,[[636,126],[672,146],[731,131],[838,96],[797,89],[716,122]],19);
        for(let j=-1;j<=1;j++)w.turn('glass',0,0,[[765,112],[775,111],[782,106]],
          4,a+j*.49,.18).userData.excited=0x944004;
      }
    }
  }
  if(emp){
    const leaf=shop.section(slide,[5,.031,0,0]);
    for(let i=0;i<6;i++){
      const a=(i+.5)*pi/3;
      leaf.casing(i%3===1?'steel':'armor',0,0,a,.92,[[624,130],[676,165],
        [741,167],[815,147],[850,127],[811,118],[664,122]],23,8);
      if(!far){
        w.casing('ceramic',0,0,a,.86,[[841,114],[872,139],[915,142],[939,124],[883,118]],-21,7);
        leaf.casing('carbide',0,0,a,.42,[[681,157],[689,169],[737,169],[795,154],[821,136],[729,152]],11,5);
        w.casing('machined',0,0,a,.211,[[907,139],[921,141],[951,129],[931,123]],3,3);
      }
    }
    leaf.seal();
  }else for(const s of [-1,1]){
    const h=w.sides(s);
    h.stock('blued',[[373,-62,74,49,131],[516,-86,88,48,155],[766,-58,52,36,147],
      [912,-41,33,28,139],[962,-20,19,19,132]],.18);
    h.stock('armor',[[434,15,81,49,152],[541,8,89,48,168],
      [767,-11,64,35,156],[907,-21,34,26,143]],.22);
    if(far)continue;
    h.panel('composite',187,15,[[511,49],[703,37],[759,-2],[709,-28],[527,-37],[482,-19]]);
    h.panel('titanium',192,16,[[515,33],[684,29],[707,16],[521,13]]);
    w.conduit('copper',8,[[592,-68,s*163],[711,-55,s*175],[790,-42,s*169],[875,-25,s*135]]);
    for(const x of [539,711])w.rod('machined',[x,-8,s*185],[x,0,s*206],9,8,8);
  }
  w.seal();
}

// A compressed torus seen through the reducing nozzle. The three
// retainer shoes track the sliding outer coils. Nothing covers the bore.
export function plasmaBell(gun:Group,slide:Group,far:boolean){
  const shop=projectorWorks(far),w=shop.section(slide);
  gun.userData.boreDiameter=.146;
  w.turn('blued',0,0,[[619,105],[682,126],[773,126],[827,112],[915,94],
    [945,104],[978,104],[998,91],[1000,78],[996,73],[948,62],[891,66]],36);
  if(far){
    w.turn('recess',0,0,[[948,64],[948,0]],20);
    w.band('steel',0,0,772,827,137,7,24);
    return;
  }
  const lining=w.turn('carbide',0,0,[[984,69.8],[968,64],[948,61],[919,59],[908,56]],36);
  lining.userData.excited=0xb94df6;
  lining.userData.spill=[934,985];
  const torus=w.turn('glass',0,0,[[912,59],[927,56],[936,48],[933,43],[921,40]],36);
  torus.userData.excited=0x9725ea;
  w.turn('copper',0,0,[[908,44],[932,38],[942,34],[944,29],[936,27],[923,25]],37);
  eye(w,934,28,0xd555ff);
  w.band('machined',0,0,951,962,105,2,36);
  w.band('ceramic',0,0,873,913,109,5,33);
  w.band('copper',0,0,787,818,126,4,35);
  w.band('titanium',0,0,806,826,131,3,34);
  for(let i=0;i<3;i++){
    const a=pi*(.5-i*2/3),c=Math.cos(a),s=Math.sin(a);
    const shoe=shop.section(slide,[5,-.031,c*.017,s*.017]);
    shoe.casing('titanium',0,0,a,1.2,[[698,117],[755,132],[786,151],[822,147],
      [914,115],[928,99],[895,98],[803,122],[750,118]],21,9);
    shoe.casing('composite',0,0,a,.79,[[739,122],[780,154],[805,158],[847,139],
      [882,126],[815,136]],28,7);
    for(let j=-1;j<=1;j++){
      const b=a+j*.47;
      w.casing('carbide',0,0,b+.27,.357,[[928,93],[934,109],[971,110],
        [985,97],[956,96]],9,4);
    }
    w.casing('copper',0,0,a+pi/3, .49,[[714,125],[792,127],[859,111],[916,101],[821,102],[721,117]],9);
    for(const d of [-1,1]){
      const f=(x:number,r:number,h:number):[number,number,number]=>[x,c*r-s*h*d,s*r+c*h*d];
      w.rod('blued',f(617,111,76),f(751,108,74),14,13,12);
      w.rod('machined',f(736,108,74),f(830,96,67),8,8,12);
      shoe.rod('machined',f(787,122,52),f(800,141,58),8,8,9);
    }
    shoe.seal();
  }
  w.seal();
}
