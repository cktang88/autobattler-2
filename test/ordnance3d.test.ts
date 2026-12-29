import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildGun } from '../src/client/proto3d/foundry/guns.ts'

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
