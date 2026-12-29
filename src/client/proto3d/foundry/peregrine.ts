import * as T from 'three'
import type {Surface} from './hulls.ts'

// The sight, counterweight and fork traverse together. Only the coil pitches
// on the transverse trunnions. All coordinates are fractions of the hull beam.
export function peregrine(far:boolean) {
  const deck=new T.Group(),yoke=new T.Group(),projector=new T.Group()
  const trunnion=new T.Vector3(.153,.062,0)
  const reach=.383
  const n=far?10:24
  function part(group:T.Group,tag:Surface,g:T.BufferGeometry,x=0,y=0,z=0){
    const m=new T.Mesh(g)
    m.position.set(x,y,z);m.name=tag;group.add(m)
    return m
  }
  function tube(group:T.Group,tag:Surface,a:number,b:number,r:number,y=0,z=0,tip=r){
    return part(group,tag,new T.CylinderGeometry(tip,r,b-a,n).rotateZ(-Math.PI/2),(a+b)*.5,y,z)
  }
  type Rib=[number,number,number,number,number?]
  function shroud(group:T.Group,tag:Surface,...ribs:Rib[]){
    const p:number[]=[],idx:number[]=[]
    for(const [x,y,t,w,c=0] of ribs){
      const b=p.length/3,d=Math.min(w*.35,(t-y)*.27)
      for(const [h,l] of [[y,-w+d],[y+d,-w],[t-d,-w],[t,-w+d],[t,w-d],[t-d,w],[y+d,w],[y,w-d]])
        p.push(x,h,c+l)
      if(b)for(let i=0;i<8;i++){
        const a=b+i,q=b+(i+1)%8
        idx.push(a-8,q-8,a,a,q-8,q)
      }
    }
    const e=p.length/3-8
    for(let i=1;i<7;i++)idx.push(0,i+1,i,e,e+i,e+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx)
    const flat=g.toNonIndexed();flat.computeVertexNormals()
    part(group,tag,flat)
  }
  part(deck,'steel',new T.CylinderGeometry(.119,.126,.024,n),0,.006)
  shroud(deck,'recess',[-.218,.012,.053,.051],[-.082,.002,.079,.127],[.084,.01,.069,.118],[.171,.022,.059,.083])
  shroud(deck,'armor',[-.228,.029,.064,.054],[-.096,.016,.115,.109],[.028,.031,.148,.096],[.122,.067,.117,.064])
  shroud(deck,'glass',[.047,.083,.142,.068],[.109,.082,.127,.062],[.152,.082,.101,.049])
  shroud(deck,'armor',[-.064,.129,.146,.068],[.025,.135,.161,.078],[.081,.13,.142,.065])
  for(const s of [-1,1]){
    shroud(deck,'steel',[-.176,.016,.076,.019,s*.081],[-.078,.009,.102,.029,s*.098],
      [.084,.009,.092,.024,s*.094],[.176,.026,.087,.014,s*.078])
    shroud(deck,'armor',[-.089,.043,.111,.029,s*.101],[.006,.042,.122,.027,s*.106],
      [.119,.018,.094,.025,s*.088],[.19,.041,.067,.009,s*.074])
    tube(deck,'steel',.125,.153,.016,.095,s*.024)
    tube(deck,'glass',.153,.158,.013,.095,s*.024)
    tube(deck,'light',.158,.16,.005,.095,s*.024)
    part(deck,'steel',new T.CylinderGeometry(.026,.026,.044,n).rotateX(Math.PI/2),.153,.062,s*.077)
    part(deck,'trim',new T.CylinderGeometry(.013,.013,.007,n).rotateX(Math.PI/2),.153,.062,s*.1)
    if(!far)for(let i=0;i<6;i++)
      part(deck,'recess',new T.BoxGeometry(.009,.003,.066),-.145+.012*i,.102+.0039*i,s*.038).rotation.z=.28
    shroud(yoke,'steel',[-.056,-.031,.033,.021,s*.045],[.058,-.047,.044,.016,s*.054],
      [.241,-.041,.037,.012,s*.052],[.351,-.024,.029,.009,s*.041])
    shroud(yoke,'armor',[-.036,-.019,.041,.018,s*.05],[.027,-.02,.053,.019,s*.054],[.091,-.011,.031,.014,s*.053])
    tube(yoke,'trim',.061,.329,.005,.022,s*.06)
    tube(yoke,'steel',.231,.36,.009,.022,s*.054)
  }
  tube(projector,'recess',-.055,.348,.033)
  tube(projector,'steel',-.034,.082,.042)
  // Exposed copper turns and insulating sleeves between the guide rails.
  const turns=far?6:15
  for(let i=0;i<turns;i++){
    const x=.084+i*.201/turns
    tube(projector,'brass',x,x+.151/turns,.038)
  }
  for(const x of [.076,.287,.328])tube(projector,'steel',x,x+.017,.043)
  tube(projector,'trim',.304,.328,.034)
  tube(projector,'steel',.345,.377,.038,0,0,.031)
  tube(projector,'recess',.377,.38,.024)
  tube(projector,'heat',.38,reach,.01)
  return {deck,yoke,projector,trunnion,reach}
}
