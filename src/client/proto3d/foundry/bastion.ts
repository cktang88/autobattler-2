import type { Tooling } from './platforms.ts'
import type { Frame, Point, Surface } from './hulls.ts'

// Split glacis with the driver and recovery machinery recessed between the
// track horns. The two forward bogies end just beneath the sloped end shoes.
export function bastion(h:Tooling, far:boolean) {
  const {loft,block,disc,shell,grille}=h
  const n=far?8:18
  loft('steel',[[-.498,.015,.153,.259],[-.27,-.026,.192,.346],[.092,-.025,.174,.345],[.124,-.012,.123,.244]])
  loft('armor',[[-.324,.139,.202,.263],[.044,.122,.206,.288],[.1,.072,.172,.273],[.124,.014,.122,.195]])
  // Open Warren truss under the gun cradle. Two independent channels tie
  // the front rails together without closing the opening through the deck.
  for(const y of [.012,.158]){
    block('steel',.196,y,0,.035,.022,.547,1,.19)
    block('armor',.216,y+.002,0,.008,.018,.533)
    block('steel',.141,y,0,.017,.018,.513)
  }
  block('recess',.125,.004,0,.009,.134,.391,1,.14)
  if(!far)for(const y of [.031,.058,.085,.112])block('steel',.13,y,0,.012,.011,.381)
  function diagonal(y:number,z:number,yy:number,zz:number,s:number) {
    const section=(v:number,w:number):Point[]=>[[.184,v,w-.009],[.208,v,w-.009],[.208,v,w+.009],[.184,v,w+.009]]
    shell('steel',[section(yy,zz),section(y,z)],s)
  }
  for(const s of [-1,1]){
    function pin(x:number,y:number,z:number,r:number,w:number,tag:Surface) {
      const row=(d:number):Point[]=>Array.from({length:n},(_,i)=>{
        const a=-i*Math.PI*2/n
        return [x+r*.602*Math.sin(a),y+r*1.11*Math.cos(a),d]
      })
      shell(tag,[row(z),row(z+w)],s)
    }
    for(const z of [0,.116]){
      diagonal(.031,z,.158,z+.058,s)
      diagonal(.031,z+.116,.158,z+.058,s)
      if(!far){
        for(const y of [.022,.169]){
          block('steel',.164,y,z+.058,.081,.009,.012,s)
          disc('steel',.218,y,z+.058,.009,.008,6,s,true)
        }
        block('armor',.211,.145,z+.058,.01,.032,.034,s,.25)
        disc('trim',.221,.159,z+.058,.005,.008,6,s,true)
      }
    }
    block('steel',.208,.046,.237,.047,.107,.036,s,.23)
    block('steel',.207,.151,.195,.05,.031,.077,s,.22)
    block('glass',.232,.155,.195,.006,.022,.071,s)
    if(!far)for(const d of [-1,0,1])block('light',.236,.159,.195+d*.023,.004,.012,.012,s)

    // The recuperators run below the rails. Between the two trucks leave
    // just a deep longitudinal box girder with the cross ties visible.
    loft('steel',[[-.344,.022,.149,.086,.295],[-.157,-.027,.202,.064,.271],
      [.058,-.036,.188,.042,.224],[.229,-.024,.175,.043,.218],
      [.401,.013,.123,.061,.24],[.488,.014,.093,.028,.284]],s,.09)
    loft('armor',[[-.231,.168,.21,.044,.26],[.106,.146,.206,.035,.216],
      [.248,.133,.191,.033,.218],[.438,.078,.133,.029,.26]],s,.13)
    for(const x of [.304,.438]){
      block('steel',x,-.018,.115,.026,.046,.235,s,.17)
      if(far)continue
      block('steel',x,.026,.114,.033,.009,.231,s)
      for(const z of [.041,.159])disc('trim',x,.034,z,.005,.005,6,s)
      loft('steel',[[x-.056,.016,.044,.021,.212],[x-.013,-.006,.043,.053,.182]],s)
    }
    if(!far){
      for(const z of [.181,.203]){
        disc('steel',.119,.082,z,.012,.279,12,s,true)
        for(const x of [.206,.288,.358])disc('trim',x,.082,z,.015,.012,10,s,true)
      }
      // Stanchions rise from the inner web and support a kick rail.
      for(const x of [.137,.189,.241,.293,.345]){
        block('steel',x,.058,.18,.008,.085,.009,s)
        block('brass',x,.136,.18,.006,.02,.006,s)
      }
      disc('brass',.134,.153,.18,.004,.216,8,s,true)
    }

    // A folded crown tapers into a narrow bumper, leaving strips of the
    // moving shoes exposed on either side of the nose. Coordinates are
    // measured at each station from the centreline of the actual belt.
    type Station=[x:number,centre:number,half:number,top:number,base:number]
    function crown([x,z,r,t,b]:Station,drop=0,inset=0):Point[]{
      const w=r-inset,y=t-drop,d=y-b
      const flank=(sign:number):Point[]=>[
        [x,b,z+sign*w*.82],[x,b+d*.17,z+sign*w],
        [x,y-d*.49,z+sign*w],[x,y-d*.25,z+sign*w*.918],
        [x,y-d*.095,z+sign*w*.73],[x,y-d*.02,z+sign*w*.51]]
      return [
        ...flank(-1),[x,y,z],...flank(1).reverse()
      ]
    }
    const fore:Station[]=[
      [.019,.371,.073,.092,.007],[.075,.377,.113,.149,.024],
      [.142,.387,.14,.184,.019],[.239,.387,.148,.197,.011],
      [.341,.378,.144,.19,.004],[.434,.37,.122,.164,.011],
      [.484,.37,.099,.138,.023],[.537,.371,.064,.087,.002],
      [.567,.372,.058,.031,-.086],[.584,.372,.052,-.027,-.112],
      [.588,.372,.042,-.069,-.149],[.579,.372,.034,-.106,-.17]]
    const rear:Station[]=[
      [-.527,.413,.061,.12,.033],[-.482,.416,.104,.172,.024],
      [-.399,.417,.134,.213,.014],[-.294,.418,.136,.219,.009],
      [-.186,.417,.124,.212,.007],[-.127,.409,.092,.169,.025],
      [-.103,.385,.039,.133,.051]]
    function fairing(rows:Station[]){
      if(far){
        shell('armor',rows.map(r=>crown(r).filter((_,i)=>[0,2,4,6,8,10,12].includes(i))),s)
        return
      }
      shell('recess',rows.map(r=>crown(r,.014,.008)),s)
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i]
        const between=(u:number)=>a.map((v,k)=>v+u*(b[k]-v)) as Station
        const seam=Math.min(.065,.0018/Math.max(Math.abs(b[0]-a[0]),Math.abs(b[3]-a[3])))
        const tag=i>8?'steel':'armor'
        shell(tag,[crown(between(seam),.005,.003),crown(between(2*seam)),
          crown(between(1-2*seam)),crown(between(1-seam),.005,.003)],s)
      }
    }
    fairing(fore)
    fairing(rear)
    // Distinct spring cheeks with a cutaway above each sprocket.
    for(const [x0,x1,z] of [[-.473,-.177,.556],[.067,.449,.511]]){
      const mid=(x0+x1)*.5
      loft('steel',[[x0,.014,.071,.009,z-.033],[mid,-.076,.126,.028,z-.01],
        [x1,-.014,.069,.013,z-.02]],s,.16)
      for(const d of [-1,1]){
        const tip=d<0?x0:x1
        const cheek:Frame[]=[[mid+d*.004,-.101,.108,.022,z+.007],
          [mid+d*.057,-.1,.103,.024,z+.004],[tip-d*.036,-.058,.061,.018,z-.001],
          [tip,-.016,.034,.012,z-.016]]
        loft('armor',d<0?cheek.reverse():cheek,s,.18)
        if(!far){
          const x=mid+d*.061
          pin(x,-.033,z+.021,.017,.012,'steel')
          pin(x,-.033,z+.032,.009,.004,'trim')
          block('steel',x,.055,z+.029,.049,.008,.004,s)
          block('steel',x,.049,z+.034,.018,.019,.006,s)
        }
      }
    }
    // The outer stripe follows the shoulder break and wraps the bumper.
    loft('team',[[.442,.099,.123,.016,.454],[.495,.07,.105,.014,.443],
      [.532,.043,.071,.01,.43]],s,.13)
    loft('team',[[.551,.035,.044,.051,.372],[.572,.008,.021,.058,.372],
      [.583,-.01,-.002,.046,.372]],s,.1)
    if(!far){
      // Wedge-shaped skylight over a replaceable spring cassette.
      loft('recess',[[.124,.149,.183,.038,.377],[.173,.156,.196,.067,.377],
        [.316,.163,.201,.062,.373],[.362,.171,.194,.041,.368]],s,.16)
      loft('armor',[[.145,.178,.196,.034,.377],[.18,.186,.208,.053,.377],
        [.308,.191,.211,.053,.373],[.344,.17,.201,.033,.368]],s,.2)
      for(const z of [.308,.447]){
        for(const x of [.191,.294]){
          block('steel',x,.186,z,.028,.016,.021,s,.15)
          pin(x,.201,z-.013,.008,.026,'steel')
          disc('trim',x,.205,z,.004,.004,6,s)
        }
        disc('steel',.192,.198,z,.006,.093,10,s,true)
      }
      for(let j=0;j<5;j++){
        const x=.36+j*.013
        block('steel',x,.185-.276*(x-.36),.372,.007,.008,.079,s,.12)
      }
      for(const x of [.106,.398]){
        pin(x,.043,.477,.034,.033,'steel')
        pin(x,.043,.508,.025,.01,'recess')
        pin(x,.043,.515,.016,.01,'armor')
      }
    }
    // Rear power buses sit alongside the traverse race. Cable runs descend
    // into the race rather than emerging through the moving trunnions.
    grille(-.341,.215,.47,.118,.057,s)
    block('steel',-.193,.193,.406,.099,.02,.151,s,.17)
    block('armor',-.193,.213,.406,.089,.039,.136,s,.18)
    if(!far){
      disc('steel',-.451,.189,.469,.026,.026,n,s)
      disc('trim',-.451,.215,.469,.008,.044,10,s)
      disc('steel',-.451,.257,.469,.003,.129,8,s)
      for(const z of [.172,.283]){
        disc('steel',-.332,.229,z,.032,.153,n,s,true)
        for(const x of [-.274,-.252,-.199])disc('trim',x,.229,z,.034,.007,12,s,true)
      }
    }

    // A transverse induction drum sits in a two-piece cradle. The winding
    // staves and hoops share a circular cross-section in world coordinates
    // despite the nonuniform hull scale. End bells face the outer walkways.
    const cx=-.391,cy=.316
    const point=(a:number,r:number,z:number):Point=>[cx+.602*r*Math.cos(a),cy+1.111*r*Math.sin(a),z]
    function barrel(tag:Surface,r:number,z:number,end:number,q=r){
      const count=far?14:36
      const row=(v:number,w:number)=>Array.from({length:count},(_,i)=>point(2*Math.PI*i/count,v,w))
      shell(tag,[row(r,z),row(q,end)],s)
    }
    for(const z of [.073,.363]){
      loft('armor',[[-.503,.161,.23,.024,z],[-.432,.177,.334,.024,z],[-.353,.161,.332,.024,z],[-.277,.139,.213,.023,z]],s)
      block('steel',-.391,.198,z,.224,.019,.056,s,.24)
    }
    barrel('steel',.079,0,.46)
    barrel('recess',.145,.056,.385)
    barrel('armor',.118,.042,.073,.153)
    barrel('armor',.151,.37,.394,.133)
    barrel('recess',.119,.393,.4)
    barrel('steel',.11,.4,.414,.093)
    barrel('armor',.072,.414,.437,.066)
    barrel('steel',.047,.437,.464)
    barrel('brass',.036,.464,.468)
    barrel('recess',.025,.468,.471)
    for(const z of [.071,.166,.264,.359]){
      barrel('steel',.155,z-.011,z+.011)
      if(!far)barrel('trim',.157,z-.003,z+.003)
    }
    if(!far){
      // Ribbed outer conductors are interrupted by the four steel hoops.
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12
        const rib=(z:number)=>[point(a,.144,z),point(a,.15,z),point(a+.239,.15,z),point(a+.239,.144,z)]
        shell('armor',[rib(.074),rib(.36)],s)
      }
      for(const z of [.118,.315])barrel('brass',.151,z-.004,z+.004)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        const [x,y]=point(a,.105,0)
        pin(x,y,.4,.007,.014,'trim')
        if(i>=7)continue
        const stay=(z:number)=>[point(a,.148,z),point(a,.163,z),point(a+.05,.163,z),point(a+.05,.148,z)]
        shell('steel',[stay(.062),stay(.384)],s)
      }
      // Rear crash bar and service fittings protect the end cap.
      block('steel',-.493,.179,.244,.028,.074,.406,s,.22)
      for(const z of [.084,.357]){
        block('armor',-.496,.236,z,.038,.049,.049,s,.21)
        disc('trim',-.495,.285,z,.01,.007,8,s)
      }
    }
  }
}
