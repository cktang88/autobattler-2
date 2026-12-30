import {Group,MathUtils} from 'three'
import {forge} from './walkingPress.ts'
import {hinge,slide} from './actuator.ts'

// A profiled stop on the fork follows the two high front knees,
// with a deeper notch down the nose. The rear pair passes closer
// to the well and needs a shallower relief on either quarter.
export function longarmDepression(c:number){
  const ease=MathUtils.smoothstep
  const front=ease(c,.53,.746)-ease(c,.975,.998)
  const rear=ease(-c,.046,.214)-ease(-c,.59,.786)
  return .339-.203*front-.146*rear+.063*ease(-c,.64,1)
}

// Form a round, captive race inside the long deck. The offset recoil
// rails flank the socket and are already authored in deck coordinates.
export function batteryWell(hull:Group,far:boolean,beamToLength:number){
  const cradle=forge(far,1),n=far?16:36
  cradle.turn('steel',[0,201,0],[0,243,0],245,231,n)
  cradle.turn('armor',[0,238,0],[0,274,0],231,211,n)
  cradle.turn('recess',[0,271,0],[0,291,0],211,197,n)
  cradle.turn('steel',[0,284,0],[0,305,0],185,181,n)
  if(!far){
    cradle.turn('steel',[0,271,0],[0,282,0],213,211,n)
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,x=193*Math.cos(a),z=193*Math.sin(a)
      cradle.turn('steel',[x,289,z],[x,296,z],6,5,7)
    }
  }
  const socket=cradle.finish()
  socket.position.x=-.228
  socket.scale.x=beamToLength
  hull.add(socket)
  for(const s of [-1,1]){
    const bed=forge(far,s)
    bed.cast('steel',[-451,156,192,51,142],[-333,174,252,76,164],[-156,162,247,93,147],[-48,134,190,55,143])
    bed.cast('armor',[-427,191,220,27,142],[-332,205,263,39,143],
      [-186,193,261,58,177],[-93,181,221,31,207])
    if(!far){
      // Refrigerant returns leave the rear corners through service
      // ducts, outside the rearward path of the sleeve on the rail.
      bed.cast('steel',[-551,85,157,45,134],[-522,56,196,78,147],
        [-483,62,205,91,152],[-436,119,209,74,146])
      bed.sheet('armor',17,[-547,102,172,164,161],[-517,92,195,203,197],
        [-483,79,204,219,212],[-439,91,189,221,209])
      bed.turn('recess',[-559,126,134],[-534,126,134],32,36,15)
      bed.turn('steel',[-563,126,134],[-549,126,134],24,25,13)
      bed.turn('trim',[-566,126,134],[-561,126,134],14,14,13)
      bed.pipe(7,[-518,199,104],[-478,219,97],[-428,227,123],[-392,204,182])
      bed.piston([-366,232,197],[-119,207,235],13)
      bed.turn('steel',[-137,196,227],[-137,229,227],18,19,14)
      // Exhaust baffles rise out of the side cassettes. Keep an open
      // well down the centre even with the pressure shields extended.
      for(const x of [-73,-37,-1]){
        const tab=forge(false,s)
        bed.turn('steel',[x,167,325],[x,167,417],7,7,12)
        tab.sheet('armor',9,[x-28,336,405,198,193],[x-17,329,413,194,190],[x+4,335,411,167,174])
        tab.turn('steel',[x-22,198,344],[x-22,195,392],6,6,10)
        hull.add(hinge(tab.finish(),'vent','xy',x*.001,.167,-1.05))
      }
      const damper=forge(false,s)
      bed.turn('steel',[14,190,248],[112,190,248],25,24,17)
      damper.turn('trim',[34,190,248],[139,190,248],16,16,13)
      damper.turn('steel',[130,190,248],[161,190,248],24,21,16)
      damper.turn('recess',[153,190,248],[167,190,248],16,15,13)
      hull.add(slide(damper.finish(),'load',.046,0,0))
    }
    hull.add(bed.finish())
  }
}

