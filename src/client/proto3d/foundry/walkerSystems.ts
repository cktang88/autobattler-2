import type {Tooling} from './platforms.ts'
import type {Point, Surface} from './hulls.ts'

// Each row is a station along a pressed cowling, in thousandths of the
// torso envelope. A shallow rolled roof meets straight return flanges.
type Station=[x:number,y:number,z:number,width:number,rise:number]
export function shoulderSystems(h:Tooling,id:string,far:boolean){
  const {loft,disc,block}=h
  const n=far?8:20
  function cover(s:number,tag:Surface,...stations:Station[]){
    h.shell(tag,stations.map(([x,y,z,w,r])=>{
      const arc:Point[]=[[x,y-11,z-w]]
      const m=far?4:12
      for(let i=0;i<=m;i++){
        const a=Math.PI*i/m
        arc.push([x,y+r*Math.sin(a),z-w*Math.cos(a)])
      }
      arc.push([x,y-11,z+w])
      return arc.map(([x,y,z]):Point=>[x*.001,y*.001,z*.001])
    }),s)
  }
  if(id==='hunter'){
    // Eccentric magazine opposite the sight. The inner guide continues
    // under the barrel carriage. The exposed link run ends at a roller.
    cover(1,'steel',[-259,224,232,41,34],[-173,267,266,91,56],[24,225,283,87,62],[91,194,279,53,26])
    cover(1,'armor',[-249,245,250,44,25],[-174,284,281,76,55],[-134,284,291,78,52])
    cover(1,'armor',[-16,261,299,83,54],[34,243,296,78,49],[111,193,275,49,39])
    loft('steel',[[-.166,.223,.328,.018,.206],[-.067,.229,.318,.021,.209],[.066,.19,.28,.012,.233]])
    if(!far){
      for(let i=0;i<5;i++){
        const x=-.121+.022*i,y=.323-.004*i
        block('steel',x,y-.028,.282,.019,.022,.123,1,.15)
        block('brass',x,y-.008,.275,.015,.009,.082,1,.25)
      }
      disc('steel',-.166,.279,.36,.016,.191,n,1,true)
      disc('trim',-.118,.279,.36,.017,.066,n,1,true)
      cover(-1,'steel',[18,484,339,32,30],[66,470,343,37,32],[145,451,338,28,25])
    }
    return
  }
  for(const s of [-1,1]){
    if(id==='strider'){
      // Return trunks turn in behind the launch rails. Keep exhaust
      // cones free by feeding up from below the hinged pod.
      cover(s,'steel',[-285,214,169,27,58],[-233,239,202,55,83],[-165,247,272,55,42],[-87,165,332,38,32])
      cover(s,'armor',[-293,242,167,29,36],[-244,265,202,52,77],[-211,257,238,59,67])
      if(!far){
        for(let i=0;i<3;i++)disc('steel',-.301,.2+i*.024,.169,.011,.058,10,s,true)
        for(const z of [.12,.187]){
          disc('steel',-.245,.294,z,.017,.066,n,s)
          disc('trim',-.245,.36,z,.014,.012,n,s)
        }
        disc('steel',-.245,.37,.12,.006,s<0?.162:.101,9,s)
      }
    }else if(id==='mantis'){
      // Thick, forward-swept clearing guards protect the saw arm. A
      // stepped vertical pivot carries the upper blade above the elbow.
      loft('steel',[[-.193,.282,.36,.024,.421],[-.073,.197,.399,.061,.454],[.076,.173,.293,.05,.47],[.213,.126,.206,.015,.503]],s)
      cover(s,'armor',[-205,344,383,33,22],[-112,395,426,65,57],[-38,382,447,65,62],[39,316,467,52,59])
      cover(s,'armor',[46,310,468,51,58],[119,228,497,54,69],[228,144,516,22,43],[251,138,517,9,18])
      disc('steel',-.069,.321,.438,.047,.126,n,s)
      disc('trim',-.069,.447,.438,.036,.009,n,s)
      disc('recess',-.069,.456,.438,.029,.006,n,s)
      if(!far){
        disc('steel',-.069,.462,.438,.02,.007,8,s)
        for(const z of [.491,.511])disc('steel',-.149,.301,z,.013,.163,12,s,true)
        for(let i=0;i<3;i++)block('steel',-.14+.033*i,.278,.511,.012,.045,.019,s,.16)
      }
    }else{
      // Draw the interceptor shoulder aft into a pair of slotted,
      // swept heat exchangers, with the fan flush in its root.
      cover(s,'steel',[-377,311,498,14,13],[-203,337,440,53,61],[-64,321,418,64,67],[86,255,424,38,52])
      cover(s,'armor',[-397,335,505,11,12],[-316,363,477,34,29],[-226,375,441,57,43],[-159,377,426,62,45])
      cover(s,'armor',[-153,378,425,62,42],[-52,369,422,64,54],[46,322,425,56,45],[137,238,412,31,23])
      disc('steel',-.103,.373,.404,.053,.051,n,s)
      disc('recess',-.103,.424,.404,.044,.004,n,s)
      if(!far){
        for(let i=-3;i<=3;i++)block('steel',-.103+i*.011,.428,.404,.005,.007,2*Math.sqrt(.044**2-(i*.011)**2),s,.17)
        disc('trim',-.103,.431,.404,.014,.007,n,s)
        for(let i=0;i<3;i++)disc('steel',-.306,.327,.414+i*.026,.012,.151,12,s,true)
      }
    }
  }
}
