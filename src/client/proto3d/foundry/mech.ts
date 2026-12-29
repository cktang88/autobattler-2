import { striderHull } from './strider.ts'
import { strikerHull } from './striker.ts'
import type {Frame,Surface,Point} from './hulls.ts'

import type {Tooling as Shop} from './platforms.ts'

// One unit on the drawings is 1/1000 of the local art envelope.
// Read stations from aft to fore. The cheek centre can travel independently
// of its half width, so a paired housing can split, bow out and close again.
export function mech(h:Shop,id:string,far:boolean) {
  if(id==='strider'){striderHull(h,far);return true}
  if(id==='striker'){strikerHull(h,far);return true}
  if (!['raider','mantis','hunter','warlord','arachnid','crab','titan','arachne'].includes(id)) return false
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
  if(id!=='mantis'&&id!=='crab'&&id!=='hunter'&&id!=='warlord'){
    h.disc('recess',0,.087,0,.143,.16,far?12:32)
    h.disc('steel',0,.225,0,.152,.03,far?12:32)
    h.disc('trim',0,.249,0,.147,.01,far?12:32)
  }
  switch(id){
    case 'raider':
      plate('steel',1,[-331,59,142,91],[-150,-7,194,157],[156,7,199,142],[427,44,75,28])
      plate('armor',1,[-218,90,207,95],[133,53,216,116],[298,66,174,84],[493,39,61,19])
      plate('glass',1,[211,171,210,57],[302,133,187,66],[448,69,99,23])
      for(const s of [-1,1]){
        plate('armor',s,[-409,87,121,94,216],[-242,49,169,133,209],[-89,21,193,121,184],[112,26,197,92,171],[353,52,112,25,64])
        plate('team',s,[-94,29,195,81,227],[-37,31,197,79,216])
        plate('trim',s,[211,143,211,5,58],[302,140,188,5,66],[448,70,101,4,24])
        plate('steel',s,[-354,121,284,62,163],[-235,124,284,78,163],[-156,138,193,72,159])
        h.grille(-.288,.284,.163,.098,.095,s)
        lens(211,97,173,17,s)
      }
      // The prow projects past the shared cannon carrier like a visor.
      plate('armor',1,[311,54,114,83],[428,27,107,76],[553,19,53,47],[579,21,34,23])
      plate('glass',1,[201,172,219,59],[312,139,193,72],[491,61,88,42],[528,51,58,32])
      for(const s of [-1,1]){
        plate('armor',s,[69,55,176,72,196],[193,38,158,67,142],[337,19,134,36,104],[509,28,69,12,47])
        plate('trim',s,[224,171,214,7,68],[305,155,198,8,78],[504,51,85,6,44])
        plate('armor',s,[-461,139,213,33,184],[-361,129,315,67,174],[-226,142,319,88,167],[-145,144,223,37,174])
        h.grille(-.294,.318,.168,.107,.103,s)
        h.disc('steel',-.16,.182,.15,.017,.191,12,s,true)
        lens(266,86,147,16,s)
        if(!far)for(let j=0;j<4;j++)h.block('recess',-.365,.201+j*.023,.237,.083,.009,.008,s)
      }
      break
    case 'mantis':
      // The splitting jaw sits above the rotary arm crosshead. Leave
      // negative space between the incisors and the two vertical blades.
      plate('steel',1,[-397,53,157,83],[-231,8,175,166],[26,-38,171,109],[223,41,168,66])
      h.disc('recess',0,-.116,0,.12,.154,far?12:24)
      plate('armor',1,[-215,118,211,77],[-88,125,227,96],[19,113,208,81],[132,135,195,58])
      h.grille(-.073,.226,0,.092,.082,1)
      plate('recess',1,[34,112,163,41],[146,179,281,79],[303,172,297,95],[393,103,182,59])
      plate('armor',1,[108,204,292,68],[179,224,381,125],[301,193,342,139],[402,133,238,88],[472,46,91,18])
      visor(407,119,112)
      for(const s of [-1,1]){
        stack(-294,166,437,s)
        plate('armor',s,[-361,32,107,33,146],[-249,6,182,95,159],[-87,-16,178,117,178],[104,6,178,66,129],[186,81,136,19,81])
        plate('team',s,[-174,16,187,61,215],[-114,22,181,64,217])
        plate('steel',s,[14,81,171,37,114],[101,142,227,47,147],[171,197,267,38,152],[253,182,277,33,119])
        plate('armor',s,[191,159,311,37,109],[299,123,294,57,142],[367,101,203,32,146])
        plate('trim',s,[233,139,208,17,154],[287,66,203,36,167],[352,-53,89,16,156],[377,-139,-51,6,149],[387,-161,-141,3,144])
        lens(358,187,108,19,s)
        if(!far){
          h.disc('trim',-.166,.17,.104,.013,.231,12,s,true)
          h.disc('steel',.093,.206,.171,.027,.145,12,s,true)
          for(let i=0;i<5;i++)h.block('recess',-.204+i*.025,.074,.268,.009,.048,.018,s)
        }
      }
      break
    case 'hunter':
      // A low rangefinder body between the open forks of the stabilizer.
      // The upper spine terminates at the bearing, the keel runs underneath.
      plate('steel',1,[-284,59,108,62],[-168,7,127,97],[35,-16,132,129],[239,24,99,91],[403,22,54,42])
      plate('armor',1,[-224,88,132,48],[-97,84,153,81],[91,79,161,89],[203,59,137,73],[332,53,83,51])
      h.disc('steel',0,.126,0,.083,.031,far?12:32)
      h.disc('recess',0,.157,0,.079,.008,far?12:32)
      h.disc('trim',0,.165,0,.075,.006,far?12:32)
      h.grille(-.17,.14,0,.117,.096,1)
      // Piercing prow and binocular array under the brow.
      plate('steel',1,[221,24,111,74],[315,14,84,81],[376,7,53,61],[624,-57,-41,9],[697,-79,-76,2])
      plate('armor',1,[322,44,88,76],[412,23,66,56],[675,-68,-59,5],[703,-79,-76,1])
      plate('trim',1,[386,64,75,4],[675,-63,-58,2],[703,-79,-75,1])
      for(const s of [-1,1]){
        plate('armor',s,[-297,109,146,21,126],[-161,53,163,39,149],[8,9,168,63,118],[147,26,144,49,109],[277,33,113,27,89],[343,51,88,9,81])
        plate('steel',s,[-296,62,86,19,139],[-154,19,76,36,146],[31,-12,53,41,126],[238,6,55,22,94],[357,13,37,9,65])
        plate('team',s,[59,6,48,12,168],[89,13,148,15,163],[113,119,156,13,152])
        plate('team',s,[85,132,157,52,104],[111,131,152,48,104])
        plate('recess',s,[193,43,126,21,93],[278,27,98,32,85],[336,32,84,22,74])
        plate('armor',s,[138,104,144,32,114],[279,92,116,39,84],[367,65,79,15,66])
        for(const z of [68,106])lens(284,67,z,17,s)
        // The two leaves enclose a pitch actuator at their root but never
        // close at their tips. The opening remains legible from the side.
        plate('steel',s,[-442,68,143,29,237],[-324,42,152,34,182],[-227,61,83,19,129])
        plate('armor',s,[-659,223,226,2,356],[-524,158,196,26,289],[-398,103,176,46,237],[-301,81,146,37,179])
        plate('armor',s,[-641,83,86,2,343],[-452,44,87,23,264],[-349,39,107,39,201],[-278,51,72,19,169])
        plate('steel',s,[-35,21,135,19,142],[95,8,128,13,143],[202,21,81,9,116])
        if(!far){
          h.disc('steel',-.353,.107,.172,.015,.219,12,s,true)
          h.disc('trim',-.284,.094,.119,.009,.151,12,s,true)
          h.disc('steel',-.324,.084,.141,.014,.087,12,s,true)
          plate('trim',s,[-428,110,119,6,233],[-299,131,141,7,153],[-237,111,119,6,117])
          plate('steel',s,[-375,104,138,12,211],[-268,91,116,11,124])
          for(const x of [-.207,-.118])h.block('steel',x,.14,.067,.014,.012,.024,s,.22)
          for(const x of [.031,.145,.202])h.disc('trim',x,.13-(x-.145)*.16,.142,.005,.009,8,s)
        }
      }
      break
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
        // Heat exchangers. Stand off each blade from the jacket so the
        // open air passages read from both the rear and the plan view.
        plate('steel',s,[-423,148,212,46,208],[-362,117,246,94,207],[-204,101,228,86,207],[-161,116,181,61,208])
        plate('recess',s,[-409,219,345,56,208],[-366,193,373,63,208],[-235,185,377,64,208],[-215,229,351,54,208])
        for(const d of [-1,1]){
          const z=208+68*d
          plate('steel',s,[-429,228,369,6,z],[-416,184,401,8,z],[-238,169,407,8,z],[-202,226,384,6,z])
          plate('armor',s,[-417,215,298,8,z+8*d],[-375,191,331,10,z+8*d],[-294,201,331,10,z+8*d],[-261,224,311,8,z+8*d])
          if(!far)for(const x of [-.388,-.304,-.228])h.disc('trim',x,.395,z*.001,.006,.015,6,s)
        }
        const count=far?6:15
        for(let i=0;i<count;i++){
          const x=-405+182*i/(count-1),t=407+7*i/(count-1)
          plate('steel',s,[x-4,326,t-4,59,208],[x+1,338,t,65,208],[x+4,337,t-3,58,208])
        }
        for(const d of [-1,1]){
          const z=208+58*d
          h.block('steel',-.308,.397,z*.001,.206,.008,.009,s,.1)
          h.block('steel',-.214,.239,z*.001,.017,.157,.013,s,.17)
        }
        for(const x of [-.411,-.212])h.block('steel',x,.356,.208,.012,.016,.137,s,.1)
        if(!far)for(let i=-3;i<=3;i++)h.block('steel',-.211,.226,.208+i*.014,.01,.133,.005,s)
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
    case 'crab':
      // The front crossmember ends in a low, overhung jaw bearing.
      // Sweep both cheek guards inward around it, leaving the gun slot open.
      plate('steel',1,[-479,59,147,129],[-387,5,217,276],[-129,-29,269,374],[187,-43,252,327],[366,-27,144,246],[545,38,145,112])
      plate('armor',1,[-436,136,212,156],[-297,83,322,248],[-49,67,332,311],[151,31,248,287],[275,39,197,181])
      h.disc('recess',.5,.109,0,.118,.024,far?12:28)
      h.disc('steel',.5,.13,0,.098,.016,far?12:28)
      // Dorsal sensor station, layered brow and continuous orange sight.
      plate('recess',1,[-122,235,311,175],[69,152,301,195],[241,197,279,143],[357,174,226,123])
      plate('armor',1,[-122,296,353,126],[43,291,377,179],[259,253,314,162],[382,221,251,117])
      visor(352,178,211)
      h.disc('steel',-.113,.326,0,.097,.036,far?12:30)
      h.block('armor',-.108,.358,0,.114,.055,.147,1,.36)
      for(const s of [-1,1]){
        plate('steel',s,[-349,13,192,52,283],[-215,9,283,107,319],[131,-14,295,115,318],[294,4,228,88,297],[417,12,121,61,233],[489,55,87,16,158])
        plate('armor',s,[-261,38,251,62,343],[-128,32,311,107,337],[8,28,337,126,334],[95,31,325,121,332])
        plate('armor',s,[104,33,329,119,333],[194,28,317,126,322],[298,23,267,101,299],[391,14,206,77,258],[489,29,131,35,203],[535,49,81,12,153])
        plate('team',s,[113,96,331,111,343],[162,93,324,115,338])
        plate('trim',s,[306,64,239,8,397],[395,57,181,9,332],[497,59,108,6,228])
        h.grille(-.282,.325,.133,.102,.117,s)
        lens(359,128,166,22,s)
        lens(-44,384,41,16,s)
        if(!far){
          h.block('steel',-.18,.297,.324,.074,.034,.104,s,.34)
          h.block('armor',-.18,.331,.324,.057,.013,.096,s,.18)
          for(let i=0;i<3;i++){
            h.disc('trim',-.093+i*.06,.318,.344,.011,.012,8,s)
            h.block('recess',-.345+i*.049,.16,.364,.019,.066,.013,s)
          }
          h.disc('steel',-.294,.269,.227,.007,.137,8,s)
        }
      }
      break
    case 'titan':
      plate('steel',1,[-375,34,191,151],[-241,-81,229,281],[194,-51,178,264],[397,31,151,93])
      plate('armor',1,[-107,63,231,122],[257,13,215,127],[381,31,194,73],[423,69,155,57])
      visor(431,79,127)
      for(const s of [-1,1]){
        stack(-408,168,433,s)
        plate('steel',s,[-378,4,209,96,278],[-239,-17,254,135,318],[188,-49,218,153,316],[289,-25,177,121,308])
        plate('armor',s,[-308,83,223,99,356],[-185,37,267,154,416],[98,49,261,164,408],[213,23,225,129,400],[308,4,191,93,368])
        plate('team',s,[153,52,251,63,493],[211,41,228,59,486])
        plate('armor',s,[-254,140,257,121,325],[38,138,243,136,338],[189,91,224,123,326],[324,46,176,79,341])
        plate('steel',s,[96,-3,189,46,147],[311,17,182,53,159],[398,7,113,36,159])
        plate('trim',s,[311,61,141,27,161],[399,15,115,31,165],[503,-62,-47,5,151])
        h.grille(.133,.236,.362,.096,.092,s)
        lens(339,108,339,21,s)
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
