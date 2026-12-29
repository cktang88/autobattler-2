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
