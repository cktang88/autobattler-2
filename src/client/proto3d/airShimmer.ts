import * as T from 'three'
import type { Turbine } from './units3d.ts'
import { Pass } from 'three/addons/postprocessing/Pass.js'

const limit=24
const stride=5
// Support of an oriented ellipsoid along a clip-space plane. A is the
// exhaust direction, B its up vector. The lateral radius is implicit.
function extent(p:Float32Array,i:number,r:number,x:number,y:number,z:number){
  const a=x*p[i]+y*p[i+1]+z*p[i+2], b=x*p[i+4]+y*p[i+5]+z*p[i+6]
  return Math.sqrt(Math.max(0,r*r*(x*x+y*y+z*z-a*a-b*b)+(a*p[i+3])**2+(b*p[i+7])**2))
}

/**
 * Optical turbulence under lift engines and behind hot nozzles. Install
 * immediately after RenderPass, while the opaque scene depth is intact.
 * The second composer target is scratch space until the next swap.
 */
export class AirShimmer extends Pass {
  private readonly pending=new Float32Array(2048*stride)
  private count=0
  private readonly axes=new Float32Array(2048*8)
  private readonly aft=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  private readonly up=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  private readonly spray=new T.InstancedBufferAttribute(new Float32Array(limit*4),4)
  private readonly amplitude=new T.InstancedBufferAttribute(new Float32Array(limit),1)
  private readonly regions=new Float32Array(limit*stride)
  private readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private readonly patch=new T.Box2()
  private readonly transform=new T.Matrix4()
  private readonly point=new T.Vector4()
  private readonly scissor=new T.Vector4()

