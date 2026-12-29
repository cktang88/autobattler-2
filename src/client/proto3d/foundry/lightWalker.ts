import * as T from 'three'
import type {Tooling} from './platforms.ts'
import {mill} from './heavywalker.ts'

export const lightWalker=(id:string)=>['raider','hunter','mantis','strider'].includes(id)

// All four machines use a rotating chest above a fixed pelvic drive. The
// hull is normalized to the chassis, while the limbs use the hip span as
// their common metric so long weapon envelopes don't stretch the boots.
export function lightChest(h:Tooling,id:string,far:boolean){
  const {loft,disc,grille,block}=h
  const sniper=id==='hunter',breach=id==='mantis',rack=id==='strider'
  const n=far?9:22
  const roof=sniper?.174:breach?.248:rack?.255:.28
  disc('steel',0,-.046,0,.139,.105,n)
  disc('trim',0,.059,0,.142,.011,n)
  loft('steel',[[-.247,.094,roof-.032,.118],[-.16,.042,roof,.193],[.048,.01,roof,.216],[.184,.067,roof-.03,.126]])
  // Stacked battery pack, removable bus covers and a pair of exposed
  // return ducts under the back plate.
  const rear=sniper?-.301:rack?-.218:-.279
  loft('armor',[[rear,.109,roof+.018,.097],[rear+.039,.074,roof+.065,.156],[-.127,.086,roof+.062,.164],[-.084,.139,roof,.121]])
  grille(rear+.079,roof+.064,0,.069,.182,1)
  for(const s of [-1,1]){
    loft('steel',[[rear-.012,.122,roof,.026,.115],[-.113,.06,roof+.027,.042,.14],[-.05,.025,roof-.04,.034,.163]],s)
    disc('steel',rear-.028,.14,.114,.044,.104,n,s,true)
    disc('recess',rear-.031,.14,.114,.032,.007,n,s,true)
    if(!far)for(let i=0;i<4;i++)block('steel',rear+.039*i+.026,roof+.023,.144,.02,.052,.032,s,.23)
    const span=breach?.357:rack?.316:sniper?.241:.334
    // The two shoulder bearings overlap the spine. Lower cheek plates
    // taper toward the waist, preserving a distinct neck at tactical zoom.
    loft('steel',[[-.161,.107,roof,.034,span],[-.081,.056,roof+.014,span*.53,span*.68],[.081,.055,roof,span*.56,span*.64],[.158,.082,roof-.038,.046,.158]],s)
    loft('armor',[[-.173,.147,roof+.014,.049,.186],[-.037,.078,roof+.057,.082,.206],[.106,.029,roof+.008,.072,.179],[.217,.003,.13,.034,.091]],s)
    loft('team',[[.037,.127,roof+.022,.009,.272],[.087,.083,roof-.005,.007,.251]],s)
    if(!far){
      disc('steel',.145,.112,.192,.031,.038,12,s,true)
      disc('trim',.181,.112,.192,.013,.008,6,s,true)
      for(let j=0;j<4;j++)block('recess',-.14+j*.026,.132,.252,.014,.072,.014,s)
    }
    if(sniper){
      // The gun traverses in the slot between the observation head and
      // the outboard ammunition cassette.
      loft('armor',[[-.191,.102,.211,.061,.263],[-.132,.074,.248,.097,.273],[.056,.052,.228,.092,.29],[.165,.097,.176,.043,.255]],s)
      grille(-.072,.244,.278,.093,.101,s)
      continue
    }
    if(rack){
      block('steel',-.036,.141,.312,.174,.097,.156,s,.23)
      disc('armor',-.057,.229,.316,.081,.036,n,s)
      if(!far)for(let i=0;i<3;i++)disc('steel',-.156,.133,.25+i*.046,.021,.184,12,s,true)
    }else{
      // Overlapping pauldron above the rifle or the hydraulic saw elbow.
      const z=breach?.328:.336
      loft('armor',[[-.216,.214,.307,.035,z-.061],[-.137,.182,.396,.094,z-.016],[-.024,.177,.378,.116,z],[.082,.199,.319,.085,z+.006],[.13,.189,.239,.034,z+.049]],s)
      loft('steel',[[-.175,.158,.229,.035,z+.062],[-.089,.116,.277,.041,z+.089],[.05,.093,.243,.031,z+.098]],s)
      loft('team',[[-.116,.318,.396,.038,z+.019],[-.083,.313,.393,.041,z+.026]],s)
      if(!far){
        grille(-.101,.391,z-.004,.055,.067,s)
        for(const x of [-.117,-.041])disc('steel',x,.371,z+.052,.01,.02,8,s)
      }
    }
  }
  if(sniper){
    // One large ranging objective and two smaller channels on a separate
    // vibration-isolated pan head to port, with the feed box to starboard.
    disc('steel',-.033,.189,-.259,.104,.116,n)
    loft('armor',[[-.188,.342,.447,.073,-.243],[-.128,.268,.504,.134,-.252],[.038,.269,.499,.137,-.261],[.104,.305,.468,.113,-.267]])
    for(const [y,z,r] of [[.388,-.298,.082],[.429,-.186,.034],[.347,-.186,.034]]){
      disc('steel',.076,y,z,r,.039,n,1,true)
      disc('trim',.114,y,z,r*.87,.006,n,1,true)
      disc('glass',.119,y,z,r*.78,.006,n,1,true)
      disc('heat',.125,y,z,r*.25,.004,9,1,true)
    }
    block('steel',-.021,.49,-.26,.123,.028,.173,1,.22)
    block('armor',-.081,.214,.247,.173,.082,.137,1,.32)
    return
  }
  const x=breach?.257:rack?.174:.211,y=breach?.214:rack?.301:.283
  loft('recess',[[-.041,.138,y+.059,.077],[x-.092,.112,y+.084,.119],[x,.132,y+.014,.077]])
  loft('armor',[[.001,y-.004,y+.09,.074],[x-.112,y+.014,y+.144,.11],[x-.04,y-.012,y+.094,.121],[x+.022,y-.026,y+.023,.066]])
  block('steel',x-.012,y-.116,0,.067,.085,.113,1,.24)
  if(breach||rack){
    const r=breach?.057:.039
    disc('steel',x-.006,y-.065,0,r,.044,n,1,true)
    disc('glass',x+.036,y-.065,0,r*.784,.008,n,1,true)
    disc('heat',x+.044,y-.065,0,r*.362,.004,12,1,true)
  }else{
    block('glass',x,y-.053,0,.023,.034,.152,1,.18)
    block('heat',x+.012,y-.046,0,.004,.009,.098)
  }
}