export function longarmFork(far:boolean,id:string,axis:number){
  const core=forge(far,1),n=far?14:36
  core.turn('steel',[0,-57,0],[0,42,0],246,255,n)
  core.turn('recess',[0,-6,0],[0,19,0],275,276,n)
  core.turn('armor',[0,12,0],[0,37,0],267,288,n)
  core.turn('steel',[0,29,0],[0,68,0],296,268,n)
  if(!far){
    for(let j=0;j<16;j++){
      const a=Math.PI*j/8,x=251*Math.cos(a),z=251*Math.sin(a)
      core.turn('recess',[x,67,z],[x,73,z],11,10,10)
      core.turn('steel',[x,70,z],[x,79,z],7,6,6)
    }
  }
  const g=core.finish(),h=axis*1000,rocket=id==='cruise',coil=id==='gauss'
  for(const s of [-1,1]){
    const f=forge(far,s),z=rocket?303:276
    // Separate pressed trusses rise from the ring to the transverse
    // bearings. There is no shared axle through the pitching receiver.
    f.cast('steel',[-592,138,230,31,z-39],[-443,87,316,66,z-18],
      [-279,12,317,78,z-14],[-127,3,294,68,z-11],[59,22,h+27,74,z-22],[280,77,h-73,41,z-37])
    f.cast('armor',[-521,171,237,32,z+44],[-414,115,359,68,z+29],[-231,69,367,83,z+51],
      [-127,141,342,75,z+54],[-32,162,304,58,z+43])
    f.panel('steel',z+47,40,[[-224,57],[-104,8],[143,31],[282,109],[218,h-31],
      [113,h+45],[27,h+68],[-67,211],[-198,136]])
    f.panel('armor',z+77,44,[[-142,143],[-8,112],[106,66],[233,99],[246,154],
      [192,h+39],[114,h+94],[21,h+87],[-86,h]])
    f.cast('steel',[-367,56,138,39,z-63],[-261,-52,145,59,z-50],[-133,-42,168,65,z-23],
      [17,-15,145,43,z-11],[232,64,172,37,z-7])
    f.cast('armor',[-253,7,122,35,z+22],[-151,-37,131,51,z+31],
      [-61,-13,147,44,z+34],[121,56,117,32,z+38])
    f.turn('steel',[82,h,rocket?175:137],[82,h,z+115],91,97,n)
    f.turn('recess',[82,h,z+109],[82,h,z+130],91,85,n)
    f.turn('armor',[82,h,z+119],[82,h,z+144],73,65,n)
    f.sheet('armor',36,[-134,z-45,z+117,h+43,h+11],[-47,z-51,z+128,h+106,h+64],
      [73,z-62,z+98,h+122,h+97],[183,z-53,z+104,h+106,h+76],[247,z-29,z+87,h+31,h-19])
    f.cast('team',[-353,81,367,79,z+46],[-305,79,369,84,z+50])
    if(far){g.add(f.finish());continue}
    f.turn('steel',[82,h,z+136],[82,h,z+154],49,43,21)
    f.turn('trim',[82,h,z+153],[82,h,z+162],27,26,16)
    f.turn('recess',[82,h,z+161],[82,h,z+165],14,13,9)
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      f.bolt(82+57*Math.cos(a),h+57*Math.sin(a),z+145,6,true)
    }
    f.turn('steel',[-245,29,z+75],[-46,59,z+87],17,16,13)
    f.turn('trim',[-55,58,z+87],[90,88,z+103],10,10,12)
    f.turn('steel',[79,85,z+103],[110,94,z+105],19,16,11)
    f.piston([-206,87,z+112],[29,184,z+111],23)
    f.pipe(12,[219,149,z+108],[146,98,z+123],[71,94,z+120],[-37,117,z+103],[-131,193,z+126])
    for(let j=0;j<4;j++){
      const x=-285+j*32
      f.turn('steel',[x,212,z+127],[x-24,314,z+126],8,9,10)
    }
    // A sliding catcher under each loading rail takes the impulse.
    // The booster carrier works on cell pressure instead of recoil.
    const ram=forge(false,s)
    f.turn('steel',[-299,193,z],[-595,193,z],56,53,17)
    f.turn('brass',[-563,193,z],[-604,193,z],54,58,18)
    ram.turn('trim',[-421,193,z],[-658,193,z],32,32,16)
    ram.turn('steel',[-635,193,z],[-682,193,z],51,47,19)
    ram.turn('recess',[-676,193,z],[-687,193,z],32,33,17)
    g.add(slide(ram.finish(),rocket?'charge':'recoil',-.109,0,0))
    if(s<0){
      const optic=forge(false,s)
      f.turn('steel',[-195,288,z+36],[-195,383,z+36],77,79,19)
      f.turn('recess',[-195,374,z+36],[-195,404,z+36],73,63,21)
      optic.cast('steel',[-311,428,466,46,z+26],[-224,394,498,86,z+28],[-97,413,485,62,z+24])
      optic.cast('armor',[-299,454,487,57,z+26],[-226,461,514,84,z+31],[-68,471,499,60,z+24])
      optic.optic(-88,446,z+9,39,'light')
      optic.optic(-92,449,z+65,18,'heat')
      g.add(hinge(optic.finish(),'idle','xz',-.195,-(z+36)*.001,-.55))
    }else if(coil){
      const radiator=forge(false,s)
      for(const x of [-407,-338,-269,-200]){
        f.turn('steel',[x,329,z+31],[x,401,z+31],36,32,14)
        radiator.turn('recess',[x,308,z+31],[x,434,z+31],24,25,14)
        for(const y of [363,387,411])radiator.turn('brass',[x,y,z+31],[x,y+9,z+31],28,29,13)
      }
      radiator.cast('steel',[-457,413,441,31,z+31],[-379,421,469,54,z+29],[-181,412,462,45,z+33],[-123,407,427,28,z+25])
      radiator.turn('trim',[-382,462,z+41],[-183,461,z+41],12,12,13)
      g.add(slide(radiator.finish(),'feed',0,.079,0))
    }else{
      const feeder=forge(false,s),lid=forge(false,s)
      for(const d of [-17,86]){
        f.turn('steel',[-471,367,z+d],[-96,370,z+d],11,13,10)
        feeder.turn('steel',[-377,366,z+d],[-316,368,z+d],17,17,12)
      }
      f.turn('steel',[-119,369,z-20],[-119,369,z+92],16,14,11)
      feeder.turn('steel',[-409,385,z+33],[-274,385,z+33],39,38,16)
      feeder.turn('brass',[-404,385,z+33],[-389,385,z+33],41,41,16)
      feeder.turn('steel',[-281,385,z+33],[-204,385,z+33],37,7,16)
      lid.sheet('steel',19,[-431,z-14,z+68,412,406],[-382,z-31,z+97,452,448],
        [-194,z-26,z+83,454,447],[-112,z-19,z+78,384,383])
      lid.turn('steel',[-322,447,z+35],[-222,454,z+35],11,10,11)
      g.add(slide(feeder.finish(),rocket?'charge':'feed',.098,0,0),
        hinge(lid.finish(),rocket?'vent':'feed','xy',-.119,.369,-.481))
    }
    g.add(f.finish())
  }
  return g
}
