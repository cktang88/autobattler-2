import * as T from 'three'
import type { Surface } from './hulls.ts'

// Heights, aft and fore limits, lateral centre and half-beam in thousandths
// of a frame. Stations define a closed horizontal octagon with pitched sides.
type Section=[number,number,number,number,number]
type P=[number,number,number]
const V=(p:P)=>new T.Vector3(...p).multiplyScalar(.001)

export function mill(target:T.Group,far:boolean,side:number){
  function add(tag:Surface,g:T.BufferGeometry,p:P=[0,0,0]){
    const m=new T.Mesh(g);m.name=tag;m.position.copy(V(p));target.add(m);return m
  }
  function casting(tag:Surface,...rows:Section[]){
    const p:number[]=[],ix:number[]=[]
    // Cut a narrow bevel on exposed plate ends. Follow the slope of
    // each wall so the rim cannot overhang a tapered ankle or wrist.
    if(tag==='armor'&&!far){
      const rim=(a:Section,b:Section):Section[]=>{
        const [h,left,right,z,r]=a
        const d=Math.min(5.5,(right-left)*.08,r*.15,Math.abs(b[0]-h)*.18)
        if(d<1.3)return [a]
        const t=d/Math.abs(b[0]-h)
        return [[h,left+d,right-d,z,r-d],a.map((v,i)=>v+(b[i]-v)*t) as Section]
      }
      const end=rows.length-1
      rows=[...rim(rows[0],rows[1]),...rows.slice(1,end),...rim(rows[end],rows[end-1]).reverse()]
    }
    for(const [h,a,b,z,r] of rows){
      const i=p.length/3,d=Math.min((b-a)*.21,r*.41,35)
      const ring=[[a+d,z-r],[b-d,z-r],[b,z-r+d],[b,z+r-d],[b-d,z+r],[a+d,z+r],[a,z+r-d],[a,z-r+d]]
      if(side<0)ring.reverse()
      for(const [x,c] of ring)p.push(x*.001,h*.001,c*side*.001)
      if(i)for(let j=0;j<8;j++){
        const l=i+j,k=i+(j+1)%8
        ix.push(l-8,l,k,l-8,k,k-8)
      }
    }
    const end=p.length/3-8
    for(let i=1;i<7;i++)ix.push(0,i,i+1,end,end+i+1,end+i)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix)
    const skin=geo.toNonIndexed();skin.computeVertexNormals()
    return add(tag,skin)
  }
  function point([x,y,z]:P):P{return [x,y,z*side]}
  function ram(tag:Surface,a:P,b:P,r:number,tip=r,n=far?7:14){
    const line=V(point(b)).sub(V(point(a)))
    const mesh=add(tag,new T.CylinderGeometry(tip*.001,r*.001,line.length(),n))
    mesh.position.copy(V(point(a))).addScaledVector(line,.5)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize())
    return mesh
  }
  function plate(tag:Surface,p:P,l:number,h:number,w:number){
    return add(tag,new T.BoxGeometry(l*.001,h*.001,w*.001),point(p))
  }
  function pipe(path:P[],r:number){
    if(far)return
    add('rubber',new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>V(point(p)))),12,r*.001,7,false))
  }
  return {casting,ram,plate,pipe}
}

