import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import * as T from 'three'
import { buildGun } from '../src/client/proto3d/foundry/guns.ts'

const fits:Record<string,string>={
  scout:'mg hmg twinmg', raider:'ac20 shotgun', drone:'grenade',
  warden:'ac40 cannon cannon75', striker:'mortar minigun twin30', bastion:'autocannon twin120',
  arachnid:'flechette', saucer:'flak', centipede:'barrage', carriage:'sniper', hunter:'sniper',
  riot:'concussion quad20', siegeplat:'howitzer firebomb', heavyheli:'heavyflak',
  goliath:'avenger skyfortress', carrier:'avenger', leviathan:'siege240 clusterhow', citadel:'doomsday',
}

// Use the same local recoil frame as the weapon builder. A dark flat
// disc can match the colour of a bore while blocking every shot through
// it. Probe both the centre and the inside edge at each detail level.
test('kinetic crowns keep the full outgoing path clear on every tube',()=>{
  const origin=new T.Vector3(),x=new T.Vector3(-1,0,0)
  const probe=new T.Raycaster(origin,x)
  for(const [chassis,arms] of Object.entries(fits))for(const id of arms.split(' ')){
    const markers:number[][][]=[]
    for(const far of [true,false]){
      const gun=buildGun(id,4,far,chassis)
      gun.updateMatrixWorld(true)
      const pins=gun.getObjectsByProperty('name','muzzle')
      const bore=gun.userData.boreDiameter
      assert.ok(bore>0&&pins.length>0,chassis+' '+id)
      markers.push(pins.map(p=>p.getWorldPosition(new T.Vector3()).toArray()))
      const clear=id==='avenger'?.156:id==='siege240'||id==='skyfortress'?.11:
        id==='barrage'||id==='howitzer'?.143:.031
      for(const pin of pins){
        const p=pin.getWorldPosition(new T.Vector3())
        for(let n=-1;n<8;n++){
          const a=n*Math.PI/4,r=n<0?0:.415*bore
          origin.set(p.x+.003,p.y+r*Math.sin(a),p.z+r*Math.cos(a))
          probe.set(origin,x)
          probe.far=clear+.003
          const hit=probe.intersectObject(gun)[0]
          assert.ok(!hit,[chassis,id,far,n,p.toArray(),hit?.object.name,hit?.point.toArray()].join('/'))
        }
      }
    }
    assert.deepEqual(markers[0],markers[1],chassis+' '+id)
  }
})
