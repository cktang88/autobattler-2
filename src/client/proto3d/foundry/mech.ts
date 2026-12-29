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
      // A dart fuselage with an undercut chin and independent V-tail foils.
      plate('steel',1,[-358,119,184,62],[-168,54,229,99],[25,-6,212,148],[232,4,161,103],[456,-87,-21,45])
      plate('armor',1,[-267,137,211,77],[-46,17,243,137],[164,11,223,155],[332,21,166,103],[544,-91,-41,23])
      plate('glass',1,[179,136,227,79],[327,99,182,73],[489,-46,19,39])
      for(const s of [-1,1]){
        plate('armor',s,[-361,151,256,37,136],[-164,61,291,71,147],[18,36,241,78,172],[192,21,227,61,143],[311,36,182,34,104],[521,-64,-11,9,31])
        plate('recess',s,[34,-11,82,34,173],[219,-28,83,40,119],[442,-96,-3,14,57])
        plate('steel',s,[137,-56,6,22,132],[297,-86,-32,29,96],[494,-144,-126,9,44])
        plate('team',s,[49,41,242,72,169],[92,39,239,68,162])
        plate('steel',s,[-506,216,292,17,251],[-338,112,204,42,184],[-154,129,201,34,162])
        plate('armor',s,[-548,373,593,13,268],[-462,223,583,24,229],[-342,154,391,38,189],[-221,153,263,48,169])
        plate('steel',s,[-528,458,502,16,259],[-453,397,444,26,231],[-353,224,282,42,198])
        h.disc('steel',-.368,.166,.143,.045,.178,far?8:18,s,true)
        h.disc('recess',-.379,.166,.143,.036,.013,far?8:18,s,true)
        lens(292,67,103,15,s)
        if(!far){
          // Expose the thrust-vector linkage through the V-tail vanes.
          for(let i=0;i<5;i++){
            const x=-506+i*21,y=472-i*28,z=249-i*8
            plate('recess',s,[x,y-39,y+24,22,z],[x+13,y-6,y+74,21,z-6])
          }
          plate('steel',s,[-174,59,105,21,151],[-87,-9,137,44,183],[37,-48,81,36,185],[139,-39,-7,19,172])
          h.grille(-.062,.272,.139,.063,.045,s)
          plate('trim',s,[312,162,181,5,81],[438,42,66,4,51],[514,-33,-16,3,29])
          for(let j=0;j<5;j++)h.block('steel',-.193+.024*j,.224,.211,.011,.043,.023,s,.18)
        }
      }
      break
    case 'mantis':
      // Narrow suspended spine. The raised forward optic nests above
      // the transverse drive with a clear sightline between both saws.
      plate('steel',1,[-429,106,163,57],[-216,4,223,104],[0,-43,163,97],[213,118,227,49])
      h.disc('recess',0,-.116,0,.12,.154,far?12:24)
      plate('armor',1,[-369,146,216,77],[-181,177,259,108],[1,112,182,68],[158,136,191,34])
      h.grille(-.163,.257,0,.085,.079,1)
      plate('recess',1,[27,119,167,41],[164,201,309,69],[332,153,287,72],[458,97,173,32])
      plate('armor',1,[62,219,262,35],[164,239,375,79],[259,223,367,104],[414,162,272,72],[552,44,96,12])
      visor(446,111,68)
      for(const s of [-1,1]){
        plate('steel',s,[-422,41,124,28,172],[-226,-31,168,78,151],[-53,-67,159,68,125],[74,47,131,34,112])
        plate('armor',s,[-487,16,47,13,267],[-345,27,176,52,222],[-178,51,243,87,179],[-74,79,219,65,147],[7,101,153,24,128])
        plate('team',s,[-235,78,222,76,198],[-189,86,243,81,184])
        plate('steel',s,[11,61,133,24,86],[88,107,167,28,101],[183,184,253,26,86],[296,161,261,24,63])
        plate('armor',s,[147,218,312,16,78],[254,193,319,32,103],[363,153,262,26,88],[534,51,111,8,24])
        plate('team',s,[213,274,291,6,127],[337,206,225,5,122],[486,111,119,4,51])
        plate('trim',s,[276,161,211,17,91],[381,67,176,21,87],[452,-51,69,8,69],[473,-109,-81,3,62])
        lens(392,165,65,15,s)
        if(!far){
          h.disc('trim',-.32,.089,.161,.013,.231,12,s,true)
          h.disc('steel',.091,.156,.107,.019,.117,12,s,true)
          for(let i=0;i<5;i++)h.block('recess',-.359+i*.022,.061,.256,.009,.067,.018,s)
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
      // Narrow octagonal citadel, stepped parapet and dropped gun bridge.
      plate('steel',1,[-494,64,134,131],[-366,6,206,248],[-119,-38,236,319],[123,-26,217,286],[289,17,178,181],[547,51,105,59])
      plate('armor',1,[-443,133,239,98],[-294,131,333,213],[65,174,324,239],[241,158,263,115])
      plate('recess',1,[-296,229,344,142],[-163,319,391,184],[69,281,381,161],[231,208,306,91])
      plate('armor',1,[-295,314,367,124],[-174,379,433,152],[48,364,421,146],[222,296,337,84])
      visor(232,212,173)
      h.disc('recess',.5,.109,0,.118,.024,far?12:28)
      h.disc('steel',.5,.13,0,.098,.016,far?12:28)
      h.disc('steel',-.101,.417,0,.092,.023,far?12:30)
      h.disc('armor',-.101,.44,0,.076,.017,far?12:30)
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const x=i*157-346,z=i===1?311:268
          plate('steel',s,[x,36,168,65,z-57],[x+101,5,235,89,z-47],[x+183,26,204,51,z-28])
          plate('armor',s,[x,115,252,47,z-35],[x+58,128,311,79,z-39],[x+149,119,287,71,z-35],[x+174,96,211,36,z-24])
          if(!far)h.grille((x+65)*.001,.31,(z-41)*.001,.063,.084,s)
        }
        // Each pair of scissor guards leaves the traverse slot clear.
        plate('steel',s,[46,48,183,53,201],[193,56,219,62,295],[361,82,213,44,346])
        plate('team',s,[176,57,218,64,285],[211,58,220,64,301])
        h.disc('steel',.304,.028,.337,.093,.244,far?10:24,s)
        h.disc('trim',.304,.272,.337,.056,.011,far?10:24,s)
        // The upper talon opens outboard, the lower one cups the inner
        // edge. Leave daylight between them in both elevation and plan.
        plate('armor',s,[276,196,264,64,341],[379,171,321,82,381],[473,181,294,59,415],[578,141,219,31,422],[693,89,101,8,372])
        plate('steel',s,[296,27,127,69,335],[427,-42,61,48,294],[567,-71,-19,27,268],[626,-35,-26,9,289])
        plate('armor',s,[337,1,99,68,328],[408,-62,63,57,292],[507,-91,-14,39,255],[618,-69,-19,19,272],[682,-14,-4,7,303])
        plate('steel',s,[331,98,169,42,341],[419,81,181,46,342],[497,111,163,31,346])
        h.disc('steel',.467,.139,.346,.027,.122,far?10:18,s,true)
        h.disc('trim',.556,.139,.346,.032,.032,far?10:18,s,true)
        h.disc('recess',.587,.139,.346,.022,.004,far?10:18,s,true)
        plate('steel',s,[-261,342,382,24,112],[-181,377,452,29,119],[47,369,443,31,112],[193,317,358,18,68])
        h.grille(-.119,.45,.119,.088,.041,s)
        plate('armor',s,[-38,388,429,17,91],[47,401,445,33,64],[154,339,385,29,39],[213,322,348,15,18])
        lens(162,357,41,14,s)
        if(!far){
          h.disc('trim',.387,.096,.302,.015,.092,12,s,true)
          h.disc('steel',.414,.086,.302,.025,.037,12,s,true)
          for(const i of [0,1,2])plate('steel',s,[345+i*26,240,307-i*2,8,445-i*3],[358+i*26,239,310-i*2,7,444-i*3])
          h.disc('steel',-.241,.352,.112,.009,.112,10,s)
          h.disc('trim',-.241,.464,.112,.003,s>0?.091:.145,6,s)
        }
      }
      break
    case 'titan':
      plate('steel',1,[-377,59,169,91],[-199,-66,219,158],[94,-53,209,152],[326,14,141,79])
      plate('armor',1,[-108,156,222,101],[163,37,231,142],[274,17,198,113],[407,74,159,48])
      plate('recess',1,[218,33,152,104],[384,22,109,74],[447,5,79,33])
      visor(432,49,105)
      for(const s of [-1,1]){
        stack(-361,156,374,s)
        plate('steel',s,[-367,104,208,51,131],[-226,51,233,83,156],[69,24,209,119,177],[242,67,175,56,179])
        plate('armor',s,[-247,141,246,56,185],[-124,81,252,103,201],[93,73,239,106,205],[211,69,191,53,214],[298,32,108,27,189])
        plate('armor',s,[79,31,177,62,139],[241,-14,184,58,141],[354,-29,143,39,107],[484,-63,11,18,67])
        plate('steel',s,[214,133,176,37,137],[355,104,154,25,106],[453,29,73,7,56])
        lens(397,54,79,18,s)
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