export function heavyMantle(hull:T.Group,id:string,far:boolean,tracked=false){
  if(id!=='warlord'&&id!=='titan')return
  const titan=id==='titan'
  for(const side of [-1,1]){
    const {casting,ram,plate,pipe}=mill(hull,far,side)
    if(titan){
      // The three wing leaves index onto a common torsion tube.
      // Raised yokes stop the ridge short of the forward ranging head.
      ram('steel',[-268,251,267],[211,307,299],29,21)
      for(let i=0;i<3;i++){
        const x=-154+i*148,y=260+i*17,z=278+i*9
        casting('steel',[y-44,x-58,x+43,z+8,34],[y+34,x-53,x+37,z+5,44],[y+59,x-39,x+28,z,31])
        casting('armor',[y+18,x-52,x+49,z+41,54],[y+56,x-44,x+21,z+13,43],[y+73,x-24,x+13,z,18])
        if(!far){
          ram('steel',[x,y+20,z+33],[x,y+20,z+108],24,18)
          ram('trim',[x,y+20,z+107],[x,y+20,z+114],11,10,8)
          pipe([[x-30,y+14,z-39],[x-52,y+32,z-53],[x-92,y+12,z-56],[x-98,y-49,z-12]],7)
        }
      }
      // Bearing and exposed recoil compensator under a high folded mantle.
      ram('steel',[0,126,116],[0,126,421],95,73)
      ram('recess',[0,126,278],[0,126,329],98)
      ram('steel',[0,126,289],[0,126,300],101)
      ram('steel',[-134,109,303],[212,72,401],39,28)
      ram('trim',[161,78,388],[303,tracked?104:64,424],20)
      pipe([[-108,169,201],[-226,101,323],[-99,61,399],[56,84,391]],14)
      casting('steel',[41,-88,144,377,27],[154,-138,191,368,76],[223,-152,96,339,63])
      // On the tracked installation the return run is at y=33. Fold the
      // lower leaves up as a unit, retaining their order and hinge centres.
      const hem=(h:number)=>tracked && h<120?55+(h+120)*65/240:h
      if(tracked){
        // A pair of recovery beams tie the belly pan back into the track
        // boxes. The sockets sit inboard of the turning sprockets.
        casting('steel',[-46,-454,-351,141,119],[9,-472,-346,157,153],[63,-432,-332,149,136])
        casting('armor',[18,-473,-389,154,148],[47,-465,-372,151,148],[73,-418,-352,147,116])
        if(!far){
          plate('recess',[-471,-1,99],15,46,158)
          for(const y of [-15,-3,9])plate('steel',[-479,y,99],9,6,149).rotation.z=.32
          for(const z of [196,239])plate('steel',[-476,-8,z],38,62,13)
          ram('trim',[-487,-8,187],[-487,-8,248],10,10,10)
          plate('glass',[-466,36,216],16,22,93)
          plate('heat',[-475,36,216],5,9,68)
        }
        // Three separate hinged track covers meet the compensator clevis.
        // The knuckle captures the chrome shaft beneath the forward cheek.
        casting('steel',[38,-457,435,448,99],[54,-451,418,448,103],[65,-401,386,448,91])
        for(const [a,b] of [[-463,-167],[-162,99],[104,441]]){
          casting('armor',[49,a,b,449,112],[65,a+9,b-15,451,106],[81,a+24,b-42,448,91])
          if(far)continue
          for(const x of [a+39,b-46]){
            ram('steel',[x-17,57,554],[x+17,57,554],12,12,10)
            plate('steel',[x,71,535],21,21,41)
            ram('trim',[x,81,531],[x,86,531],6,6,6)
          }
        }
        casting('steel',[69,236,397,413,57],[108,273,362,421,51],[158,301,338,419,32])
        ram('steel',[313,108,378],[313,108,489],31)
        ram('trim',[313,108,487],[313,108,493],18,18,10)
        if(!far){
          ram('recess',[313,108,492],[313,108,497],11,11,6)
          for(const z of [353,492]){
            plate('recess',[335,82,z],104,5,47)
            for(let j=0;j<7;j++)plate('steel',[293+j*14,87,z],7,8,43).rotation.z=-.33
          }
          // Return oil runs down to the forward tensioner beneath a
          // perforated step. Two sockets tie the line to the drive case.
          pipe([[310,104,487],[262,91,516],[198,90,539],[164,64,548]],6)
          casting('steel',[16,119,244,541,12],[44,136,267,549,17],[67,142,241,534,22])
          for(const x of [153,224]){
            ram('steel',[x,36,543],[x,36,574],14)
            ram('trim',[x,36,574],[x,36,579],8,8,6)
          }
          plate('recess',[54,72,509],94,19,58)
          for(let j=0;j<6;j++)plate('steel',[16+j*15,82,509],9,11,54).rotation.z=.34
          plate('steel',[428,70,433],37,47,117)
          plate('glass',[448,73,433],7,21,101)
          for(const z of [399,444])plate('light',[453,74,z],4,7,26)
        }
      }
      // Offset overlapping folds. The outer edge drops aft and narrows
      // to a knife, leaving daylight under each shield.
      for(let i=0;i<3;i++){
        const x=206-i*148,y=17-i*22
        const sweep=274-i*23, tip=x-sweep+(tracked?58:0)
        casting('steel',[hem(y-57),tip-223,tip-178,554,12],[hem(y+89),x-171-sweep*.57,x+38-sweep*.57,485,43],[y+230,x-105,x+92,364,61])
        casting('armor',[hem(y-89),tip-235,tip-209,571,4],[hem(y+58),x-183-sweep*.71,x+34-sweep*.71,526,31],[y+169,x-127-sweep*.39,x+96-sweep*.39,463,36],[y+261,x-94,x+136,372,55],[y+296,x-74,x+102,331,39])
        // Outer face splits at the elbow of the fold. Keep a dark
        // rebate between the edge strip and the raised service door.
        const u=x-sweep*.39,v=x-sweep*.71
        casting('steel',[hem(y-25),v-209,v-168,565,7],[hem(y+61),v-151,v-26,553,14],[y+165,u-84,u+36,496,12],[y+237,x-56,x+87,446,11])
        casting('armor',[hem(y+76),v-112,v-31,553,11],[y+143,u-98,u+2,517,13],[y+162,u-72,u+19,508,11])
        casting('armor',[y+175,u-61,u+48,497,11],[y+221,x-69,x+59,459,12],[y+236,x-38,x+77,445,9])
        if(!far){
          ram('steel',[u-29,y+156,481],[u-29,y+156,525],18)
          ram('trim',[u-29,y+156,525],[u-29,y+156,531],11,10,8)
        }
        if(!far){
          // Front ranging array, central coolant intake and rear cable
          // chase each use the fold itself as their support.
          if(i===0){
            casting('steel',[y+184,x-85,x+31,489,15],[y+219,x-51,x+50,466,17])
            plate('glass',[x-2,y+207,482],77,19,8).rotation.x=-side*.53
            for(const k of [-1,0,1])
              ram('steel',[x-2+24*k,y+208,470],[x-2+24*k,y+211,494],8,7,10)
            ram('light',[x+22,y+211,493],[x+22,y+211,495],5,5,10)
          }else if(i===1){
            casting('recess',[y+180,x-105,x-4,500,10],[y+230,x-58,x+42,454,13])
            for(let j=0;j<5;j++){
              const a:P=[x-99+9*j,y+186+10*j,507-9*j]
              ram('steel',a,[a[0]+86,a[1],a[2]],5,5,6)
            }
          }else{
            pipe([[x+4,y+259,419],[x-85,y+211,494],[u-85,y+166,526],[v-108,hem(y+88),565]],7)
            for(const h of [0,1])
              ram('steel',[u-77+h*39,y+168+h*21,495-h*15],[u-77+h*39,y+168+h*21,532-h*15],11)
          }
        }
        if(i===1)casting('team',[hem(y+21),x-294,x-265,552,6],[y+167,x-122,x-91,498,5],[y+260,x+18,x+49,427,5],[y+296,x+5,x+34,374,5])
        if(!far){
          ram('trim',[x-133-sweep*.74,hem(y+49),538],[x-73-sweep*.39,y+163,491],5)
          ram('steel',[x-74-sweep*.39,y+164,489],[x-36,y+238,432],7)
          for(let k=0;k<5;k++)plate('steel',[x-54+k*17,y+286,369],10,16,57).rotation.x=side*.43
        }
      }
      // A stepped drive shroud occupies the front third, terminating
      // in a separate ranging head. The folded return leaves remain
      // exposed behind the upper trunnion rather than sharing one edge.
      casting('steel',[71,148,348,368,46],[174,133,382,394,59],[249,152,356,384,43])
      casting('armor',[153,233,441,426,23],[243,176,399,413,48],[285,159,323,394,35],[302,164,259,376,22])
      casting('steel',[104,170,361,437,19],[166,124,364,443,27],[216,129,323,423,28])
      ram('steel',[223,218,352],[223,218,441],42)
      ram('trim',[223,218,432],[223,218,453],26)
      ram('recess',[223,218,450],[223,218,455],17)
      if(!far){
        for(const x of [-179,-33,112]){
          // Raised seams and inboard latch plates over the leaf joints.
          plate('steel',[x,286+(x+33)*.15,346],12,18,63).rotation.x=.27*side
          ram('trim',[x,287+(x+33)*.15,341],[x,301+(x+33)*.15,341],6,6,6)
        }
        for(const y of [112,151]){
          ram('steel',[29,y,448],[167,y,463],14,14,10)
          ram('trim',[163,y,463],[282,y+12,453],9,9,10)
          ram('steel',[251,y+9,456],[317,y+11,435],13,16,10)
        }
        pipe([[293,169,406],[352,136,402],[328,97,391],[243,79,412]],9)
        casting('steel',[232,305,372,396,22],[256,282,358,397,17],[268,287,316,402,11])
      }
      ram('steel',[174,138,331],[305,138,331],36)
      ram('glass',[305,138,331],[311,138,331],28)
      ram('heat',[311,138,331],[316,138,331],14)
    }else{
      // Exposed gearbox under three overhanging leaves stepped outwards
      // from the gun plate. The two pierced ribs follow the outer rake.
      ram('steel',[0,144,97],[0,144,313],62)
      ram('recess',[0,144,119],[0,144,169],78)
      ram('trim',[0,144,144],[0,144,153],80)
      ram('steel',[26,146,253],[76,113,378],76,51)
      ram('recess',[26,148,266],[32,143,282],77)
      casting('steel',[59,-88,117,337,32],[104,-119,175,314,88],[186,-138,135,306,78],[219,-118,83,295,51])
      casting('armor',[146,83,215,218,31],[171,41,237,226,56],[236,22,146,254,54],[266,-34,81,251,44])
      casting('steel',[11,34,169,444,36],[72,-75,177,404,63],[109,-118,146,383,62])
      casting('armor',[-16,88,184,488,11],[26,15,196,467,24],[72,-94,214,431,34],[108,-121,166,406,36],[126,-114,111,393,28])
      // Each upper strip bends over its own crest with a short return lip.
      for(let i=0;i<3;i++){
        const x=158-i*98,y=7-i*6,z=3-i*7
        casting('steel',[58+y,x-51,x+63,446+z,12],[123+y,x-65,x+51,406+z,32],[181+y,x-72,x+43,364+z,43],[197+y,x-67,x+19,342+z,44])
        casting('armor',[69+y,x-49,x+62,455+z,9],[123+y,x-59,x+47,427+z,18],[171+y,x-63,x+44,391+z,22],[221+y,x-75,x+33,321+z,43],[236+y,x-61,x+17,305+z,33])
        if(i===1)casting('team',[104+y,x-16,x+9,451+z,6],[129+y,x-17,x+8,444+z,5],[176+y,x-19,x+6,406+z,5],[225+y,x-26,x-1,353+z,7],[235+y,x-26,x-1,336+z,6])
        if(!far)for(const dx of [-32,27]){
          ram('steel',[x+dx,113+y,424+z],[x+dx,125+y,448+z],6,5,6)
          ram('steel',[x+dx-16,187+y,359+z],[x+dx-16,198+y,381+z],5,5,6)
        }
      }
      // Paired flywheel packs bridge the counterweight and the outer
      // bearing. A removable fairing leaves the axle caps in the clear.
      casting('steel',[105,-349,-105,333,36],[194,-305,-79,304,69],[247,-277,-147,281,55])
      casting('armor',[175,-372,-196,317,23],[232,-321,-141,299,61],[273,-266,-169,266,58],[296,-233,-181,248,36])
      ram('steel',[-207,239,266],[-207,296,266],52,48,far?10:24)
      ram('recess',[-207,296,266],[-207,303,266],41)
      ram('armor',[-207,303,266],[-207,309,266],28,25)
      ram('steel',[-213,209,268],[-69,218,264],28,17)
      if(!far){
        ram('trim',[-207,309,266],[-207,314,266],11,10,8)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3,x=-207+35*Math.sin(a),z=266+35*Math.cos(a)
          ram('steel',[x,301,z],[x,308,z],5,5,6)
        }
        for(const z of [217,238]){
          ram('steel',[-202,236,z],[-111,259,z],12,12)
          ram('trim',[-113,258,z],[-23,240,z],7)
          ram('steel',[-32,244,z],[-3,228,z],12)
        }
      }
      // Counterbalance pack, with its rails staggered behind the
      // weapon bearing. Cover the feed elbow, not the barrel path.
      casting('steel',[87,-264,-59,305,54],[172,-279,-83,324,44],[213,-218,-107,318,32])
      casting('armor',[125,-331,-157,351,16],[183,-285,-102,361,41],[236,-224,-88,341,43],[242,-198,-117,334,32])
      ram('steel',[-279,143,322],[-236,143,322],36,37)
      ram('recess',[-286,143,322],[-277,143,322],29)
      if(!far){
        ram('steel',[-218,212,314],[-158,214,314],23)
        for(let j=0;j<4;j++)plate('steel',[-196+j*18,244,337],10,8,51).rotation.z=-.21
        pipe([[-181,165,358],[-169,127,408],[-74,116,397],[-52,139,355]],9)
        ram('steel',[-239,167,107],[-239,167,191],23)
        ram('steel',[-242,149,83],[-242,258,83],18)
        for(const x of [-101,-44]){
          ram('steel',[x,139,22],[x,167,175],21)
          ram('trim',[x,149,77],[x,153,96],23,23,10)
        }
        pipe([[-374,228,147],[-357,234,94],[-259,246,61],[-168,223,91],[-64,176,133]],12)
        pipe([[-148,147,251],[-188,76,257],[-69,62,294],[-26,91,288]],11)
        pipe([[-169,126,195],[-196,51,181],[14,61,219],[52,74,232]],8)
      }
    }
  }
}

