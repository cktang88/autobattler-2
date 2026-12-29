import * as T from 'three'

// During stance the pad moves backwards at road speed. During recovery a
// cubic brings it forwards again with matching velocity at both ends.
export function contactPhase(phase:number) {
  const f=phase-Math.floor(phase)
  if(f<=.5)return .25-f
  const t=2*f-1
  return .25-f+t*t*(3-2*t)
}

// Both links and the sole are modelled in the hip's local frame. Solve for
// a raised knee in the plane through hip, ankle and up, then rotate the
// two rigid castings independently about their respective journals.
export function spiderStride(hip:T.Group,shin:T.Group,shoe:T.Group,knee:T.Vector3,ankle:T.Vector3){
  const rest=hip.quaternion.clone(),inverse=rest.clone().invert()
  const upper=knee.clone().normalize(),lower=ankle.clone().sub(knee)
  const length=knee.length(),difference=knee.lengthSq()-lower.lengthSq()
  lower.normalize()
  const axis=new T.Vector3(),pivot=new T.Vector3(),line=new T.Vector3(),rotation=new T.Quaternion()
  shoe.quaternion.copy(rest)
  return (x:number,y:number,z:number)=>{
    shoe.position.set(x,y,z).add(hip.position)
    axis.set(x,y,z).applyQuaternion(inverse).add(ankle)
    const span=axis.length(),along=(span+difference/span)*.5
    axis.normalize()
    pivot.set(0,1,0).addScaledVector(axis,-axis.y).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,length*length-along*along))).addScaledVector(axis,along)
    hip.quaternion.copy(rest).multiply(rotation.setFromUnitVectors(upper,line.copy(pivot).normalize()))
    line.copy(axis).multiplyScalar(span).sub(pivot).normalize()
    shin.quaternion.copy(rest).multiply(rotation.setFromUnitVectors(lower,line))
    shin.position.copy(pivot).applyQuaternion(rest).add(hip.position)
      .sub(line.copy(knee).applyQuaternion(shin.quaternion))
  }
}
