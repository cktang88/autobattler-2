import {makeShell} from './hulls.ts'
import {crawler} from './crawlers.ts'
import {trackedBeds} from '../../../shared/mountgeo.ts'
import type {Outrigger} from '../../../shared/outriggers.ts'
import {MathUtils} from 'three'

// The hoist gains clearance over the front quarters, gives it up above
// the two chin arms, then opens the central shooting lane. The rear stop
// follows the deck corners with a deeper slot above the winch fairlead.
export function titanDepression(c:number){
  const step=MathUtils.smoothstep
  const forward=.217*step(c,.265,.525)-.158*step(c,.878,.94)+.168*step(c,.957,.991)
  const aft=.13*step(-c,.19,.536)-.077*step(-c,.911,.97)
  return .81+forward-aft
}

// XL saddle for the tracked Titan. A large hollow ring sits over the
// telescope. Neither the blast cheeks nor the powerpack cross the central
// swept volume. The emitter, the rail and the arc gun need different feeds.
export function titanBattery(far:boolean,id:string,axis:number){
  const {tools,finish}=makeShell(far)
  const mill=(s:number)=>crawler(tools,far,s,1,1,true)
  const {cast,sheet,turn}=mill(1)
  const rail=id==='massdriver',arc=id==='stormcore',y=axis*1000,pin=trackedBeds.titan.lead*1000
  turn('steel',[0,-12,0],[0,47,0],343,398,52)
  turn('recess',[0,43,0],[0,71,0],406,404,52)
  turn('steel',[0,67,0],[0,97,0],391,362,52)
  turn('recess',[0,96,0],[0,129,0],287,236,44)
  if(!far)for(let i=0;i<26;i++){
    const a=i*Math.PI/13,c=Math.cos(a),s=Math.sin(a)
    turn('steel',[397*c,31,397*s],[414*c,59,414*s],12,9,6)
  }
  // Heat sink vestibule at the back of the rotating platform. The
  // central armored cover stops before the travelling receiver.
  cast('steel',[-686,122,219,145],[-611,54,326,211],
    [-397,18,289,322],[-283,29,164,304],[-164,48,109,201])
  cast('recess',[-701,147,233,146],[-581,106,306,202],[-438,219,321,144])
  sheet('armor',41,[-601,-139,139,337,337],[-471,-188,188,369,369],[-352,-131,131,278,278])
  tools.grille(-.495,.367,0,.135,.202,1)
  // Low return rails bridge the space behind the breech. The receiver
  // lifts away from the guides as the tube depresses.
  cast('steel',[-357,134,245,118],[-222,89,172,142],[-77,71,149,127],[66,78,136,92])
  cast('recess',[-332,204,249,88],[-231,123,175,82],[-91,121,151,72])
  for(const s of [-1,1]){
    const {turn}=mill(s)
    turn('steel',[-299,216,111],[-138,158,103],32,27,19)
    turn('trim',[-161,167,103],[57,142,112],14,13,16)
    turn('steel',[-17,152,117],[72,135,115],22,21,18)
  }
  if(!far)for(let j=0;j<6;j++){
    const x=-202+j*26,y=179-j*4
    turn('steel',[x,y,-66],[x,y,66],8,7,9)
  }
  if(far)for(let j=0;j<5;j++){
    const x=-548+j*27
    turn('steel',[x,377,-91],[x,377,91],7,7,6)
  }
  if(!far){
    for(const z of [-162,162]){
      turn('steel',[-628,207,z],[-708,207,z],41,39,16)
      turn('recess',[-705,207,z],[-714,207,z],31,31,16)
      turn('trim',[-718,207,z],[-721,207,z],14,14,8)
    }
    for(let i=0;i<5;i++){
      turn('steel',[-707,146+21*i,-105],[-707,146+21*i,105],8,8,9)
    }
    turn('steel',[-422,262,0],[-275,131,0],54,51,16)
  }
  for(const s of [-1,1]){
    const {cast,sheet,turn,pipe,bolt,pad}=mill(s)
    const z=rail?18:0
    // Triangulated trunnion. The rear diagonal runs all the way to the
    // buttress and a shorter forward web runs under the journal. Keep
    // the leading split open so the muzzle can depress over the glacis.
    cast('steel',[-644,141,228,37,243],[-441,56,191,136,296],
      [-172,33,167,146,274],[136,53,152,117,284],[391,84,179,86,301],[pin+118,196,252,53,292])
    cast('steel',[-419,117,206,76,283],[-127,98,319,107,291],
      [161,101,397,96,287+z],[343,117,391,102,291+z],
      [pin+74,206,391,78,294+z],[pin+171,264,306,41,275+z])
    cast('armor',[-168,168,287,42,284],[63,184,392,75,309+z],
      [286,163,419,91,301+z],[pin,236,408,82,283+z],[pin+164,269,317,29,269+z])
    // The inner shaft enters the gun receiver. The outer shoulder carries a
    // replaceable bearing cap with its own depressor and captive retaining ring.
    turn('steel',[pin,y,119],[pin,y,379+z],89,121,28)
    turn('recess',[pin,y,342+z],[pin,y,401+z],142,132,32)
    turn('steel',[pin,y,391+z],[pin,y,422+z],123,118,30)
    turn('armor',[pin,y,416+z],[pin,y,437+z],96,87,28)
    turn('recess',[pin,y,436+z],[pin,y,445+z],61,63,26)
    turn('steel',[pin,y,443+z],[pin,y,456+z],44,42,18)
    sheet('steel',36,[-137,212,389+z,381,337],[11,207,432+z,448,395],
      [158,209,428+z,476,414],[pin-51,211,391+z,454,417],[pin+163,211,336,342,301])
    sheet('armor',31,[-139,216,329,394,355],[0,215,372+z,456,409],
      [137,203,395+z,489,432],[224,194,384+z,468,416])
    sheet('armor',31,[232,196,382+z,463,415],[329,207,395+z,472,436],[pin+26,211,367,439,407])
    sheet('armor',23,[pin+36,214,352,435,405],[pin+83,217,356,405,378],[pin+168,221,326,353,314])
    cast('steel',[97,112,199,34,384],[219,129,249,52,349+z],[pin,157,192,47,337+z])
    turn('steel',[83,192,371+z],[218,328,389+z],34,31,18)
    turn('trim',[215,321,389+z],[pin-102,379,383+z],19,17,16)
    if(!far){
      turn('steel',[pin,y,454+z],[pin,y,466+z],26,27,8)
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        bolt(pin+108*Math.cos(a),y+108*Math.sin(a),422+z,8,true)
      }
      turn('steel',[-201,107,369],[-97,187,394],36,33,18)
      turn('trim',[-108,181,391],[110,271,396+z],19,19,14)
      turn('armor',[126,273,364+z],[126,273,416+z],44,39,16)
      turn('trim',[126,273,413+z],[126,273,434+z],21,20,8)
      pipe(9,[-219,112,347],[-153,94,392],[-35,121,408],[87,201,396+z],[141,233,374+z])
      turn('steel',[pin+93,303,326+z],[pin+156,279,307],21,16,10)
      pipe(9,[104,154,396+z],[208,169,405+z],[308,215,416+z],[pin-38,191,395+z])
      for(let j=0;j<4;j++)turn('steel',[276+23*j,468,226],[272+23*j,444,335],7,7,8)
      bolt(14,437,263,8)
      bolt(262,435,245,8)
    }
    if(rail) {
      // Breech-loader. A lateral clamp frame holds three long sabot
      // cartridges each side, partly covered by a single blow-off panel.
      cast('steel',[-786,131,284,54,276],[-649,84,335,125,339],
        [-334,99,401,147,354],[-121,167,344,117,312])
      for(let i=0;i<3;i++){
        const t=i*73,z=401+i*23
        turn('recess',[-713,161+t,z],[-205,196+t,z],46,47,18)
        turn('steel',[-743,158+t,z],[-629,165+t,z],39,41,16)
        turn('trim',[-755,158+t,z],[-741,158+t,z],26,26,14)
        if(!far)turn('brass',[-703,160+t,z],[-678,162+t,z],48,48,16)
      }
      sheet('armor',52,[-751,219,321,309,279],[-572,211,468,434,369],
        [-394,217,503,456,423],[-128,227,421,449,377])
      sheet('team',37,[-459,242,503,457,421],[-357,241,502,465,421])
      tools.grille(-.267,.446,.322,.148,.108,s)
      if(far)for(const x of [-311,-269,-227]){
        turn('steel',[x,454,275],[x,454,367],11,11,6)
      }
      if(!far){
        for(const x of [-544,-328]){
          turn('steel',[x,138,465],[x,361,508],21,19,12)
          turn('trim',[x,139,464],[x,117,469],23,23,10)
        }
        turn('steel',[-667,298,319],[-468,431,342],15,15,10)
      }
    }else if(arc){
      // The induction bank lives in two porcelain insulators between
      // spread cheek fins. Tall copper arcs bridge the separated buses.
      cast('steel',[-671,106,184,56,338],[-483,64,264,133,384],
        [-204,129,275,94,314],[-84,154,297,51,304])
      for(let j=0;j<2;j++) {
        const x=-507+j*214,z=371-j*58
        turn('steel',[x,173,z],[x,392,z],102,78,22)
        turn('armor',[x,251,z],[x,419,z],84,69,18)
        for(let t=0;t<4;t++){
          const y=262+32*t
          turn('recess',[x,y,z],[x,y+25,z],97,88,20)
          if(!far)turn('brass',[x,y+23,z],[x,y+29,z],86,85,20)
        }
        turn('steel',[x,398,z],[x,459,z],74,63,18)
        turn('steel',[x,457,z],[x,468,z],49,49,18)
      }
      turn('steel',[-507,448,371],[-293,448,313],32,32,14)
      turn('brass',[-470,448,361],[-371,448,334],36,36,14)
      cast('armor',[-612,96,208,17,455],[-366,86,213,33,489],
        [-161,119,361,29,461],[-73,231,418,16,388])
      if(!far)pipe(13,[-513,263,387],[-463,265,493],[-181,305,483],[-105,291,376])
    }else{
      // A bank of sloping cold plates dumps heat from each emitter into
      // the return manifold. A vaulted shoulder shields the upper feed.
      cast('steel',[-699,117,214,62,287],[-504,97,311,119,366],
        [-251,107,354,118,369],[-84,136,327,68,311])
      cast('recess',[-621,164,239,37,395],[-514,147,306,62,419],
        [-271,131,364,51,421],[-193,177,332,38,388])
      for(let j=0;j<9;j++){
        const x=-581+j*39,y=269+j*11,z=442+Math.min(j,8-j)*6
        turn('steel',[x,158,z],[x+53,y,z+4],16,16,8)
        if(!far)turn('trim',[x,160,z+11],[x+53,y,z+16],6,6,7)
      }
      turn('steel',[-637,276,292],[-109,387,277],73,56,26)
      turn('armor',[-461,317,288],[-183,374,279],73,63,24)
      for(const x of [-589,-223]){
        const y=285+(x+589)*.207
        turn('steel',[x,y,289],[x+35,y+7,288],81,79,22)
        if(!far)turn('trim',[x+6,y+2,288],[x+14,y+4,288],83,82,20)
      }
      sheet('steel',31,[-721,247,353,284,223],[-521,195,469,362,319],
        [-376,212,495,402,349],[-205,211,486,438,384],[-68,202,395,433,335])
      sheet('armor',28,[-696,249,387,294,252],[-514,251,452,372,327],[-357,244,469,417,361])
      turn('steel',[-645,333,371],[-411,397,422],12,11,10)
      sheet('team',32,[-353,243,471,418,369],[-264,241,474,439,378])
      sheet('armor',34,[-257,235,471,444,386],[-124,219,438,464,383],[-74,211,401,436,354])
      if(!far){
        pipe(12,[-648,177,414],[-606,128,441],[-487,129,476],[-244,127,461],[-162,154,389])
        turn('steel',[-663,262,371],[-411,351,433],12,13,10)
        turn('steel',[-644,189,289],[-725,193,266],61,54,18)
        turn('recess',[-712,193,269],[-738,193,262],43,41,16)
        for(let i=0;i<3;i++)pad('steel',-741,171+i*17,265,9,9,63)
      }
    }
    if(far){
      // Keep the upper rail and journal legible after the captive bolts
      // disappear. A single long highlight defines each shoulder.
      turn('trim',[-118,410,248],[118,487,245],11,10,7)
      turn('steel',[245,462,248],[424,357,248],16,13,8)
    }
    if(s===1) {
      // Panoramic search head with a protected objective. The raised
      // sight sits outside the path of the breech at maximum depression.
      cast('steel',[-188,327,434,54,311],[-58,363,521,107,329],[76,374,492,81,303])
      turn('steel',[-38,447,327],[-38,520,327],99,101,26)
      turn('recess',[-38,514,327],[-38,539,327],104,104,26)
      cast('armor',[-124,507,581,66,327],[-37,514,612,104,327],[81,531,591,72,327])
      turn('steel',[12,568,326],[99,568,326],53,58,20)
      turn('glass',[94,568,326],[108,568,326],47,48,20)
      if(!far){
        turn('light',[105,582,341],[111,582,341],14,12,12)
        pad('steel',-23,608,328,135,13,106)
        turn('steel',[-85,593,348],[-88,649,348],15,13,10)
        turn('trim',[-88,642,348],[-94,719,348],6,4,7)
      }
    }else if(!far){
      // A smaller fixed thermal sight on the other journal.
      cast('steel',[83,397,482,48,282],[188,427,531,58,282],[243,409,487,47,282])
      turn('steel',[192,481,281],[263,481,281],35,35,18)
      turn('glass',[257,481,281],[268,481,281],31,30,16)
    }
  }
  return finish()
}

