import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {frameDrive} from '../src/shared/frames.ts'
import {readElectrodes} from '../src/client/render3d/discharge.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {prepareWeapon,recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'

const layouts:[string,string[]][]=[
  ['titan',['stormcore','missilebattery','cannon']],
  ['monolith',['stormtower','heavyflak']],
  ['arachne',['stormcore','stormtower','stormtower']],
]

for(const [chassis,mounts] of layouts)test(chassis+' arcs start on the exposed contact faces throughout aim, charge and recoil',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const pins=Array.from({length:4},()=>new T.Vector3())
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    for(const [i,gun] of u.turrets.entries()){
      if(!mounts[i].startsWith('storm'))continue
      const vertical=chassis==='monolith'
      const poles=mounts[i]==='stormcore'?3:4
      const sleeve=meshes.find(m=>m.name===i+(vertical?'receiver':'slide'))!
      const {position,machine,uv}=sleeve.geometry.attributes
      // Charge drives just the arm sliders. The facing on the terminal
      // cannot be translated by that channel, even at maximum extension.
      const tips:number[]=[],arms=new Set<string>()
      let corona=false
      for(let j=0;j<position.count;j++){
        // Only solid, unpowered conductive metal qualifies as a contact.
        assert.ok(uv.getY(j)<=1,'always-on light on a conducting post')
        if(uv.getY(j)>.7&&(machine?.getX(j)??0)<=1)tips.push(j)
        if(machine?.getX(j)===2&&machine.getW(j)>0)corona=true
        if(machine?.getX(j)===5)arms.add([machine.getY(j),machine.getZ(j),machine.getW(j)].join('/'))
      }
      assert.equal(arms.size,far?0:poles)
      assert.ok(tips.length>0)
      assert.equal(corona,!far,'charged corona channel missing')
      assert.equal(gun.muzzles.length,poles===3?3:1)
      assert.equal(gun.muzzles[0].parent,vertical?gun.yaw:gun.recoil)
      for(let j=0;j<6;j++){
        const a=Math.PI*j/3
        const target=new T.Vector3(Math.cos(a)*15,.42,Math.sin(a)*15)
        u.animate(.31*j,.016,1,a)
        if(j%2)recoilKick(gun)
        prepareWeapon(gun,.1,true,false,.07)
        recoilRelax(gun,.025)
        u.root.updateMatrixWorld(true)
        for(const t of u.turrets){
          layGun(t,t.yaw.parent!.matrixWorld,target,j%t.muzzles.length)
          t.yaw.updateMatrixWorld(true)
        }
        assert.equal(readElectrodes(gun,pins),poles)
        // Rays across the firing vehicle's own leg are legitimate
        // blocked orders. All branches join the selected tube's path
        // near the nose and only that common path runs downrange.
        const tube=j%gun.muzzles.length
        const from=new T.Vector3().setFromMatrixPosition(gun.muzzles[tube].matrixWorld)
        const hit=obstacle(parts,undefined,i,from,target)
        if(hit&&!gun.atStop)assert.ok(obstruction(parts,undefined,i,gun,tube,target))
        const gap=pins[0].distanceTo(pins[1])
        const join=from.clone()
        if(vertical)join.y+=gap*1.5
        else join.lerp(target,Math.min(.23,1.58*gap/from.distanceTo(target)))
        const tip=new T.Vector3()
        const id=[chassis,far,i,j].join('/')
        for(let k=0;k<poles;k++){
          const pin=pins[k]
          assert.ok(tips.some(idx=>tip.fromBufferAttribute(position,idx).applyMatrix4(sleeve.matrixWorld)
            .distanceToSquared(pin)<1e-10),id+' unattached contact '+k)
          for(let q=0;q<k;q++)assert.ok(pins[q].distanceTo(pin)>.02,id+' merged contacts')
          if(vertical)assert.ok(Math.abs(pin.y-pins[0].y)<1e-6)
          if(!gun.atStop&&!hit)assert.equal(obstacle(parts,undefined,i,pin,join)?.name,undefined,id+' occluded discharge')
        }
        recoilRelax(gun,1)
      }
    }
  }
})
