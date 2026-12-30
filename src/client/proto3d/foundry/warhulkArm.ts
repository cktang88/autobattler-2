import * as T from 'three'
import type {Outrigger} from '../../../shared/outriggers.ts'
import type {Turret} from '../weapons3d.ts'
import {makeShell} from './hulls.ts'
import {millShell} from './bipedShell.ts'
import {slide} from './actuator.ts'

// The rotary follows the low lane between the front armor packs. Leave
// the high radiator deck to the hull drive. A flak gun keeps its full
// horizon and a separate rooftop mount rotates above the working breech.
export function warhulkGun(t:Turret,main:boolean,id:string,primary:string,H:number,bridge:boolean,bearing:T.Group,far:boolean) {
  const rotary=primary==='avenger'
  if(!main){
    // The lower weapon can be engaging a bomber independently of
    // this one. Follow its jacket only while looking over its muzzle.
    // Turn past the cheeks, or lower that gun, to open the full arc.
    const travel=rotary?.146:.18
    t.depression=(c,host=0)=>{
      const down=rotary?.054+(.131-host)*.84:.045+(.193-host)*.82
      return travel-Math.max(0,travel-down)*T.MathUtils.smoothstep(c,.926,.969)
    }
    return
  }
  if(rotary){
    const arc=104*Math.PI/180
    t.yaw.position.y=.234*H
    t.sweep=[-arc,arc]
    // The long jacket travels between the two knuckles, crosses the
    // outboard service arm, then gains clearance over the bogies.
    t.depression=c=>.136+.125*T.MathUtils.smoothstep(c,.868,.992)
      +.067*(1-T.MathUtils.smoothstep(c,.136,.528))
    // When the director bridge carries its own flak cannon, leave
    // that gun a clear line to a close flyer above the rotary jacket.
    t.elevation=()=>bridge?.131:.196
  }else {
    if(id==='skyfortress'){
      // The returning side of the magazine sweeps down behind the pin.
      // Bolt its broad race to the truck roof with the breech well open.
      const depth=bridge?78:158
      t.yaw.position.y+=depth*.001*(t.r/.3)
      bearing.add(airRace(depth,far))
    }
    t.elevation=()=>id==='skyfortress'?(bridge?.193:.357):.39
    t.depression=()=>.036
  }
}

function airRace(depth:number,far:boolean) {
  const {tools,finish}=makeShell(far),{sides}=millShell(tools,far)
  const {rod}=sides(),n=far?14:36
  rod('steel',[0,-depth-15,0],[0,-depth*.64,0],402,388,n)
  rod('recess',[0,-depth*.66,0],[0,-depth*.48,0],394,390,n)
  rod('armor',[0,-depth*.49,0],[0,10,0],363,306,n)
  // Leave the rear open under the ammunition return. The separate
  // forward shoulders take thrust into the rotating lower race.
  for(const s of [-1,1]){
    const {stock,rod}=sides(s)
    stock('steel',[[-184,-depth*.48,-1,73,302],[18,-depth*.45,61,97,289],
      [214,-depth*.41,88,91,242],[356,-depth*.34,39,54,132]])
    stock('armor',[[-89,0,66,67,361],[58,-depth*.37,106,78,328],
      [241,-depth*.35,122,83,243],[379,-depth*.19,58,52,124]])
    stock('team',[[159,13,119,73,276],[192,12,123,76,262]])
    if(far)continue
    rod('steel',[49,28,356],[49,28,411],57,53,18)
    rod('recess',[49,28,409],[49,28,422],42,42,18)
    rod('trim',[49,28,421],[49,28,429],23,22,10)
    for(const a of [.35,.61,.87,1.13,1.39,1.65,1.91,2.17]){
      const x=384*Math.cos(a),z=384*Math.sin(a)
      rod('steel',[x,-depth*.78,z],[x,-depth*.49,z],14,13,8)
    }
  }
  return finish()
}

// The outer drive can train past the idler, but not through the inward
// swing of the projecting burner. Keep each weapon on its own fixed pin.
export function warhulkPod(t:Turret,pt:Outrigger,id:string,split:boolean) {
  if(!pt.down){
    t.depression=()=>.042
    return
  }
  const rad=Math.PI/180
  if(id==='inferno'){
    // The side cannon occupies the port shoulder. Its barrel can
    // cross the burn lane even at a shallow pitch near the traverse stop.
    const arc=(split?56:72)*rad
    t.sweep=[-arc,arc]
    t.elevation=()=>.417
    t.depression=()=>.334
  }else{
    t.sweep=[-127*rad,(split?31:69)*rad]
    t.elevation=id==='tesla'?c=>.731-.331*T.MathUtils.smoothstep(-c,.27,.71):()=>.314
    t.depression=()=>.515
  }
}

