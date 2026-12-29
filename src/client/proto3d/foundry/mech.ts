import { breacher } from './breacher.ts'
import { lightChest, lightWalker } from './lightWalker.ts'
import { strikerHull } from './striker.ts'
import type {Frame,Surface,Point} from './hulls.ts'

import type {Tooling as Shop} from './platforms.ts'

// One unit on the drawings is 1/1000 of the local art envelope.
// Read stations from aft to fore. The cheek centre can travel independently
// of its half width, so a paired housing can split, bow out and close again.
export function mech(h:Shop,id:string,far:boolean,{offsetBreacher=false,weapons,system}:{offsetBreacher?:boolean,weapons:number,system:string}) {
  if(id==='crab'){breacher(h,far,offsetBreacher);return true}
  if(lightWalker(id)){lightChest(h,id,far,weapons,system);return true}
  if(id==='striker'){strikerHull(h,far);return true}
  if (!['warlord','arachnid','titan','arachne'].includes(id)) return false
  function plate(tag:Surface,s:number,...sections:Frame[]){
    h.loft(tag,sections.map(([x,b,t,r,c=0])=>[x/1000,b/1000,t/1000,r/1000,c/1000]),s,.29)
  }
  function lens(x:number,y:number,z:number,r:number,s:number){
    for(const [tag,offset,k] of [['steel',-25,1],['recess',0,.85],['glass',3,.67],['heat',5,.41]] as const){
      if(far && (tag==='glass'||tag==='recess'))continue
      h.disc(tag,(x+offset)/1000,y/1000,z/1000,r*k/1000,offset<0?.026:.004,far?8:18,s,true)
    }
  }
  function stack(x:number,z:number,y:number,s:number){
    plate('steel',s,[x-47,126,y-18,39,z],[x-28,104,y,51,z],[x+32,122,y,49,z],[x+61,134,y-44,32,z])
    plate('recess',s,[x-42,203,y-26,47,z],[x+35,203,y-26,49,z])
    for(let j=214;j<y-33;j+=far?39:19)h.block('brass',x/1000,j/1000,z/1000,.078,.007,.103,s,.24)
    if(!far)h.grille(x/1000,y/1000,z/1000,.044,.056,s)
  }
  function visor(x:number,y:number,w:number){
    h.block('recess',(x-31)/1000,y/1000,0,.069,.052,w/1000,1,.32)
    h.block('heat',x/1000,(y+21)/1000,0,.012,.011,w*.00078,1,.32)
    if(!far)for(const s of [-1,1])lens(x+5,y+24,w*.34,10,s)
  }
  // Central traverse seat, deeper than the deck to expose its lower rim
  // through the slots between the fairings.
  if(id!=='warlord'){
    h.disc('recess',0,.087,0,.143,.16,far?12:32)
    h.disc('steel',0,.225,0,.152,.03,far?12:32)
    h.disc('trim',0,.249,0,.147,.01,far?12:32)
  }
  switch(id){
    case 'warlord': {
      // The neck shrinks behind the beak, leaving a narrow view of the
      // bearing and hydraulic feeders between the two weapon beds.
      for(const [y,r,t,tag] of [
        [37,99,24,'recess'],[61,115,17,'steel'],[78,106,9,'trim'],[87,117,25,'steel'],
      ] as const)h.disc(tag,0,y*.001,0,r*.001,t*.001,far?14:36)
      plate('steel',1,[-365,142,181,41],[-178,84,211,98],[111,92,227,112],[267,96,199,78],[376,108,142,29])
      // Lower mandible and recessed range finder.
      plate('armor',1,[36,78,126,58],[154,58,117,74],[286,26,95,55],[397,14,82,14])
      plate('recess',1,[254,73,187,69],[329,49,159,51],[409,61,133,13])
      plate('steel',1,[316,47,87,46],[398,26,62,19],[412,42,58,11])
      lens(413,101,0,9,1)
      plate('armor',1,[86,185,231,67],[158,168,254,83],[238,152,238,76],[323,139,197,51],[422,118,152,14])
      plate('steel',1,[101,226,256,58],[145,247,264,63],[239,224,242,49])
      h.block('recess',.183,.224,0,.025,.026,.089,1,.21)
      h.block('glass',.194,.235,0,.008,.009,.066,1,.17)
      for(const s of [-1,1]){
        plate('steel',s,[-213,126,194,41,117],[-38,96,221,54,122],[129,91,212,53,111],[266,86,176,24,86])
        plate('armor',s,[-76,143,231,34,109],[63,102,231,49,105],[171,112,221,31,101],[226,139,203,24,88])
        plate('armor',s,[167,78,152,38,89],[221,85,169,32,92],[309,73,156,23,64],[382,69,124,11,32])
        plate('armor',s,[86,171,223,28,93],[157,166,251,22,91],[254,149,226,21,75],[301,138,188,12,63])
        plate('steel',s,[144,71,98,21,91],[254,41,109,14,77],[372,33,89,9,41])
        // Outboard gun pedestals straddle the turntable.
        plate('steel',s,[-221,148,211,41,214],[-144,94,235,86,201],[74,105,227,81,214],[173,118,195,42,199])
        h.disc('recess',0,.218,.212,.084,.017,far?12:24,s)
        h.disc('steel',0,.235,.212,.076,.009,far?12:24,s)
        if(!far){
          for(const x of [.28,.337,.385]){
            const z=.138-.302*x,y=.336-.447*x
            h.disc('steel',x,y-.008,z,.008,.012,8,s)
            h.disc('trim',x,y+.004,z,.004,.003,6,s)
          }
          h.grille(-.136,.211,.038,.079,.046,s)
          h.block('steel',.115,.235,.064,.041,.022,.021,s,.2)
          lens(139,244,65,8,s)
          for(const x of [.135,.206,.24])h.disc('steel',x,.124,.171-.265*x,.008,.006,6,s,true)
        }
        // Tapered heat cores converge beside the spine. Keep the back
        // corners clear so the knee guards show outside the coolers.
        plate('steel',s,[-389,159,233,29,112],[-321,129,265,53,143],[-213,101,248,81,201],[-161,116,181,61,208])
        plate('recess',s,[-378,208,287,28,119],[-313,202,332,48,148],[-213,189,369,59,201],[-191,208,326,41,209])
        for(const d of [-1,1]){
          plate('armor',s,[-391,221,288,6,111+32*d],[-318,181,348,9,146+52*d],[-213,173,389,11,201+64*d],[-184,211,334,6,209+48*d])
          plate('steel',s,[-381,271,292,7,119+26*d],[-316,327,348,8,148+46*d],[-211,369,389,8,201+58*d])
        }
        const count=far?6:13
        for(let i=0;i<count;i++){
          const t=i/(count-1),x=-369+154*t,y=301+78*t,z=122+78*t,r=29+28*t
          plate('steel',s,[x-5,y-31,y-7,r,z],[x+1,y-24,y,r+2,z],[x+4,y-23,y-3,r,z])
        }
        h.block('steel',-.202,.245,.205,.021,.108,.109,s,.19)
        if(!far)for(let i=-3;i<=3;i++)h.block('trim',-.191,.257,.205+i*.014,.005,.083,.004,s)
      }
      break
    }
    default:return crawler(h,id,far,plate,visor,lens,stack)
  }
  return true
}