  private readonly camera:T.Camera
  constructor(camera:T.Camera){
    super()
    this.camera=camera
    this.enabled=false
    this.needsSwap=false
    const sphere=new T.SphereGeometry(1,16,8)
    const geometry=new T.InstancedBufferGeometry()
    geometry.index=sphere.index
    geometry.setAttribute('position',sphere.getAttribute('position'))
    geometry.setAttribute('jet',this.spray.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('aft',this.aft.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('vertical',this.up.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('power',this.amplitude.setUsage(T.DynamicDrawUsage))
    const material=new T.ShaderMaterial({
      depthTest:true,depthWrite:false,blending:T.NoBlending,toneMapped:false,
      uniforms:{sceneColor:{value:null},texel:{value:new T.Vector2()},clock:{value:0}},
      vertexShader:/* glsl */`
        attribute vec4 jet;
        attribute float power;
        attribute vec4 aft, vertical;
        varying float phase;
        varying vec3 field, eye;
        varying float gain;
        void main(){
          gain=power;
          field=position;
          phase=0.;
          if(aft.w>0.){
            // A banked nozzle can have a very different horizontal
            // and vertical spread. Transform the eye into gas space.
            mat3 basis=mat3(aft.xyz,vertical.xyz,cross(aft.xyz,vertical.xyz));
            vec3 size=vec3(aft.w,vertical.w,jet.w);
            eye=((cameraPosition-jet.xyz)*basis)/size;
            phase=1.+fract(aft.w*71.+vertical.w*13.)*31.;
            gl_Position=projectionMatrix*viewMatrix*vec4(jet.xyz+basis*(position*size),1.);
            return;
          }
          // Fit the whole vertical lobe between the ground and the pad.
          // In open air use a rounder volume around the exhaust stream.
          float height=min(jet.w*.63,jet.y*.47);
          vec3 origin=jet.xyz-vec3(0.,height,0.);
          vec3 radius=vec3(jet.w,height,jet.w);
          eye=(cameraPosition-origin)/radius;
          gl_Position=projectionMatrix*viewMatrix*vec4(origin+position*radius,1.);
        }`,
      fragmentShader:/* glsl */`
        uniform sampler2D sceneColor;
        uniform float clock;
        varying float phase;
        uniform vec2 texel;
        varying vec3 field, eye;
        varying float gain;
        void main(){
          // Path length through the hot layer goes to zero at its rim.
          vec3 ray=normalize(eye-field);
          float chord=max(dot(normalize(field),ray),0.);
          vec3 p=field-ray*chord;
          float radius=length(p);
          vec2 uv=gl_FragCoord.xy*texel;
          vec2 radial=(mat3(viewMatrix)*p).xy;
          // A travelling pressure wave breaks up in two counter-rotating
          // eddies. Noise is local to the engine, never screen-locked.
          float a=sin(dot(p,vec3(8.,5.,-6.))-clock*3.8);
          float b=cos(dot(p,vec3(-7.,6.,7.))+clock*4.9);
          float front=sin(radius*21.-clock*9.2+.71*a+.54*b);
          vec2 turbulence=vec2(sin(15.*p.z+5.*p.x+2.*b-clock*6.),
                              cos(12.*p.x-8.*p.y+2.*a-clock*4.));
          // Negative power tags the passing compression front of a shell.
          // The leading shock and trailing rarefaction bend in opposite
          // directions. Leave the air inside the expanding wave still.
          vec2 offset;
          float grit=0.;
          vec3 radiance=vec3(0.);
          if(phase>0.){
            // Turbulence convects aft. The faint incandescent core hugs
            // the lip. Only refracted scenery remains in the far wake.
            float t=.5+.5*p.x;
            float pulse=clock*10.7-phase;
            vec2 swirl=vec2(sin(23.*t-pulse+3.*p.z),cos(34.*t-pulse*1.21+4.*p.y));
            vec2 flow=p.yz+.094*t*swirl;
            float shear=dot(flow,flow);
            float hot=exp(-shear*(7.8-5.5*t));
            vec2 shearWave=vec2(sin(17.*p.y+6.*p.z+swirl.y*2.3+54.*t-pulse*2.31),
                                cos(14.*p.z-8.*p.y+swirl.x*2.2+46.*t-pulse*2.04));
            float fade=smoothstep(0.,.44,chord)*(1.-smoothstep(.52,1.,t));
            float flux=(.21+.79*hot)*fade*gain;
            // Cap deflection across fins downstream of a wing engine.
            // Fine heat shimmer should leave straight metal edges legible.
            offset=(shearWave*.31+swirl*.13)*min(3.6,flux)*texel;
            float inner=exp(-shear*17.-10.4*t);
            float bands=.72+.28*cos(46.*t+swirl.x*.64);
            radiance=(vec3(.212,.302,.49)*inner*bands+vec3(.012,.016,.021)*hot)
                    *fade*min(1.65,gain);
          }else if(gain<0.){
            float d=radius-.79+.025*a+.014*b;
            float crest=exp(-145.*d*d);
            float wave=crest-.59*exp(-114.*(d+.135)*(d+.135));
            float pulse=smoothstep(.0,.35,chord)*(-gain);
            offset=(radial*2.07+.15*turbulence)*wave*pulse*texel;
            // Brief backscatter from lifted fines at the compression
            // crest. Keep breaks in the sheet and the wake transparent.
            float loft=.45+.31*a+.26*b+.16*turbulence.y;
            grit=.043*pulse*crest*crest*smoothstep(.15,.94,loft);
          }else{
            offset=(radial*(1.43*front)+.49*turbulence)*smoothstep(.0,.74,chord)*gain*texel;
          }
          vec4 base=texture2D(sceneColor,uv);
          vec4 bent=texture2D(sceneColor,uv+offset);
          // A displaced sample can cross the edge of a hot emitter in
          // front of the volume. Keep that highlight on its actual lamp.
          float glow=max(bent.r,max(bent.g,bent.b))-max(base.r,max(base.g,base.b));
          gl_FragColor=mix(bent,base,smoothstep(.29,1.1,glow));
          gl_FragColor.rgb+=radiance+grit*max(vec3(0.),vec3(.55,.502,.437)-gl_FragColor.rgb);
        }`
    })
    this.mesh=new T.Mesh(geometry,material)
    this.mesh.frustumCulled=false
  }

  begin(time:number){
    this.mesh.material.uniforms.clock.value=time
    this.count=0
    this.enabled=false
  }

  /** World-space outlet and physical radius, before the exhaust spreads. */
  add(x:number,y:number,z:number,radius:number,strength=1){
    if(strength>0)this.enqueue(x,y,z,radius*1.8,strength)
  }

  /** Read the live aircraft's uniformly scaled pose, including its
   * bank. The near end stays just inside each ring as the iris opens. */
  exhaust(body:T.Matrix4,ports:readonly Turbine[],id:number){
    const m=body.elements,a=this.axes
    const scale=Math.hypot(m[0],m[1],m[2])
    if(!(scale>0))return
    for(let k=0;k<ports.length;k++){
      const [x,y,z,w,h]=ports[k]
      if(!(w>0&&h>0))continue
      const d=Math.sqrt(w*h)
      const length=d*(4.1+.16*Math.sin(id*4.73+k*2.61))
      const rear=x-length*.91
      const n=this.count
      this.enqueue(m[12]+rear*m[0]+y*m[4]+z*m[8],m[13]+rear*m[1]+y*m[5]+z*m[9],
        m[14]+rear*m[2]+y*m[6]+z*m[10],(w*1.14+d*.42)*scale,.96)
      if(this.count===n)continue
      const i=8*n
      a[i]=-m[0]/scale;a[i+1]=-m[1]/scale;a[i+2]=-m[2]/scale;a[i+3]=length*scale
      a[i+4]=m[4]/scale;a[i+5]=m[5]/scale;a[i+6]=m[6]/scale;a[i+7]=(h*1.16+d*.53)*scale
    }
  }

  /** The peak of the distortion runs at 79% of the support radius. */
  pressure(x:number,z:number,radius:number,strength:number,ground=0){
    if(strength>0)this.enqueue(x,ground+.72*radius,z,radius/.79,-strength)
  }

  private enqueue(x:number,y:number,z:number,radius:number,strength:number){
    const p=this.pending,j=this.count*stride
    if(y<=.001||radius<=0||j>=p.length||!Number.isFinite(x+y+z+radius+strength))return
    this.axes[this.count*8+3]=0
    p[j]=x;p[j+1]=y;p[j+2]=z;p[j+3]=radius;p[j+4]=strength
    this.count++
    this.enabled=true
  }

  private project(width:number,height:number){
    const camera=this.camera,p=this.pending,v=this.point,regions=this.regions
    const scale=.5*height*camera.projectionMatrix.elements[5]
    const vp=this.transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const m=vp.elements
    let visible=0,smallest=0
    for(let i=0;i<this.count*stride;i+=stride){
      const a=this.axes,b=i/stride*8,flight=a[b+3]>0
      const x=p[i],y=p[i+1],z=p[i+2],r=p[i+3],h=flight?0:Math.min(r*.63,y*.47)
      v.set(x,y-h,z,1).applyMatrix4(vp)
      if(v.w<=0||v.z>v.w||v.z< -v.w)continue
      const footprint=flight?Math.sqrt(a[b+3]*Math.max(r,a[b+7])):r
      const pixels=footprint*scale/v.w
      if(pixels<=18 || (visible===limit && pixels<=regions[stride*smallest+4]))continue
      // Project the ellipsoid's support along each clip axis, taking
      // the smallest possible W as denominator. At ground level the
      // copied band is much thinner than the pad's screen diameter.
      const nearest=v.w-(flight?extent(a,b,r,m[3],m[7],m[11]):Math.hypot(m[3]*r,m[7]*h,m[11]*r))
      if(nearest<=0)continue
      const nx=v.x/v.w,ny=v.y/v.w
      const xx=m[0]-nx*m[3],xy=m[4]-nx*m[7],xz=m[8]-nx*m[11]
      const yx=m[1]-ny*m[3],yy=m[5]-ny*m[7],yz=m[9]-ny*m[11]
      const dx=(flight?extent(a,b,r,xx,xy,xz):Math.hypot(xx*r,xy*h,xz*r))/nearest
      const dy=(flight?extent(a,b,r,yx,yy,yz):Math.hypot(yx*r,yy*h,yz*r))/nearest
      if(nx+dx< -1||ny+dy< -1||nx-dx>1||ny-dy>1)continue
      const index=visible<limit?visible++:smallest
      this.aft.setXYZW(index,a[b],a[b+1],a[b+2],a[b+3])
      if(flight)this.up.setXYZW(index,a[b+4],a[b+5],a[b+6],a[b+7])
      this.spray.setXYZW(index,x,y,z,r)
      const power=Math.sign(p[i+4])*Math.min(4.5,pixels*.045*Math.abs(p[i+4]))*T.MathUtils.smoothstep(pixels,18,42)
      this.amplitude.setX(index,power)
      const j=stride*index
      regions[j]=(nx+1-dx)*width*.5
      regions[j+1]=(ny+1-dy)*height*.5
      regions[j+2]=(nx+1+dx)*width*.5
      regions[j+3]=(ny+1+dy)*height*.5
      regions[j+4]=pixels
      if(visible===limit){
        smallest=0
        for(let k=1;k<visible;k++)if(regions[stride*k+4]<regions[stride*smallest+4])smallest=k
      }
    }
    if(!visible)return 0
    let left=width,bottom=height,right=0,top=0
    // Maximum displacement is 4.5 × (1.43 + 0.49) plus the
    // bilinear footprint, rounded up to leave a texel of guard space.
    for(let j=0;j<visible*stride;j+=stride){
      left=Math.min(left,regions[j]-11);bottom=Math.min(bottom,regions[j+1]-11)
      right=Math.max(right,regions[j+2]+11);top=Math.max(top,regions[j+3]+11)
    }
    this.patch.min.set(Math.max(0,Math.floor(left)),Math.max(0,Math.floor(bottom)))
    this.patch.max.set(Math.min(width,Math.ceil(right)),Math.min(height,Math.ceil(top)))
    return visible
  }

  override render(renderer:T.WebGLRenderer,write:T.WebGLRenderTarget,read:T.WebGLRenderTarget){
    if(!this.count||!read.depthBuffer||renderer.xr.isPresenting)return
    if(read.samples>0&&(!read.storeMultisampledDepthBuffer||!read.storeMultisampledColorBuffer))return
    const n=this.project(read.width,read.height)
    this.mesh.geometry.instanceCount=n
    if(!n)return
    // RenderPass has just resolved its HDR color. Copy only the visible
    // patch into the idle ping-pong texture, then perturb the original
    // samples using its existing depth test. No camera-sized auxiliary
    // buffer, depth prepass, or full-screen composite.
    renderer.initRenderTarget(write)
    const clear=renderer.autoClear,old=renderer.getRenderTarget(),test=read.scissorTest
    this.scissor.copy(read.scissor)
    const {min,max}=this.patch
    const uniforms=this.mesh.material.uniforms
    uniforms.sceneColor.value=write.texture
    uniforms.texel.value.set(1/read.width,1/read.height)
    this.aft.needsUpdate=this.up.needsUpdate=true
    this.spray.needsUpdate=this.amplitude.needsUpdate=true
    try{
      renderer.copyTextureToTexture(read.texture,write.texture,this.patch,min)
      renderer.autoClear=false
      read.scissor.set(min.x,min.y,max.x-min.x,max.y-min.y)
      read.scissorTest=true
      renderer.setRenderTarget(read)
      renderer.render(this.mesh,this.camera)
    }finally{
      renderer.autoClear=clear
      read.scissorTest=test
      read.scissor.copy(this.scissor)
      renderer.setRenderTarget(old)
    }
  }

  override dispose(){
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
