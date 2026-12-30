import * as T from 'three'

// Short mechanical strokes on rigid assemblies. Author in the part's
// local space. The foundry converts a whole branch to one motion code
// as it unrolls the paint buckets, without splitting the draw.
const inputs=['load','feed','recoil','charge','travel','idle','vent','spin'] as const
const planes=['xy','yz','xz'] as const
type Input=typeof inputs[number]
type Plane=typeof planes[number]
type Stroke={input:Input,plane?:Plane,x:number,y:number,z:number}
const axes={xy:[0,1],yz:[1,2],xz:[0,2]} as const

export function slide<Part extends T.Object3D>(part:Part,input:Input,dx:number,dy:number,dz:number):Part {
  part.userData.stroke={input,x:dx,y:dy,z:dz} satisfies Stroke
  return part
}

export function hinge<Part extends T.Object3D>(part:Part,input:Input,plane:Plane,p:number,q:number,radians:number):Part {
  part.userData.stroke={input,plane,x:p,y:q,z:radians} satisfies Stroke
  return part
}

function major(v:T.Vector3){
  const x=Math.abs(v.x),y=Math.abs(v.y),z=Math.abs(v.z)
  return x>=y&&x>=z?0:y>=z?1:2
}

// Selectors 8..39 use three fixed-point numbers. One family per input,
// first a translation then a hinge in XY, YZ or XZ. Using 1/2048 instead
// of the rifle's 1/8192 allows even the outboard pivots of capital hulls
// and the full rotation of a compressor to fit in signed 16-bit fields.
export function strokeOf(mesh:T.Object3D,root:T.Object3D):number[]|undefined {
  let anchor:T.Object3D|null=mesh
  while(anchor){
    const stroke=anchor.userData.stroke as Stroke|undefined
    if(stroke){
      const {input,plane,x,y,z}=stroke
      const m=anchor.matrixWorld
      const code=8+inputs.indexOf(input)*4
      if(!plane){
        const d=new T.Vector3(x,y,z).applyMatrix3(new T.Matrix3().setFromMatrix4(m))
        return [code,d.x*.25,d.y*.25,d.z*.25]
      }
      const [i,j]=axes[plane]
      const u=new T.Vector3().setFromMatrixColumn(m,i),v=new T.Vector3().setFromMatrixColumn(m,j)
      const a=major(u),b=major(v)
      const out=planes.find(p=>axes[p][0]===Math.min(a,b)&&axes[p][1]===Math.max(a,b))
      if(!out)throw Error('Collapsed actuator axes in '+anchor.name)
      const angle=z*(a<b?1:-1)*Math.sign(u.getComponent(a)*v.getComponent(b))
      const pivot=new T.Vector3().setComponent(i,x).setComponent(j,y).applyMatrix4(m)
      const [p,q]=axes[out]
      return [code+1+planes.indexOf(out),pivot.getComponent(p)*.25,pivot.getComponent(q)*.25,angle*.25]
    }
    if(anchor===root)return
    anchor=anchor.parent
  }
}
