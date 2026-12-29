import * as T from 'three'
import type {Tooling} from './platforms.ts'
import {mill} from './heavywalker.ts'
import { breachHood, launcherSensor, shoulderSystems } from './walkerSystems.ts'

export const lightWalker=(id:string)=>['raider','hunter','mantis','strider'].includes(id)

// All four machines use a rotating chest above a fixed pelvic drive. The
// hull is normalized to the chassis, while the limbs use the hip span as
// their common metric so long weapon envelopes don't stretch the boots.
export function lightChest(h:Tooling,id:string,far:boolean){
  const {loft,disc,grille,block}=h
  const sniper=id==='hunter',breach=id==='mantis',rack=id==='strider'
  const n=far?9:22
  const roof=sniper?.174:breach?.248:rack?.255:.28
  shoulderSystems(h,id,far)
  // Side plates use a cut profile in the XY plane. A black backing,
  // separate slab and short edge roll leave a readable seam at a distance.
  function cheek(side:number,out:number,shape:[number,number][]) {
    const x=shape.reduce((t,p)=>t+p[0],0)/shape.length
    const y=shape.reduce((t,p)=>t+p[1],0)/shape.length
    const layer=(z:number,k:number)=>shape.map(([a,b]):[number,number,number]=>
      [(x+(a-x)*k)*.001,(y+(b-y)*k)*.001,z*.001])
    h.shell('recess',[layer(out-47,1.06),layer(out-15,1.06)],side)
    h.shell('armor',[layer(out-17,1),layer(out-4,1),layer(out,.95)],side)
  }
  function clasp(s:number,x:number,y:number,z:number){
    if(far)return
    block('recess',x,y,z,.044,.031,.009,s,.09)
    block('steel',x,y+.004,z+.007,.03,.019,.01,s,.12)
    disc('trim',x-.023,y+.014,z+.012,.006,.046,8,s,true)
  }
  disc('steel',0,-.046,0,.139,.105,n)
  disc('trim',0,.059,0,.142,.011,n)
  loft('steel',[[-.247,.094,roof-.032,.118],[-.16,.042,roof,.193],[.048,.01,roof,.216],[.184,.067,roof-.03,.126]])
  // Stacked battery pack, removable bus covers and a pair of exposed
  // return ducts under the back plate.
  const rear=sniper?-.301:rack?-.218:breach?-.215:-.279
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
    loft('recess',[[-.173,.147,roof+.014,.049,.186],[-.037,.078,roof+.033,.082,.206],[.106,.029,roof-.018,.072,.179],[.217,.003,.13,.034,.091]],s)
    // Shoulder root and breastplate wrap the recessed frame. Their lower
    // lips are clear of the side bearings even with the chest turned.
    loft('armor',[[-.164,.155,roof+.027,.055,.182],[-.065,.13,roof+.067,.071,.199],[.022,.097,roof+.045,.068,.193]],s,.1)
    loft('armor',[[.03,.089,roof+.04,.071,.194],[.097,.061,roof+.008,.072,.183],[.151,.031,roof-.027,.059,.153],[.221,.008,.132,.037,.097]],s,.107)
    loft('steel',[[.074,.039,.067,.054,.189],[.143,.014,.046,.052,.157],[.214,.002,.025,.037,.1]],s,.09)
    loft('team',[[.047,roof+.021,roof+.036,.046,.189],[.067,roof+.013,roof+.026,.047,.185]],s)
    if(!far){
      disc('steel',.145,.112,.192,.031,.038,12,s,true)
      disc('trim',.181,.112,.192,.013,.008,6,s,true)
      for(let j=0;j<4;j++)block('recess',-.14+j*.026,.132,.252,.014,.072,.014,s)
    }
    if(sniper){
      // The gun traverses in the slot between the observation head and
      // the outboard ammunition cassette.
      loft('armor',[[-.191,.102,.211,.061,.263],[-.132,.074,.248,.097,.273],[.056,.052,.228,.092,.29],[.165,.097,.176,.043,.255]],s)
      cheek(s,393,[[-141,117],[-111,87],[22,76],[72,111],[55,191],[-94,212],[-141,186]])
      clasp(s,-.063,.132,.395)
      // A raked brace carries the offset sight and the feed cassette.
      loft('steel',[[-.196,.122,.207,.021,.354],[-.104,.077,.252,.031,.393],[.009,.063,.194,.027,.401],[.151,.097,.128,.011,.288]],s)
      loft('armor',[[-.147,.134,.213,.023,.41],[-.084,.112,.24,.027,.412],[.034,.092,.153,.017,.412]],s)
      if(!far){
        disc('steel',-.097,.202,.387,.037,.056,n,s)
        disc('trim',-.097,.258,.387,.027,.006,n,s)
        disc('steel',-.107,.109,.427,.013,.138,10,s,true)
      }
      grille(-.072,.244,.278,.093,.101,s)
      continue
    }
    if(rack){
      // Load paths from the pod sockets converge in a folded cuirass
      // beneath the tracker, leaving room for both pods to pitch.
      loft('steel',[[-.119,.031,.155,.068,.219],[.057,.012,.191,.114,.196],[.2,.006,.191,.079,.108],[.271,.05,.128,.033,.052]],s)
      loft('armor',[[.01,.048,.149,.047,.256],[.13,.046,.2,.053,.173],[.23,.07,.176,.043,.097],[.281,.104,.14,.026,.052]],s)
      loft('armor',[[.028,.112,.266,.041,.13],[.139,.151,.278,.059,.128],[.218,.142,.207,.034,.117]],s)
      if(!far){
        disc('steel',.16,.1,.163,.036,.029,n,s,true)
        disc('trim',.189,.1,.163,.019,.007,8,s,true)
        loft('team',[[.084,.17,.24,.012,.182],[.117,.178,.243,.011,.183]],s)
      }
      block('steel',-.036,.141,.312,.174,.097,.156,s,.23)
      disc('armor',-.057,.229,.316,.081,.036,n,s)
      cheek(s,397,[[-129,109],[-54,89],[65,119],[74,152],[27,184],[-126,178]])
      clasp(s,-.082,.122,.399)
      if(!far)for(const x of [-.139,.029]){
        block('steel',x,.16,.309,.024,.068,.143,s,.09)
        block('trim',x,.223,.309,.019,.009,.137,s,.12)
      }
      if(!far)for(let i=0;i<3;i++)disc('steel',-.156,.133,.25+i*.046,.021,.184,12,s,true)
    }else{
      // Overlapping pauldron above the rifle or the hydraulic saw elbow.
      const z=breach?.328:.336
      // Separate inboard crown, leading shingle and a drop panel over
      // the gun drive. The Mantis carries a short, braced saw mount.
      const dz=breach?-.008:0
      loft('recess',[[-.209,.218,.309,.052,z-.037],[-.154,.199,.37,.086,z],[-.017,.17,.361,.101,z],[.085,.172,.296,.083,z+.008],[.124,.192,.244,.053,z+.032]],s,.11)
      loft('armor',[[-.208,.289,.327,.056,z-.029],[-.155,.329,.399,.094,z],[-.031,.319,.395,.102,z]],s,.08)
      loft('armor',[[-.023,.325,.39,.101,z],[.014,.319,.383,.102,z],[.103,.244,.319,.079,z+.013],[.145,.201,.247,.058,z+.032]],s,.082)
      loft('steel',[[-.177,.156,.23,.048,z+.062],[-.097,.112,.263,.049,z+.079],[.06,.102,.253,.043,z+.088]],s,.13)
      cheek(s,449+dz*1000,[[-183,237],[-135,216],[-49,231],[-43,365],[-147,369],[-183,317]])
      cheek(s,454+dz*1000,[[-36,232],[48,201],[122,205],[114,271],[19,359],[-35,361]])
      clasp(s,.032,.261,.455+dz)
      loft('team',[[-.126,.385,.401,.058,z+.011],[-.097,.385,.4,.059,z+.01]],s)
      if(!far){
        grille(-.068,.397,z-.011,.048,.084,s)
        block('recess',-.109,.264,.449+dz,.064,.074,.009,s,.12)
        for(const y of [.274,.297,.32])block('steel',-.109,y,.457+dz,.059,.009,.014,s,.13)
        // Lifting eye with daylight under the bridge.
        for(const x of [-.15,-.067])block('steel',x,.389,z-.072,.016,.035,.014,s,.14)
        block('steel',-.108,.419,z-.072,.099,.012,.014,s,.16)
        if(breach)disc('steel',.068,.163,z+.09,.049,.037,n,s,true)
      }
    }
  }
  if(sniper){
    // One large ranging objective and two smaller channels on a separate
    // vibration-isolated pan head to port, with the feed box to starboard.
    disc('steel',-.033,.189,-.259,.104,.116,n)
    loft('armor',[[-.172,.283,.36,.063,-.202],[-.104,.241,.434,.089,-.205],[.081,.25,.436,.079,-.19],[.126,.332,.414,.052,-.167]])
    for(const [y,z,r,x] of [[.39,-.293,.096,.182],[.411,-.164,.03,.115],[.347,-.164,.027,.115]]){
      disc('steel',x-.014,y,z,r,.039,n,1,true)
      disc('trim',x+.024,y,z,r*.87,.006,n,1,true)
      disc('recess',x+.029,y,z,r*.82,.008,n,1,true)
      if(far||r<.05){
        disc('glass',x+.036,y,z,r*.71,.005,n,1,true)
        disc('heat',x+.041,y,z,r*.17,.002,9,1,true)
      }else{
        // Convex objective with an annular retaining ring. The glass
        // reflects the sky independently of the two active illuminators.
        h.shell('glass',[[.218,.07],[.223,.061],[.228,.045],[.231,.026],[.232,.009]].map(
          ([x,radius])=>Array.from({length:n},(_,i)=>{
            const a=i*Math.PI*2/n
            return [x,y+Math.cos(a)*radius,z+Math.sin(a)*radius]
          })))
        disc('recess',.229,y,z,.024,.004,16,1,true)
        disc('heat',.233,y,z,.017,.002,16,1,true)
        disc('glass',.235,y,z,.011,.001,16,1,true)
        for(const side of [-1,1])block('steel',.218,y-.006,z+side*.074,.012,.012,.008)
      }
    }
    for(const x of [.052,.142]){
      disc('steel',x,.39,.293,.107,.021,n,-1,true)
      if(!far)disc('trim',x+.004,.39,.293,.108,.006,n,-1,true)
    }
    if(!far){
      // External focus drive links both collars, with bare coolant
      // lines returning to the socket under the sunshade.
      loft('steel',[[-.166,.339,.402,.021,.404],[-.087,.327,.423,.038,.409],[.029,.34,.398,.029,.408],[.131,.354,.384,.014,.395]],-1)
      loft('armor',[[-.139,.358,.409,.021,.43],[-.079,.336,.421,.022,.438],[.004,.344,.407,.022,.43],[.061,.368,.393,.012,.422]],-1)
      for(const y of [.344,.371])disc('trim',.031,y,.41,.007,.116,10,-1,true)
      disc('steel',-.091,.487,.307,.035,.068,n,-1)
      disc('trim',-.091,.55,.307,.027,.011,n,-1)
      disc('recess',-.091,.561,.307,.018,.006,n,-1)
      for(let j=0;j<4;j++)disc('steel',-.216,.354+j*.029,.396,.007,.254,10,-1,true)
    }
    block('armor',-.081,.214,.247,.173,.082,.137,1,.32)
    return
  }
  if(breach)return breachHood(h,far)
  if(rack)launcherSensor(h,far)
  const x=rack?.174:.294,y=rack?.306:.283
  const w=rack?.09:.103
  // A thin, folded sensor hood over a dark visor box. Leave the central
  // lifting strip proud of both roof leaves and the optical cavity open.
  loft('recess',[[-.041,.138,y+.065,w*.8],[x-.119,.112,y+.101,w],[x-.014,y-.118,y+.019,w*.78],[x+.016,y-.094,y-.009,w*.66]])
  for(const s of [-1,1]){
    loft('armor',[[-.015,y+.052,y+.102,w*.36,w*.443],[x-.118,y+.081,y+.14,w*.46,w*.524],[x-.064,y+.062,y+.113,w*.46,w*.523],[x+.03,y-.008,y+.029,w*.347,w*.407]],s,.105)
    loft('steel',[[x-.12,y+.003,y+.088,.017,w*.88],[x-.052,y-.074,y+.064,.019,w*.9],[x+.013,y-.091,y+.005,.013,w*.684]],s,.09)
    if(!far){
      disc('steel',x-.089,y+.108,w*.673,.009,.023,8,s)
      disc('trim',x-.089,y+.131,w*.673,.004,.002,6,s)
    }
  }
  loft('steel',[[.001,y+.063,y+.11,.012],[x-.119,y+.094,y+.143,.013],[x-.066,y+.083,y+.116,.013],[x+.029,y+.009,y+.032,.009]],1,.1)
  block('steel',x-.012,y-.128,0,.079,.041,.132,1,.12)
  if(rack){
    const r=.039
    disc('steel',x-.006,y-.058,0,r,.044,n,1,true)
    disc('trim',x+.038,y-.058,0,r*.865,.005,n,1,true)
    disc('glass',x+.043,y-.058,0,r*.766,.008,n,1,true)
    disc('heat',x+.051,y-.058,0,r*.352,.004,12,1,true)
  }else{
    block('glass',x+.01,y-.067,0,.014,.053,.148,1,.13)
    for(const s of [-1,1]){
      block('heat',x+.019,y-.045,.037,.005,.011,.057,s,.19)
      block('steel',x+.014,y-.088,.048,.024,.016,.059,s,.14)
    }
  }
}