type Bake=(key:string,src:T.Group,parent:T.Group)=>void
export function walkingDrive(id:string,gear:T.Group,base:T.Group,bake:Bake,far:boolean){
  const breach=id==='mantis',sniper=id==='hunter',rack=id==='strider'
  const hip=rack?.236:breach?.207:sniper?.256:.202
  const reach=sniper?.571:breach?.5:rack?.551:.527
  const length=reach*.56
  const legs:{s:number,upper:T.Group,lower:T.Group,boot:T.Group}[]=[]
  for(const s of [-1,1]){
    const pelvis=mill(gear,far,s)
    pelvis.ram('steel',[0,0,0],[0,0,hip*1000],67)
    pelvis.ram('recess',[0,0,96],[0,0,hip*1000-43],84)
    pelvis.casting('armor',[-86,-57,62,42,41],[-23,-101,113,66,67],[42,-83,106,59,63],[56,-49,64,39,41])
    const upper=new T.Group(),lower=new T.Group(),boot=new T.Group()
    upper.name='limb';lower.name='knee';boot.name='boot'
    base.add(upper,lower,boot)
    upper.position.z=s*hip
    legs.push({s,upper,lower,boot})
    const thigh=new T.Group(),shin=new T.Group(),foot=new T.Group()
    const a=mill(thigh,far,s),b=mill(shin,far,s),c=mill(foot,far,s)
    const l=length*1000
    for(const [part,r] of [[a,73],[b,83],[c,51]] as const){
      part.ram('recess',[0,0,-74],[0,0,83],r)
      part.ram('steel',[0,0,78],[0,0,93],r*.86)
      part.ram('armor',[0,0,92],[0,0,97],r*.65,r*.65,10)
      if(!far)part.ram('trim',[0,0,97],[0,0,102],r*.27,r*.27,6)
    }
    a.ram('steel',[0,0,0],[0,-l,0],61,54)
    a.casting('armor',[-l+39,-76,49,7,67],[-l+96,-78,96,9,96],[-68,-85,108,3,89],[-18,-58,71,0,62])
    a.casting('steel',[-l+68,-52,52,91,14],[-96,-71,69,84,22],[-52,-42,39,75,14])
    a.pipe([[-32,-18,45],[-106,-87,49],[-101,-l+88,31],[-36,-l+7,41]],11)
    // Outer hip service cover, with a depressed centre and two captive
    // fasteners. Leave the upper joint and the hose run free.
    a.casting('armor',[-l+66,-42,42,93,12],[-l+111,-66,69,99,19],[-89,-52,71,96,21],[-58,-13,54,78,14])
    if(!far){
      a.casting('steel',[-l+109,-48,22,117,3],[-113,-39,38,117,4])
      for(const x of [-37,35])a.ram('trim',[x,-l+102,109],[x,-l+102,121],5,5,6)
    }
    const lip=breach?142:rack?124:sniper?111:127
    b.casting('steel',[-98,11,83,0,68],[-37,26,lip,4,91],[44,16,lip-12,7,88],[85,-3,63,5,61])
    b.casting('armor',[-99,43,71,0,44],[-51,41,lip+9,0,93],[19,49,lip+13,0,102],[66,42,lip-11,0,82],[92,37,76,0,57])
    b.casting('team',[-51,lip-8,lip+9,54,22],[-28,lip-3,lip+15,54,21])
    b.ram('steel',[0,0,0],[0,-l,0],41,36)
    // Replaceable knee race and overlapping outer cheek. The high shin
    // guard on the breacher shields the cylinders against flying teeth.
    const apron=breach?135:rack?96:sniper?55:73
    b.casting('armor',[-apron,9,45,80,12],[-45,-31,84,87,18],[25,-40,81,87,18],[54,-24,63,74,13])
    b.ram('steel',[0,0,93],[0,0,111],57,53)
    b.ram('recess',[0,0,111],[0,0,115],43)
    b.ram('armor',[0,0,115],[0,0,125],36,29,8)
    if(!far){
      b.ram('trim',[0,0,125],[0,0,127],13,13,6)
      b.casting('steel',[-62,lip-21,lip+3,0,49],[-22,lip-12,lip+14,0,61],[23,lip-11,lip+16,0,63],[54,lip-29,lip-3,0,47])
      b.casting('armor',[-54,lip-19,lip+8,0,45],[-18,lip,lip+18,0,56],[17,lip,lip+21,0,57],[47,lip-19,lip+5,0,42])
      for(const d of [-1,1])b.ram('steel',[lip+13,-11,39*d],[lip+21,-11,39*d],5,5,6)
    }
    if(breach){
      b.casting('steel',[-l+29,-45,47,66,15],[-l+76,-62,61,92,19],[-85,-47,54,74,14])
      b.casting('armor',[-l+33,-43,21,77,12],[-l+89,-73,48,104,25],[-98,-48,39,96,22],[-79,-27,33,76,14])
      b.casting('armor',[-l+32,25,66,0,59],[-l+68,10,80,0,72],[-82,33,101,0,69],[-58,27,86,0,56])
    }else if(rack){
      // Twin rate damper and sliding guide channel for the launcher.
      b.casting('steel',[-l+48,-71,-33,65,24],[-l+94,-97,-41,81,35],[-109,-89,-24,78,31],[-83,-48,-21,63,19])
      b.casting('armor',[-l+64,-63,-22,94,9],[-l+98,-99,-32,108,16],[-117,-86,-36,101,19],[-98,-55,-32,85,9])
      b.ram('trim',[-69,-l+56,37],[-58,-56,37],12)
      b.ram('steel',[-69,-l+56,37],[-64,-l+110,37],22)
    }else if(sniper){
      // Long exposed accumulator and collared struts under the rangefinder.
      b.ram('steel',[-31,-69,61],[-51,-l+50,52],14)
      b.ram('armor',[-36,-103,59],[-47,-l+88,54],24,21)
      b.pipe([[-46,-64,54],[-77,-85,61],[-89,-l+78,42],[-59,-l+53,39]],8)
    }else{
      b.casting('armor',[-l+37,-28,19,65,12],[-l+81,-37,46,74,23],[-l+136,-28,54,69,17],[-l+152,-4,27,61,11])
      b.ram('steel',[-34,-88,26],[-61,-l+48,17],13,21)
      b.pipe([[-11,-46,76],[-47,-83,79],[-61,-l+69,67],[-27,-l+42,48]],7)
    }
    for(const d of [-1,1]){
      b.ram('steel',[19,-39,52*d],[4,-l+38,47*d],24,19)
      b.ram('trim',[45,-54,51*d],[33,-l+5,48*d],14)
      b.ram('steel',[41,-l*.63,49*d],[33,-l+16,48*d],21)
      if(!far){
        if(sniper)for(const y of [-93,-109,-125,-196,-212]){
          const x=45+(y+54)*12/(l-59)
          b.ram('steel',[x,y,50*d],[x,y-9,50*d],22,21)
        }
        b.ram('brass',[41,-l*.63,49*d],[40,-l*.66,49*d],22)
        b.ram('trim',[78,62,54*d],[94,62,54*d],6,6,6)
      }
    }
    b.casting('armor',[-l+15,-59,21,0,61],[-l+59,-69,0,0,73],[-l+136,-51,-12,0,52])
    // Ground plane -100. The broader outside pad absorbs lateral loads
    // while the inside edge keeps clearance at full cross-step.
    const span=breach?133:rack?127:sniper?116:121
    const heel=rack?-142:sniper?-131:-119
    const toe=breach?192:rack?185:sniper?178:174
    c.casting('rubber',[-100,heel,59,7,97],[-81,heel-3,84,7,102])
    c.casting('steel',[-83,heel-1,98,7,104],[-39,heel+11,116,7,105],[16,-61,81,0,73])
    c.casting('armor',[-68,heel,-31,10,106],[-31,heel+9,-39,8,99],[18,-65,-17,0,64])
    c.casting('steel',[-39,22,112,4,89],[12,27,104,4,84],[36,38,82,4,69])
    c.casting('armor',[-8,52,119,4,83],[16,34,111,4,92],[44,37,77,4,81])
    // Three replaceable toe blocks with a projecting central tread. The
    // high instep bridges the knuckles without covering the ankle pin.
    for(const d of [-1,0,1]){
      const w=d?(span-47)*.5:45
      const z=10+d*(50+w),tip=toe-Math.abs(d)*21
      c.casting('rubber',[-100,55,tip-3,z,w-2],[-79,50,tip,z,w])
      c.casting('armor',[-82,51,tip+1,z,w],[-55,45,tip-8,z,w],[-21,23,tip-44,z,w-2],[9,27,74,z*.83,w-5])
      if(!far){
        c.plate('steel',[tip-3,-66,z],9,26,w*1.31).rotation.z=.34
        c.ram('steel',[tip-39,-43,z],[tip-28,-29,z],6,6,6)
      }
    }
    if(!far){
      c.ram('steel',[0,0,99],[0,0,106],29,24,8)
      c.ram('trim',[0,0,106],[0,0,109],11,11,6)
      for(const d of [-1,1]){
        c.ram('steel',[81,26,d*54],[89,34,d*54],6,6,6)
        c.casting('steel',[-92,heel+9,heel+53,d*98+9,12],[-63,heel+6,heel+59,d*97+9,16],[-39,heel+15,heel+51,d*95+9,11])
      }
    }
    bake('thigh'+s,thigh,upper);bake('shin'+s,shin,lower);bake('shoe'+s,foot,boot)
  }
  const axis=new T.Vector3(0,-1,0),delta=new T.Vector3(),forward=new T.Vector3()
  function pose(time:number,speed:number,dir:number){
    // Intersect two equal-length links in the sagittal plane. The ankle
    // follows a flat stance and a raised return, with a level foot at both.
    for(const {s,upper,lower,boot} of legs){
      const phase=2*Math.PI*time+(s<0?Math.PI:0)
      const step=.153*speed*Math.sin(phase)
      boot.position.set(.012+s*.045+step*Math.cos(dir),-reach+.094*speed*Math.max(0,Math.cos(phase))**2,s*(hip+.074)+step*Math.sin(dir))
      boot.rotation.y=-s*.13
      delta.subVectors(boot.position,upper.position)
      const half=delta.length()*.5
      delta.normalize()
      forward.set(1,0,0).addScaledVector(delta,-delta.x).normalize()
      lower.position.copy(upper.position).addScaledVector(delta,half).addScaledVector(forward,Math.sqrt(Math.max(0,length*length-half*half)))
      upper.quaternion.setFromUnitVectors(axis,delta.subVectors(lower.position,upper.position).normalize())
      lower.quaternion.setFromUnitVectors(axis,delta.subVectors(boot.position,lower.position).normalize())
    }
  }
  pose(0,0,0)
  return {height:reach+.1,pose}
}