// On the XL carriage the two side arms bear on its main race. A low
// elbow routes the load behind each fork, outside the sweep of the
// search head and clear of a launcher pitched down across the nose.
export function titanWing(far:boolean,arm:Outrigger,aspect:number,scale=trackedBeds.titan.beam){
  const {tools,finish}=makeShell(far)
  const {cast,sheet,turn,bolt,pipe}=crawler(tools,far,Math.sign(arm.seat[2]),1,1,true)
  const {ring,wing}=trackedBeds.titan
  const x=(arm.seat[0]-ring)*aspect*1000,z=Math.abs(arm.seat[2])*1000,y=wing*1000
  const r=arm.scale*220
  cast('steel',[-84,44,102,41,177],[19,19,147,68,204],[122,6,107,89,259],
    [188,6,73,81,332],[x-35,15,y-18,65,z-12],[x+35,23,y-22,27,z])
  cast('steel',[-73,41,99,21,251],[47,17,136,52,301],
    [131,9,86,49,383],[213,22,75,41,z+14],[x+1,28,y-26,28,z+30])
  sheet('armor',26,[-79,186,272,146,126],[26,218,342,161,129],
    [99,279,414,112,89],[169,328,432,81,69])
  sheet('armor',23,[177,333,437,81,66],[224,367,464,66,63],
    [x-12,z-37,z+51,y-27,y-28])
  sheet('team',24,[61,241,381,142,113],[91,271,408,121,96])
  turn('steel',[x,y-59,z],[x,y-31,z],r+4,r+6,26)
  turn('recess',[x,y-32,z],[x,y-18,z],r+11,r+7,24)
  turn('steel',[x,y-19,z],[x,y+1,z],r+8,r,28)
  turn('steel',[27,84,268],[27,84,339],44,40,23)
  turn('recess',[27,84,336],[27,84,353],34,32,23)
  turn('armor',[27,84,352],[27,84,362],25,21,19)
  if(!far){
    bolt(27,84,362,9,true)
    turn('steel',[38,67,355],[138,51,421],15,16,16)
    turn('trim',[128,53,415],[218,48,456],9,9,15)
    pipe(6,[-45,96,277],[62,78,365],[99,65,406],[183,48,448],[x-13,47,z+43])
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      bolt(x+(r+4)*Math.cos(a),y-17,z+(r+4)*Math.sin(a),4)
    }
  }
  const group=finish()
  group.scale.setScalar(1/scale)
  return group
}

