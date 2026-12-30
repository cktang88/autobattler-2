import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {breachModel} from '../src/client/proto3d/foundry/breachTools.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {setToolTravel} from '../src/client/render3d/toolReach.ts'

function crawler(tool:'hammer'|'drill'|'claw',far:boolean){
  const rig=buildFoundryUnit({
    id:'crab',name:'Crab',chassis:'crab',mobility:'treads',mounts:[tool,null,null],
  },0,far,()=>new T.Mesh())
  const scale=foundryScale(rig.S)
  rig.root.scale.setScalar(scale)
  return {rig,t:rig.turrets[0],scale}
}

// The final cast has one mesh for each motion, regardless of how many
// turnings or plates went into the tooling. Check that geometry directly.
function stock(part:T.Object3D){
  const m=part.children.filter(o=>o instanceof T.Mesh)
  assert.equal(m.length,1)
  return m[0].geometry.attributes.position as T.BufferAttribute
}

test('the two rams retain overlap at maximum extension, with both shoes outside the rotating cutter',()=>{
  for(const weapon of ['hammer','claw','drill'] as const)for(const far of [false,true]){
    const {rig,t}=crawler(weapon,far)
    const fixed=stock(t.pitch),sleeve=stock(t.second!),sled=stock(t.recoil)
    const dx=t.ramLimit!
    for(const side of [-1,1]){
      // Ignore the central tool. The side guides run parallel to the
      // pitch mount's X axis and translate in their own space.
      const rail=(p:T.BufferAttribute)=>{
        let start=Infinity,end=-Infinity
        for(let i=0;i<p.count;i++){
          if(side*p.getZ(i)<.302||Math.abs(p.getY(i))>.068)continue
          start=Math.min(start,p.getX(i))
          end=Math.max(end,p.getX(i))
        }
        return {start,end}
      }
      const guide=rail(fixed),stage=rail(sleeve),shoe=rail(sled)
      assert.ok(guide.end-stage.start-dx/2>.065)
      assert.ok(stage.end-shoe.start-dx/2>.065)
      assert.ok(shoe.end>.92)
    }
    if(t.spin){
      const bit=stock(t.spin)
      let radius=0,length=0
      for(let i=0;i<bit.count;i++){
        radius=Math.max(radius,Math.hypot(bit.getY(i),bit.getZ(i)))
        length=Math.max(length,bit.getX(i))
      }
      assert.ok(radius>.19&&length>=1.34)
      // Over the full length of the flight each jack is outside the
      // swept circle. The rotating collar is seated behind this plane.
      for(const p of [fixed,sleeve,sled])for(let i=0;i<p.count;i++){
        if(p.getX(i)<.29)continue
        assert.ok(Math.hypot(p.getY(i),p.getZ(i))>radius+.034)
      }
    }
    t.recoil.position.x=dx
    t.second!.position.x=dx/2
    for(const angle of [t.cutterDip!,.235]){
      t.pitch.rotation.z=angle
      rig.root.updateMatrixWorld(true)
      assert.ok(new T.Box3().setFromObject(t.pitch,true).min.y>.02,weapon+' shoe below grade')
    }
  }
})

test('the grapple closes its replaceable hooks onto the anvils beside the contact point',()=>{
  const p=new T.Vector3()
  for(const far of [false,true]){
    const {t}=crawler('claw',far)
    const jaw=t.action!,points=stock(jaw),tip=t.muzzles[0].position
    const gap=(side:number)=>{
      jaw.updateMatrix()
      let d=Infinity
      for(let i=0;i<points.count;i++){
        p.fromBufferAttribute(points,i).applyMatrix4(jaw.matrix)
        p.z*=side
        d=Math.min(d,p.distanceTo(tip))
      }
      return d
    }
    for(const s of [-1,1])assert.ok(gap(s)>.21)
    recoilKick(t)
    recoilRelax(t,.057)
    for(const s of [-1,1])assert.ok(gap(s)<.028)
  }
})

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