// All machining below is in thousandths of track-gauge width. Undo
// the hull's nonuniform scaling before merging the frame and strokes.
const length=4.56/3.26,rise=.89
export function warhulkArm(pt:Outrigger,far:boolean){
  const [x,y,z]=pt.seat
  const a=x*length*1000,h=y*rise*1000
  const g=!pt.down?gunDeck(a,h,far):z===0?pressureFork(a,h,far):sponson(a,h,Math.abs(z)*1000,far)
  g.scale.set(1/length,1/rise,1)
  return g
}

// The anti-aircraft gun seats in a low race above the tank covers.
// Nothing inside the race moves when it fires over the pressure yoke.
function gunDeck(x:number,h:number,far:boolean){
  const {tools,finish}=makeShell(far),{sides}=millShell(tools,far)
  const {stock,rod}=sides(),n=far?12:28
  stock('steel',[[x-171,230,288,71],[x-95,263,h-13,132],[x+55,274,h-17,141],[x+134,258,302,86]])
  rod('steel',[x,h-52,0],[x,h-18,0],143,112,n)
  rod('armor',[x,h-28,0],[x,h-8,0],115,88,n)
  rod('recess',[x,h-9,0],[x,h-3,0],72,64,n)
  rod('steel',[x,h-4,0],[x,h+2,0],54,52,n)
  if(!far)for(const s of [-1,1]){
    const side=sides(s)
    side.stock('armor',[[x-99,293,324,19,102],[x-52,307,349,24,117],
      [x+67,298,343,23,115],[x+103,287,321,22,88]])
    for(const d of [-1,1])side.rod('steel',[x+47*d,329,113],[x+47*d,349,113],8,7,8)
  }
  return finish()
}

// A single cheek of the leading truck is extended forward. The skid and
// fork leave the receptor completely clear beneath the turntable. The
// upper web stays below the rotary's swept envelope at full depression.
function sponson(x:number,h:number,z:number,far:boolean){
  const {tools,finish}=makeShell(far)
  const {stock,rod,panel,lathe,optic}=millShell(tools,far).sides(-1)
  const n=far?10:28
  stock('steel',[[391,104,164,48,409],[514,108,159,76,443],
    [662,91,142,79,505],[764,88,132,95,566],[x-75,84,137,98,z-47],[x-19,h+6,h+56,58,z],[x+21,h+8,h+53,38,z]])
  stock('armor',[[451,141,169,51,402],[532,126,177,88,456],
    [668,122,153,87,511],[727,118,151,68,538]])
  stock('armor',[[735,106,151,81,557],[810,99,140,92,576],[x-65,89,137,87,z-39],
    [x+25,h+12,h+53,61,z-5],[x+49,h+22,h+44,39,z-3]])
  stock('team',[[657,132,154,83,509],[691,127,153,77,519]])
  rod('steel',[x,h,z],[x,h+21,z],55,59,n)
  rod('recess',[x,h+14,z],[x,h+23,z],59,60,n)
  rod('armor',[x,h+21,z],[x,h+56,z],60,54,n)
  rod('steel',[555,119,522],[555,119,613],46,42,n)
  rod('recess',[555,119,612],[555,119,620],33,34,n)
  rod('steel',[555,119,619],[555,119,628],23,21,n)
  // Shrouded short-range optic, mounted above the yoke.
  stock('steel',[[769,112,139,19,z-49],[815,104,136,24,z-42],[845,101,128,17,z-43]])
  optic(843,114,z-43,13,'glass')
  if(!far){
    rod('steel',[x,h+52,z],[x,h+61,z],51,46,28)
    rod('recess',[x,h+61,z],[x,h+64,z],32,32,28)
    rod('armor',[x,h+63,z],[x,h+70,z],25,20,24)
    rod('trim',[555,119,627],[555,119,631],13,13,10)
    // Tie rod, gland and the terminal eye all stay on the fixed frame.
    rod('steel',[555,118,601],[717,101,651],16,16,16)
    rod('trim',[701,103,646],[812,93,659],10,10)
    rod('steel',[812,93,619],[812,93,667],21,21,16)
    rod('recess',[812,93,666],[812,93,673],15,15,16)
    rod('trim',[812,93,672],[812,93,677],10,9,8)
    panel('steel',611,26,[[644,116],[708,98],[756,108],[771,133],[671,140]])
    lathe('recess',111,649,[[811,19],[835,20],[843,19]],16)
    stock('steel',[[768,115,148,42,604],[x-78,103,141,46,z-27],[x-28,93,136,29,z-12]])
    stock('armor',[[782,122,151,33,590],[x-63,117,143,38,z-33],[x-21,101,135,17,z-18]])
    for(let k=0;k<2;k++){
      const q=14*k
      rod('steel',[809,102+q,661],[x-51,102+q,z+50],7,7)
      rod('trim',[x-53,102+q,z+50],[x-28,105+q,z+41],5,5)
    }
    for(const t of [579,617,655]){
      const z=463+(t-538)*.389
      rod('steel',[t,144,z-56],[t,165,z-56],8,8,10)
      rod('trim',[t,160,z-56],[t,167,z-56],5,5,6)
    }
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4,u=x+40*Math.cos(a),v=z+40*Math.sin(a)
      rod('steel',[u,h+58,v],[u,h+66,v],5,5,6)
    }
  }
  return finish()
}

