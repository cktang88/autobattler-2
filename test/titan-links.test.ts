import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Box3,Matrix4,Mesh,Vector3} from 'three';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts';
import {titanHalfAxle} from '../src/client/proto3d/foundry/titanFrame.ts';
import {obstacle} from '../src/client/render3d/bore-clearance.ts';
import {UnitLayer,type Rig} from '../src/client/render3d/units-adapter.ts';
import {CHASSIS_BY_ID} from '../src/shared/parts.ts';
import {titanBalance} from '../src/shared/titanJoints.ts';

function titan(main:string|null,service:string|null) {
  return {id:'link',name:'Titan',chassis:'titan',mobility:'titanlegs',mounts:[main,service,'cannon',null,null]};
}

test('installed Titan weapons balance on the elevation shaft with the expected axial moment',()=>{
  for(const pair of [['massdriver','avenger'],['annihilator','missilebattery'],['stormcore','siegeplasma']]){
    const u=buildFoundryUnit(titan(pair[0],pair[1]),0,false,()=>new Mesh());
    u.root.updateMatrixWorld(true);
    for(const [slot,id] of pair.entries()){
      // Integrate signed tetrahedra from the actual receiver, load and
      // moving sections. Ignore the trunnions supporting that load.
      const pin=u.turrets[slot].pitch,local=pin.matrixWorld.clone().invert();
      let volume=0,first=0,second=0;
      const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3();
      pin.traverse(mesh=>{
        if(!(mesh instanceof Mesh)||mesh.name.startsWith('bearing'))return;
        const matrix=local.clone().multiply(mesh.matrixWorld);
        const indices=mesh.geometry.index!.array,p=mesh.geometry.attributes.position;
        for(let i=0;i<indices.length;i+=3){
          a.fromBufferAttribute(p,indices[i]).applyMatrix4(matrix);
          b.fromBufferAttribute(p,indices[i+1]).applyMatrix4(matrix);
          c.fromBufferAttribute(p,indices[i+2]).applyMatrix4(matrix);
          const v=a.dot(n.crossVectors(b,c)),sum=a.x+b.x+c.x;
          volume+=v;
          first+=v*sum/4;
          second+=v*(sum*sum+a.x*a.x+b.x*b.x+c.x*c.x)/20;
        }
      });
      const center=first/volume,gyration=Math.sqrt(second/volume-center*center);
      assert.ok(Math.abs(center/u.W)<.009,id+' overhung the pin');
      assert.ok(Math.abs(gyration/u.W-titanBalance(id).gyration)<.008,id+' changed inertia');
    }
  }
});

// The model matrices include the width scale. Convert each endpoint
// back into the mating part's own frame to test the actual joint.
function checkLinks(world:(name:string)=>Matrix4,pitch:Matrix4,width:number,slot:number) {
  for(const side of [-1,1]){
    const rod=world('ram'+slot+':'+side),sleeve=world('sleeve'+slot+':'+side);
    const pin=new Vector3(0,0,side*titanHalfAxle(slot)*width).applyMatrix4(pitch);
    assert.ok(pin.distanceTo(new Vector3().setFromMatrixPosition(rod))<1e-6,'detached gun journal');
    const end=new Vector3(-.281,0,0).applyMatrix4(rod).applyMatrix4(sleeve.clone().invert());
    assert.ok(Math.hypot(end.y,end.z)<1e-6,'bent piston');
    assert.ok(end.x>.01 && end.x<.23,'rod left its guide or went through the elbow');
  }
}

