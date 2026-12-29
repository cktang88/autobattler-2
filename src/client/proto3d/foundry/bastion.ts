import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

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

    // Continuous armored girder over two independently sprung track runs.
    loft('recess',[[-.501,.029,.106,.086,.417],[-.366,.01,.184,.118,.411],[-.106,.026,.157,.102,.395],[.132,.01,.151,.106,.372],[.407,.008,.081,.098,.372],[.438,-.013,.048,.086,.372]],s)
    loft('armor',[[-.493,.054,.174,.103,.414],[-.4,.034,.204,.118,.418],[-.169,.018,.196,.122,.414],[-.109,.043,.166,.103,.393]],s)
    loft('steel',[[-.137,.032,.133,.09,.374],[-.068,.019,.196,.114,.372],[.122,.013,.189,.119,.372],[.212,.043,.12,.091,.372]],s)
    // Sloped applique plates follow the shoulder. The forward access bay
    // reveals the suspension accumulator and its polished piston below.
    for(const [a,b] of [[-.116,-.044],[-.04,.022],[.026,.097]]){
      loft('armor',[[a,.061,.207,.142,.373],[b,.061,.205,.142,.373]],s,.32)
      if(!far){
        for(const x of [a+.009,b-.009])disc('steel',x,.205,.434,.005,.004,6,s)
        block('steel',(a+b)/2,.091,.514,.024,.009,.009,s)
      }
    }
    loft('armor',[[.101,.096,.205,.125,.355],[.149,.089,.183,.109,.342],[.22,.043,.119,.084,.341]],s)
    if(!far){
      for(let i=0;i<3;i++){
        const x=.126+i*.022, y=.196-i*.017
        loft('recess',[[x,y-.012,y,.059,.338],[x+.016,y-.026,y-.012,.059,.338]],s,0)
      }
      disc('steel',.096,.112,.456,.033,.069,n,s,true)
      disc('trim',.165,.112,.456,.014,.064,n,s,true)
      disc('steel',.207,.112,.456,.026,.039,n,s,true)
      pin(.193,.077,.463,.026,.039,'armor')
    }
    // Lower skirt sweeps round the outer roller line, terminating ahead
    // of the front idler so the towing eye stays clear.
    for(const [a,b,top,bottom,z] of [[-.458,-.379,.139,-.052,.542],[-.375,-.27,.149,-.069,.548],[-.266,-.16,.145,-.057,.544],[-.146,-.043,.099,-.078,.511],[-.039,.069,.093,-.089,.511],[.073,.182,.086,-.08,.509],[.186,.274,.077,-.043,.502],[.278,.344,.071,-.018,.495]]){
      loft('armor',[[a,bottom+.026,top-.014,.013,z],[a+.012,bottom,top,.021,z],[b-.011,bottom,top,.021,z],[b,bottom+.024,top-.004,.012,z]],s,.22)
      if(!far){
        block('steel',(a+b)/2,top-.007,z,b-a-.024,.014,.036,s,.18)
        for(const x of [a+.019,b-.019])pin(x,top-.028,z+.019,.006,.004,'trim')
      }
    }
    // The wedge is a folded glacis with a narrow spine and two broad
    // chamfers. Lower return plates turn under the idler below the waterline.
    function wedge(x:number,y:number,r:number,bottom:number):Point[]{
      const z=.372, d=(y-bottom)
      return [[x,bottom,z-r*.84],[x,bottom+d*.18,z-r],[x,y-d*.35,z-r*.99],
              [x,y-d*.07,z-r*.42],[x,y,z-r*.16],[x,y,z+r*.16],
              [x,y-d*.07,z+r*.42],[x,y-d*.35,z+r*.99],[x,bottom+d*.18,z+r],[x,bottom,z+r*.84]]
    }
    shell('steel',[wedge(.219,.105,.133,-.059),wedge(.394,.114,.121,-.038),wedge(.501,.045,.071,-.069),wedge(.632,-.064,.008,-.082)],s)
    // Separate heel, knee and end shoe sections with a steel reveal.
    for(const [a,b,top,end,r,q,low,base] of [
      [.179,.276,.163,.158,.127,.142,.012,-.02],
      [.28,.369,.158,.146,.142,.135,-.02,-.035],
      [.373,.431,.145,.118,.135,.128,-.035,-.047],
      [.434,.499,.117,.073,.127,.089,-.048,-.049],
      [.502,.561,.071,.019,.087,.052,-.05,-.058],
      [.564,.635,.016,-.058,.05,.007,-.059,-.079]
    ]){
      shell('armor',[wedge(a,top,r,low),wedge(b,end,q,base)],s)
      if(far)continue
      const seat=(x:number)=>top+(x-a)*(end-top)/(b-a)
      for(const d of [-1,1]){
        const stripe=(x:number,t:number):Point[]=>{
          const y=seat(x)-(seat(x)-(x===a?low:base))*.057,z=.372+d*t*.39
          return [[x,y-.004,z-.002],[x,y+.002,z-.002],[x,y+.002,z+.002],[x,y-.004,z+.002]]
        }
        shell('steel',[stripe(a,r),stripe(b,q)],s)
        if(a<.55)for(const x of [a+.012,b-.012]){
          const k=(x-a)/(b-a),z=.372+d*.28*(r+(q-r)*k)
          disc('steel',x,seat(x)-.009,z,.005,.008,6,s)
        }
      }
    }
    // The access doors sit over the suspension rams. Each latch bridges
    // the perimeter rebate. Team color wraps down the outer armor cheek.
    loft('recess',[[.161,.156,.173,.041,.372],[.191,.137,.169,.078,.372],[.32,.12,.161,.078,.372],[.35,.131,.152,.053,.372]],s)
    loft('armor',[[.166,.159,.174,.039,.372],[.194,.148,.18,.074,.372],[.32,.14,.173,.074,.372],[.346,.143,.154,.05,.372]],s)
    loft('team',[[.238,.158,.182,.074,.372],[.25,.158,.181,.074,.372]],s,.13)
    block('team',.244,.011,.521,.012,.067,.008,s)
    if(!far){
      for(const z of [.319,.425]){
        block('steel',.298,.173,z,.036,.01,.015,s,.22)
        pin(.312,.184,z-.011,.009,.022,'steel')
      }
      block('recess',.341,.141,.372,.019,.018,.086,s)
      for(let i=-2;i<=2;i++)block('steel',.348,.145,.372+i*.015,.012,.014,.004,s)
      // Bifurcated towing eyes rolled over a circular mandrel.
      for(const z of [.312,.432]){
        loft('steel',[[.379,.116,.139,.016,z],[.423,.097,.117,.016,z]],s,.18)
        const section=(a:number):Point[]=>Array.from({length:8},(_,i)=>{
          const t=-i*Math.PI/4,rad=.027+.006*Math.cos(t)
          return [.402+.602*rad*Math.cos(a),.124+rad*(1.11*Math.sin(a)-.3*Math.cos(a)),z+.006*Math.sin(t)]
        })
        shell('steel',Array.from({length:15},(_,i)=>section(i*Math.PI/14)),s)
      }
    }
    // Armored lock rails at the inner and outer edges of the lift-out nose.
    // The two rakes meet at a small ridge to avoid one wide mirror-like face.
    for(const side of [-1,1]){
      const edge=(x:number,y:number,r:number):Point[]=>{
        const z=.372+r*side
        return [[x,y-.009,z-.01],[x,y+.002,z-.01],[x,y+.006,z],[x,y+.002,z+.01],[x,y-.009,z+.01]]
      }
      shell('steel',[edge(.354,.119,.106),edge(.431,.086,.102),edge(.499,.05,.068),edge(.558,.003,.037)],s)
      if(!far)for(const [x,y,z] of [[.376,.114,.104],[.428,.09,.101],[.489,.058,.074],[.538,.022,.047]]){
        disc('steel',x,y,.372+side*z,.006,.005,6,s)
      }
    }
    grille(.04,.207,.342,.071,.088,s)
    block('armor',-.041,.207,.359,.076,.036,.094,s,.23)
    block('glass',-.002,.215,.359,.004,.018,.062,s)
    // Rear power buses sit alongside the traverse race. Cable runs descend
    // into the race rather than emerging through the moving trunnions.
    grille(-.341,.205,.47,.131,.066,s)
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
