import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {breachModel} from '../src/client/proto3d/foundry/breachTools.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {setToolTravel} from '../src/client/render3d/toolReach.ts'

function crawler(tool:'hammer'|'drill',far:boolean){
  const rig=buildFoundryUnit({
    id:'crab',name:'Crab',chassis:'crab',mobility:'treads',mounts:[tool,null,null],
  },0,far,()=>new T.Mesh())
  const scale=foundryScale(rig.S)
  rig.root.scale.setScalar(scale)
  return {rig,t:rig.turrets[0],scale}
}

// Cast back down the shaft from in front of the carbide tip. A marker
// left in front of a hollow cutter would still pass a travel-only test.
function checkTip(marker:T.Object3D,tool:T.Object3D){
  tool.updateWorldMatrix(true,true)
  const end=marker.getWorldPosition(new T.Vector3())
  const back=new T.Vector3(-1,0,0).transformDirection(marker.matrixWorld)
  const ray=new T.Raycaster(end.clone().addScaledVector(back,-.2),back)
  const hit=ray.intersectObject(tool,true)[0]
  assert.ok(hit && Math.abs(hit.distance-.2)<.0001,'surface misses contact by '+(hit?.distance-.2))
}

test('the chisel and pilot meet their contact throughout the stroke and in the module viewer',()=>{
  for(const weapon of ['hammer','drill'] as const)for(const far of [false,true]){
    const {rig,t,scale}=crawler(weapon,far)
    const card=breachModel(weapon,far),tip=card.getObjectByName('muzzle')!
    assert.ok(tip.position.equals(t.muzzles[0].position))
    checkTip(tip,card)
    checkTip(t.muzzles[0],t.recoil)
    recoilKick(t)
    setToolTravel(t,scale,4,.27,t.yaw.position.y+rig.body.position.y)
    for(const dt of [.042,.053,.091,.17,1]){
      recoilRelax(t,dt)
      checkTip(t.muzzles[0],t.recoil)
      assert.ok(new T.Box3().setFromObject(t.recoil,true).min.y>0,'head below grade')
    }
  }
})

test('the hammer striker lands after the guide has extended and returns with the ram',()=>{
  for(const far of [false,true]){
    const {t}=crawler('hammer',far)
    const striker=t.action!
    assert.equal(striker.parent,t.recoil)
    recoilKick(t)
    recoilRelax(t,.042)
    const contact=t.recoil.position.x
    assert.ok(contact>.6)
    assert.ok(striker.position.x<.003)
    recoilRelax(t,.057)
    assert.equal(t.recoil.position.x,contact)
    assert.ok(striker.position.x>.07)
    recoilRelax(t,.3)
    assert.equal(striker.position.x,0)
    assert.equal(t.recoil.position.x,0)
  }
})

test('the rotating cutter runs up against the stationary collar and coasts after release',()=>{
  for(const far of [false,true]){
    const {t}=crawler('drill',far)
    const cutter=t.spin!,idle=t.idleSpin,collar=t.recoil.quaternion.clone()
    assert.ok(idle>0)
    assert.equal(cutter.parent,t.recoil)
    recoilKick(t)
    recoilRelax(t,.052)
    assert.ok(cutter.rotation.x>1 && t.spinV>idle*3)
    assert.ok(collar.equals(t.recoil.quaternion))
    const cutting=t.spinV
    recoilRelax(t,.65)
    assert.ok(t.spinV<cutting && t.spinV>idle)
    recoilRelax(t,3)
    assert.equal(t.spinV,idle)
  }
})
