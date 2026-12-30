import * as T from 'three'
import type {Battery} from './fieldBattery.ts'
import {forge} from './walkingPress.ts'

type Mill=ReturnType<typeof forge>
type Install=[reach:number,width:number,halfGap:number]
const tools:Record<string,Install>={
  gauss:[1.72,.682,157],railgun:[2.015,.702,185],cannon:[1.61,.613,142],twin120:[1.62,.805,181]
}

// The lower race lives in the hull. A flat thrust plate spans the two
// shoulders, with the forward sector milled clear of the recoiling shoe.
function races(m:Mill,far:boolean){
  const {turn,bolt}=m
  turn('recess',[0,-26,0],[0,41,0],384,378,38)
  turn('steel',[0,23,0],[0,48,0],382,371,38)
  turn('steel',[0,37,0],[0,68,0],302,276,36)
  if(far)return
  turn('trim',[0,21,0],[0,27,0],385,385,38)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=Math.cos(a),z=Math.sin(a)
    if(Math.abs(z)<.47)continue
    turn('steel',[363*x,37,363*z],[356*x,62,356*z],24,22,10)
    bolt(356*x,62,356*z,9)
  }
}

function mantlet(m:Mill,far:boolean,s:number,z:number,y:number,magnetic:boolean){
  const {stock,turn,sheet,pipe,bolt,optic,panel}=m
  // Cast V cheeks return to the ring. Each stays outside the entire
  // recoil and pitch envelope. The common axis runs between them.
  const aft=magnetic?-524:-425
  stock('steel',[[-272,55,163,59,z+84],[-119,37,157,93,z+75],
    [89,35,146,99,z+76],[247,56,154,55,z+69]],.18)
  stock('steel',[[aft,183,249,44,z+85],[-313,106,257,115,z+109],
    [-106,60,y-18,162,z+135],[147,76,y+2,149,z+139],
    [327,133,265,116,z+122],[444,182,218,42,z+84]],.27)
  turn('steel',[0,y,z-59],[0,y,z+153],78,89,22)
  turn('recess',[0,y,z+31],[0,y,z+161],119,125,24)
  turn('armor',[0,y,z+101],[0,y,z+227],105,111,25)
  turn('steel',[0,y,z+177],[0,y,z+245],63,76,23)
  stock('armor',[[-238,136,y+14,51,z+112],[-163,99,y+108,85,z+124],
    [-32,94,y+154,124,z+146],[89,113,y+155,137,z+157],[216,129,y+88,123,z+145],
    [327,147,y+15,87,z+112],[453,179,250,53,z+83]],.22)
  sheet('armor',37,[-136,z+57,z+179,y+116,y+86],[-35,z+45,z+229,y+177,y+133],
    [126,z+29,z+259,y+158,y+93],[255,z+37,z+223,y+96,y+23],[381,z+48,z+143,y+12,y-10])
  panel('steel',z+227,68,[[-146,121],[127,126],[261,183],[141,y+36],[-6,y+53],[-142,y+12]])
  panel('armor',z+278,39,[[-124,162],[29,137],[145,174],[195,222],[94,284],[-82,278],[-126,241]])
  sheet('team',21,[-28,z+113,z+238,y+173,y+125],[41,z+131,z+250,y+163,y+107])
  // Sight below the line of recoil, paired with the armored shutter on
  // the other cheek. The gunner has a protected view over the glacis.
  stock('steel',[[199,184,278,83,z+118],[291,164,304,71,z+97],[425,181,251,64,z+73]])
  optic(444,215,z+80,s<0?36:26,s<0?'glass':'light')
  if(far)return
  if(s<0){
    stock('steel',[[-119,y+81,y+146,44,z+159],[4,y+89,y+193,63,z+117],[133,y+101,y+169,43,z+112]],.25)
    optic(129,y+151,z+105,27,'glass')
    optic(121,y+151,z+158,14,'light')
    pipe(8,[-170,y+46,z+77],[-148,y+151,z+92],[-66,y+176,z+103],[0,y+162,z+101])
  }else{
    m.vent(-19,y+148,z+183,122,64)
    m.piston([-265,162,z+233],[-103,y+1,z+251],21)
  }
  panel('recess',z+314,8,[[-87,199],[32,185],[102,206],[64,226],[-92,232]])
  for(let i=0;i<7;i++){
    const x=-76+i*20
    turn('steel',[x,198,z+323],[x-7,229,z+324],4,4.5,6)
  }
  pipe(11,[211,157,z+207],[106,122,z+258],[-114,118,z+255],[-189,146,z+192],[-217,176,z+132])
  for(const [x,h] of [[-101,185],[-93,256],[71,247],[130,194]])bolt(x,h,z+315,6,true)
  for(const [x,h,k] of [[-89,y+147,110],[168,y+91,191],[268,y+61,86],[213,y+107,77]])bolt(x,h,z+k,6)
  turn('brass',[249,146,z+204],[249,146,z+235],14,14,12)
}