// Open forks use short outboard pins. A cross shaft would pass through
// the lower tubes of the rotary or the top row of the launch cassette.
export function titanFork(far:boolean,rack:boolean,axis:number,lead:number){
  const {tools,finish}=makeShell(far)
  const x=lead*1000,y=axis*1000,z=rack?249:179
  const {turn}=crawler(tools,far,1,1,1,true)
  turn('steel',[0,-13,0],[0,27,0],228,231,30)
  turn('recess',[0,26,0],[0,48,0],214,202,30)
  turn('steel',[0,44,0],[0,79,0],198,166,27)
  for(const s of [-1,1]){
    const {cast,turn,pipe,bolt}=crawler(tools,far,s,1,1,true)
    cast('steel',[-231,29,104,37,z-56],[-58,3,145,73,z-19],
      [x-53,y-117,y+43,59,z],[x+62,y-21,y+22,29,z])
    cast('armor',[-173,83,131,27,z+17],[-72,56,183,47,z+16],
      [x-63,y-63,y+71,51,z+10],[x+84,y-19,y+9,35,z-9])
    turn('steel',[x,y,z-82],[x,y,z+79],55,79,21)
    turn('recess',[x,y,z+72],[x,y,z+92],66,63,19)
    turn('steel',[x,y,z+89],[x,y,z+107],46,37,21)
    if(!far){
      turn('steel',[-71,84,z+56],[51,y-69,z+73],26,25,13)
      turn('trim',[45,y-73,z+71],[x-41,y-41,z+68],13,13,11)
      pipe(10,[-171,84,z+34],[-69,51,z+63],[68,y-87,z+63],[x-30,y-59,z+52])
      bolt(x,y,z+106,17,true)
    }
  }
  return finish()
}