// Opposing pressure pipes carry the burner from the two cased tanks to
// a common rotary union. A deep central slot clears a service hoist over
// the nose winch. The pilot and mixer slew together beneath this arch.
function pressureFork(x:number,h:number,far:boolean){
  const {tools,finish}=makeShell(far),{sides}=millShell(tools,far)
  const {stock,rod}=sides(),n=far?12:36
  // Concentric return, pressure and drain on the same fixed kingpin.
  rod('steel',[x,h,0],[x,h+29,0],112,118,n)
  rod('recess',[x,h+17,0],[x,h+32,0],121,120,n)
  rod('armor',[x,h+27,0],[x,h+83,0],125,114,n)
  rod('steel',[x,h+80,0],[x,h+96,0],93,88,n)
  rod('recess',[x,h+94,0],[x,h+101,0],71,70,n)
  rod('steel',[x,h+101,0],[x,h+115,0],58,48,n)
  stock('steel',[[x-142,h+12,h+79,79],[x-71,h+6,h+86,119],
    [x+19,h+6,h+78,114],[x+86,h+13,h+55,59]])
  const vents=makeShell(far)
  for(const s of [-1,1]){
    const {stock,rod,lathe,optic,panel}=sides(s)
    // Flank trusses meet the outer skirt of the union above the race.
    stock('steel',[[161,164,239,51,168],[298,144,248,75,177],
      [462,110,243,74,189],[604,169,246,71,149],
      [x-153,h+8,h+62,62,109],[x-54,h+4,h+78,79,87],[x+42,h+28,h+66,42,71]])
    stock('armor',[[211,208,254,56,163],[298,173,274,84,183],
      [416,124,259,79,199],[512,158,244,69,182],[556,186,239,47,160]])
    stock('armor',[[568,189,242,56,159],[672,194,269,75,139],
      [x-154,h+34,h+92,65,117],[x-57,h+42,h+87,65,97],[x+12,h+41,h+73,52,102]])
    stock('team',[[692,222,274,72,132],[729,224,280,66,121]])
    // Concentric forged clevis on the upper face of the front knuckle.
    rod('steel',[449,168,191],[449,168,289],55,53,n)
    rod('recess',[449,168,287],[449,168,296],42,41,n)
    rod('armor',[449,168,294],[449,168,305],30,26,n)
    rod('steel',[485,169,254],[652,205,217],19,19,far?8:16)
    rod('trim',[643,203,219],[x-118,h+32,168],12,12,far?8:16)
    // Braided hose and rigid return sit at different depths. The steel
    // shields break at the two pipe couplings, never across a moving pin.
    lathe('steel',243,168,[[165,39],[279,44],[306,37]],far?9:22)
    const pipe=(z:number,r:number)=>{
      const points:[[number,number,number],...[number,number,number][]]=[
        [229,253,183+z],[350,264,177+z],[486,259,156+z],
        [619,258,120+z],[x-168,h+88,80+z],[x-78,h+91,56+z],[x-21,h+85,38+z]]
      for(let k=1;k<points.length;k++){
        rod(z<0?'steel':'rubber',points[k-1],points[k],r,r,far?7:14)
        if(far||k===points.length-1)continue
        const [u,v,w]=points[k]
        rod('steel',[u-14,v,w+3],[u+12,v,w-3],r+5,r+5,16)
        rod(k%2?'brass':'trim',[u-3,v,w],[u+3,v,w-1],r+6,r+6,14)
      }
    }
    pipe(18,19)
    if(far)continue
    pipe(-20,14)
    panel('steel',210,13,[[601,207],[644,193],[717,226],[674,235],[612,224]])
    rod('steel',[x-123,h+28,131],[x-123,h+28,177],24,21,16)
    rod('trim',[x-123,h+28,175],[x-123,h+28,181],13,13,8)
    rod('trim',[449,168,305],[449,168,311],13,12,10)
    for(const y of [-1,1])for(const z of [-1,1]){
      rod('steel',[449+y*25,168+z*25,288],[449+y*25,168+z*25,300],5,5,6)
    }
    // Independent strain-relief loops are folded out of the upper guard.
    for(const [u,v,w] of [[390,270,164],[568,265,132],[786,282,67]]){
      rod('steel',[u,v-52,w-52],[u,v+19,w-52],7)
      rod('steel',[u,v+19,w-52],[u,v+31,w-38],7)
      rod('steel',[u,v+31,w-38],[u,v+31,w+38],7)
      rod('steel',[u,v+31,w+38],[u,v+18,w+51],7)
      rod('steel',[u,v+18,w+51],[u,v-49,w+51],7)
    }
    // A relief poppet next to each tank rises as the hoses pressurize.
    const poppet=millShell(vents.tools,false).sides(s)
    rod('steel',[313,219,227],[313,277,227],33,32,24)
    rod('recess',[313,274,227],[313,283,227],30,32,24)
    poppet.rod('brass',[313,246,227],[313,287,227],19,19,18)
    poppet.rod('steel',[313,283,227],[313,302,227],32,27,22)
    poppet.rod('trim',[313,299,227],[313,306,227],17,16,8)
    // Sight head adjacent to the bearing, isolated from the hot barrel.
    stock('steel',[[x-16,h+36, h+79,21,121],[x+38,h+29,h+72,31,127],[x+69,h+32,h+64,20,119]])
    optic(x+66,h+51,119,16,'glass')
  }
  if(!far){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,u=x+79*Math.sin(a),z=79*Math.cos(a)
      rod('steel',[u,h+90,z],[u,h+100,z],6,6,6)
    }
    for(let i=-4;i<=4;i++){
      const a=.308*i,u=x+117*Math.cos(a),z=117*Math.sin(a)
      rod('steel',[u,h+14,z],[u-5,h+45,z],7,9,12)
    }
    rod('steel',[x,h+113,0],[x,h+127,0],32,30,24)
    rod('trim',[x,h+124,0],[x,h+131,0],16,16,8)
  }
  const g=finish()
  if(!far)g.add(slide(vents.finish(),'load',0,.028,0))
  return g
}