function rear(m:Mill,far:boolean,z:number,y:number,magnetic:boolean){
  const {stock,panel,turn,pipe,bolt,vent}=m
  // Electromagnetic installations draw from paired capacitor cassettes.
  // The autoloaders have lower, thicker sealed shell bins behind the pins.
  const back=magnetic?-529:-437
  stock('steel',[[back-34,149,262,78,z+127],[back+19,119,y+23,105,z+132],
    [-258,112,y+77,119,z+151],[-167,143,y+67,94,z+134]],.21)
  stock('armor',[[back-44,177,280,56,z+138],[back+28,150,y+52,99,z+155],
    [-325,142,y+83,109,z+163],[-253,165,y+88,123,z+161],[-185,190,y+51,91,z+158]],.2)
  if(!magnetic) {
    panel('armor',z+189,79,[[-441,173],[-289,156],[-236,219],[-239,332],[-411,306]])
    panel('recess',z+249,32,[[-392,223],[-278,205],[-278,266],[-379,275]])
    if(!far)for(const x of [-389,-337,-285])turn('steel',[x,194,z+268],[x,276,z+274],8,9)
  }else{
    if(!far)vent(-377,y+79,z+167,133,104)
    for(const h of [179,231,283]){
      turn('steel',[-498,h,z+245],[-274,h+36,z+279],24,27,12)
      if(!far)for(const x of [-458,-332]){
        turn('brass',[x,h+10,z+255],[x+21,h+14,z+262],27,28,14)
        turn('recess',[x-6,h+9,z+255],[x,h+10,z+257],28,28,14)
      }
    }
  }
  if(far)return
  pipe(10,[back,193,z+231],[back-53,222,z+207],[back-53,244,z+122],[back+63,258,z+93])
  for(const x of [back+41,-269])bolt(x,y+60,z+142,7)
  for(const h of [182,266])bolt(back+51,h,z+261,7,true)
}

export function mastiffStation(far:boolean,id:string):Pick<Battery,'deck'|'ring'|'axis'|'depression'|'elevation'|'fit'|'sweep'>{
  const [length,breadth,gap]=tools[id]??tools.cannon
  const magnetic=id==='gauss'||id==='railgun'
  const axis=id==='twin120'?.353:.327
  const deck=new T.Group(),centre=forge(far,1)
  races(centre,far)
  deck.add(centre.finish())
  for(const s of [-1,1]){
    const a=forge(far,s)
    mantlet(a,far,s,gap,axis*1000,magnetic)
    rear(a,far,gap,axis*1000,magnetic)
    deck.add(a.finish())
  }
  const limit=115*Math.PI/180
  return {deck,ring:.754,axis,sweep:[-limit,limit],elevation:()=>.29,
    // The visor is recessed between the two forward wheel arches.
    depression:c=>.249+.106*T.MathUtils.smoothstep(c,.87,1)+.093*(1-T.MathUtils.smoothstep(c,.24,.62)),
    fit:()=>({length,breadth})}
}
