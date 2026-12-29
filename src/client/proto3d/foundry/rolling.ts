// Positive radius = rotating hub, negative = shoe's distance along the track.
// All dimensions here are in suspension units. An elongated hull scales the
// geometry along X only after baking. Undo that stretch before rotating.
export type Drive = [x:number, y:number, radius:number, lateral:number]
export const trackRadius=.094
export const trackY=-.07

export function shoeAt(d:number,half:number) {
  const run=half*2, side=run+Math.PI*trackRadius
  const s=d<side?1:-1, t=s===1?d:d-side
  const a=Math.max(0,t-run)/trackRadius
  return {x:s*(Math.min(t,run)-half+Math.sin(a)*trackRadius),
    y:trackY-s*Math.cos(a)*trackRadius, angle:s===1?a:a+Math.PI}
}

// One deformation per vertex in the existing running-gear draw. Keep paint
// coordinates fixed to the original shoe so deposited wear follows its travel.
const path=/* glsl */`
attribute vec4 drive;
attribute vec3 odometer;
vec3 shoePose(float d, float h) {
  const float r=${trackRadius};
  float side=2.*h+3.14159265*r;
  float t=mod(d,side*2.);
  float s=t<side?1.:-1.;
  if(s<0.)t-=side;
  float a=max(0.,t-2.*h)/r;
  return vec3(drive.x+s*(min(t,2.*h)-h+sin(a)*r), ${trackY}-s*cos(a)*r, s>0.?a:a+3.14159265);
}
`
const roll=/* glsl */`
  vec3 spun=position;
  if(drive.z!=0.) {
    vec3 scaleXYZ=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    float aspect=scaleXYZ.x/scaleXYZ.y;
    float travel=(odometer.x-odometer.y*drive.w*scaleXYZ.z)/scaleXYZ.y;
    vec2 hub=drive.xy, toHub=hub;
    float delta=-travel/drive.z;
    if(drive.z<0.){
      vec3 start=shoePose(-drive.z,drive.y);
      vec3 endPose=shoePose(-drive.z-travel,drive.y);
      hub=start.xy;
      toHub=endPose.xy;
      delta=endPose.z-start.z;
    }
    float c=cos(delta),s=sin(delta);
    mat2 rot=mat2(c,s,-s,c);
    spun.x*=aspect;
    spun.xy=toHub+rot*(spun.xy-hub);
    spun.x/=aspect;
    objectNormal.x/=aspect;
    objectNormal.xy=rot*objectNormal.xy;
    objectNormal.x*=aspect;
    // Pneumatic tires are larger than the sprockets. The forward
    // steering knuckles yaw around the hub, not the hull origin.
    if(drive.z>.1 && drive.x>0. && odometer.z!=0.){
      float angle=odometer.z;
      mat2 steer=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      vec2 axis=vec2(drive.x/aspect,drive.w);
      spun.xz=axis+(steer*((spun.xz-axis)*scaleXYZ.xz))/scaleXYZ.xz;
      objectNormal.xz=(steer*(objectNormal.xz/scaleXYZ.xz))*scaleXYZ.xz;
    }
  }
`
export function rollingVertex(shader:string){
  return path+shader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n'+roll)
    .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=spun;')
}
