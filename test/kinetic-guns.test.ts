import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildGun} from '../src/client/proto3d/foundry/guns.ts';

// Shoot back into the modeled rim. A floating marker or a solid plate
// across the channel can pass a forward-only projectile test.
function openTo(g:T.Group, radius:number, depth:number) {
  const ray=new T.Raycaster();
  ray.ray.direction.set(-1,0,0);
  ray.far=depth+.01;
  g.updateMatrixWorld(true);
  const markers=g.getObjectsByProperty('name','muzzle');
  for(const m of markers) {
    const p=m.getWorldPosition(new T.Vector3());
    assert.equal(p.x,1);
    for(let i=-1;i<8;i++) {
      const a=i*Math.PI/4;
      ray.ray.origin.copy(p);
      ray.ray.origin.x+=.01;
      if(i>=0) {
        ray.ray.origin.y+=radius*Math.cos(a);
        ray.ray.origin.z+=radius*Math.sin(a);
      }
      const hit=ray.intersectObject(g)[0];
      assert.ok(!hit,g.name+' '+p.toArray()+' blocked at '+hit?.point.toArray());
    }
  }
  return markers;
}

test('the two mass-driver launch axes stay open from their injection collars to the pole tips',()=>{
  for(const far of [false,true]){
    const g=buildGun('massdriver',4,far,'lance');
    assert.equal(g.userData.boreDiameter,.074);
    const tips=openTo(g,g.userData.boreDiameter*.5,.54);
    assert.deepEqual(tips.map(m=>m.position.z),[.093,-.093]);
    assert.ok(tips.every(m=>m.parent?.name==='recoil'));
    if(!far) {
      const selectors=new Set<number>();
      g.traverse(p=>{if(p.userData.machine)selectors.add(p.userData.machine[0]);});
      assert.deepEqual([...selectors].sort(),[4,5]);
    }
  }
});

test('only the Avenger barrels rotate, while the chain advances on the fixed receiver',()=>{
  for (const id of ['goliath','monolith']) {
    const g=buildGun('avenger',4,false,id);
    const rotor=g.getObjectByName('spin')!;
    const lo=buildGun('avenger',4,true,id);
    assert.equal(g.userData.boreDiameter,lo.userData.boreDiameter);
    assert.deepEqual(g.getObjectsByProperty('name','muzzle').map(m=>m.position.toArray()),
      lo.getObjectsByProperty('name','muzzle').map(m=>m.position.toArray()));
    let links=0;
    g.traverse(p=>{
      if(p.userData.machine?.[0]===4) {
        assert.equal(p.parent,g);
        assert.ok(Math.hypot(...p.userData.machine.slice(2))>.02);
        links++;
      }
    });
    assert.ok(links>=10);
    for (const angle of [0,.48,2.07]) {
      rotor.rotation.x=angle;
      const tips=openTo(g,g.userData.boreDiameter*.46,.166);
      assert.equal(tips.length,7);
      assert.ok(tips.every(m=>m.parent===rotor));
    }
  }
});

test('open airburst and siege brakes retain the exact firing lanes through recoil',()=>{
  for(const [kind,chassis,n,r] of [
    ['siege240','leviathan',1,.066],['skyfortress','goliath',4,.025],
  ] as const) {
    const near=buildGun(kind,1,false,chassis);
    const far=buildGun(kind,1,true,chassis);
    assert.equal(near.userData.boreDiameter,2*r*.758);
    assert.equal(near.userData.boreDiameter,far.userData.boreDiameter);
    const tips=openTo(near,r*.758*.92,.112);
    assert.equal(tips.length,n);
    assert.deepEqual(tips.map(m=>m.position.toArray()),
      far.getObjectsByProperty('name','muzzle').map(m=>m.position.toArray()));
    for(const tip of tips)assert.equal(tip.parent?.name,'recoil');
    const slide=near.getObjectByName('recoil')!;
    slide.position.x=-.118;
    near.updateMatrixWorld();
    for(const tip of tips)assert.equal(tip.getWorldPosition(new T.Vector3()).x,.882);
    const moving:T.Object3D[]=[];
    near.traverse(p=>{if(p.userData.machine?.[0]===4)moving.push(p);});
    const step=kind==='skyfortress'?2:1;
    assert.ok(moving.some(p=>Math.abs(p.userData.machine[step])>.03));
    assert.ok(moving.every(p=>p.parent===near));
  }
});

test('induction and rail launchers have a recessed muzzle, distinct channels and live charge clamps',()=>{
  for(const id of ['gauss','railgun','lightrail']){
    for(const far of [false,true]){
      const g=buildGun(id,0,far,id==='lightrail'?'hunter':'mastiff');
      const r=g.userData.boreDiameter*.5;
      const tips=openTo(g,.86*r,.645);
      assert.equal(tips.length,1);
      assert.equal(tips[0].parent?.name,'recoil');
      assert.deepEqual(tips[0].position.toArray(),[1,0,0]);
      const slide=g.getObjectByName('recoil')!;
      const inside=new T.Raycaster(new T.Vector3(1.02,0,0),new T.Vector3(-1,0,0));
      const hit=inside.intersectObject(slide)[0];
      assert.ok(hit.point.x>.28 && hit.point.x<.34,id+' must stop at the injector');
      const sky=new T.Raycaster(new T.Vector3(.68,1,0),new T.Vector3(0,-1,0));
      assert.equal(!!sky.intersectObject(slide).length,id==='gauss','rail slot must remain clear');
      const selectors=new Set<number>();
      let contacts=0;
      g.traverse(o=>{
        if(o.userData.machine)selectors.add(o.userData.machine[0]);
        if(o.userData.excited){
          assert.ok(!o.userData.machine,'a powered contact cannot be on a slider');
          contacts++;
        }
        assert.ok(!['light','ion'].includes(o.name),id+' has an always-on light');
      });
      assert.equal(contacts,far?0:2,id+' recessed contacts');
      if(!far)assert.deepEqual([...selectors].sort(),[4,5]);
    }
  }
});