// Above the fuel banks the flak cradle turns a triad straight up. Leave
// the full central bay open for its ammunition cassette to swing down.
export function warhulkDirector(axis:number,far:boolean){
  const {tools,finish}=makeShell(far),{sides}=millShell(tools,far)
  const center=sides(),n=far?12:28,y=axis*1000
  center.rod('steel',[0,-8,0],[0,37,0],326,315,n)
  center.rod('recess',[0,36,0],[0,63,0],304,304,n)
  center.rod('steel',[0,59,0],[0,88,0],287,263,n)
  for(const s of [-1,1]){
    const {rod,stock,panel}=sides(s)
    stock('steel',[[-272,42,147,44,213],[-151,41,388,72,272],
      [18,61,y+64,63,293],[156,197,y+73,62,286],[226,299,y-14,38,257]])
    stock('armor',[[-192,99,264,54,291],[-91,89,481,71,326],
      [92,193,y+51,88,338],[212,332,y-111,39,308]])
    rod('steel',[82,y,124],[82,y,412],123,124,n)
    rod('recess',[82,y,402],[82,y,431],107,107,n)
    rod('armor',[82,y,426],[82,y,462],85,76,n)
    if(far)continue
    rod('trim',[82,y,459],[82,y,472],46,42,16)
    rod('steel',[82,y,471],[82,y,482],26,26,8)
    panel('steel',391,16,[[-124,164],[8,218],[84,311],[-33,354],[-126,294]])
    rod('steel',[-173,152,351],[-77,341,383],29,31,12)
    rod('trim',[-79,333,382],[-6,y-36,388],18,18,12)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,x=82+94*Math.cos(a),h=y+94*Math.sin(a)
      rod('steel',[x,h,427],[x,h,442],9,9,6)
    }
  }
  return finish()
}