// Four-bar legs hang from transverse final drives. Keep rigid parts local
// to the animated hip so the return hose and piston stay registered in gait.
export function heavyLegs(titan:boolean,far:boolean){
  const base=new T.Group()
  for(const side of [-1,1]){
    const s=side, stance=titan?175:183, upper=mill(base,far,s)
    const limb=new T.Group()
    limb.name='limb'
    limb.position.z=s*stance*.001
    if(!titan)limb.position.y=-.133
    limb.rotation.y=-s*(titan?.052:.009)
    base.add(limb)
    const {casting,ram,plate,pipe}=mill(limb,far,s)
    const step=s*(titan?94:73)
    const kx=titan?137+step*.3:-298+step*.37, ky=titan?-291:-214, kz=titan?138:242
    const ax=titan?-52+step:-58+step, ay=titan?-678:-542, az=titan?201:273
    const sole=ay-(titan?113:109)
    const hip:P=[0,0,0],knee:P=[kx,ky,kz],ankle:P=[ax,ay,az]
    function at(a:P,b:P,t:number,dx=0,dz=0):P{
      return [a[0]+(b[0]-a[0])*t+dx,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t+dz]
    }
    function actuator(a:P,b:P,r:number){
      ram('trim',a,b,r*.58)
      ram('steel',a,at(a,b,.55),r)
      ram('recess',at(a,b,.51),at(a,b,.59),r*1.12)
      ram('steel',at(a,b,.896),b,r*.91)
      if(!far){
        ram('brass',at(a,b,.56),at(a,b,.58),r*1.134)
        ram('trim',at(a,b,.097),at(a,b,.148),r*1.026)
      }
    }
    function axle([x,y,z]:P,r:number,w:number){
      const course=(tag:Surface,a:number,b:number,k:number,n=far?10:22)=>
        ram(tag,[x,y,z+a*w],[x,y,z+b*w],r*k,r*k,n)
      course('recess',-1,1,1)
      course('steel',.75,1.13,.907)
      course('armor',1.12,1.16,.783)
      course('steel',1.15,1.19,.499,10)
      course('recess',1.18,1.21,.329)
      if(far)return
      course('trim',1.19,1.24,.201,8)
      course('steel',-1.1,-.92,.804)
      for(let j=0;j<8;j++){
        const a=Math.PI*j/4,u=x+r*.637*Math.cos(a),v=y+r*.637*Math.sin(a)
        ram('trim',[u,v,z+w*1.145],[u,v,z+w*1.199],r*.068,r*.068,6)
      }
    }
    if(titan){
      upper.ram('steel',[0,0,0],[0,0,stance],68)
      upper.ram('recess',[0,0,86],[0,0,stance-84],91)
      upper.casting('steel',[-91,-82,59,66,66],[-42,-168,127,83,85],[43,-178,169,79,78],[82,-118,97,58,58])
      upper.casting('armor',[-31,-102,106,57,52],[21,-176,172,88,84],[51,-128,185,97,61])
      upper.pipe([[-87,44,10],[-171,2,91],[-134,-25,151],[-15,2,183]],13)
    }else{
      // The drop box carries the hip spindles below the armoured keel.
      upper.casting('steel',[-225,-27,39,18,18],[-155,-69,85,33,33],[-87,-103,73,52,52],[-21,-78,52,51,51])
      upper.casting('armor',[-214,24,62,16,16],[-132,46,101,27,27],[-93,49,89,31,31])
      upper.ram('recess',[0,-91,0],[0,61,0],76)
      upper.ram('steel',[0,-77,0],[0,-51,0],87)
      upper.ram('trim',[0,-42,0],[0,-33,0],77)
      upper.ram('steel',[0,-133,24],[0,-133,181],42)
      upper.ram('trim',[0,-133,66],[0,-133,124],36)
      upper.ram('steel',[0,-133,59],[0,-133,79],49)
      upper.ram('trim',[54,-151,43],[86,-176,199],11)
      upper.ram('steel',[65,-160,102],[86,-176,199],18)
      upper.pipe([[-72,-61,21],[-109,-97,59],[-84,-161,127],[-6,-164,166]],8)
    }
    axle(hip,titan?103:79,titan?104:73)
    axle(knee,titan?89:72,titan?104:78)
    axle(ankle,titan?69:61,titan?95:83)
    ram('steel',hip,knee,titan?73:51)
    ram('recess',knee,ankle,titan?55:33)
    for(const dir of [-1,1]){
      actuator(at(hip,knee,.03,titan?-58:74,dir*65),at(hip,knee,.98,titan?-65:63,dir*58),23)
      actuator(at(knee,ankle,.023,titan?-81:-53,dir*57),at(knee,ankle,.982,titan?-42:-43,dir*51),titan?24:18)
      ram('steel',at(knee,ankle,.134,19,dir*52),at(knee,ankle,.945,10,dir*43),titan?28:17)
    }
    if(titan){
      // Castellated thigh, deep forward knee and segmented descending greave.
      casting('steel',[-229,kx-24,kx+58,kz-18,70],[-144,-29,174,85,98],[-81,-79,145,51,114],[-13,-49,87,0,87])
      casting('armor',[-218,kx-25,kx+63,kz-18,76],[-155,-27,179,86,105],[-129,-31,177,81,104])
      casting('armor',[-118,-43,171,69,108],[-82,-84,148,51,119],[-13,-53,90,0,92])
      actuator([2,-57,128],[kx-35,ky+22,kz+93],18)
      ram('steel',[19,-64,117],[19,-64,173],31,29)
      ram('trim',[19,-64,173],[19,-64,181],16,14,10)
      pipe([[46,-94,139],[82,-119,205],[kx+19,ky+122,kz+89],[kx+31,ky+43,kz+59]],10)
      casting('steel',[-169,39,121,144,13],[-62,-41,114,144,17],[-32,-29,58,112,12])
      casting('armor',[ky-103,kx+7,kx+65,kz,75],[ky-34,kx-19,kx+111,kz,108],[ky+33,kx-22,kx+123,kz,103],[ky+101,kx-27,kx+65,kz,81])
      casting('steel',[ky-77,kx+61,kx+89,kz,39],[ky-21,kx+99,kx+128,kz,56],[ky+41,kx+99,kx+128,kz,54],[ky+68,kx+79,kx+103,kz,44])
      plate('recess',[kx+126,ky+11,kz],8,38,83)
      if(!far)for(let j=-1;j<=1;j++)plate('steel',[kx+132,ky+11+j*11,kz],9,5,78).rotation.z=-.24
      for(let j=0;j<3;j++){
        const [x,y,z]=at(knee,ankle,.78-j*.211),r=76+13*j
        casting('steel',[y-54,x-19,x+74,z,r-28],[y+49,x+14,x+124,z,r-6])
        casting('armor',[y-57,x+16,x+74,z,r-17],[y-33,x+3,x+114,z,r],[y+28,x+18,x+135,z,r+4],[y+45,x+36,x+128,z,r])
        if(j===1)casting('team',[y-22,x+103,x+119,z,52],[y-4,x+108,x+125,z,59])
        if(!far){
          // Each overlapping greave carries its own recessed step and grab bar.
          plate('recess',[x+65,y,z+r+1],63,27,10)
          plate('steel',[x+65,y-13,z+r+6],67,7,16)
          for(const dx of [34,96])
            ram('steel',[x+dx,y+11,z+r-4],[x+dx,y+11,z+r+17],6,6,8)
          ram('trim',[x+34,y+11,z+r+17],[x+96,y+11,z+r+17],4,4,8)
        }
        if(!far)for(const d of [-1,1])ram('trim',[x+99,y-21,z+d*(r-27)],[x+126,y-21,z+d*(r-27)],6,6,6)
      }
      pipe([[-62,28,42],[-164,-54,72],[kx-161,ky+61,kz+92],[kx-46,ky,kz+78]],11)
    }else{
      // Armoured upper thigh slopes aft. Two links leave a through-slot
      // for the shin jack and a clear gap between the heel and the hock.
      casting('steel',[ky-29,kx-16,kx+67,kz,52],[ky+41,kx-42,kx+155,kz-48,66],[-28,-238,64,44,83],[44,-167,82,17,69])
      casting('armor',[ky+28,kx-11,kx+114,kz-25,57],[-83,-241,-27,109,76],[13,-155,87,38,85],[64,-106,86,14,72],[77,-71,41,11,46])
      casting('armor',[-159,-239,-134,209,49],[-74,-221,22,126,46],[7,-182,83,103,42],[46,-139,51,84,29])
      casting('armor',[-165,-46,44,112,24],[-112,-71,97,104,51],[-46,-105,131,85,62],[23,-86,109,62,46],[49,-63,81,49,38])
      casting('steel',[-118,61,77,86,35],[-46,103,144,65,53],[8,86,133,61,48])
      casting('armor',[-42,-158,89,48,74],[39,-103,74,35,72],[67,-64,35,31,51])
      if(!far){
        for(let i=0;i<4;i++)plate('steel',[-51+i*16,64,74],8,9,43).rotation.z=-.23
        for(const x of [-63,18])ram('trim',[x,-57,128],[x,-57,151],6,6,6)
      }
      actuator([kx+71,ky+51,kz],[ax+72,ay+25,az],24)
      for(const dir of [-1,1]){
        const z=dir*64
        actuator(at(knee,ankle,.085,15,z),at(knee,ankle,.921,31,z),20)
        ram('steel',at(knee,ankle,.067,-27,z),at(knee,ankle,.86,-35,z),15)
      }
      // A dogleg returns the ankle under the turret bearing. Build the
      // greave on the link itself so each offset foot keeps its own rake.
      const [mx,my,mz]=at(ankle,knee,.36)
      casting('steel',[ay+22,ax-57,ax+65,az,62],[my,mx-48,mx+72,mz,73],[my+64,mx-73,mx+24,mz-21,49])
      casting('armor',[ay+29,ax-35,ax+56,az,51],[my,mx-16,mx+99,mz,72],[my+43,mx-38,mx+64,mz-16,61],[my+92,mx-85,mx-4,mz-33,35])
      casting('armor',[ky-79,kx-36,kx+89,kz+34,55],[ky-21,kx-99,kx+37,kz,81],[ky+47,kx-81,kx+34,kz-11,76],[ky+96,kx-36,kx+75,kz-28,47])
      casting('team',[my-6,mx+95,mx+102,mz,38],[my+9,mx+87,mx+96,mz-3,43])
      pipe([[-81,-7,61],[-134,-112,183],[kx+67,ky-3,kz+98],[mx+27,my,mz+79],[ax+47,ay+31,az+72]],9)
    }
    rockerFoot(limb,s,far,titan?'titan':'warlord',[ax*.001,ay*.001,s*az*.001],(ay-sole)*.001/.59)
  }
  return base
}

