import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {frameDrive} from '../src/shared/frames.ts'
import {readElectrodes} from '../src/client/render3d/discharge.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {prepareWeapon,recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'

const installs:[string,string,(string|null)[]][]=[
  ['bastion','plasma',['plasma','plasma']],
  ['warlord','plasma',[null,'plasma','plasma']],
  ['colossus','arclance',['arclance']],
  ['colossus','voidlance',['voidlance']],
  ['monitor','voidlance',['voidlance']],
  ['monitor','arclance',['arclance']],
  ['saucer','gravity',['gravity','gravity']]
]

for(const [chassis,id,mounts] of installs)test(chassis+' '+id+' has a centred, unobstructed aperture through the complete charge and recoil stroke',()=>{
  for(const far of [false,true]){
    const d={id,name:id,chassis,mobility:frameDrive(chassis),mounts}
    const u=buildFoundryUnit(d,0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const solids=solidsFor(u,meshes)
    // Include each mount's own bridge, even the host of a paired gun.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))solids.owner[i]=-1})
    const p=new T.Vector3(),q=new T.Vector3(),delta=new T.Vector3()
    const pins=[new T.Vector3(),new T.Vector3()]
    for(const [i,gun] of u.turrets.entries()){
      assert.equal(gun.muzzles.length,1)
      assert.equal(gun.muzzles[0].parent,gun.recoil)
      // Charging sleeves are packed in the same draw as the complete
      // recoil assembly. Moving them must not carry the contacts away.
      const slides=meshes.filter(o=>o.name===i+'slide')
      assert.equal(slides.length,1)
      const slide=slides[0]
      const {position,machine,uv}=slide.geometry.attributes
      const travel=new Set<string>()
      const tip=gun.muzzles[0].position
      const bore=gun.boreDiameter!*.5
      const arc=id==='arclance'
      const front=arc?gun.electrodes!:[new T.Vector3(0,0,0)]
      const r=front.map(()=>Infinity)
      let nose=-Infinity,source=-Infinity
      for(let j=0;j<position.count;j++){
        p.fromBufferAttribute(position,j).multiply(slide.scale)
        nose=Math.max(nose,p.x)
        assert.ok(uv.getY(j)<=1,'always-on light in the recoil assembly')
        if(machine?.getX(j)===2&&machine.getW(j)>0)source=Math.max(source,p.x)
        if(machine?.getX(j)===5){
          delta.set(machine.getY(j),machine.getZ(j),machine.getW(j))
          travel.add(delta.toArray().join('/'))
          nose=Math.max(nose,p.x+delta.x/8192*slide.scale.x)
        }
        if(Math.abs(p.x-tip.x)>1e-6)continue
        if(arc&&(uv.getY(j)<.7||(machine?.getX(j)??0)>1))continue
        q.subVectors(p,tip)
        for(let k=0;k<front.length;k++)r[k]=Math.min(r[k],q.distanceTo(front[k]))
      }
      if(!far){
        assert.ok(source>tip.x*.9,'missing powered throat')
        assert.ok(source<tip.x*.99,'power projects into the exit lip')
      }
      assert.equal(travel.size,far?0:arc?4:id==='gravity'?4:3)
      assert.ok(Math.abs(nose-tip.x)<1e-6,'metal extends past the firing plane')
      for(const radius of r){
        if(arc)assert.ok(radius<1e-6,'missing conducting tip')
        else assert.ok(radius>=bore-1e-6&&radius<=bore*1.04,'exit does not match bore')
      }
    }
    for(const [deg,range,y] of [[0,1.8,2.3],[90,2.5,.42],[195,4.5,.42],[240,8,.42],[325,16,2.3]]){
      const a=deg*Math.PI/180,target=new T.Vector3(Math.cos(a)*range,y,Math.sin(a)*range)
      u.animate(a,.016,1,a)
      u.root.updateMatrixWorld(true)
      for(const gun of u.turrets){
        prepareWeapon(gun,.1,true,false,.08)
        recoilKick(gun)
        recoilRelax(gun,.025)
        layGun(gun,gun.yaw.parent!.matrixWorld,target,0)
        gun.yaw.updateMatrixWorld(true)
      }
      for(const [i,gun] of u.turrets.entries()){
        const matrix=gun.muzzles[0].matrixWorld
        const axis=new T.Vector3().setFromMatrixColumn(matrix,0).normalize()
        const tip=new T.Vector3().setFromMatrixPosition(matrix)
        const back=p.setFromMatrixPosition(gun.pitch.matrixWorld).sub(tip).dot(axis)
        const radius=gun.boreDiameter!*.5*u.root.scale.x
        const count=readElectrodes(gun,pins)
        assert.equal(count,id==='arclance'?2:1)
        for(let k=0;k<count;k++)for(const d of [0,-1,1,-2,2]){
          delta.setFromMatrixColumn(matrix,Math.abs(d)).normalize().multiplyScalar(Math.sign(d)*radius)
          q.addVectors(pins[k],delta)
          p.copy(q).addScaledVector(axis,back)
          assert.equal(obstacle(solids,undefined,i,p,q)?.name,undefined,[far,i,deg,k,d].join('/'))
        }
        recoilRelax(gun,1)
      }
    }
  }
})
