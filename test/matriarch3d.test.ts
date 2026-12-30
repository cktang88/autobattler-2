import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {linerRadius,matriarchTurret} from '../src/client/proto3d/foundry/matriarch.ts'

test('Matriarch keeps the piston captive and its liner open throughout the stroke',()=>{
  for(const far of [false,true]){
    const {receiver,barrel}=matriarchTurret(far,false)
    const cylinders=(root:T.Group)=>root.children.filter((o):o is T.Mesh=>
      o instanceof T.Mesh && o.geometry.type==='CylinderGeometry' && o.position.y>.61 &&
      Math.abs(o.position.z)>.4 && o.geometry.parameters.height>1)
    const rods=cylinders(barrel), housings=cylinders(receiver)
    assert.equal(rods.length,2)
    assert.equal(housings.length,2)
    for(const stroke of [0,.37,.62*1.29]){
      barrel.position.x=-stroke
      barrel.updateMatrixWorld(true)
      for(const rod of rods){
        const cylinder=housings.find(c=>c.position.z===rod.position.z)!
        assert.equal(rod.position.y,cylinder.position.y)
        const front=new T.Box3().setFromObject(cylinder).max.x
        const shaft=new T.Box3().setFromObject(rod)
        assert.ok(shaft.min.x<front && shaft.max.x>front)
      }
      const ray=new T.Raycaster()
      ray.ray.direction.set(-1,0,0)
      ray.far=1.19
      for(let i=0;i<12;i++) {
        const a=i*Math.PI/6,r=linerRadius*.92
        ray.ray.origin.set(8.05-stroke,r*Math.cos(a),r*Math.sin(a))
        assert.equal(ray.intersectObject(barrel).length,0)
      }
    }
  }
})

test('Matriarch uses its hip ring even with an empty primary bay',()=>{
  for (const weapon of ['cannon','swarm','heavyflak']) {
    const rig=buildFoundryUnit({id:'solo',name:'Solo',chassis:'broodmother',mobility:'spider',mounts:[null,weapon]},
      0,false,()=>new T.Mesh())
    const [main]=rig.turrets
    assert.equal(main.yaw.position.x,0)
    assert.equal(main.yaw.position.z,0)
    assert.ok(main.yaw.position.y>1.8)
    assert.ok(main.pitch.position.y>0)
    assert.ok(main.muzzles.length)
  }
})

test('Matriarch clears the retracted radio whip, high knee and crossing weapons on moving split targets',()=>{
  for(const far of [true,false])for(const mounts of [
    ['siege240','heavyflak'], ['siege240','cannon'], ['missilebattery','heavyflak'],
    ['clusterhow','swarm'], ['clusterhow','heavyflak'],
  ]){
    const rig=buildFoundryUnit({id:'twin',name:'Twin',chassis:'broodmother',mobility:'spider',mounts},0,far,()=>new T.Mesh())
    const [main,aux]=rig.turrets
    const air=mounts[1]==='heavyflak'
    const arc=MODULE_BY_ID.get(mounts[0])!.projectile==='arc'
    const label=[...mounts,far].join('/')
    assert.equal(aux.host,air?0:undefined,label)
    assert.equal(aux.pitch.position.y>0,air,label)
    if(mounts[0]==='siege240')assert.ok(main.boreDiameter && main.boreDiameter>.3,label)
    rig.root.scale.setScalar(foundryScale(rig.S))
    rig.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const solids=solidsFor(rig,meshes)
    const tip=new T.Vector3(),axis=new T.Vector3(),back=new T.Vector3()
    const a=aux.yaw.getWorldPosition(tip)
    back.copy(a)
    a.y-=.13
    back.y+=.13
    assert.equal(obstacle(solids,undefined,1,a,back)?.name,air?'bearing0':'hull',label)
    // Include both fork castings in the occupied-bore test.
    meshes.forEach((m,j)=>{if(m.name.startsWith('bearing'))solids.owner[j]=-1})
    const count=Math.max(main.muzzles.length,aux.muzzles.length)
    for(const deg of [0,45,143,225,310])for(const [distance,r,bearing] of [
      [3,2,180],[4,3,32],[5,7,45],[8,6,93],[16,2,180],[16,16,0],
    ])for(let tube=0;tube<count;tube++){
      const theta=T.MathUtils.degToRad(deg),phi=T.MathUtils.degToRad(deg+bearing)
      rig.animate(deg*.141+tube*.25,.016,1,theta)
      rig.root.updateMatrixWorld(true)
      if(arc)main.pitch.rotation.z=Math.atan(4*(1/distance+.2))
      const aims=[new T.Vector3(distance*Math.cos(theta),.42,distance*Math.sin(theta)),
        new T.Vector3(r*Math.cos(phi),air?2.3:.42,r*Math.sin(phi))]
      for(const [i,t] of rig.turrets.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,aims[i],tube,i===0&&arc)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of rig.turrets.entries()){
        const loc=t.muzzles[tube%t.muzzles.length].matrixWorld
        const msg=[label,deg,distance,r,bearing,tube,i].join('/')
        tip.setFromMatrixPosition(loc)
        axis.setFromMatrixColumn(loc,0).normalize()
        const depth=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
        back.copy(tip).addScaledVector(axis,depth)
        assert.equal(obstacle(solids,undefined,i,back,tip),null,msg)
        if(distance===16&&bearing===0&&deg===0)
          assert.equal(obstruction(solids,undefined,i,t,tube,aims[i],i===0&&arc),null,msg)
      }
    }
  }
})
