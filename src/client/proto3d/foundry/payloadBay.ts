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
export function payloadBay({plate,tube,mesh}:BayTools,far:boolean,r:number,tail:number,cluster:boolean,
  skin:'folded'|'reinforced'='folded'){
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
    function cheek(tag:Surface,lo:number,hi:number,bottom:number,top:number,depth:number,steps:number){
      const p:number[]=[],ix:number[]=[]
      const stride=steps+1
      const rows=far?1:4, profile=[0,.12,.39,.91,1]
      const lip=depth ? Math.min(.017,(hi-lo)*.18) : 0
      for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
        // The maintenance covers are pressed over the same flared die
        // as the sponson. Sink the returns into the shell instead of
        // leaving the four sides of an offset sheet floating in air.
        const side=i===0||i===steps, edge=j===0||j===rows
        const t=depth && !side && !edge ? (i-1)/(steps-2) : i/steps
        const cut=side&&!edge ? 0 : lip
        const a=lo+cut+(hi-lo-2*cut)*t
        const v=bottom+(top-bottom)*(depth ? profile[j] : j/rows)
        const offset=depth ? side||edge ? -.003 : depth*(j===2 ? 1 : .72) : 0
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
      // Keep the roll of the skin, but break the reflection across
      // the shoulders of a pressed cover.
      const sheet=depth ? geo.toNonIndexed() : geo
      sheet.computeVertexNormals()
      mesh(tag,sheet,0,0,0)
    }
    cheek(far?'steel':'blued',0,1,0,1,0,far?3:12)
    // End returns rise away from the release path and meet the flared
    // lower fuselage. Keep a short gap above the knuckle for rotation.
    for(const [at,d] of [[start,-1],[end,1]]){
      const rake=d<0?-.105:.407
      plate('steel',at+.035*d-.019+Math.max(0,.104*d),at+.035*d+.019+Math.max(0,.104*d),
        (y+roof)*.5,z*.56,h,half*1.09,.972,rake)
    }
    tube('steel',start-.026,end+.028,y+.019,z,.027,.022,far?6:8)
    if(far)continue
    // The centre cover stops short of the torque shaft. The two deeper
    // end caps tie the outer journals back into the frames at each end.
    cheek('composite',.012,.146,.048,.81,.033,5)
    cheek('steel',.148,.459,.29,.86,.036,7)
    cheek('composite',.466,.8,.29,.86,.031,7)
    cheek('steel',.805,.989,.048,.81,.032,5)
    // A scuff strip over the forward journal, and the removable cover
    // over the shaft coupling. Their returns overlap the fixed skin.
    cheek('armor',.831,.957,.166,.698,.048,5)
    cheek('team',.855,.931,.282,.364,.058,4)
    cheek('steel',.493,.733,.345,.672,.046,5)
    const at=(u:number)=>start+(end-start)*u
    const driveY=y+.093, driveZ=z+s*.092
    tube('steel',at(.142),at(.48),driveY,driveZ,.038,.036,10)
    tube('machined',at(.48),at(.852),driveY,driveZ,.021,.021,10)
    tube('titanium',at(.378),at(.417),driveY,driveZ,.042,.041,10)
    tube('blued',at(.59),at(.758),driveY,driveZ,.031,.029,10)
    for(const u of [.212,.439,.552,.729]){
      const x=at(u)
      tube('recess',x-.022,x+.022,y+h*.51,z+s*.123,.029,.026,8).rotation.y=Math.PI/2
      tube('titanium',x-.006,x+.006,y+h*.51,z+s*.146,.012,.012,6).rotation.y=Math.PI/2
    }
    // A stiff return along the lower edge of the fairing shields
    // the polished shaft. Leave the bearing caps accessible below it.
    plate('steel',at(.126),at(.873),y+.169,z+s*.076,.046,.079,.86,-.83)
    // Packed with the weapon receiver. The shader turns each door in
    // the YZ plane, independently for each aircraft in the same batch.
    const moving=(part:T.Mesh)=>{part.userData.machine=[6,y,z,s*Math.PI/2]}
    moving(plate('blued',start,end,y-width*.5,z,width,.02,.98,-.049))
    // Folded webs stiffen the door between the hinge straps. Put
    // their depth on the outside, away from the descending tail.
    if(skin==='folded'){
      for(const [a,b] of [[.168,.456],[.506,.829]]){
        moving(plate('steel',at(a),at(b),y-width*.54,z+s*.015,width*.569,.021,.79,-.278,.38))
        moving(plate('titanium',at(a+.018),at(b-.023),y-width*.5,z+s*.025,width*.146,.011,.65,-.41))
      }
      moving(plate('armor',at(.873),at(.985),y-width*.54,z+s*.013,width*.61,.016,.76,-.22))
    }
    moving(tube('rubber',start+.004,end-.006,y-width*.942,z,.009,.009,7))
    for(const u of [.142,.48,.852]){
      const x=at(u)
      // These brackets stay with the aircraft. Only the strap and
      // folded door rotate about the exposed lower knuckle.
      plate('steel',x-.039,x+.039,y+.092,z+s*.052,.185,.132,.66,.086)
      tube('blued',x-.016,x+.016,driveY,z+s*.12,.036,.033,10).rotation.y=Math.PI/2
      tube('machined',x-.007,x+.007,driveY,z+s*.136,.018,.018,6).rotation.y=Math.PI/2
      tube('steel',x-.048,x+.046,y,z,.034,.033,8)
      tube('titanium',x-.02,x+.021,y,z,.035,.035,8)
      moving(plate('steel',x-.019,x+.019,y-.041,z,.071,.038,.856,.117))
      moving(mesh('steel',new T.BoxGeometry(.022,width*.65,.011),x,y-width*.58,z-s*.013))
      if(skin==='folded')moving(plate('armor',x-.022,x+.021,y-width*.49,z+s*.019,width*.746,.027,.78,.068))
    }
  }
}
