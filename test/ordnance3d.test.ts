import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildGun } from '../src/client/proto3d/foundry/guns.ts'
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts'
import { frameDrive, frameGuns } from '../src/shared/frames.ts'
import { CHASSIS, MODULE_BY_ID } from '../src/shared/parts.ts'

test('every rocket cell has a seated nose and an open annulus at either detail level', () => {
  for (const id of ['rocketL','rockets','mlrs','incendiary','swarm','sam','missilebattery','atgm']) {
    for (const far of [false,true]) {
      const gun=buildGun(id,0,far,id==='atgm'?'strider':'',1,.65)
      gun.updateMatrixWorld(true)
      const payload=gun.getObjectByName('payload')!
      const cells=gun.getObjectsByProperty('name','muzzle')
      const {diameter,exposed}=gun.userData.store
      assert.ok(!exposed && cells.length>1,id)
      const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(-1,0,0),0,.04)
      for(const cell of cells){
        ray.ray.origin.copy(cell.position)
        assert.ok(ray.intersectObject(payload).length,id+' missing loaded seeker')
      }
      payload.removeFromParent()
      for(const cell of cells){
        for(let k=0;k<16;++k){
          const a=k*Math.PI/8
          ray.ray.origin.copy(cell.position).addScaledVector(new T.Vector3(0,Math.sin(a),Math.cos(a)),diameter/2)
          assert.equal(ray.intersectObject(gun).length,0,id+' casing clips mouth')
        }
      }
    }
  }
})

test('the actual single and paired mounts keep their motor proportions after independent axis scaling', () => {
  for (const ch of CHASSIS) {
    const guns = ch.mounts.map((_,i)=>frameGuns(ch.id,i))
    for (const id of new Set(guns.flat())) {
      const mod = MODULE_BY_ID.get(id)!
      if (mod.projectile!=='missile' && mod.projectile!=='rocket') continue
      const stations = guns.filter(ids=>ids.includes(id)).length
      for (const count of new Set([1,stations])) {
        let n=0
        const mounts=guns.map(ids=>ids.includes(id) && n++<count ? id : null)
        const unit=buildFoundryUnit({id,name:id,chassis:ch.id,mobility:frameDrive(ch.id),mounts},0,true,()=>new T.Mesh())
        assert.equal(unit.turrets.length,count,ch.id+' '+id)
        for (const turret of unit.turrets) {
          const store=turret.store
          const minimum=mod.projectile==='rocket'?12:id==='tactnuke'?7.5:id==='cruise'?9:10
          assert.ok(store && store.diameter>0 && store.length/store.diameter>=minimum-1e-6,ch.id+' '+id)
        }
      }
    }
  }
})

test('ejector pads sit on each loaded store and stay behind when it drops', () => {
  for (const id of ['bombs', 'heavybomb', 'clusterbombs', 'stunbomb', 'stuncluster',
                    'empbomb', 'cruise', 'tactnuke', 'atgm', 'guidedrocket']) {
    const gun = buildGun(id, 0, false)
    gun.updateMatrixWorld(true)
    const payload = gun.getObjectByName('payload')
    assert.ok(payload, id)
    const shoes = gun.children.filter(m => m.name === 'rubber')
    assert.equal(shoes.length, id.includes('cluster') ? 8 : 4, id)
    // A vertical ray through the pad centre must hit the round between
    // the pad's upper and lower faces, even where the skin is tapered.
    for (const shoe of shoes) {
      const origin = new T.Box3().setFromObject(shoe, true).getCenter(new T.Vector3())
      const up = new T.Vector3(0, 1, 0)
      const down = new T.Vector3(0, -1, 0)
      const above = new T.Raycaster(origin.clone().add(up), down)
      const below = new T.Raycaster(origin.clone().add(down), up)
      const top = above.intersectObject(shoe)[0]
      const bottom = below.intersectObject(shoe)[0]
      const skin = above.intersectObject(payload)[0]
      assert.ok(top && bottom && skin, id)
      assert.ok(skin.point.y >= bottom.point.y && skin.point.y <= top.point.y, id)
    }
  }
})

test('AA missiles leave separate open sleeves and clear the full liner at either level of detail', () => {
  for (const far of [false, true]) {
    const gun = buildGun('aamissile', 0, far)
    gun.updateMatrixWorld(true)
    const cells = gun.getObjectsByProperty('name', 'muzzle')
    assert.equal(cells.length, 2)
    const { diameter, length, exposed } = gun.userData.store
    assert.equal(exposed, false)
    assert.ok(Math.abs(cells[0].position.z - cells[1].position.z) > diameter)
    const payload = gun.getObjectByName('payload')!
    const inward = new T.Vector3(-1, 0, 0)
    for (const cell of cells) {
      const seeker = new T.Raycaster(cell.position, inward, 0, diameter).intersectObject(payload)[0]
      assert.ok(seeker && seeker.distance < diameter / 4)
      assert.ok(seeker.point.x - length > 0, 'rear of round must sit ahead of the pivot')
    }
    payload.removeFromParent()
    for (const cell of cells) {
      for (let k = 0; k < 12; ++k) {
        const a = k * Math.PI / 6
        const rim = cell.position.clone().addScaledVector(new T.Vector3(0, Math.cos(a), Math.sin(a)), diameter / 2)
        assert.equal(new T.Raycaster(rim, inward, 0, diameter).intersectObject(gun).length, 0)
      }
    }
  }
})
