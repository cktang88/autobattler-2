// Positive radius = rotating hub, negative = shoe's distance along the track.
// All dimensions here are in suspension units. An elongated hull scales the
// geometry along X only after baking. Undo that stretch before rotating.
// For zero-height truck hubs the second field stores -1 minus the
// steering lever. All other hubs keep their real y coordinate.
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
attribute vec4 odometer;
attribute vec4 springPose;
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
  vec3 scaleXYZ=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  if(drive.z==0. && drive.w!=0.) {
    // Cast-in suspension members share the hull end's pose with a varying
    // blend along each rod. Hub and ground-contact sections stay planted.
    float weight = drive.y==0. ? 1. : 1.-smoothstep(drive.x,drive.y,abs(position.z));
    vec3 axis = vec3(springPose.y,springPose.z,-springPose.x);
    vec3 scaleToHub = scaleXYZ/scaleXYZ.y;
    vec3 arm = position * scaleToHub - vec3(0.,fract(odometer.w),0.);
    vec3 diff = cross(axis,arm);
    // Retain the second order rotation for long supports at full travel.
    diff += .5*cross(axis,diff);
    diff.y += springPose.w;
    spun += weight*diff/scaleToHub;
    objectNormal += weight*cross(axis,objectNormal/scaleToHub)*scaleToHub;
  } else if(drive.z!=0.) {
    float aspect=scaleXYZ.x/scaleXYZ.y;
    float travel=(odometer.x-odometer.y*drive.w*scaleXYZ.z)/scaleXYZ.y;
    vec2 hub=vec2(drive.x,drive.y <= -1. ? 0. : drive.y), toHub=hub;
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
      // The inboard knuckle turns more sharply than the outer one.
      // Multi-axle carriers turn about the midpoint of the fixed
      // rear pair. The second steering axle is closer to that line.
      float lock=odometer.z;
      float lever=drive.y <= -1. ? -drive.y - 1. : 1.;
      float knuckle=drive.y <= -1. ? .90 : .72;
      float angle=atan(lever*sin(lock),cos(lock)-drive.w*knuckle*sin(lock));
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