type Bake=(key:string,src:T.Group,parent:T.Group)=>void
export function walkingDrive(id:string,gear:T.Group,base:T.Group,bake:Bake,far:boolean){
  const breach=id==='mantis',sniper=id==='hunter',rack=id==='strider'
  const hip=rack?.253:breach?.253:sniper?.291:.201
  const reach=sniper?.571:breach?.472:rack?.551:.557
  // The low breacher still needs full diagonal stride with an offset
  // hip. Leave some knee flex at maximum extension.
  const length=reach*(breach?.577:.56)
  const splay=sniper?.69:breach?.31:rack?.13:0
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
    // Shoe geometry follows the load path. Keep the ankle spindle, heel
    // damper and cradle common, and give each role its own ground contact.
    const heel=rack?-142:sniper?-131:-119
    c.casting('rubber',[-100,heel,42,7,89],[-82,heel-2,56,7,94])
    c.casting('steel',[-85,heel-1,62,7,93],[-53,heel+9,99,7,99],[-11,-65,84,0,79],[19,-52,52,0,61])
    c.casting('armor',[-68,heel,-31,10,99],[-31,heel+9,-39,8,88],[18,-65,-17,0,64])
    c.casting('steel',[-57,22,108,4,82],[3,27,91,4,72],[26,38,72,4,62])
    // A runner is one replaceable length of sole with a sloping strike
    // face. Keep a visible slot between the two sides under full load.
    const runner=(z:number,w:number,tip:number)=>{
      c.casting('rubber',[-100,24,tip-8,z,w-5],[-86,22,tip,z,w],[-79,23,tip-1,z,w])
      c.casting('steel',[-81,18,tip,z,w],[-63,14,tip-5,z,w],[-30,13,tip-46,z*.94,w-6],[-12,20,81,z*.82,w-12])
      c.casting('armor',[-68,58,tip-7,z,w-2],[-52,46,tip-18,z,w-1],[-15,33,tip-68,z*.89,w-8],[1,27,75,z*.78,w-13])
      if(!far){
        c.casting('steel',[-75,tip-19,tip+1,z,w-4],[-62,tip-23,tip-3,z,w-5])
        c.ram('trim',[tip-47,-42,z],[tip-41,-31,z],5,5,6)
      }
    }
    if(!far){
      c.ram('recess',[0,0,98],[0,0,105],38,36)
      c.ram('steel',[0,0,104],[0,0,109],31,26,10)
      c.ram('trim',[0,0,109],[0,0,112],11,11,6)
      for(const d of [-1,1]){
        c.ram('steel',[14,-37,d*79],[71,-12,d*64],12,9)
        c.casting('steel',[-91,heel+9,heel+53,d*91+9,11],[-65,heel+6,heel+59,d*92+9,14],[-39,heel+15,heel+51,d*85+9,11])
      }
      // Scuff guard above the outer piston socket and its captive pin.
      b.casting('steel',[-l+26,-27,43,67,11],[-l+55,-26,61,71,12],[-l+76,5,41,65,7])
      b.ram('trim',[14,-l+49,78],[14,-l+49,86],7,7,6)
    }
    // Match the lower leg to the mass carried above it. Keep the
    // load shoes on the foot node so they stay level at heel strike.
    if(breach){
      // Breacher braces against the cutter's reaction on the outer
      // skid. A single wraparound apron shields its split drive shoe.
      runner(-49,52,158)
      runner(75,65,194)
      c.casting('armor',[-52,86,145,41,78],[-24,65,118,31,92],[17,32,81,19,64])
      c.casting('steel',[-91,38,128,116,14],[-68,-48,132,116,23],[-26,11,94,104,21])
      c.casting('armor',[-67,22,139,124,15],[-42,8,124,121,23],[31,24,61,86,14])
      b.casting('steel',[-164,52,95,57,17],[-61,41,129,87,25],[7,46,146,88,25])
      b.casting('armor',[-169,66,87,64,12],[-88,57,117,91,26],[-13,59,144,97,25],[63,61,113,82,17])
      if(!far)for(const y of [-74,-43,-12])b.ram('steel',[94,y,97],[94,y,124],9,7,8)
    }else if(rack){
      runner(-52,53,188)
      runner(72,58,188)
      // Two-part metatarsal shield and raised slotted knee shell.
      c.casting('steel',[-54,77,161,8,114],[-14,72,136,8,119],[18,46,109,7,95])
      for(const z of [-48,62])c.casting('armor',[-49,103,163,z,52],[-19,68,146,z,53],[23,43,102,z,48])
      b.casting('steel',[-121,45,91,0,64],[-59,72,134,0,109],[72,29,109,0,89])
      for(const z of [-54,54])b.casting('armor',[-132,48,86,z*.66,33],[-52,85,149,z,51],[49,77,138,z,51],[96,21,73,z*.7,36])
      if(!far)for(const z of [-66,66])b.ram('trim',[136,-21,z],[151,-21,z],9,9,6)
      // Wide rocker and aft recoil buffer, with the heel projecting
      // past the sole. The piston ends on its own knee segment.
      c.casting('steel',[-97,-173,-71,14,87],[-68,-168,-82,13,101],[-33,-114,-47,11,69])
      c.casting('armor',[-72,-171,-114,17,91],[-36,-144,-92,12,86],[7,-104,-52,6,72])
      b.ram('steel',[-54,-28,63],[-118,-l+82,84],26,21)
      b.ram('trim',[-116,-l+89,84],[-122,-l+54,84],14)
      b.ram('steel',[-122,-l+54,84],[-61,-l+51,48],21,17)
      if(!far)b.pipe([[-73,-37,49],[-109,-75,68],[-139,-161,83],[-124,-l+79,87]],8)
    }else if(sniper){
      // Long two-pronged boot with a sprung pad under each knuckle.
      for(const z of [-71,88]){
        runner(z,37,211)
        c.ram('steel',[60,-16,z*.69],[131,-25,z],15,10)
        if(!far)c.ram('trim',[131,-25,z],[177,-52,z],7,7)
      }
      if(!far){
        c.ram('recess',[73,-16,-68],[73,-16,87],16,16)
        c.ram('steel',[73,-16,86],[73,-16,109],14,10,8)
      }
      b.ram('steel',[3,-38,97],[6,-l+91,91],21,19)
      b.ram('trim',[6,-l+92,91],[2,-l+49,84],11)
      b.ram('steel',[2,-l+49,84],[-4,-l+48,45],17)
    }else{
      // The sprinter rolls onto a long outside blade. Its inboard
      // guide stops early to leave space during the cross-step.
      runner(-47,42,142)
      runner(59,54,186)
      c.casting('armor',[-21,41,104,56,44],[6,37,96,39,33],[29,17,59,24,23])
      // Tapered carbon spring housing and twin heel links on Raider.
      b.casting('steel',[-l+53,-69,-28,68,21],[-129,-78,-21,71,23],[-45,-114,-44,79,19])
      b.casting('armor',[-l+91,-61,-34,82,19],[-125,-93,-38,88,22],[-54,-137,-66,93,21],[-26,-157,-118,94,11])
      for(const z of [-68,74])c.ram('steel',[-119,-41,z],[-32,19,z],13,18)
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
      // The marksman's knees spread to brace the rifle while the
      // runner's legs track straight. Project the preferred knee axis
      // onto the plane normal to this stride before bending each link.
      forward.set(1,0,s*splay)
      forward.addScaledVector(delta,-delta.dot(forward)).normalize()
      lower.position.copy(upper.position).addScaledVector(delta,half).addScaledVector(forward,Math.sqrt(Math.max(0,length*length-half*half)))
      upper.quaternion.setFromUnitVectors(axis,delta.subVectors(lower.position,upper.position).normalize())
      lower.quaternion.setFromUnitVectors(axis,delta.subVectors(boot.position,lower.position).normalize())
    }
  }
  pose(0,0,0)
  return {height:reach+.1,pose}
}

