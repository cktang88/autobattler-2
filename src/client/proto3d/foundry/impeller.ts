import * as T from 'three'

// Shared duct seats, in normalized hull coordinates. Flight decks flare
// outboard towards the bow. Keep each rotor on that deck's centreline.
export const peregrineDuct = {x:-.385,z:.441,y:.427,r:.176}
export const carrierDeck = (x:number)=>.303+.176*x
export const carrierDucts = [-.239,.136].map(x=>({x,z:carrierDeck(x)+.052,y:.199,r:.074}))

// The lip and nose cone stay bolted to the flight deck. The opposing
// impellers have mirrored pitch so their outflows point the same way.
export function liftFans(id:string,body:T.Group,L:number,H:number,W:number,
  bake:(key:string,source:T.Group,parent:T.Group,x:number,y:number,z:number)=>void) {
  const ducts=id==='carrier'?carrierDucts:id==='saucer'?[peregrineDuct]:undefined
  if(!ducts)return
  const pivots:T.Group[]=[]
  for(const {x,y,z,r} of ducts)for(const sign of [-1,1]){
    const pivot=new T.Group(), blades=new T.Group()
    pivot.name='rotor'
    pivot.position.set(x*L,y*H,sign*z*W)
    body.add(pivot)
    // Twisted airfoil. Sweep the tips back and reduce pitch outboard.
    const verts:number[]=[]
    for(let i=0;i<9;i++){
      let prev:T.Vector3[]=[]
      for(const [radius,lag,width,drop] of [[.206,0,.423,.014],[.46,.061,.385,.012],[.71,.174,.32,.009],[.805,.272,.266,.007]]){
        const ring=[[-.5,.5],[.5,-.5],[.44,-.66],[-.48,.26]].map(([u,v])=>{
          const a=sign*(2*Math.PI*i/9+lag+u*width)
          return new T.Vector3(radius*Math.cos(a),.027+v*drop,radius*Math.sin(a))
        })
        const face=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{
          for(const v of sign===1?[a,b,c]:[c,b,a])verts.push(v.x,v.y,v.z)
        }
        if(prev.length)for(let j=0;j<4;j++){
          const k=(j+1)%4
          face(prev[j],prev[k],ring[j]);face(ring[j],prev[k],ring[k])
        }
        prev=ring
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g)
    mesh.name='steel'
    blades.add(mesh)
    bake('impeller'+pivots.length,blades,pivot,r*L,H,r*L)
    pivots.push(pivot)
  }
  return (time:number)=>{
    for(let i=0;i<pivots.length;i++)pivots[i].rotation.y=time*(i%2?-1:1)*(id==='carrier'?17:27)
  }
}
