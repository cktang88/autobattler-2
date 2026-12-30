import * as THREE from 'three';

// Match the range markers painted into Sea Bastion's GLB. A baked lamp
// was only two to four texels wide. Store its centre relative to each
// nearby texel instead, so the cover and slit resolve at screen resolution.
// The lookup replaces the emissive texture, with no extra geometry pass.
export function rangeLights() {
  const side = 512, data = new Uint8Array(side*side*4);
  const amber = 51, cyan = 102, blue = 153, red = 204;
  function light(x:number, y:number, radius:number, tint:number) {
    const ix = Math.floor(x*4), iy = Math.floor(y*4);
    for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
      const u = (i+.5)*.25-x, v = (j+.5)*.25-y;
      const k = ((j+side/2)*side+i+side/2)*4;
      if(data[k+3]){
        const a = data[k]/255-.5, b = data[k+1]/255-.5;
        if(a*a+b*b<u*u+v*v)continue;
      }
      data[k] = Math.round((u+.5)*255);
      data[k+1] = Math.round((v+.5)*255);
      data[k+2] = Math.round(radius*1020);
      data[k+3] = tint;
    }
  }
  light(0,0,.18,cyan);
  for(let i=0;i<8;i++){
    const a = i*Math.PI/4+.39;
    light(7.4*Math.cos(a),7.4*Math.sin(a),.1,cyan);
  }
  for(let i=0;i<24;i++){
    const a = (i+.5)*Math.PI/12;
    light(17*Math.cos(a),17*Math.sin(a),.07,amber);
  }
  for(const s of [-1,1]){
    const team = s<0?blue:red;
    light(34*s,0,.16,team);
    for(const y of [21,40])light(0,y*s,.14,amber);
    for(const y of [-14,-7,0,7,14])light(22.2*s,y,.12,team);
    for(const t of [-1,1]){
      light(17*Math.cos(.16)*s,17*Math.sin(.16)*t,.10,amber);
      light(17*Math.sin(.16)*s,17*Math.cos(.16)*t,.10,amber);
      for(const x of [13,22])light(s*x,.55*t,.10,cyan);
    }
  }
  const map = new THREE.DataTexture(data,side,side);
  map.needsUpdate = true;
  return map;
}

export const rangeLightFragment = `
  vec4 fixture = texelFetch(rangeMap,clamp(ivec2(floor(vGP*4.))+256,ivec2(0),ivec2(511)),0);
  if (fixture.a>0.) {
    vec2 p = (fract(vGP*4.)-.5)*.25+fixture.rg-.5;
    float size = fixture.b*.25;
    float aa = max(.002,length(footprint)*.53);
    float fade = 1.-smoothstep(.026,.13,aa);
    // Remove the baked, self-lit square from the diffuse scan as well.
    float repair = 1.-smoothstep(size+.01,size+.057,max(abs(p.x),abs(p.y)));
    vec3 grout = vec3(.054,.065,.073)*exposure*(1.+tone);
    diffuseColor.rgb = mix(diffuseColor.rgb,grout,repair);
    float r = length(p);
    float cover = (1.-smoothstep(size-aa,size+aa,r))*fade;
    float rim = 1.-smoothstep(.04*size,.066*size+aa,abs(r-.8*size));
    float bolt = 1.-smoothstep(.036*size,.083*size+aa,length(abs(p)-.42*size));
    float recess = 1.-smoothstep(.23*size-aa,.23*size+aa,
      length(vec2(max(0.,abs(p.x)-.21*size),p.y)));
    // Recessed glass and a steel retaining collar, flush with the road.
    vec3 seat = vec3(.051,.063,.073)*(1.+tone+.98*rim+.91*bolt);
    diffuseColor.rgb = mix(diffuseColor.rgb,seat*(1.-.84*recess),cover);
    slope += cover*(p/size)*rim*.52*sign(r-.8*size);
    glossPatch += cover*(.13+.23*recess);
    vec3 lamp = fixture.a<.3 ? vec3(1.,.4,.082) : fixture.a<.5 ?
      vec3(.36,.76,.93) : fixture.a<.7 ? vec3(.19,.46,1.) : vec3(.95,.19,.07);
    float slit = 1.-smoothstep(.085*size-aa,.085*size+aa,
      length(vec2(max(0.,abs(p.x)-.20*size),p.y)));
    totalEmissiveRadiance += lamp*slit*cover*.62;
  }
`;