// Raider rifles hang below the forward lip of each pauldron. A single
// rifle uses the same port clevis as a pair, leaving the visor unobstructed.
// Parts are in physical units so the clevis follows a change of hull aspect.
export function raiderCradle(length:number,width:number,height:number,paired:boolean,far:boolean){
  const group=new T.Group()
  const pin=new T.Vector3(.158*length,.113*height,-.357*width)
  const up=new T.Vector3(0,1,0)
  for(const side of paired?[-1,1]:[-1]){
    const p=(x:number,y:number,z:number)=>new T.Vector3(pin.x+x*width,pin.y+y*width,side*(-pin.z+z*width))
    function tie(name:string,a:T.Vector3,b:T.Vector3,start:number,end=start,count=16){
      const part=new T.Mesh(new T.CylinderGeometry(end*width,start*width,a.distanceTo(b),far?8:count))
      part.name=name
      part.position.lerpVectors(a,b,.5)
      part.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
      group.add(part)
    }
    for(const flank of [-1,1]){
      const z=flank*.069
      tie('armor',p(-.121,.095,z*.78),p(0,0,z),.047,.033,8)
      tie('steel',p(-.083,.108,z),p(-.016,.033,z),.018)
      tie('recess',p(0,0,z),p(0,0,z*1.31),.039)
      tie('steel',p(0,0,z*1.29),p(0,0,z*1.38),.031)
      if(!far){
        tie('trim',p(0,0,z*1.38),p(0,0,z*1.42),.015,.015,6)
        tie('steel',p(-.118,.046,z),p(-.013,.003,z),.01)
      }
    }
  }
  return {group,pin}
}
