import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {obstacle,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {frameDrive} from '../src/shared/frames.ts'

function build(chassis:string,mounts:(string|null)[],far:boolean) {
  const design={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts}
  const u=buildFoundryUnit(design,0,far,()=>new T.Mesh())
  u.root.updateMatrixWorld(true)
  return u
}

// Sample the actual castings in the joint's coordinate system. Reusing
// the idealized muzzle here would miss a protruding cheek or motor.
function vertices(mesh:T.Mesh,joint:T.Object3D) {
  const local=joint.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
  const a=mesh.geometry.attributes.position
  return Array.from({length:a.count},(_,i)=>new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(local))
}

test('Drone clears its own fork, camera and skates with the loaded receiver at both stops',()=>{
  for(const id of ['twinmg','laser','grenade','rocketL'])for(const far of [false,true]){
    const u=build('drone',[id],far),t=u.turrets[0]
    const meshes=['hull','gear','bearing0'].map(name=>u.root.getObjectByName(name) as T.Mesh)
    const fixed=solidsFor(u,meshes)
    const points=vertices(t.pitch.getObjectByName('0receiver') as T.Mesh,t.pitch)
    const corners:T.Vector3[]=[]
    // Probe the outer corners of the fitted package, including the
    // upper front lip and the aft end that rises on a diving shot.
    for(const x of [-1,.15,1])for(const y of [-1,1])for(const z of [-1,1]){
      const dir=new T.Vector3(x,y,z)
      corners.push(points.reduce((a,b)=>b.dot(dir)>a.dot(dir)?b:a))
    }
    for(let k=0;k<24;k++){
      const yaw=k*Math.PI/12
      t.yaw.rotation.y=yaw
      for(const pitch of [-Math.PI/2,0,t.elevation!(Math.cos(yaw))]){
        t.pitch.rotation.z=pitch
        t.yaw.updateMatrixWorld(true)
        for(const v of corners){
          // The two stub axles deliberately penetrate the side bosses.
          // Start outside that journal, along the same radial segment.
          const radius=Math.hypot(v.x,v.y)
          if(radius<=.04)continue
          const p=v.clone().multiplyScalar(.04/radius).applyMatrix4(t.pitch.matrixWorld)
          const end=v.clone().applyMatrix4(t.pitch.matrixWorld)
          const hit=obstacle(fixed,undefined,undefined,p,end)
          assert.equal(hit?.name,undefined,[id,far,k,pitch,v.toArray()].join('/'))
        }
      }
    }
  }
})

test('only a paired Striker has a second yaw fork and its inner cheek clears the fixed sight',()=>{
  for(const [chassis,mounts] of [
    ['striker',['minigun']],['striker',[null,'twin30']],['riot',['quad20','quad20']],
    ['bastion',['autocannon','autocannon']],['scorpion',['lightrail']],
  ] as const){
    const u=build(chassis,[...mounts],true)
    assert.equal(u.root.getObjectByName('bearing1')?.name,undefined,chassis)
  }
  for(const id of ['minigun','mortar','twin30','lightrail'])for(const far of [false,true]){
    const u=build('striker',[id,id],far),b=u.turrets[1]
    const fork=u.root.getObjectByName('bearing1') as T.Mesh
    assert.ok(fork.parent===b.yaw,id)
    const deck=u.root.getObjectByName('bearing0') as T.Mesh
    const fixed=solidsFor(u,[deck])
    // The toe bearing sits on the deck. Cast across the entire inner
    // cheek above that shoe, so the intake can overhang the cap.
    const inner=vertices(fork,b.yaw).filter(p=>p.y>-.27 && p.z<-.19)
    assert.ok(inner.length)
    for(const turn of [-1,-.5,0,.5,1]){
      b.yaw.rotation.y=turn*b.shoulderArc!
      b.pitch.rotation.z=.3+turn*.45
      b.yaw.updateMatrixWorld(true)
      for(const p of inner){
        const start=new T.Vector3(p.x,p.y,0).applyMatrix4(b.yaw.matrixWorld)
        const end=p.clone().applyMatrix4(b.yaw.matrixWorld)
        const hit=obstacle(fixed,undefined,undefined,start,end)
        assert.equal(hit?.name,undefined,id+' sight at '+turn)
      }
      assert.ok(fork.getWorldPosition(new T.Vector3()).distanceTo(b.pitch.getWorldPosition(new T.Vector3()))<1e-6)
    }
  }
})

test('all six Striker liners follow their muzzles and turn clear of the fixed drive under recoil',()=>{
  for(const far of [false,true]){
    const u=build('striker',['minigun','minigun'],far)
    for(const [i,t] of u.turrets.entries()){
      const moving=t.spin!.getObjectByName(i+'rotary') as T.Mesh
      const fixed=solidsFor(u,[t.pitch.getObjectByName(i+'receiver') as T.Mesh])
      const crowns=vertices(moving,t.spin!).filter(p=>Math.abs(p.x-t.muzzles[0].position.x)<1e-6)
      for(const tip of t.muzzles){
        const rim=crowns.filter(p=>Math.abs(p.distanceTo(tip.position)-t.boreDiameter!*.5)<.001)
        assert.ok(rim.length>=6,'missing liner around muzzle '+tip.position.toArray())
      }
      recoilKick(t)
      recoilRelax(t,t.cycle!.duration*.18)
      for(let j=0;j<48;j++){
        const angle=Math.PI*j/24
        const r=t.muzzles[0].position.z+t.boreDiameter!*.72
        const start=t.spin!.localToWorld(new T.Vector3(.18,r*Math.sin(angle),r*Math.cos(angle)))
        const end=t.spin!.localToWorld(new T.Vector3(.85,r*Math.sin(angle),r*Math.cos(angle)))
        assert.equal(obstacle(fixed,undefined,undefined,start,end)?.name,undefined,'liner fouls drive at '+angle)
      }
    }
  }
})