function crawler(h:Shop,id:string,far:boolean,plate:(tag:Surface,s:number,...sections:Frame[])=>void,
  visor:(x:number,y:number,w:number)=>void,lens:(x:number,y:number,z:number,r:number,s:number)=>void,
  stack:(x:number,z:number,y:number,s:number)=>void){
  switch(id){
    case 'arachnid':
      plate('steel',1,[-311,38,161,128],[-67,9,177,143],[264,23,186,117],[388,89,157,49])
      plate('armor',1,[-211,103,189,123],[-38,105,228,163],[192,45,224,148],[369,88,173,88])
      for(const s of [-1,1]){
        plate('armor',s,[-187,47,154,45,161],[-98,21,196,83,177],[217,21,191,72,172],[349,37,161,52,141])
        plate('team',s,[-74,36,201,61,205],[-12,35,201,56,208])
        lens(353,108,147,21,s)
        plate('trim',s,[289,102,161,31,138],[369,85,175,36,122],[491,33,48,4,56])
        // Lanceolate collector with opposed banks of inclined copper fins.
        plate('steel',s,[-649,225,262,24,233],[-491,152,279,64,241],[-349,68,289,99,256],[-192,37,245,89,235],[-81,81,179,41,183])
        plate('brass',s,[-622,222,261,18,234],[-468,183,294,58,248],[-354,97,303,82,256],[-191,133,257,67,235],[-138,129,213,36,217])
        for(const k of [-1,1])plate('armor',s,[-625,221,279,12,235+19*k],[-455,183,306,14,250+65*k],[-351,124,315,13,256+85*k],[-191,139,272,18,235+68*k],[-106,141,202,14,201+31*k])
        if(!far)for(let j=-10;j<=10;j++){
          const x=-354+j*17, top=j<0?304-j*j*.34:304-j*4.77
          h.block('recess',x/1000,(top-15)/1000,(256-j*j*.21)/1000,.004,.019,(165-j*j*.77)/1000,s)
        }
      }
      break
    case 'titan':
      // Tie the forward gun race into the actuator channels behind the visor.
      plate('steel',1,[-53,166,218,98],[121,154,276,143],[243,156,285,133],[347,153,217,57])
      h.disc('armor',.221,.234,0,.141,.052,far?12:32)
      h.disc('steel',.221,.286,0,.123,.022,far?12:32)
      plate('steel',1,[-377,59,169,91],[-199,-66,219,158],[94,-53,209,152],[326,14,141,79])
      plate('armor',1,[-108,156,222,101],[163,37,231,142],[274,17,198,113],[407,74,159,48])
      plate('recess',1,[218,33,152,104],[384,22,109,74],[447,5,79,33])
      visor(432,49,105)
      // Split the forward deck into a raised pilot cell and two armoured
      // actuator channels. Set back the optics under a projecting brow.
      plate('steel',1,[138,159,226,81],[254,137,212,94],[366,111,169,68],[407,104,143,41])
      plate('glass',1,[312,151,188,71],[368,139,163,57])
      plate('armor',1,[143,212,237,74],[234,181,239,86],[321,182,218,71],[384,159,175,63])
      for(const s of [-1,1]){
        stack(-361,156,374,s)
        plate('steel',s,[-367,104,208,51,131],[-226,51,233,83,156],[69,24,209,119,177],[242,67,175,56,179])
        plate('armor',s,[-247,141,246,56,185],[-124,81,252,103,201],[93,73,239,106,205],[211,69,191,53,214],[298,32,108,27,189])
        plate('armor',s,[79,31,177,62,139],[241,-14,184,58,141],[354,-29,143,39,107],[484,-63,11,18,67])
        plate('steel',s,[214,133,176,37,137],[355,104,154,25,106],[453,29,73,7,56])
        lens(397,54,79,18,s)
        plate('steel',s,[164,121,211,41,139],[251,117,223,44,143],[355,87,181,38,126],[437,32,92,19,101])
        plate('armor',s,[153,174,219,42,139],[236,182,238,45,142],[292,152,211,39,141])
        plate('armor',s,[298,149,209,39,141],[353,127,185,39,132],[409,87,138,28,124])
        if(!far){
          h.block('light',.369,.15,.03,.005,.006,.037,s)
          h.block('steel',.367,.136,.052,.013,.036,.008,s)
          h.grille(.233,.238,.141,.059,.052,s)
          // Ram rods re-enter the plated shroud behind the jaw. Small
          // collars separate the exposed metal from the hydraulic barrel.
          h.disc('recess',.252,.096,.164,.029,.104,12,s,true)
          h.disc('trim',.353,.096,.164,.013,.045,10,s,true)
          for(const x of [.286,.341,.388])h.disc('steel',x,.096,.164,.03,.013,10,s,true)
          plate('armor',s,[373,64,127,27,155],[403,36,111,33,148],[462,-13,33,12,107])
          // Boxed aft stack, with the ducting visible between the leaves.
          plate('armor',s,[-425,145,319,15,198],[-401,127,373,23,211],[-342,139,356,24,213],[-277,147,215,23,222])
          for(const x of [-.401,-.359]){
            h.block('steel',x,.22,.232,.012,.124,.009,s)
            h.block('trim',x,.238,.239,.008,.073,.004,s)
          }
        }
        h.grille(-.148,.253,.201,.108,.089,s)
      }
      break
    case 'arachne':
      plate('steel',1,[-562,33,244,84],[-214,9,238,181],[172,3,232,141],[409,37,167,112])
      plate('armor',1,[-209,134,249,134],[217,91,219,138],[445,79,154,95])
      visor(437,64,119)
      for(const s of [-1,1]){
        plate('armor',s,[-323,68,181,47,169],[-211,68,225,61,188],[148,54,227,89,182],[318,71,152,47,184])
        plate('team',s,[-147,65,231,54,204],[-76,67,233,53,209])
        plate('steel',s,[67,115,216,22,177],[259,85,253,48,178],[356,121,249,39,187])
        plate('trim',s,[314,174,243,29,178],[401,182,242,21,181],[594,246,266,8,139],[651,278,282,2,114])
        // Joined horseshoe exhaust. Armor follows the outer edge of each
        // louver section, leaving its copper heat exchanger exposed in plan.
        function segment(tag:Surface,begin:number,end:number,inner:number,outer:number,base:number,lip:number){
          function section(at:number):Point[]{
            const a=.072+at*.242, c=Math.cos(a),d=Math.sin(a)
            const top=lip+.11*c
            const cut=Math.min(.01,(outer-inner)*.28)
            return [[inner,base],[inner,top-cut],[inner+cut,top],
              [outer-cut,top],[outer,top-cut],[outer,base]].map(([r,y])=>[-.198-c*r,y,d*r])
          }
          h.shell(tag,[section(begin),section(end)],s)
        }
        for(let j=0;j<6;j++){
          segment('recess',j,j+1,.246,.398,.096,.231)
          segment('armor',j+.01,j+.99,.342,.398,.108,.282)
          segment('steel',j,j+1,.244,.262,.156,.246)
          segment('brass',j,j+1,.262,.342,.146,.235)
          segment('steel',j,j+.09,.259,.344,.142,.267)
          if(!far)for(let k=1;k<=5;k++)
            segment('recess',j+k*.17,j+k*.17+.068,.262,.342,.195,.25)
        }
      }
      break
  }
  return true
}
