// The two navigation lights sit on the ends of the armoured sea gates,
// in the coordinate frame of the imported island. The outer gate bears
// the search radar, with a lower leading light on the short return arm.
import * as THREE from 'three'

type Add = (g:THREE.BufferGeometry,tint:number,x:number,y:number,z:number)=>void
const gate=5.2, bend=68, angle=.308, inner=9.4, outer=16.5, small=2.63, large=3.68
const sin=Math.sin(angle),cos=Math.cos(angle)
const concrete=0x626666, stone=0x484f52, ledge=0x81847c, black=0x19262b, wet=0x283637
const zinc=0x89918b, iron=0x343f45, rust=0x875139, glass=0x0c1f29, amber=0xffbd53

export function seaLocks(add:Add) {
  for(const hand of [-1,1]) {
    const main=hand>0,reach=main?outer:inner, head=main?large:small
    const x=hand*(gate+sin*reach),z=bend+cos*reach
    const box=(x:number,y:number,z:number,w:number,h:number,l:number,c:number,a=0)=>
      add(new THREE.BoxGeometry(w,h,l).rotateY(a),c,x,y,z)
    const drum=(x:number,y:number,z:number,r:number,h:number,c:number,tip=r,n=12)=>
      add(new THREE.CylinderGeometry(tip,r,h,n).rotateY(Math.PI/n),c,x,y+h/2,z)
    // Salt bands and steel fenders around the flared concrete foundation.
    // The end of the walking deck meets the lock's concrete tower ashore.
    function wall(run:boolean) {
      const a=run?angle*hand:0, dx=Math.sin(a),dz=Math.cos(a)
      const start=run?-.36:57.9-bend, end=run?reach-head*.48:.34
      const len=end-start, mid=(start+end)*.5
      function course(d:number,at:number,y:number,w:number,h:number,l:number,c:number) {
        box(hand*gate+dx*at+d*dz,y+(run ? .024 : 0),bend+dz*at-d*dx,w,h,l,c,a)
      }
      course(0,mid,-.63,3.65,2.31,len,wet)
      course(0,mid,.81,3.43,1.24,len,stone)
      course(0,mid,1.43,3.49,.22,len,concrete)
      course(0,mid,1.56,1.87,.09,len,iron)
      // A service sump interrupts the dark grating. Outboard baffles
      // take the swell while the bollards face into the sheltered cut.
      course(0,mid,1.619,1.46,.065,2.38,black)
      for(const i of [-1,0,1])course(0,mid+i*.61,1.67,1.21,.047,.39,stone)
      for(const s of [-1,1]){
        course(s*1.54,mid,1.64,.31,.34,len,stone)
        for(let i=0;i<3;i++){
          const u=start+len*(i+.5)/3
          course(s*1.74,u,.45,.53,2.39,.83,iron)
          course(s*1.76,u,1.52,.51,.17,.86,concrete)
          course(s*1.28,u,1.87,.14,.87,.14,zinc)
          if(s===hand){
            const armour=new THREE.BoxGeometry(.81,3.51,1.72)
            armour.rotateZ(.29*s).rotateY(a)
            add(armour,stone,hand*gate+dx*u+s*dz*2.11,.14,bend+dz*u-s*dx*2.11)
          }else{
            course(s*1.35,u,1.95,.48,.76,.64,iron)
            course(s*1.35,u,2.35,.59,.14,.68,i===1?rust:concrete)
          }
        }
        course(s*1.28,mid,2.23,.097,.105,len,concrete)
      }
    }
    wall(false)
    wall(true)
    drum(gate*hand,-1.7,bend,2.28,3.31,stone,1.94,10)
    drum(gate*hand,1.61,bend,1.75,.085,iron,1.75,10)
    box(gate*hand,1.707,bend,1.38,.094,1.56,concrete,hand*.154)
    box(gate*hand,1.79,bend,.83,.11,1.29,black,hand*.154)
    box(gate*hand,1.39,59.64,4.36,1.13,2.15,iron)
    box(gate*hand,2.14,59.61,4.04,.46,1.84,stone)
    drum(x,-2.1,z,head+.39,2.38,wet,head-.08,16)
    drum(x,-.19,z,head+.05,.32,black,head+.03,16)
    drum(x,.13,z,head,1.39,concrete,head-.44,16)
    drum(x,1.52,z,head-.18,.28,iron,head-.19,16)
    drum(x,1.8,z,head-.38,.16,stone,head-.43,16)
    for(let i=-2;i<=2;i++){
      const a=i*.646+angle*hand, r=head-.065
      box(x+r*Math.sin(a),.32,z+r*Math.cos(a),.44,2.52,.49,iron,a)
      box(x+r*Math.sin(a),1.53,z+r*Math.cos(a),.49,.2,.57,ledge,a)
    }
    if(main){
      // Steel control room, shadowed window band and a broad-wave search
      // array. The half-open frame below it is a plain mechanical bearing.
      drum(x,1.96,z,2.16,1.42,concrete,1.84,8)
      drum(x,3.38,z,1.79,.72,glass,1.96,8)
      drum(x,4.1,z,2.16,.29,zinc,2.01,8)
      for(const sign of [-1,1]){
        box(x+sign*1.91,3.38,z-.53,.57,2.93,1.49,iron,.22*sign)
        box(x+sign*1.87,4.91,z-.6,.46,.24,.91,ledge)
      }
      drum(x,4.39,z,1.09,1.11,iron,.72)
      drum(x,5.5,z,.79,.25,rust)
      const a=-.49
      for(const s of [-1,1]){
        const u=x+s*.59*Math.cos(a),v=z-s*.59*Math.sin(a)
        box(u,6.07,v,.26,.83,.47,zinc,a)
      }
      box(x,6.79,z,5.72,1.26,.83,iron,a)
      box(x,6.85,z,5.93,.91,.91,stone,a)
      box(x,6.88,z,5.48,.67,.94,glass,a)
      box(x,7.49,z,5.78,.12,.76,iron,a)
      for(const f of [-1,1]){
        box(x+f*2.67*Math.cos(a),6.91,z-f*2.67*Math.sin(a),.38,1.29,1.11,concrete,a)
        box(x+f*.74*Math.cos(a),7.51,z-f*.74*Math.sin(a),.61,.18,.6,ledge,a)
      }
      drum(x-1.83,4.95,z-.6,.14,3.49,iron,.08,6)
      drum(x-1.83,8.44,z-.6,.24,.32,amber,.21,8)
    }else{
      drum(x,1.96,z,1.32,.59,iron,1.13,8)
      drum(x,2.55,z,1.11,1.71,ledge,.85,8)
      drum(x,4.26,z,.85,.83,rust,.73,8)
      drum(x,5.09,z,1.06,.25,iron,1.06,10)
      drum(x,5.34,z,.56,.88,amber,.56,8)
      drum(x,6.22,z,.73,.36,black,.13,8)
    }
  }
}

