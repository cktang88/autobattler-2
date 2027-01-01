import * as T from 'three'

type Axle='load'|'drive'|'idler'
type Plug=(shape:T.BufferGeometry,tag:string,angle:number,distance:number,depth:number,r:number,h:number)=>T.Mesh

// A dished pressing transfers load from the replaceable rim to the
// bearing carrier. The cutouts run all the way down to the back plate.
// Author the face around +Y, in units of the road wheel's radius.
function web(count:number,heavy:boolean){
  const vertices:number[]=[],indices:number[]=[]
  const pitch=2*Math.PI/count
  // Seat the whole outer chord under the rolled lip, including the
  // midpoint on the wider Warden spokes.
  const rim=.736/Math.cos(.453*pitch)
  const rows=[
    [.36,.148,.47],[.482,.152,.398],[.627,.091,heavy?.33:.313],[rim,.039,.453],
  ]
  for(let j=0;j<count;j++){
    const mid=j*pitch+Math.PI/2
    for(const [i,[radius,height,width]] of rows.entries()){
      const k=vertices.length/3
      for(const side of [-1,1]){
        const angle=mid+pitch*side*width
        const x=radius*Math.sin(angle),z=radius*Math.cos(angle)
        vertices.push(x,height,z,x,-.046,z)
      }
      if(i){
        // Top and both returns into the drain opening. The hub and
        // tire rim pick up the unfinished ends of the stamping.
        indices.push(k-4,k,k-2,k,k+2,k-2,
          k-3,k,k-4,k-3,k+1,k,
          k-2,k+2,k-1,k+2,k+3,k-1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Share the same three stampings across both bogies. A smooth idler
// tensions the front, while the rear carries the final reduction bell.
export function crawlerHubs(heavy:boolean) {
  const lathe=(n:number,profile:number[][])=>
    new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n)
  const rim=lathe(heavy?20:16,[[.916,-.047],[.924,.009],[.85,.081],[.762,.084],[.706,.044]])
  const carrier=lathe(heavy?16:14,[[.446,.03],[.433,.161],[.352,.203],[.237,.207],[.211,.136]])
  const seal=new T.CylinderGeometry(.79,1,1,8)
  const bolt=new T.CylinderGeometry(.81,1,1,6)
  const channels={load:heavy?6:5,idler:heavy?7:6,drive:8}
  const plates={load:web(channels.load,heavy),idler:web(channels.idler,heavy),drive:web(channels.drive,heavy)}
  return (kind:Axle,plug:Plug,side:number,phase:number)=>{
    const drive=kind==='drive'
    plug(rim,kind==='load'?'wheel':'steel',0,0,0,1,1)
    // Clock each web and its bolts together. The far truck is mirrored
    // about the hull, so its local spindle points the opposite way.
    plug(plates[kind],drive?'steel':heavy?'blued':'wheel',0,0,0,1,1).rotateY(side*phase)
    plug(carrier,drive?'wheel':'steel',0,0,0,drive?1.12:1,drive?1.22:1)
    plug(seal,'recess',0,0,.085,drive?.257:.226,drive?.316:.24)
    plug(bolt,'wheel',0,0,drive?.232:.194,drive?.141:.132,.071).rotateY(side*phase)
    const n=channels[kind]
    for(let i=0;i<n;i++){
      const angle=phase+i*2*Math.PI/n
      plug(bolt,i?'wheel':'steel',angle,.543,.124,drive?.059:.067,.073)
    }
  }
}
