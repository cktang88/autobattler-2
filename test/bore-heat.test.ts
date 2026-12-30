import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildFoundryUnit} from '../src/client/proto3d/foundry/index.ts';
import {CHASSIS_BY_ID} from '../src/shared/parts.ts';
import {frameDrive} from '../src/shared/frames.ts';

test('both Barrage launchers retain a warm liner without glowing through the heavy grenade sleeve',()=>{
  const d={chassis:'riot',id:'barrage',name:'Barrage',mobility:frameDrive('riot'),mounts:['grenade','grenade']};
  const rig=buildFoundryUnit(d,0,false,()=>new T.Mesh());
  assert.equal(rig.turrets.length,2);
  for(const gun of rig.turrets){
    const tip=gun.muzzles[0],slide=tip.parent!.children.find(o=>o instanceof T.Mesh);
    assert.ok(slide instanceof T.Mesh && gun.boreDiameter);
    const {machine,position}=slide.geometry.attributes;
    const reach=tip.position.x/slide.scale.x,r=gun.boreDiameter/(2*slide.scale.y);
    let liner=0,sleeve=0;
    for(let i=0;i<position.count;i++){
      if(machine.getX(i)!==1 || position.getX(i)<.95*reach)continue;
      const radius=Math.hypot(position.getY(i),position.getZ(i));
      const warmth=machine.getY(i)/8192;
      if(radius<r*1.08)liner=Math.max(liner,warmth);
      if(radius>r*1.55)sleeve=Math.max(sleeve,warmth);
    }
    assert.ok(liner>.055 && liner<.09 && sleeve<.025);
  }
});

test('each rotating, offset and extended tube heats at its actual lip, with a cool breech', () => {
  for (const [chassis,id] of [
    ['riot','minigun'], ['riot','quad20'], ['goliath','avenger'], ['bastion','twin120'],
    ['mastiff','twin120'], ['siegeplat','barrage'], ['warden','cannon'],
  ]) {
    const {mounts} = CHASSIS_BY_ID.get(chassis)!;
    const d = {chassis, id, name:id, mobility:frameDrive(chassis), mounts:mounts.map((_,i)=>i?null:id)};
    const gun = buildFoundryUnit(d,0,false,()=>new T.Mesh()).turrets[0];
    assert.ok(gun.muzzles.length && gun.boreDiameter);
    for (const muzzle of gun.muzzles) {
      const slide = muzzle.parent!.children.find(o=>o instanceof T.Mesh);
      assert.ok(slide instanceof T.Mesh);
      const {machine,position} = slide.geometry.attributes;
      const tip = muzzle.position.clone().divide(slide.scale);
      const radius = gun.boreDiameter/(2*slide.scale.y);
      let peak = 0;
      for(let i=0;i<position.count;i++) {
        if(machine.getX(i)!==1)continue;
        const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
        const r=Math.hypot(y-tip.y,z-tip.z);
        if(r>radius*1.25)continue;
        assert.ok(x>tip.x*.755, chassis+' heating along the breech');
        if(x>tip.x*.995)peak=Math.max(peak,machine.getY(i)/8192);
      }
      assert.ok(peak>.64 && peak<=.75, chassis+' '+id+' crown heat '+peak);
    }
  }
});
