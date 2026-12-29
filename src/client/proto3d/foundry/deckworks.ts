import type { Tooling } from './platforms.ts'
import type { Point, Frame } from './hulls.ts'

// The three tracked fortresses share flush, hinged escape hatches. A raised
// coaming leaves a dark rebate around the lid. Off-centre latch opposite the
// long hinge, grab handle proud of the lid so it reads in raking light.
export function hatch({disc,block}:Tooling,x:number,y:number,z:number,s=1){
  disc('steel',x,y-.009,z,.044,.014,16,s)
  disc('recess',x,y+.004,z,.038,.003,16,s)
  disc('armor',x,y+.006,z,.033,.005,16,s)
  block('steel',x-.031,y+.008,z,.01,.008,.045,s)
  block('steel',x+.03,y+.008,z,.016,.007,.015,s)
  for(const d of [-1,1])block('steel',x,y+.01,z+d*.011,.005,.008,.005,s)
  block('trim',x,y+.018,z,.005,.003,.027,s)
}

// Fire-control director in the unused broadside well. Two banks of
// electronics sit behind a deep brow. The roof returns into the race
// on the aft end, leaving room for the cooling manifold.
export function director({loft,disc,block,grille}:Tooling,z:number,s:number,far:boolean){
  loft('steel',[[-.167,.288,.347,.063,z],[-.105,.297,.393,.121,z],
    [.078,.31,.408,.121,z],[.151,.31,.36,.079,z]],s)
  loft('armor',[[-.09,.354,.422,.078,z],[-.026,.357,.452,.081,z],
    [.087,.375,.447,.084,z],[.16,.393,.413,.086,z]],s)
  block('glass',.125,.351,z,.037,.051,.152,s)
  for(const d of [-1,1]){
    const c=z+d*.101
    loft('armor',[[-.142,.321,.369,.017,c],[-.069,.328,.421,.032,c],
      [.074,.321,.437,.039,c],[.164,.337,.397,.014,z+d*.092]],s)
    if(far)continue
    const r=d>0?.025:.017
    disc('steel',.139,.373,z+d*.043,r+.005,.012,16,s,true)
    disc('recess',.15,.373,z+d*.043,r,.004,16,s,true)
    disc('glass',.154,.373,z+d*.043,r*.76,.002,16,s,true)
    block('light',.156,.376,z+d*.043,.002,.004,r*.93,s)
    block('steel',-.113,.36,z+d*.038,.055,.028,.063,s)
    grille(-.113,.388,z+d*.038,.046,.057,s)
    block('steel',.003,.427,c,.081,.012,.033,s)
    for(const x of [-.027,.027])block('trim',x,.438,c,.008,.005,.029,s)
  }
  if(far)return
  // Protected side heat exchanger, retained by a pair of straps.
  block('recess',.009,.354,z+.135,.112,.049,.009,s)
  for(let i=0;i<7;i++)block('steel',-.036+i*.015,.356,z+.142,.006,.045,.012,s)
  for(const x of [-.057,.073])block('armor',x,.331,z+.132,.014,.078,.026,s)
  block('team',.013,.444,z,.093,.009,.023,s)
  for(const d of [-1,1])block('steel',.018,.446,z+d*.054,.085,.008,.006,s)
}

// Folded shield doors project over the side race. Model the actual slant of
// the wall for both the door furniture and its inset maintenance bay.
export function raceDoors({loft,shell}:Tooling,s:number,far:boolean){
  for(const d of [-1,1]){
    const edge=(t:number):Frame=>[d*t,.065+.111*t,.241-t*.18,.022,.567-t*.32]
    loft('armor',[edge(.009),edge(.106),edge(.164)].sort((u,v)=>u[0]-v[0]),s)
    if(far)continue
    const row=(u:number,b:number,t:number,out:number):Point[]=>{
      const x=d*u,z=.589-u*.32
      return [[x,b,z-.009],[x,t,z-.009],[x,t,z+out],[x,b,z+out]]
    }
    const strip=(tag:'armor'|'steel'|'recess'|'trim',...rows:Point[][])=>shell(tag,d<0?rows.reverse():rows,s)
    strip('steel',row(.012,.101,.207,.005),row(.038,.088,.219,.007),
      row(.139,.103,.201,.007),row(.153,.122,.181,.005))
    strip('armor',row(.018,.108,.202,.01),row(.041,.098,.213,.014),
      row(.103,.105,.202,.014),row(.139,.143,.197,.01))
    strip('recess',row(.036,.144,.19,.016),row(.102,.144,.19,.016))
    for(const y of [.149,.161,.173])
      strip('steel',row(.039,y,y+.006,.022),row(.099,y,y+.006,.022))
    strip('steel',row(.041,.111,.128,.017),row(.081,.114,.128,.017),row(.092,.122,.128,.017))
    strip('trim',row(.05,.118,.123,.019),row(.074,.118,.123,.019))
    for(const x of [.023,.123]){
      strip('steel',row(x-.006,.18,.212,.016),row(x+.006,.18,.212,.016))
      strip('trim',row(x-.004,.188,.195,.018),row(x+.004,.188,.195,.018))
    }
  }
}

// Rear-facing exhaust with sloped louvers and narrow stop lamps.
export function transom({block,loft}:Tooling,x:number,y:number){
  block('steel',x,y-.046,0,.049,.092,.215,1,.2)
  block('recess',x-.026,y-.032,0,.012,.065,.171)
  for(const z of [-.086,0,.086])block('steel',x-.034,y-.036,z,.01,.072,.007)
  for(let i=-2;i<=2;i++){
    const h=y+i*.012
    loft('steel',[[x-.042,h-.004,h+.001,.081],[x-.031,h,h+.006,.081]],1,0)
  }
  for(const s of [-1,1]){
    block('recess',x-.024,y-.026,.096,.008,.052,.013,s)
    block('heat',x-.029,y-.013,.096,.004,.026,.006,s)
  }
}

// Separate the antenna, its pedestal and the paired waveguides. Two
// outboard yardarms terminate in little passive direction finders.
export function aerial({loft,disc,block}:Tooling,x:number,y:number,scale:number,far:boolean){
  const arm=.132*scale
  disc('steel',x,y-.021,0,.021,.138,far?8:16)
  disc('steel',x,y+.117,0,.008,.092,8)
  block('steel',x,y+.162,0,.013,.009,arm)
  for(const s of [-1,1]){
    loft('armor',[[x-.016,y+.069,y+.098,arm*.48,arm*.49],
      [x+.012,y+.064,y+.109,arm*.486,arm*.496]],s,0)
    block('glass',x+.013,y+.073,arm*.481,.005,.028,arm*.88,s)
    if(far)continue
    for(let i=1;i<=3;i++)block('steel',x+.017,y+.072,arm*.247*i,.004,.032,.004,s)
    disc('steel',x,y+.046,arm*.914,.009,.079,8,s)
    disc('trim',x,y+.125,arm*.914,.003,.061,6,s)
    disc('steel',x,y-.024,.029,.006,.106,8,s)
    block('steel',x,y+.023,.02,.018,.008,.04,s)
    block('trim',x,y+.168,arm*.44,.007,.037,.007,s)
  }
}
