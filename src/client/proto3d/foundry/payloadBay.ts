import * as T from 'three'
import type {Surface} from './hulls.ts'

interface BayTools {
  mesh:(tag:Surface,geometry:T.BufferGeometry,x:number,y:number,z:number)=>T.Mesh
  plate:(tag:Surface,a:number,b:number,y:number,z:number,h:number,w:number,
    taper?:number,rake?:number,cut?:number)=>T.Mesh
  tube:(tag:Surface,a:number,b:number,y:number,z:number,r:number,front?:number,n?:number)=>T.Mesh
}

// A fixed weapons bay is in pitch space, the same frame as the release
// slippers. The door pivots sit outside the folded tail and below the
// widest part of the load. Keep the service pose open in the hangar.
export function payloadBay({plate,tube,mesh}:BayTools,far:boolean,r:number,tail:number,cluster:boolean){
  const half=cluster?.277:r+.095
  const y=-r-.044, start=tail-.239, end=1.043
  const width=half-.009
  const roof=r+.367
  const h=roof-y
  // An open shadow box returns into the airframe. The end bulkheads sit
  // beyond the fins and the nose so the payload has a clear escape path.
  plate('recess',start-.038,end+.026,r+.146,0,.049,half*2+.024)
  for(const s of [-1,1]){
    const z=half*s
    const x=s<0?start-.035:end+.025
    plate('steel',x-.02,x+.02,(roof+y)*.5,0,h,2*half+.028,.924)
    plate('recess',start-.036,end+.033,(roof+y)*.5,z+.011*s,h,.036,.966)
    // A flaring chine runs from the exposed hinge up into the skin of
    // the airframe. Each outer cheek uses this same curved datum for
    // the access panels and the stepped return on its forward edge.
    function cheek(tag:Surface,lo:number,hi:number,bottom:number,top:number,offset:number,steps:number){
      const p:number[]=[],ix:number[]=[]
      const stride=steps+1
      const rows=far?1:4
      for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
        const a=lo+(hi-lo)*i/steps,v=bottom+(top-bottom)*j/rows
        const sweep=v*v*(.28*a-.109)+.066*v-.024
        const width=.032+v*v*.08+Math.sin(Math.PI*a)*(.025+.022*v)
        p.push(start-.021+a*(end-start+.088)+sweep,y+.005+v*h,z+s*(width+offset))
        const k=p.length/3-1
        if(!i||!j)continue
        if(s>0)ix.push(k-stride-1,k-stride,k,k,k-1,k-stride-1)
        else ix.push(k-stride-1,k,k-stride,k,k-stride-1,k-1)
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setIndex(ix)
      geo.computeVertexNormals()
      mesh(tag,geo,0,0,0)
    }
    cheek('steel',0,1,0,1,0,far?3:12)
    // End returns rise away from the release path and meet the flared
    // lower fuselage. Keep a short gap above the knuckle for rotation.
    for(const [at,d] of [[start,-1],[end,1]]){
      const rake=d<0?-.105:.407
      plate('steel',at+.035*d-.019+Math.max(0,.104*d),at+.035*d+.019+Math.max(0,.104*d),
        (y+roof)*.5,z*.56,h,half*1.09,.972,rake)
    }
    tube('steel',start-.026,end+.028,y+.019,z,.027,.022,far?6:12)
    if(far)continue
    for(const [a,b] of [[.017,.158],[.164,.634],[.64,.814],[.82,.983]]){
      cheek('recess',a,b,.083,.81,.006,6)
      cheek('armor',a+.007,b-.007,.113,.787,.009,6)
    }
    cheek('steel',.206,.571,.213,.433,.016,8)
    cheek('recess',.218,.558,.246,.397,.018,8)
    cheek('steel',.223,.548,.274,.379,.021,8)
    cheek('steel',.728,.949,.159,.321,.017,5)
    cheek('trim',.891,.925,.184,.302,.021,3)
    // Packed with the weapon receiver. The shader turns each door in
    // the YZ plane, independently for each aircraft in the same batch.
    const moving=(part:T.Mesh)=>{part.userData.machine=[6,y,z,s*Math.PI/2]}
    moving(plate('steel',start,end,y-width*.5,z,width,.02,.98,-.049))
    for(const [a,b] of [[.026,.329],[.339,.741],[.751,.974]]){
      moving(plate('armor',start+(end-start)*a,start+(end-start)*b,y-width*.533,
        z+s*.012,width*.78,.018,.957,-.066))
    }
    moving(tube('recess',start+.004,end-.006,y-width*.942,z,.009,.009,7))
    for(const u of [.142,.48,.852]){
      const x=start+(end-start)*u
      tube('armor',x-.048,x+.046,y,z,.034,.033,12)
      tube('trim',x-.02,x+.021,y,z,.035,.035,10)
      moving(plate('steel',x-.019,x+.019,y-.041,z,.071,.038,.856,.117))
      moving(plate('steel',x-.011,x+.011,y-.083,z-s*.013,width*.572,.011,.881))
    }
    // Loading shoe, external fold and access catches on the fixed rim.
    tube('steel',start+.041,end-.044,y+.042,z+s*.044,.019,.017,10)
    tube('trim',start+.238,start+.26,y+.042,z+s*.044,.022,.022,10)
    for(const u of [.126,.738]){
      const x=start+(end-start)*u
      plate('recess',x-.033,x+.039,y+.038,z+s*.052,.038,.023,.937)
      plate('trim',x-.024,x+.016,y+.038,z+s*.069,.017,.012,.963)
    }
  }
}
