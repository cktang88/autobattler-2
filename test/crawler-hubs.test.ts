import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts'
import {trackRadius} from '../src/client/proto3d/foundry/rolling.ts'

const vehicles=[
  {chassis:'warden',weapon:'cannon',load:4,near:13400,far:1456},
  {chassis:'colossus',weapon:'railgun',load:6,near:26672,far:1680},
]

for(const {chassis,weapon,load,near,far} of vehicles){
  test(chassis+' turns each dished wheel on a supported tire without adding a gear draw',()=>{
    const d={id:chassis,name:chassis,chassis,mobility:'treads',mounts:[weapon]}
    for(const distant of [false,true]){
      const u=buildFoundryUnit(d,0,distant,()=>new T.Mesh())
      u.root.updateMatrixWorld(true)
      const meshes=u.root.getObjectsByProperty('name','gear')
      assert.equal(meshes.length,1)
      const mesh=meshes[0] as T.Mesh
      const g=mesh.geometry
      assert.ok(g.index!.count/3<=(distant?far:near))
      assert.ok(Math.abs(new T.Box3().setFromObject(mesh,true).min.y)<1e-6)
      const {drive,position}=g.attributes
      if(distant){assert.equal(drive,undefined);continue}
      const wheels=new Map<string,T.Vector4>()
      let liner=0
      for(let i=0;i<drive.count;i++){
        const radius=drive.getZ(i)
        if(radius>0 && radius<trackRadius-.001){
          const hub=new T.Vector4(drive.getX(i),drive.getY(i),radius,drive.getW(i))
          wheels.set(hub.x+' '+hub.w,hub)
        }
        if(!radius&&!drive.getW(i) && position.getY(i)<0){
          // The upper side of the lower belt run carries every tire.
          if(Math.abs(position.getY(i)+.15)<1e-6)liner++
        }
      }
      assert.ok(liner>0)
      assert.equal(wheels.size,load*2)
      const scale=new T.Vector3().setFromMatrixScale(mesh.matrixWorld)
      const sampled=new Set<number>()
      for(const {x,y,z:r,w} of wheels.values()){
        assert.ok(Math.abs(y-r+.15)<1e-6,'tire must sit on the belt')
        if(sampled.has(w))continue
        sampled.add(w)
        // Probe past the rim, around the web on both exposed faces.
        // A flat, solid disc or a reversed web loses the drain relief.
        const side=Math.sign(w),depths=[]
        for(let i=0;i<32;i++){
          const a=2*Math.PI*i/32
          const start=new T.Vector3((x+r*.55*Math.cos(a))*scale.y/scale.x,
            y+r*.55*Math.sin(a),side).applyMatrix4(mesh.matrixWorld)
          const ray=new T.Raycaster(start,new T.Vector3(0,0,-side))
          const [hit]=ray.intersectObject(mesh)
          assert.ok(hit)
          depths.push(hit.distance)
        }
        assert.ok(Math.max(...depths)-Math.min(...depths)>.09*r*scale.z)
      }
    }
  })
}
