// Before vertex-only suspension, rack or hinge motion. The plate's own
// paint coordinates stay attached when a shoe or vent leaves its pivot.
export const scarVaryings = /* glsl */ `
  flat varying highp uvec4 vScarA, vScarB;
  varying vec3 vScarP;
`;
export const scarVertex = /* glsl */ `
  vScarA=scarA;
  vScarB=scarB;
  vScarP=position*vec3(length(instanceMatrix[0].xyz),
    length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
`;

// Use one footprint for char, the gouge, exposed lip and residual heat.
// A fuel stain spreads along a broken edge. A kinetic strike punches a
// smaller, deeper pit ringed with torn and heat-discoloured metal.
export const scarFragment = /* glsl */ `
  if(vScarA.x!=0u) {
    vec3 sx=dFdx(vScarP), sy=dFdy(vScarP);
    vec3 face=abs(cross(sx,sy));
    bool deck=face.y>max(face.x,face.z), side=face.x>face.z;
    vec2 ax=deck?sx.xz:side?sx.zy:sx.xy;
    vec2 ay=deck?sy.xz:side?sy.zy:sy.xy;
    float pixel=max(length(sx),length(sy));
    vec4 damage=vec4(0.);
    vec2 etch=vec2(0.);
    for(int i=0;i<4;++i) {
      highp uvec2 bits=i==0?vScarA.xy:i==1?vScarA.zw:i==2?vScarB.xy:vScarB.zw;
      if(bits.x==0u) break;
      vec3 center=vec3(bits.x&8191u,(bits.x>>13u)&8191u,bits.y&8191u)/128.-32.;
      float radius=float((bits.y>>13u)&511u)/128.;
      vec3 q=(vScarP-center)/radius;
      float d2=dot(q,q);
      if(d2>1.96) continue;
      float opacity=float(bits.x>>26u)/63.;
      float heat=float((bits.y>>22u)&255u)/255.;
      bool etched=(bits.y&(1u<<30u))!=0u;
      bool fuel=(bits.y>>31u)!=0u;
      // The same scratch field as the intact paint, sampled only inside
      // the mark with explicit gradients across its irregular perimeter.
      vec3 p=q+center*2.11;
      vec2 uv=deck?p.xz:side?p.zy:p.xy;
      vec3 soot=textureGrad(coatWear,uv*.57,ax*(.57/radius),ay*(.57/radius)).rgb;
      float grit=textureGrad(coatWear,uv*2.73,ax*(2.73/radius),ay*(2.73/radius)).r;
      float aa=clamp(pixel*.59/radius,.012,.28);
      float spread=(soot.g-.5)*.41+(soot.b-.5)*.34+(grit-.5)*.19;
      float d=sqrt(d2);
      if(etched){
        // Wet reaction at an advancing edge, dry oxide below. The
        // substrate stays dull; it has neither a crater nor a molten lip.
        float rim=d+spread*1.27-(.82-.19*heat);
        float cells=smoothstep(.24,.76,grit*.63+soot.g*.37);
        float stain=(.67+.31*cells)*(1.-smoothstep(-.21,.11+aa,rim));
        float wet=(1.-smoothstep(.018,.16+aa,abs(rim)))*(.24+.76*cells);
        etch=max(etch,opacity*vec2(stain,wet*heat));
        continue;
      }
      float edge=d+spread*(fuel?.98:.67);
      float stain=(1.-smoothstep(.29,1.08+aa,edge))*(.8+.19*grit);
      float lip=edge-(fuel?.21:.31);
      float pit=1.-smoothstep(-aa,.037+aa,lip);
      float silver=1.-smoothstep(.012,.088+aa,abs(lip));
      // The flash lights a wider region than the material it actually
      // melts. Freeze a broken inner lip first, then let embers retreat
      // into the rough edge. A cool pit stays black after quenching.
      float hot=heat*(.38+.68*soot.r+.23*grit);
      if(fuel){
        float crust=smoothstep(.34,.82,.69*soot.g+.31*grit+.21*heat);
        float bead=1.-smoothstep(.0,.085+aa,abs(lip-.018));
        float pool=pit*smoothstep(.49,.98,heat);
        hot*=heat*(bead*(.26+.9*crust)+.39*pool);
      }else hot*=.13*pit+.76*silver;
      damage=max(damage,opacity*vec4(stain,pit,silver*(fuel?.16:.96),hot));
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.048,.051,.014),etch.x);
    roughnessFactor=mix(roughnessFactor,.89,etch.x);
    metalnessFactor*=1.-.72*etch.x;
    totalEmissiveRadiance+=vec3(.73,1.13,.063)*etch.y;
    float ash=max(damage.x,damage.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.02,.016)*(1.-.79*damage.y),ash);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.37,.29),damage.z);
    roughnessFactor=mix(mix(roughnessFactor,.93,ash),.32,damage.z);
    metalnessFactor=mix(metalnessFactor*(1.-ash),.91,damage.z);
    totalEmissiveRadiance*=1.-ash;
    totalEmissiveRadiance+=vec3(3.45,.21+damage.w*.5,.047)*damage.w;
  }
`;
