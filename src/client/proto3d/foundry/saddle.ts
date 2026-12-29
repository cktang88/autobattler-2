import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// The keel and the gun saddle are separate castings on a common turntable.
// Coordinates are design metres, +X downrange. The recoil tunnel stays open.
export function saddle(far:boolean,rail=false) {
  const deck=new T.Group(), tub=new T.Group()
  let target=tub
  function attach(tag:string,g:T.BufferGeometry,x=0,y=0,z=0){
    const m=new T.Mesh(g); m.name=tag;m.position.set(x,y,z);target.add(m);return m
  }
  function slab(tag:string,x:number,y:number,z:number,l:number,h:number,w:number){
    return attach(tag,far?new T.BoxGeometry(l,h,w):new RoundedBoxGeometry(l,h,w,1,Math.min(.045,h*.17,w*.17,l*.17)),x,y,z)
  }
  function pin(tag:string,x:number,y:number,z:number,r:number,len:number,axis='y',end=r,n=far?8:16){
    const m=attach(tag,new T.CylinderGeometry(end,r,len,n),x,y,z)
    if(axis==='z')m.rotation.x=Math.PI/2
    if(axis==='x')m.rotation.z=-Math.PI/2
  }
  // Longitudinal section, lower and upper cut lines, inboard and outboard edge.
  type Rib=[number,number,number,number,number]
  function skin(tag:string,s:number,rows:Rib[]){
    const v:number[]=[],ix:number[]=[]
    for(const [x,y,t,i,o] of rows){
      const a=v.length/3,d=Math.min((t-y)*.24,(o-i)*.23,.18)
      for(const [b,c] of [[y,i+d],[y+d,i],[t-d,i],[t,i+d],[t,o-d],[t-d,o],[y+d,o],[y,o-d]])v.push(x,b,c*s)
      if(a)for(let j=0;j<8;j++){
        const p=a+j,q=a+(j+1)%8
        ix.push(p-8,q-8,p,p,q-8,q)
      }
    }
    const a=v.length/3-8
    for(let j=1;j<7;j++)ix.push(0,j+1,j,a,a+j,a+j+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(s<0?ix.reverse():ix)
    const faces=g.toNonIndexed();faces.computeVertexNormals();attach(tag,faces)
  }
  skin('steel',1,[[-3.61,2.78,3.07,-1.12,1.12],[-2.67,2.38,3.25,-1.84,1.84],[-1.35,2.54,3.17,-1.41,1.41],[1.1,2.59,3.18,-1.45,1.45],[2.58,2.33,3.24,-1.93,1.93],[3.67,2.81,3.12,-1.27,1.27]])
  for(const s of [-1,1]){
    for(const x of [-2.85,2.55]){
      pin('recess',x,2.96,s*1.67,.59,.88,'z')
      pin('steel',x,2.96,s*1.98,.48,.49,'z')
      skin('armor',s,[[x-.64,2.76,3.13,.94,1.83],[x-.34,2.38,3.31,1.14,2.18],[x+.32,2.34,3.27,1.18,2.15],[x+.61,2.76,3.09,.86,1.91]])
    }
    // The armoured lower chine wraps around each load-bearing hip boss.
    skin('armor',s,[[1.34,2.86,3.15,1.18,1.71],[2.14,2.37,3.29,1.43,2.173],[2.68,2.5,3.32,1.53,2.33],[3.41,2.86,3.25,1.02,1.92]])
    skin('armor',s,[[-3.73,2.68,3.18,.88,1.41],[-3.07,2.43,3.32,1.08,2.22],[-2.22,2.54,3.3,1.21,2.15],[-1.41,2.94,3.19,1.14,1.67]])
    skin('steel',s,[[-2.04,2.71,3.25,1.21,1.65],[-.93,2.5,3.14,1.27,1.81],[.76,2.73,3.19,1.33,1.84],[2.17,2.49,3.18,1.31,1.91]])
    skin('armor',s,[[2.95,2.79,3.22,.03,1.35],[3.58,2.77,3.31,.04,1.58],[4.038,3.02,3.25,.08,1.24]])
    if(!far)for(let j=0;j<3;j++)pin('steel',0,2.74+j*.112,s*1.44,.046,3.98,'x')
  }
  pin('recess',0,3.24,0,1.77,.25,'y',1.84,far?16:48)
  target=deck
  pin('steel',0,3.37,0,1.86,.14,'y',1.85,far?16:48)
  if(rail){
    // Backstop stores charge cassettes behind the elevation axle.
    // Split return rails run aft through a removable balance cassette.
    for(const s of [-1,1]){
      skin('steel',s,[[-8.96,4.18,4.76,.27,.54],[-5,4,4.76,.32,.65],[-3.67,3.75,4.92,.39,.97]])
      pin('trim',-6.24,4.84,s*.39,.083,4,'x')
      skin('armor',s,[[-9.27,4.21,4.92,0,.59],[-9.01,3.77,5.18,0,1.06],[-8.02,3.79,5.19,0,1.03],[-7.57,4,4.96,0,.65]])
      if(!far){
        for(const x of [-8.91,-8.46,-8.09])slab('steel',x,4.49,s*.57,.11,1.51,1.03)
        for(let j=0;j<7;j++)pin('brass',-7.51+j*.32,4.53,0,.109,.74,'z')
      }
    }
    skin('steel',1,[[-4.86,3.57,4.36,-1.24,1.24],[-3.44,3.31,4.63,-1.68,1.68],[.78,3.37,4.07,-1.56,1.56],[3.16,3.77,4.09,-.93,.93]])
    for(const s of [-1,1]){
      skin('armor',s,[[-4.71,3.78,4.94,.05,1.39],[-3.6,3.59,5.27,.12,1.59],[-2.38,3.61,5.32,.87,1.74],[-1.19,3.49,5.74,.97,1.92],[.58,3.53,5.54,.94,1.83],[2.53,3.74,4.84,.74,1.16],[3.32,3.96,4.48,.63,.95]])
      pin('steel',-.6,4.83,s*1.06,.78,.59,'z')
      // Pressure vessel lids on the rails, with exposed return runs
      // between them. The charge bus stays visible down the middle.
      skin('steel',s,[[-7.94,4.28,4.92,.43,.75],[-7.11,4.19,4.88,.46,.84],[-4.19,4.01,5.14,.51,1.15]])
      skin('armor',s,[[-8.12,4.43,5.16,.49,.85],[-7.53,4.37,5.03,.42,.99],[-6.91,4.39,4.97,.39,.77]])
      skin('armor',s,[[-5.62,4.21,4.96,.53,.85],[-4.92,4.08,5.21,.51,1.27],[-4.17,3.93,5.22,.48,1.38]])
      skin('steel',s,[[-2.42,4.58,5.27,1.44,1.87],[-1.11,4.09,5.83,1.1,2.09],[.19,4.05,5.61,1.2,2.1],[2.17,4,4.97,.88,1.42]])
      skin('armor',s,[[-2.5,5.07,5.39,1.18,1.84],[-1.63,5.23,5.84,1.16,2.02],[-1.26,5.21,5.98,1.1,2.08]])
      skin('armor',s,[[-1.21,5.17,5.98,1.11,2.09],[-.49,5.28,5.88,1.21,2.17],[-.11,5.08,5.72,1.24,2.13]])
      skin('armor',s,[[.66,4.86,5.52,1.02,1.98],[1.57,4.21,5.31,.93,1.79],[2.93,4.05,4.79,.74,1.21]])
      pin('steel',-.6,4.83,s*1.97,.72,.48,'z',.68,far?10:28)
      pin('recess',-.6,4.83,s*2.215,.56,.05,'z')
      pin('armor',-.6,4.83,s*2.26,.423,.091,'z',.38)
      if(!far){
        for(const z of [.59,.79])pin('trim',-6.28,4.91,s*z,.073,1.88,'x')
        for(let i=0;i<8;i++){
          const a=i*Math.PI*.25
          pin('trim',-.6+.49*Math.sin(a),4.83+.49*Math.cos(a),s*2.25,.042,.07,'z',.04,6)
        }
        for(let i=0;i<5;i++)slab('steel',1.01+i*.161,5.47-i*.041,s*(1.51-i*.047),.094,.101,.442).rotation.z=-.26
      }
      skin('team',s,[[.11,3.54,5.619,.956,1.875],[.61,3.55,5.558,.941,1.838]])
      slab('recess',-2.95,4.385,s*1.64,3.27,1.62,.52)
      for(const x of [-4.1,-3.33,-2.56,-1.79])for(const y of [4.07,4.79]){
        slab('armor',x,y,s*1.93,.694,.639,.51)
        slab('steel',x,y,s*2.197,.47,.34,.055)
        if(!far)slab('brass',x,y,s*2.24,.217,.084,.055)
      }
      slab('recess',-3.73,5.264,s*.69,1.29,.08,.81)
      if(!far)for(let j=0;j<9;j++)slab('steel',-4.26+j*.14,5.334,s*.69,.068,.064,.796)
      pin('steel',-3.81,5.81,s*1.21,.027,1.38)
      slab('glass',3.214,4.18,s*.625,.27,.214,.416)
    }
    return {tub,deck}
  }
  skin('steel',1,[[-4.07,3.59,4.19,-1.16,1.16],[-3.05,3.35,4.36,-1.71,1.71],[.61,3.36,4.02,-1.54,1.54],[3.68,3.43,3.92,-1.05,1.05],[4.14,3.65,3.88,-.79,.79]])
  for(const s of [-1,1]){
    // The structural cheek follows the trunnion down to the rangefinder.
    skin('steel',s,[[-4.05,3.77,5.17,.74,1.53],[-2.36,3.49,5.52,.99,1.88],[-1.19,3.35,5.89,1.11,2.08],[.14,3.21,5.31,1.03,2.34],[1.5,3.23,4.41,.81,2.19],[2.73,3.38,4.04,.73,1.73],[4.16,3.51,4.07,.57,1.21]])
    pin('recess',-.6,4.83,s*1.18,.88,.45,'z')
    pin('trim',-.6,4.83,s*1.02,.714,.067,'z')
    skin('armor',s,[[-4.39,4.29,4.94,.76,1.32],[-4.18,4,5.31,.84,1.59],[-2.51,3.94,5.61,1.06,1.95],[-2.01,4.1,5.8,1.14,2.02]])
    skin('armor',s,[[-1.99,4.09,5.81,1.14,2.01],[-1.53,3.88,6.04,1.11,2.21],[-1.21,3.73,5.96,1.13,2.36]])
    skin(s===-1?'team':'armor',s,[[-1.196,3.73,5.956,1.13,2.36],[-.23,3.58,5.59,1.225,2.49],[.12,3.56,5.39,1.226,2.48]])
    skin('armor',s,[[.14,3.55,5.37,1.22,2.48],[.58,3.56,5.03,1.17,2.43],[1.59,3.59,4.47,.95,2.22],[2.46,3.54,4.23,.81,1.92]])
    skin('armor',s,[[2.48,3.54,4.22,.81,1.91],[3.57,3.52,4.23,.72,1.57],[4.31,3.79,4.13,.58,1.19]])
    skin('armor',s,[[-1.91,3.16,4.04,1.39,1.98],[-.56,2.93,3.87,1.58,2.26],[.25,3.11,3.78,1.74,2.35],[1.54,3.24,3.75,1.35,2.11]])
    skin(s<0?'team':'armor',s,[[-.83,3.072,3.74,1.74,2.261],[.15,3.129,3.679,1.88,2.358],[.32,3.168,3.664,1.92,2.35]])
    skin('armor',s,[[1.21,3.246,3.676,1.32,2.184],[2.17,3.278,3.804,1.23,2.141],[2.64,3.302,3.763,.97,2.018],[3.28,3.364,3.71,.73,1.639]])
    if(!far){
      skin('steel',s,[[.15,3.91,4.335,.63,1.1],[.62,3.92,4.31,.61,.96],[1.579,4.514,4.837,.497,.68],[1.818,4.66,4.84,.417,.579]])
      pin('steel',1.647,4.719,s*.524,.137,.379,'z')
      pin('trim',1.647,4.719,s*.72,.082,.021,'z')
      // Indexed trunnion retainer inside the open recoil channel.
      for(let i=0;i<11;i++){
        const a=i*.225-.89
        const b=attach('steel',new T.BoxGeometry(.127,.094,.179),-.6+Math.cos(a)*.845,4.83+Math.sin(a)*.845,s*.984)
        b.rotation.z=a
      }
      slab('steel',3.737,3.452,s*1.179,.488,.419,.287)
      for(let i=0;i<6;i++)pin('trim',1.624+i*.134,3.43,s*(2.183-i*.008),.036,.052,'z',.036,6)
    }
    // Recessed magazines. Each shell stands behind the retaining lip.
    slab('recess',-2.69,4.22,s*1.98,2.63,1.44,.44)
    slab('steel',-2.73,3.53,s*2.19,2.69,.134,.74)
    slab('steel',-2.73,4.95,s*2.013,2.69,.134,s<0?.316:.74)
    if(s<0)slab('steel',-2.72,4.646,-2.581,2.49,.068,.075)
    for(const x of [-3.99,-1.46])slab('armor',x,4.24,s*2.17,.15,1.49,.79)
    if(s===-1)for(let i=0;i<6;i++){
      const x=-3.714+i*.396
      pin('steel',x,4.04,-2.37,.154,.87)
      pin('brass',x,3.779,-2.37,.161,.085)
      pin('trim',x,4.715,-2.37,.152,.486,'y',.036)
      if(!far)pin('recess',x,4.415,-2.37,.158,.039)
    }else{
      slab('armor',-2.73,4.24,2.276,2.39,1.31,.29)
      slab('recess',-2.76,4.32,2.438,1.78,.76,.04)
      if(!far)for(let i=0;i<14;i++)slab('steel',-3.58+i*.126,4.32,2.472,.056,.716,.078).rotation.z=-.09
    }
    if(!far){
      for(let j=0;j<3;j++)slab('armor',-3.52+j*.781,5.03,s*(s<0?2.02:2.17),.754,.111,s<0?.312:.74)
      slab('recess',1.093,4.06,s*2.325,.67,.31,.063).rotation.y=s*.195
      for(let j=0;j<7;j++)slab('steel',.83+j*.084,4.056,s*(2.421-j*.017),.034,.29,.042).rotation.z=-.12
      for(const x of [-3.93,-1.514])for(const y of [3.68,4.78])pin('trim',x,y,s*2.577,.044,.046,'z',.044,6)
      for(let i=0;i<7;i++)pin('steel',-3.806+i*.359,3.545,s*2.566,.047,.051,'z',.047,6)
      for(const x of [.28,.41,2.28,2.36])pin('recess',x,x>1?3.8:4.74,s*(x>1?1.97:2.457),.039,.049,'z',.039,6)
    }
  }
  // Low optical head, asymmetric apertures beneath a deep protective brow.
  slab('recess',3.95,3.717,-.63,.69,.792,1.27)
  slab('armor',4.076,4.092,-.633,.988,.185,1.48)
  for(const [z,r] of [[-.87,.236],[-.411,.148]]){
    pin('steel',4.292,3.75,z,r,.222,'x')
    pin('recess',4.407,3.75,z,r*.824,.038,'x')
    pin('glass',4.432,3.75,z,r*.687,.036,'x')
    pin('light',4.453,3.757,z,r*.247,.012,'x')
  }
  if(!far){
    // Stencilled number on the angled port recognition panel.
    for(const [digit,cx] of [[6,-.22],[2,-.684]]){
      for(const [j,[dx,dy]] of [[0,.213],[-.131,.11],[.131,.11],[0,0],[-.131,-.11],[.131,-.11],[0,-.213]].entries()){
        if(digit===6?j===1:j===2||j===4)continue
        const h=dx===0,x=cx+dx
        const m=attach('ink',new T.BoxGeometry(h?.245:.063,h?.064:.172,.016),x,4.12+dy,-2.49-Math.min(0,x+.23)*.134)
        m.rotation.y=x<-.23?.134:0
      }
    }
  }
  // Broader trunnion cheeks than the narrow tail fairing.
  for(const o of deck.children){
    const mesh=o as T.Mesh
    if(mesh.position.lengthSq()===0){
      const a=mesh.geometry.attributes.position
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),z=a.getZ(i),y=a.getY(i)
        const spread=T.MathUtils.smoothstep(Math.abs(z),1.1,1.99)
        a.setZ(i,z+Math.sign(z)*spread*(.289-.65*T.MathUtils.smoothstep(-x,2.1,4.28)))
        a.setY(i,y-.204*T.MathUtils.smoothstep(y,4.04,5.92))
      }
      mesh.geometry.computeVertexNormals()
    }else if(Math.abs(o.position.z)>1.8)o.position.z+=Math.sign(o.position.z)*.289
  }
  return {tub,deck}
}
