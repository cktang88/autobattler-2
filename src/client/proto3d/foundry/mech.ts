import { strikerHull } from './striker.ts'
import type {Frame,Surface,Point} from './hulls.ts'

import type {Tooling as Shop} from './platforms.ts'

// One unit on the drawings is 1/1000 of the local art envelope.
// Read stations from aft to fore. The cheek centre can travel independently
// of its half width, so a paired housing can split, bow out and close again.
export function mech(h:Shop,id:string,far:boolean) {
  if(id==='striker'){strikerHull(h,far);return true}
  if (!['raider','mantis','strider','hunter','warlord','arachnid','crab','titan','arachne'].includes(id)) return false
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
  if(id!=='mantis'&&id!=='crab'){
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
    case 'strider':
      plate('steel',1,[-298,14,119,116],[-135,-32,217,185],[139,-67,176,208],[363,-75,102,63],[408,-80,38,15])
      plate('armor',1,[-77,149,231,108],[162,88,244,163],[334,109,197,118],[413,87,128,25])
      visor(393,43,139)
      for(const s of [-1,1]){
        plate('armor',s,[-241,41,131,93,244],[-155,38,172,114,256],[44,26,213,129,251],[218,-12,201,109,214],[354,-66,133,62,107],[450,-86,22,9,12])
        plate('team',s,[-65,47,199,84,271],[-7,35,211,79,271])
        plate('steel',s,[6,171,211,56,236],[106,145,229,71,207],[238,125,184,42,169])
        h.grille(-.171,.171,.248,.081,.097,s)
      }
      plate('recess',1,[233,65,159,144],[321,33,158,135],[417,-66,58,68],[493,-109,22,16])
      for(const s of [-1,1]){
        plate('armor',s,[28,12,171,69,236],[201,-41,191,93,207],[327,-82,144,58,141],[436,-131,42,22,65],[499,-145,-54,5,15])
        plate('trim',s,[319,9,137,7,91],[451,-113,44,8,44],[499,-142,-61,4,14])
        plate('armor',s,[42,171,246,68,132],[204,168,261,99,101],[352,139,204,81,69],[463,59,113,29,35])
        lens(388,82,61,15,s)
        if(!far)h.grille(.204,.261,.099,.055,.051,s)
      }
      visor(416,53,154)
      break
    case 'hunter':
      plate('steel',1,[-341,71,151,64],[-100,19,216,125],[180,10,163,83],[445,51,89,32])
      plate('armor',1,[-176,60,201,136],[129,62,208,138],[371,67,139,62],[527,60,88,21],[618,44,48,3])
      plate('trim',1,[334,118,152,13],[526,74,93,8],[618,44,49,2])
      for(const s of [-1,1]){
        plate('armor',s,[-240,63,141,46,119],[-112,17,182,74,173],[98,24,187,58,171],[173,63,112,32,143])
        plate('team',s,[-111,22,184,54,197],[-45,23,189,52,194])
        plate('steel',s,[-635,34,69,28,168],[-246,78,132,28,88],[-131,78,118,29,72])
        plate('armor',s,[-644,198,273,28,172],[-475,177,249,34,132],[-194,125,174,35,74])
        plate('steel',s,[-576,159,261,14,149],[-532,51,118,12,143],[-421,77,95,9,119])
      }
      plate('armor',1,[63,61,151,45,185],[201,55,175,81,223],[267,69,159,74,223])
      for(const z of [191,253])lens(273,114,z,29,1)
      h.disc('trim',.066,.108,-.211,.012,.224,12)
      h.block('steel',.066,.305,-.211,.047,.063,.078,1,.29)
      lens(91,334,211,20,-1)
      break
    case 'warlord': {
      // Open waist: a split torque ring carries a narrow keel and two
      // cheek cassettes. Keep daylight above the moving transverse shafts.
      for(const [y,r,t,tag] of [
        [29,137,24,'recess'],[53,154,17,'steel'],[70,145,9,'trim'],[79,161,25,'steel'],
      ] as const)h.disc(tag,0,y*.001,0,r*.001,t*.001,far?14:36)
      plate('steel',1,[-407,124,179,117],[-261,66,222,195],[161,62,223,218],[366,97,182,122],[485,116,165,41])
      plate('recess',1,[224,97,165,101],[394,62,145,85],[512,72,119,37])
      plate('armor',1,[206,56,108,59],[329,21,91,97],[443,26,65,64],[486,37,69,39])
      plate('armor',1,[91,185,226,41],[189,167,262,68],[346,136,249,52],[479,113,213,41],[525,103,196,32])
      h.block('recess',.51,.066,0,.015,.032,.059,1,.22)
      lens(518,82,0,9,1)
      h.grille(.243,.259,0,.089,.056,1)
      for(const s of [-1,1]){
        // Offset outer cheek, stepped locking flange and armored chin.
        plate('steel',s,[-177,83,202,87,189],[63,88,227,99,191],[284,99,211,77,153],[491,97,176,24,59])
        plate('armor',s,[-71,97,208,79,203],[93,103,218,92,207],[213,112,222,71,181],[311,112,214,51,135])
        plate('team',s,[94,108,217,78,226],[122,109,218,75,219],[171,188,218,47,219])
        plate('armor',s,[314,114,213,53,135],[418,111,204,43,94],[505,101,192,22,52])
        plate('steel',s,[145,46,108,43,152],[291,59,128,31,121],[433,63,95,21,68])
        plate('armor',s,[167,24,122,21,179],[278,39,141,22,147],[366,83,131,15,106])
        plate('armor',s,[105,202,239,64,122],[178,182,253,68,126],[243,189,244,44,112],[389,184,215,29,73])
        plate('steel',s,[191,242,266,61,118],[221,245,279,53,123],[259,226,254,24,106])
        if(!far){
          for(const x of [.268,.376,.448]){
            const z=.263-.4*x,y=.238-.072*x
            h.block('steel',x,y,z,.029,.008,.038,s,.26)
            h.disc('trim',x,y+.008,z,.006,.003,6,s)
          }
          h.grille(.066,.217,.219,.085,.041,s)
          h.block('recess',.486,.115,.069,.021,.053,.009,s,.2)
          for(const x of [.187,.267,.359])h.disc('steel',x,.152,.323-.47*x,.008,.006,6,s,true)
        }
        // Narrow hot stacks with opposed guards. The two chimneys have
        // separate flues rather than a single oversize drum.
        plate('steel',s,[-429,137,252,51,93],[-369,106,268,86,91],[-224,119,201,84,101])
        h.disc('recess',-.341,.216,.091,.067,.234,far?10:24,s)
        h.disc('steel',-.341,.425,.091,.074,.038,far?10:24,s)
        h.disc('recess',-.341,.463,.091,.059,.006,far?10:24,s)
        for(let i=0;i<(far?4:10);i++)h.disc('brass',-.341,.263+i*(far?.039:.016),.091,.069,.006,far?8:20,s)
        for(const d of [-1,1])plate('steel',s,[-414,216,426,11,91+d*13],[-403,222,462,15,91+d*29],[-391,239,441,11,91+d*34])
        plate('steel',s,[-371,227,439,14,154],[-347,221,452,13,159],[-328,241,443,12,155])
        plate('armor',s,[-279,132,206,85,266],[-133,121,227,92,268],[71,99,215,81,277],[147,108,201,54,295])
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