// Add the new waterline to the imported shore distance without a texture
// read or render pass. Work in the same coordinates as the lock geometry.
export const lockWash = `
  vec2 lockP=vec2(vGP.x*sign(vGP.y),abs(vGP.y));
  if (abs(lockP.x)<21.0 && lockP.y>49.0 && lockP.y<95.0) {
    lockP.y-=${bend.toFixed(2)};
    vec2 a=vec2(lockP.x-${gate.toFixed(2)},lockP.y);
    vec2 b=vec2(-lockP.x-${gate.toFixed(2)},lockP.y);
    vec2 axis=vec2(${sin.toFixed(6)},${cos.toFixed(6)});
    float endWall=min(length(a-axis*${outer.toFixed(2)})-${large.toFixed(2)},
                      length(b-axis*${inner.toFixed(2)})-${small.toFixed(2)});
    float quay=min(length(a-axis*clamp(dot(a,axis),0.,${outer.toFixed(2)})),
                   length(b-axis*clamp(dot(b,axis),0.,${inner.toFixed(2)})));
    float foot=length(vec2(abs(lockP.x)-${gate.toFixed(2)},lockP.y-clamp(lockP.y,-10.,0.)));
    // The slipway meets the tide at z=66.69, between the two capstans.
    float slip=length(max(abs(lockP-vec2(0.,-3.31))-vec2(2.4,2.),vec2(0.)));
    float gap=max(0.,min(slip,min(endWall,min(foot,quay)-1.82)));
    // Return to the undisturbed offshore gradient before the bounds.
    wD=mix(min(wD,gap/30.),wD,smoothstep(3.1,6.75,gap));
    lockShade=.51+.49*smoothstep(0.,2.85,gap);
  }`
