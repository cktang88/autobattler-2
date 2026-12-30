import * as T from 'three';
import { bayLamp } from './hoist.ts';

// The viewing booth looks down -Z toward the fixed launch portal. Cast
// short cones down and forward from the two work lamps. Each depth-tested
// slice widens towards the apron, terminating in the reflected patch.
export function hangarScatter(){
  const positions:number[]=[],coords:number[]=[],indices:number[]=[];
  function slice(x:number,y:number,z:number,w:number,h:number,d:number,kind:number){
    const n=positions.length/3;
    positions.push(x-w,y,z, x+w,y,z, x-w,y-h,z+d, x+w,y-h,z+d);
    coords.push(-1,0,kind, 1,0,kind, -1,1,kind, 1,1,kind);
    indices.push(n,n+2,n+1,n+1,n+2,n+3);
  }
  for(const side of [-1,1]){
    const x=side*bayLamp.x;
    slice(x,bayLamp.y,bayLamp.z+.018,.366,bayLamp.y,.37,0);
    slice(x,bayLamp.y+.262,bayLamp.z+.022,.404,.524,0,1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('field',new T.Float32BufferAttribute(coords,3));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 field;
      varying vec3 vBeam;
      void main(){
        vBeam=field;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vBeam;
      void main(){
        float x=vBeam.x, y=vBeam.y, energy;
        if(vBeam.z<.5){
          // Integrate the bright centre and dim penumbra separately.
          float radius=.21+.79*y;
          float r=x/radius;
          float fringe=max(0.,1.-r*r);
          float density=.44*fringe*fringe+.56*exp(-6.*r*r);
          energy=.225*density*smoothstep(0.,.037,y)*(1.-smoothstep(.42,1.,y))/(1.+3.6*y);
        }else{
          vec2 p=vec2(x,2.*y-1.);
          float halo=exp(-6.*dot(p,p));
          energy=.113*halo*halo+.062*halo*exp(-71.*p.y*p.y);
        }
        gl_FragColor=vec4(1.,.641,.325,energy);
      }`
  }));
  mesh.name='Light under the work lamps';
  return mesh;
}