// A low walking beam between two toe carriers and a trailing heel. The
// ankle is the origin. Steel stops and tread inserts sit below the cast
// carriers so the painted leading edges never touch the road.
export function rockerFoot(parent:T.Group,side:number,far:boolean,model:string,
    ankle:number[],width:number){
  const body=new T.Group()
  body.position.fromArray(ankle)
  body.scale.setScalar(width)
  parent.add(body)
  const {casting,ram,pipe}=mill(body,far,side)
  const compact=model==='warlord',wide=model==='monolith',long=model==='lance'
  const heel=compact?728:long?1050:wide?1180:900
  const gauge=compact?286:wide?342:long?295:312
  const beam=wide?228:long?195:compact?176:191
  // Each station describes the profile of a forged rail normal to its
  // length. Unequal bevels turn the leading edge up into a skid.
  type Rib=[x:number,floor:number,top:number,centre:number,radius:number]
  function rail(tag:Surface,...rows:Rib[]){
    const points:number[]=[],indices:number[]=[]
    for(const [x,a,b,z,r] of rows){
      const bevel=Math.min((b-a)*.32,r*.49)
      const ring=[[a,z-r+bevel],[a+bevel,z-r],[b-bevel,z-r],[b,z-r+bevel],
        [b,z+r-bevel],[b-bevel,z+r],[a+bevel,z+r],[a,z+r-bevel]]
      if(side<0)ring.reverse()
      const start=points.length/3
      for(const [y,c] of ring)points.push(x*.001,y*.001,side*c*.001)
      if(start)for(let i=0;i<8;i++){
        const a=start+i,b=start+(i+1)%8
        indices.push(a-8,b-8,b,a-8,b,a)
      }
    }
    const end=points.length/3-8
    for(let i=1;i<7;i++)indices.push(0,i+1,i,end,end+i,end+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(indices)
    const skin=g.toNonIndexed()
    skin.computeVertexNormals()
    const mesh=new T.Mesh(skin)
    mesh.name=tag
    body.add(mesh)
  }
  // Rocker shaft and the relieved web behind it.
  ram('recess',[0,0,-476],[0,0,476],312,312,far?10:24)
  casting('steel',[-389,-417,384,0,358],[-303,-517,473,0,414],[-119,-386,354,0,428],[81,-211,189,0,331])
  const rear=beam*1.86
  rail('steel',[-heel-20,-434,-326,0,rear*.77],[-heel+84,-486,-241,0,rear],
    [-426,-481,-169,0,rear*.938],[-131,-372,-29,0,340])
  rail('armor',[-heel+25,-339,-272,0,rear*.804],[-heel+127,-327,-163,0,rear*.93],
    [-465,-287,-122,0,rear*.75],[-254,-184,-74,0,229])
  rail('rubber',[-heel,-525,-459,0,rear*.828],[-heel+64,-590,-442,0,rear*.91],
    [-514,-590,-447,0,rear*.86],[-408,-514,-435,0,rear*.746])
  ram('steel',[-239,-187,-gauge-beam],[-239,-187,gauge+beam],123)
  ram('steel',[371,-184,-gauge-beam],[371,-184,gauge+beam],149)
  for(const d of [-1,1]){
    const z=d*gauge, end=z+d*(wide?83:109)
    const tip=(compact?1225:long?1552:wide?1338:1350)-(d>0?(long?189:123):0)
    const edge=z+d*beam
    // The shorter outboard shoe clears the inside of the neighbouring
    // lane. The long medial skid bears the initial load when landing.
    rail('steel',[165,-354,-169,z,beam*.65],[353,-441,-53,z,beam],
      [651,-473,-119,z+d*39,beam*.99],[tip-155,-479,-243,end,beam*.91],
      [tip,-409,-368,end,beam*.68])
    const crest=tip-317
    rail('armor',[394,-207,-121,z,beam*.74],[518,-218,-34,z+d*18,beam*.923],
      [crest,-345,-132,end-d*26,beam*.927])
    // Matte anti-scuff insert behind the bumper, clear of the cover hinge.
    rail('recess',[crest+5,-342,-135,end-d*26,beam*.924],[tip-201,-341,-185,end,beam*.842],
      [tip-138,-332,-237,end,beam*.723],[tip-90,-331,-312,end,beam*.594])
    const mid=(tip+353)/2
    rail('rubber',[248,-501,-428,z,beam*.72],[332,-590,-417,z,beam*.921],
      [mid-21,-590,-452,z+d*53,beam*.966],[mid,-527,-429,z+d*57,beam*.904])
    rail('rubber',[mid+11,-526,-447,z+d*63,beam*.896],[mid+42,-590,-436,z+d*65,beam*.973],
      [tip-135,-590,-448,end,beam*.95],[tip-12,-476,-401,end,beam*.691])
    // A dark replaceable bumper wraps around the end of the load rail.
    rail('rubber',[tip-151,-511,-332,end,beam*.96],[tip-81,-493,-298,end,beam*.875],
      [tip-38,-477,-308,end,beam*.853],[tip-11,-462,-333,end,beam*.777],
      [tip+13,-432,-392,end,beam*.713])
    // Forks fit around the journal; neither toe shares a top plate.
    casting('armor',[-328,-316,462,z,beam*.748],[-211,-307,488,z,beam*.903],
      [2,-224,314,z,beam*.872],[176,-132,161,z,beam*.739])
    ram('armor',[0,0,z],[0,0,edge+d*29],292,246,far?9:20)
    ram('steel',[0,0,edge+d*22],[0,0,edge+d*66],201,191,far?9:20)
    if(far)continue
    ram('recess',[0,0,edge+d*61],[0,0,edge+d*77],153,148,16)
    ram('steel',[0,0,edge+d*70],[0,0,edge+d*91],98,91,10)
    ram('trim',[0,0,edge+d*90],[0,0,edge+d*98],43,39,6)
    for(const [x,y] of [[-239,-187],[371,-184]]){
      ram('recess',[x,y,edge-d*12],[x,y,edge+d*16],98)
      ram('steel',[x,y,edge+d*15],[x,y,edge+d*38],74,63,10)
      ram('trim',[x,y,edge+d*35],[x,y,edge+d*42],27,25,6)
    }
    // A short check ram bridles each toe separately. Its rod enters
    // the sleeve behind a bronze wiper, just above a cast reinforcing rib.
    const q=z+d*16
    ram('steel',[126,84,q],[475,16,q],67,57)
    ram('brass',[443,23,q],[486,14,q],61)
    ram('trim',[473,17,q],[609,-5,q],32)
    ram('steel',[609,-5,q-109],[609,-5,q+109],59)
    for(const sign of [-1,1]){
      const c=q+sign*93
      rail('steel',[487,-139,-59,c,27],[562,-107,35,c,28],
        [622,-118,48,c,31],[712,-178,-63,c,24])
      ram('recess',[609,-5,c+sign*22],[609,-5,c+sign*38],36)
      ram('trim',[609,-5,c+sign*37],[609,-5,c+sign*44],21,19,6)
    }
    // The inspection cover follows the falling crown. A raised lip carries
    // the countersunk heads out of the path of the check ram.
    const hTop=(x:number)=>-34-(x-518)*98/(crest-518)
    const a=648,b=crest+22,c=end-d*37
    rail('recess',[a,hTop(a)-32,hTop(a)+17,c,beam*.607],
      [b,hTop(b)-34,hTop(b)+17,c,beam*.607])
    rail('steel',[a+19,hTop(a+19)-11,hTop(a+19)+28,c,beam*.527],
      [b-19,hTop(b-19)-11,hTop(b-19)+28,c,beam*.527])
    for(const sign of [-1,1]){
      const edge=c+sign*beam*.481
      rail('armor',[a+28,hTop(a+28)+9,hTop(a+28)+34,edge,19],
        [b-28,hTop(b-28)+9,hTop(b-28)+34,edge,19])
      for(const x of [a+54,b-54]){
        const z=c+sign*beam*.303,y=hTop(x)+27
        ram('recess',[x,y-16,z],[x,y+11,z],24,22,10)
        ram('steel',[x,y+9,z],[x,y+17,z],14,14,6)
      }
      ram('steel',[tip-224,-214,end+sign*beam*.373],[tip-207,-174,end+sign*beam*.373],21,19,10)
      ram('recess',[tip-209,-178,end+sign*beam*.373],[tip-204,-169,end+sign*beam*.373],13,13,6)
    }
    rail('steel',[532,-188,-77,z+d*141,34],[693,-217,-126,z+d*175,45],[tip-164,-324,-255,end+d*(beam*.68),29])
    for(const x of [tip-198,tip-332]){
      ram('recess',[x,-308,end+d*beam*.71],[x,-308,end+d*beam*.957],26,24,8)
      ram('steel',[x,-308,end+d*beam*.941],[x,-308,end+d*beam*.985],16,14,6)
    }
    const h=-heel+177
    ram('steel',[h,-222,d*rear*.48],[h,-222,d*rear*.987],91,85)
    ram('recess',[h,-222,d*rear*.97],[h,-222,d*rear*1.02],62)
    ram('trim',[h,-222,d*rear],[h,-222,d*rear*1.03],31,29,8)
    pipe([[h,-217,d*rear*.83],[h+98,-142,d*rear*.96],[-357,-112,d*412],[-212,-85,d*406]],17)
    if(d>0)for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=174*Math.cos(a),y=174*Math.sin(a)
      ram('steel',[x,y,edge+59],[x,y,edge+83],14,13,6)
    }
  }
}