test('Titan forks stay seated and leave room for the breech through cross aim and recoil',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit(titan('stormcore','siegeplasma'),0,far,()=>new Mesh());
    const [main,service]=u.turrets;
    const meshes=u.linkage!.children.map(o=>o.children[0] as Mesh);
    const parts={meshes,owner:meshes.map(()=>-1)};
    const world=(name:string)=>u.linkage!.getObjectByName(name)!.children[0].matrixWorld;
    for(const yaw of [-.76,-.3,0,.3,.76])for(const tilt of [-1.15,-.45,-.34,-.18,0,.18,.45,1.32]){
      u.animate(tilt,.016,1,.6);
      main.yaw.rotation.y=tilt*3;
      main.pitch.rotation.y=-Math.abs(yaw)*.807/.76;
      main.pitch.rotation.z=tilt;
      main.recoil.position.x=tilt<0?-.075*u.W:0;
      u.root.updateMatrixWorld(true);
      service.yaw.rotation.y=yaw;
      service.pitch.rotation.z=tilt;
      service.yaw.updateMatrixWorld(true);
      for(const [slot,t] of [main,service].entries()){
        checkLinks(world,t.pitch.matrixWorld,u.W,slot);
        for(const side of [-.032,0,.032]){
          const at=(x:number)=>new Vector3(x,0,side).multiplyScalar(u.W).applyMatrix4(t.pitch.matrixWorld);
          assert.equal(obstacle(parts,undefined,undefined,at(slot?-.177:-.27),at(-.09))?.parent?.name,undefined,
            [far,slot,yaw,tilt,side].join('/'));
        }
      }
    }
  }
});

test('empty Titan claws stay in lane at rest and swing past a raised knee while turning',()=>{
  const u=buildFoundryUnit(titan(null,null),0,false,()=>new Mesh());
  const bounds=new Box3().setFromObject(u.root,true);
  const lane=CHASSIS_BY_ID.get('titan')!.footprint![0];
  assert.ok(Math.max(-bounds.min.z,bounds.max.z)*foundryScale(u.S)<=lane/2);
  const meshes=['thigh-1','thigh1','shin-1','shin1'].map(name=>u.root.getObjectByName(name) as Mesh);
  const legs={meshes,owner:meshes.map(()=>-1)};
  for(const yaw of [-.4,-.28,0,.28,.4])for(let k=0;k<12;k++){
    u.turrets[0].yaw.rotation.y=yaw;
    u.animate(k/12,.016,1);
    u.root.updateMatrixWorld(true);
    for(const slot of [0,1]){
      const claw=u.linkage!.getObjectByName('claw'+slot)!.children[0].matrixWorld;
      for(const [x,y] of [[.095,-.07],[.084,-.094]]){
        const at=(z:number)=>new Vector3(x,y,z).applyMatrix4(claw);
        assert.equal(obstacle(legs,undefined,undefined,at(-.022),at(.022))?.name,undefined);
      }
    }
  }
});

test('two Titans in one batch solve each arm independently and reset on reuse',ctx=>{
  const previous=foundryEnabled(),globals=globalThis as {document?:unknown},old=globals.document;
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(old===undefined)delete globals.document;
  });
  const fit=titan('massdriver','avenger');
  const a=layer.acquire(fit,0),b=layer.acquire(fit,0);
  const mesh=(rig:Rig,name:string)=>{
    const m=new Matrix4();
    rig.meshMatrix(rig.tpl.meshes.findIndex(o=>o.parent?.name===name),m);
    return m;
  };
  a.update(0);b.update(0);
  const rest=mesh(b,'upperArm0');
  a.kick(0,2);
  a.update(.04);
  assert.ok(!mesh(a,'upperArm0').equals(rest),'recoil failed to reach the shoulder');
  assert.ok(mesh(a,'upperArm1').equals(mesh(b,'upperArm1')),'kick leaked to the other arm');
  for(const [rig,side] of [[a,1],[b,-1]] as const){
    rig.animate(side*.25,.016,1);
    rig.lay(0,new Vector3(13,5,side*4));
    rig.lay(1,new Vector3(13,1,side*3));
  }
  for(const rig of [a,b]){
    rig.update(.016);
    for(const slot of [0,1])checkLinks(name=>mesh(rig,name),rig.all[slot].pitch.matrixWorld,rig.tpl.unit.W,slot);
  }
  layer.release(a);
  const reused=layer.acquire(fit,0);
  reused.update(0);
  assert.ok(mesh(reused,'upperArm0').equals(rest),'stale firing pose');
});
