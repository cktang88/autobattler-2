import * as T from 'three'
import {additiveLight} from './additiveLight.ts'
import {liftPads} from '../proto3d/foundry/repulsors.ts'
import type {AirShimmer} from '../proto3d/airShimmer.ts'
import type {Fx3D} from './fx3d.ts'
import type {Rig} from './units-adapter.ts'
import {HeightBinding,surfaceGLSL,type FieldSurface} from './fieldSurface.ts'

// The spill is tied to the aircraft, not a timed particle. At slow speed
// or on a paused frame, each source still lights the same patch of deck.
// All the pads in view share one draw. Omit them at map scale.
const limit=512
export class RepulsorWake {
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private ground=new HeightBinding()
  private jets=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  private offset=new T.Vector3()
  private shimmer?:AirShimmer
  private pixels=0

  constructor(){
    const g=new T.InstancedBufferGeometry()
    // Sample under the nozzle and around each pressure front. A single
    // plane bridging a crest can disappear right under the lift bell.
    const plane=new T.PlaneGeometry(2,2,4,4).rotateX(-Math.PI/2)
    g.index=plane.index
    g.setAttribute('position',plane.attributes.position)
    g.setAttribute('pad',this.jets.setUsage(T.DynamicDrawUsage))
    g.instanceCount=0
    const mat=new T.ShaderMaterial({
      uniforms:{...this.ground.uniforms,clock:{value:0}},depthWrite:false,transparent:true,
      ...additiveLight,toneMapped:false,
      vertexShader:/* glsl */`
        ${surfaceGLSL}
        attribute vec4 pad;
        varying vec2 p;
        varying float thrust;
        void main() {
          p=position.xz*2.72;
          thrust=pad.w;
          vec2 v=pad.xy+p*pad.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(v.x,groundHeight(v)+.006,v.y,1.);
        }`,
      fragmentShader:/* glsl */`
        varying vec2 p;
        varying float thrust;
        uniform float clock;
        void main(){
          float r=length(p);
          if(r>2.72)discard;
          // Local standing waves travel out under the rim. Interference
          // dissipates before the outer pressure front hits the dust.
          float f=sin(3.1*p.x-1.8*p.y+clock*2.4);
          float g=sin(6.1*p.y+f-clock*3.7)*sin(5.5*p.x+clock*1.9);
          float phase=(r+.034*f+.041*g)*14.-clock*8.;
          float crest=.5+.5*sin(phase);
          float strength=.48+.52*crest*crest;
          float light=exp(-.81*r*r);
          float skirt=exp(-4.1*(r-1.03)*(r-1.03));
          float tail=(1.-smoothstep(1.02,2.72,r))*smoothstep(.61,1.,r);
          vec3 energy=vec3(.024,.214,.333)*light+
              vec3(.052,.179,.205)*skirt*(.57+.43*strength)+
              vec3(.021,.040,.049)*tail*strength*(.66+.34*g);
          gl_FragColor=vec4(energy*thrust,1.);
        }`
    })
    this.mesh=new T.Mesh(g,mat)
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.mesh.name='lift spill'
    this.mesh.renderOrder=6
  }

  setSurface(surface:FieldSurface | null){
    this.ground.setSurface(surface)
  }

  begin(time:number,pixelsPerCell:number,shimmer?:AirShimmer){
    this.shimmer=shimmer
    shimmer?.begin(time)
    this.mesh.visible=false
    this.mesh.geometry.instanceCount=0
    this.mesh.material.uniforms.clock.value=time
    this.pixels=pixelsPerCell
  }

  submit(rig:Pick<Rig,'tpl'|'root'|'L'|'W'>,speed:number,dust?:Fx3D,dt=0){
    const pads=liftPads(rig.tpl.design.chassis)
    if(!pads)return
    const geometry=this.mesh.geometry
    for(const pad of pads){
      const r=pad.r*rig.W
      const px=r*this.pixels
      if(px<=3)continue
      const size=T.MathUtils.smoothstep(px,3,10)
      const power=size*(.69+.48*speed)
      for(let side=-1;side<=1;side+=2){
        const v=this.offset.set(pad.x*rig.L,pad.y*rig.W,pad.z*side*rig.W)
          .applyQuaternion(rig.root.quaternion).add(rig.root.position)
        this.shimmer?.add(v.x,v.y,v.z,r,1.36*power)
        if(px>11)dust?.liftDust(v.x,v.z,r,speed,dt)
        if(geometry.instanceCount>=limit)continue
        this.jets.setXYZW(geometry.instanceCount++,v.x,v.z,r,power)
      }
    }
    if(geometry.instanceCount){
      this.mesh.visible=true
      this.jets.needsUpdate=true
    }
  }

  dispose(){
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
