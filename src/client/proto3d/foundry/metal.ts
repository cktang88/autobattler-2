import * as T from 'three';
import { strokeOf } from './actuator.ts';
import { cutVertex, cutFragment } from './cutScar.ts';
import { contactFragment, contactVertex } from './groundLoad.ts';
import { scarVertex, scarFragment, scarVaryings } from './scarShader.ts';
import { plateAtlas, stampFaces } from './plates.ts';
import { finishDetail, surfaceUniforms } from '../surface3d.ts';

import {stockColors,stockFinishes,stockShader} from './weaponFinish.ts';

const surfaces: Record<string,number> = {
  ...stockColors,
  armor:0x9a9893, steel:0x414c55, recess:0x1c242b, trim:0xa9b2b8,
  glass:0x183942, light:0xf2f4ce, heat:0xe26322, rubber:0x232323, tread:0x353638, sidewall:0x2e2f30, wheel:0x5d5f5e,
  ink:0xffedce, ion:0x89bcff, brass:0xc39045
};

// Brushed substrate under a deposited coating. Sample in part coordinates
// so the surface follows the recoil group without swimming across seams.
export function finish(m:T.MeshStandardMaterial) {
  m.onBeforeCompile=(shader)=>{
    const scars=shader.defines?.ARMOR_SCARS;
    shader.uniforms.finishDetail=finishDetail;
    shader.uniforms.coatWear=surfaceUniforms.sdB;
    shader.uniforms.plateAtlas={value:plateAtlas()};
    // On a subpixel bevel MSAA can shade a pixel whose center lies
    // outside the triangle. Sample alloy color inside its coverage so
    // extrapolated negative albedo cannot produce a bright green glint.
    shader.vertexShader='attribute vec2 stamping; varying vec2 plateUV; attribute vec3 bevel; varying vec3 rim; attribute vec3 alloy; centroid varying vec3 albedo; varying vec3 millP; varying vec2 coating;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n plateUV=stamping; rim=bevel; albedo=alloy; millP = position; coating=uv;');
    if(m.defines?.MECHANISM){
      shader.vertexShader=`
        attribute vec4 machine;
        attribute vec4 cycleState;
        #ifdef ACTUATOR
          attribute vec4 driveState;
        #endif
        varying vec3 incandescence;
      `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 movingPoint=position;
        float heat=cycleState.x, charge=cycleState.y;
        incandescence=vec3(0.);
        // Packed part selector and hinge centre or actuator travel.
        vec4 act=vec4(machine.x,machine.yzw/8192.);
        if(act.x==1.){
          // The fixed thermal gradient follows the nearest actual crown.
          float hot=cycleState.w*smoothstep(.41,.99,cycleState.w)*act.y;
          incandescence=vec3(.82,.11*hot,.019*hot)*hot;
        }else if(act.x==2.){
          // A recessed source has two spectra. The cold lens reflects
          // the hangar and sky. Its working colour comes from the field
          // in the cavity, independent of team paint and metal finish.
          if(dot(act.yzw,act.yzw)>0.){
            // Keep a pilot at the focal spot. Discharge runs above the
            // extraction threshold so the lens lights its own bloom mip.
            float drive=charge*charge;
            float bath=heat*heat;
            if(uv.y<0.){
              float peak=max(.025,max(act.y,max(act.z,act.w)));
              incandescence=(act.yzw/peak)*(1.46+46.*drive+10.*bath);
            }else incandescence=act.yzw*(.30+18.*drive+5.7*bath);
          }else incandescence=alloy*(4.1*charge*charge+heat);
        }else if(act.x==3.){
          float angle=act.w*min(1.,heat+.63*charge);
          float c=cos(angle),s=sin(angle);
          mat2 hinge=mat2(c,s,-s,c);
          objectNormal.xy=hinge*objectNormal.xy;
          movingPoint.xy=act.yz+hinge*(position.xy-act.yz);
        }else if(act.x==4.){
          movingPoint+=act.yzw*cycleState.z;
        }else if(act.x==5.){
          movingPoint+=act.yzw*charge;
          if(uv.y>1.) incandescence=alloy*4.1*charge*charge;
        }else if(act.x==6.){
          // Longitudinal bay hinges close inboard at rest. Open early
          // in the release sequence and stay clear through the ripple.
          float angle=act.w*(1.-smoothstep(0.,1.,charge));
          float c=cos(angle),s=sin(angle);
          mat2 hinge=mat2(c,s,-s,c);
          objectNormal.yz=hinge*objectNormal.yz;
          movingPoint.yz=act.yz+hinge*(position.yz-act.yz);
        }else if(act.x==7. && cycleState.z>act.y){
          // Collapse just the spent rocket. All twelve cells share a
          // single instanced mesh and a single feed byte per launcher.
          movingPoint=vec3(0.);
        }
        #ifdef ACTUATOR
        else if(act.x==40.) {
          // The carrier and rails stay put as each occupied cell empties.
          // The last round rides the shuttle until the fourth release.
          if(driveState.w>act.y) movingPoint=vec3(0.);
          else movingPoint.xy+=act.zw*cycleState.z;
        }else if(act.x>=8.) {
          // An exported slide or hinge follows the corresponding
          // control channel. Drive state is shared across paint groups.
          float family=floor((act.x-8.)*.25);
          float axis=mod(act.x-8.,4.);
          float demand=family<.5?heat:family<1.5?cycleState.z:family<2.5?driveState.y:
            family<3.5?charge:family<4.5?driveState.x:family<5.5?driveState.z:
            family<6.5?min(1.,max(.23*driveState.z*driveState.z,.03+heat+.51*charge)):driveState.w;
          vec3 cmd=act.yzw*4.;
          if(axis<.5) movingPoint+=cmd*demand;
          else {
            float angle=cmd.z*demand;
            float c=cos(angle),s=sin(angle);
            mat2 R=mat2(c,s,-s,c);
            if(axis<1.5){
              movingPoint.xy=cmd.xy+R*(position.xy-cmd.xy);
              objectNormal.xy=R*objectNormal.xy;
            }else if(axis<2.5){
              movingPoint.yz=cmd.xy+R*(position.yz-cmd.xy);
              objectNormal.yz=R*objectNormal.yz;
            }else{
              movingPoint.xz=cmd.xy+R*(position.xz-cmd.xy);
              objectNormal.xz=R*objectNormal.xz;
            }
          }
        }
        #endif

      `).replace('#include <begin_vertex>','vec3 transformed=movingPoint;');
    }
    const ground=shader.defines?.GROUND_LOAD;
    const cutDecl='#ifndef FIELD_COAT\nvarying vec4 vKerf;\n#endif\n'
      +(ground?'varying vec3 vGround;\n':'');
    if (ground && !shader.defines?.ROLLING_GEAR)
      shader.vertexShader='attribute float pickup,soilWord;\n'+shader.vertexShader;
    const scarDecl=scars ? scarVaryings : '';
    shader.vertexShader=cutDecl+scarDecl+(scars?'attribute highp uvec4 scarA, scarB;\n':'')
      +shader.vertexShader.replace('#include <project_vertex>',(ground?contactVertex:'')+(scars?scarVertex:'')+cutVertex+'\n#include <project_vertex>');
    shader.fragmentShader=cutDecl+scarDecl+`
      #ifdef MECHANISM
      varying vec3 incandescence;
      #endif
      varying vec2 plateUV;
      uniform sampler2D plateAtlas, coatWear;
      uniform float finishDetail;
      varying vec3 rim; centroid varying vec3 albedo; varying vec3 millP; varying vec2 coating;
    `+shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= albedo;\n#include <color_fragment>').replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      // Optical glass reuses the two finish channels for local lens
      // coordinates, with a negative second component to identify it.
      float dirt=0.;
      bool objective=coating.y<0.;
      float stockId=objective?0.:max(0.,floor(-coating.x+.0001));
      roughnessFactor=objective?.104:stockId>0.?fract(-coating.x):coating.x;
      #ifdef FIELD_COAT
        const float roll=0.;
        const float closeView=0.;
      #else
      vec3 dx=dFdx(millP), dy=dFdy(millP);
      float px=max(length(dx),length(dy));
      float closeView=finishDetail*(1.-smoothstep(.002,.019,px));
      float border=min(rim.x,min(rim.y,rim.z));
      float roll=(1.-smoothstep(.00015,.0029,border))*closeView;
      // The atlas is sampled with explicit gradients before adjusting
      // normals, so neighbouring plates can't bleed at a triangle edge.
      float stampHeight=0.;
      vec2 ddx=dFdx(plateUV),ddy=dFdy(plateUV);
      if(closeView>.001 && plateUV.x>0.) {
        vec3 card=textureGrad(plateAtlas,plateUV,ddx,ddy).rgb;
        float strength=closeView*(1.-smoothstep(.026,.082,max(length(ddx),length(ddy))));
        stampHeight=(card.r-.502)*strength*.0024;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.803,.717),strength*card.b*.91);
        diffuseColor.rgb*=mix(1.,card.g,strength);
        roughnessFactor+=.12*(1.-card.g)*strength;
      }
      if(closeView>.001 && !objective) {
        // Project the existing packed wear map onto the largest face in
        // the part's rest pose. Runoff stays vertical on both sets of walls.
        // Derivatives come from before the projection switch so grazing
        // triangles and moving plates select the right mip at their edges.
        vec3 axis=abs(cross(dx,dy));
        bool roof=axis.y*1.031>max(axis.x,axis.z);
        bool bow=axis.x*1.019>axis.z;
        vec2 uv=roof?millP.xz:bow?millP.zy:millP.xy;
        vec2 ux=roof?dx.xz:bow?dx.zy:dx.xy;
        vec2 uy=roof?dy.xz:bow?dy.zy:dy.xy;
        vec3 wash=textureGrad(coatWear,uv*1.47+vec2(.36,.59),ux*1.47,uy*1.47).rgb;
        vec3 grain=textureGrad(coatWear,uv*4.7+vec2(.16,.32),ux*4.7,uy*4.7).rgb;
        float edge=1.-smoothstep(.002,.024,border);
        float shell=step(.29,coating.y)*step(coating.y,.46);
        float steel=step(.7,coating.y)*step(coating.y,.85);
        float mask=stockId>0.?0.:closeView*(shell+.45*steel);
        // Dust gathers at folds and along the lower apron. Oxidation
        // changes the broad reflection before the pigment itself fades.
        float dry=clamp(.5+(wash.b-.5)*2.6+(grain.b-.5)*.85,0.,1.);
        float silt=mask*smoothstep(.12,.74,wash.g+.22*grain.g)
          *(.35+.46*edge+.32*(1.-smoothstep(-.16,.22,millP.y)));
        float scuff=smoothstep(.08,.55,grain.r+.46*wash.r);
        float chip=mask*clamp(scuff*(.17+edge*.65)+roll*(.26+.53*dry),0.,1.);
        diffuseColor.rgb*=1.+mask*((dry-.5)*.31-edge*.11)-.3*silt;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.195,.147,.092),silt*.37);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.455,.467),chip*.49);
        roughnessFactor=clamp(roughnessFactor+mask*(dry-.5)*.19+.2*silt,.16,.92);
        roughnessFactor=mix(roughnessFactor,.235,chip*.82);
        ${stockShader}
        ${ground?contactFragment:''}
      }
      #endif
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=objective?.267:stockId>0.?coating.y:min(.92,coating.y);
      metalnessFactor*=1.-dirt;
      if(stockId==1.)metalnessFactor+=.54*roll;
      // Preserve sky fill at tactical distance, particularly on the underside
      // of recoiling guns. Scale with surface reflectance to keep slots dark.
      float fill=.126+.21*(1.-closeView);
      if(stockId>0.&&coating.y>.9)fill*=.47;
      totalEmissiveRadiance+=albedo*fill;
      if(coating.y>1.) totalEmissiveRadiance+=diffuseColor.rgb*(coating.y-1.);
      #ifdef MECHANISM
      if(objective){
        // Integrate the focal spot in fragment space. A mirrored sliver
        // of the objective can be visible from the side, and it must not
        // expose a white disk through the wall of a foreshortened bore.
        vec2 offAxis=coating+vec2(0.,2.);
        float d2=dot(offAxis,offAxis);
        float peak=max(incandescence.r,max(incandescence.g,incandescence.b));
        float energized=smoothstep(1.5,20.,peak);
        float spot=exp2(-d2*mix(53.,15.,energized));
        float skirt=exp2(-d2*mix(8.3,5.8,energized));
        float white=peak*(mix(2.5,1.34,energized)*spot);
        totalEmissiveRadiance+=vec3(1.,.94,.84)*white+incandescence*skirt*1.78;
      }else totalEmissiveRadiance+=incandescence;
      #endif
      ${scars?scarFragment:''}
      ${cutFragment}
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // Compress the sun reflection on broad coated stock before bloom.
      // Bare edges keep a brighter glint. Emissive sights are unaffected.
      // Broad grazing reflection from the sky. Restrict it to exposed
      // stock so the shadow inside a vent or a muzzle stays properly dark.
      float skyEdge=1.-clamp(dot(normal,geometryViewDir),0.,1.);
      #if !defined(FIELD_COAT) && !defined(WRECK_METAL)
      if(objective) {
        // Behind the convex glass the reflected sky moves across the
        // objective. A scorched lens keeps only its matte PBR reflection.
        vec2 uv=coating+vec2(0.,2.);
        float radius=length(uv);
        vec3 env=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
        float grazing=pow(skyEdge,2.);
        float skylight=smoothstep(-.32,.61,env.y+uv.x*.11);
        float sun=pow(max(0.,dot(env,normalize(vec3(.41,.52,-.71)))),38.);
        float hood=(1.-smoothstep(.76,1.,radius))*(1.-.57*smoothstep(.15,.83,uv.y));
        float ghost=exp(-14.*dot(uv+vec2(.29,.66),uv+vec2(.29,.66)));
        vec3 sky=mix(vec3(.004,.017,.033),vec3(.023,.082,.155),skylight);
        totalEmissiveRadiance+=(sky+sun*vec3(.47,.853,1.)+ghost*vec3(.025,.217,.386))
          *(hood+.34*grazing)+vec3(.009,.04,.102)*pow(radius,4.);
      }
      #endif
      float exposureMask=smoothstep(.036,.24,max(albedo.r,max(albedo.g,albedo.b)));
      reflectedLight.indirectSpecular+=vec3(.077,.101,.125)*skyEdge*skyEdge*exposureMask;
      vec3 sun=reflectedLight.directSpecular;
      float peak=max(sun.r,max(sun.g,sun.b));
      float shoulder=mix(.68,1.6,max(roll,smoothstep(.54,.79,coating.y)));
      reflectedLight.directSpecular=sun/(1.+max(0.,peak-.18)/shoulder);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifndef FIELD_COAT
      vec3 tangentX=cross(dFdy(vViewPosition),normal);
      vec3 tangentY=cross(normal,dFdx(vViewPosition));
      float area=dot(dFdx(vViewPosition),tangentX);
      vec3 slope=dFdx(border)*tangentX+dFdy(border)*tangentY;
      vec3 bump=dFdx(stampHeight)*tangentX+dFdy(stampHeight)*tangentY;
      normal=normalize(normal-sign(area)*(roll*.38*slope/max(length(slope),1.e-10)
        -bump/max(abs(area),1.e-8)));
      #endif
    `);
  };
}

// Only a damaged part pays for the extra inputs. Preserve the source
// shader hook, including the running gear wrapper on rolling stock.
const damaged = new WeakMap<T.MeshStandardMaterial,T.MeshStandardMaterial>();
export function scarredPaint(source:T.MeshStandardMaterial) {
  const hit=damaged.get(source);
  if(hit)return hit;
  const m=source.clone();
  m.defines={...source.defines,ARMOR_SCARS:1};
  m.onBeforeCompile=source.onBeforeCompile;
  m.customProgramCacheKey=()=>source.customProgramCacheKey()+'|scars';
  damaged.set(source,m);
  return m;
}

const paint = new T.MeshStandardMaterial({});
finish(paint);
export const contactPaint = new T.MeshStandardMaterial();
contactPaint.defines={...contactPaint.defines,GROUND_LOAD:1};
finish(contactPaint);
export const mechanismPaint = new T.MeshStandardMaterial();
mechanismPaint.defines = { ...mechanismPaint.defines, MECHANISM: 1 };
finish(mechanismPaint);
export const actuatorPaint = new T.MeshStandardMaterial();
actuatorPaint.defines = { ...actuatorPaint.defines, MECHANISM: 1, ACTUATOR: 1 };
finish(actuatorPaint);

// Distant sections have no stamped faces or edge bevels. Exclude their
// derivative and atlas work, retaining the same light response and IFF paint.
export const distantPaint = new T.MeshStandardMaterial();
distantPaint.defines = { ...distantPaint.defines, FIELD_COAT: 1 };
finish(distantPaint);
const finishes:Record<string,[number,number]>={
  ...stockFinishes,
  armor:[.462,.425], team:[.435,.32], brass:[.34,.72], ink:[.65,.09], recess:[.65,.52], trim:[.35,.79],
  steel:[.372,.745], rubber:[.87,.03], tread:[.74,.04], sidewall:[.82,.03], wheel:[.554,.47], glass:[.16,.57], heat:[.38,3], light:[.19,4], ion:[.2,3.8]
};

const colors=[new T.Color(0x3ab7f6),new T.Color(0xec793c)];
const scoutEnamel=[new T.Color(0x38c9ff),new T.Color(0xff8c38)];

// A simplified roof can inherit only edge vertices, all with side-facing
// shading normals. Recover its slope from the surviving faces once, without
// touching the normals used to light the metal.
function roofSlope(g:T.BufferGeometry) {
  const index=g.index?.array, p=g.attributes.position;
  if(!index || !p)return;
  const slope=new Float32Array(p.count);
  const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
  for(let i=0;i<index.length;i+=3){
    const u=index[i], v=index[i+1], w=index[i+2];
    a.fromBufferAttribute(p,u);
    b.fromBufferAttribute(p,v).sub(a);
    c.fromBufferAttribute(p,w).sub(a);
    b.cross(c);
    if(b.y<=0)continue;
    const up=b.y/b.length();
    slope[u]=Math.max(slope[u],up);
    slope[v]=Math.max(slope[v],up);
    slope[w]=Math.max(slope[w],up);
  }
  return slope;
}

// At squad scale the inlaid paint strips no longer cover a whole
// pixel. Reinforce the surviving roof plates on this reduced mesh only.
// Keep steel, glass, rubber and the horizontal faces of the guns dark.
export function paintFormation(g:T.BufferGeometry, team:number, tiny:boolean, size:number) {
  const {alloy,normal,uv}=g.attributes;
  if (!alloy || !normal || !uv) return;
  const deck=(size<=2?scoutEnamel:colors)[team], armor=finishes.armor;
  const roof=size<=2 ? roofSlope(g) : undefined;
  const wash=size===1 ? (tiny?.79:.66) : size===2 ? (tiny?.56:.42) : (tiny?.46:.31);
  for(let i=0;i<alloy.count;i++){
    if(Math.abs(uv.getY(i)-armor[1])>.0001)continue;
    const up=Math.max(normal.getY(i),roof ? roof[i]*(size===1?.77:.64) : 0);
    const k=wash*T.MathUtils.smoothstep(up,.2,.86);
    if(!k)continue;
    alloy.setXYZ(i,
      T.MathUtils.lerp(alloy.getX(i),deck.r,k),
      T.MathUtils.lerp(alloy.getY(i),deck.g,k),
      T.MathUtils.lerp(alloy.getZ(i),deck.b,k));
  }
}

// Compute once, before instancing. A bundle's axis is a cold axle, and
// some capital tubes have a local reach more than twice the standard one.
// Each lip heats its own liner with a short falloff onto the outer jacket.
function crownHeat(crowns:T.Vector3[],radius:number,x:number,y:number,z:number) {
  let value=0;
  for(const tip of crowns){
    if(tip.x<=0||x<.76*tip.x||x>tip.x+.001)continue;
    const tail=T.MathUtils.smoothstep(x/tip.x,.76,1);
    const inner=radius||.025, outer=radius?inner+Math.max(.019,inner*.78):.089;
    const r=Math.sqrt((y-tip.y)**2+(z-tip.z)**2);
    const lip=1-T.MathUtils.smoothstep(r,inner,outer);
    const cap=1-T.MathUtils.smoothstep(r,outer,outer*1.82);
    value=Math.max(value,tail*(.125*cap+.62*lip));
  }
  return value;
}

// Collapse each rigid section separately. Coating parameters travel with
// the vertex so even a multi-metal breech takes one instanced draw.
export function cast(source:T.Group,team:number,far:boolean,key='',armorColor?:number) {
  const p:number[]=[], n:number[]=[], c:number[]=[], uv:number[]=[], idx:number[]=[];
  const edges:number[]=[];
  let drive:number[]|undefined;
  const barrel=!far&&/slide|rotary/.test(key);
  const weapon=barrel||(!far&&/receiver|action/.test(key));
  const parts:{start:number,end:number,act:number[],spill?:{range:[number,number],position:T.BufferAttribute|T.InterleavedBufferAttribute}}[]=[];
  // Narrow IFF strips disappear on a 12-pixel vehicle. Carry their
  // colour onto the upper surfaces of the tactical mesh, keeping the
  // mechanical frame, optics and vertical armour in their native finish.
  // Keep the gun and its moving sled legible against a team-painted deck.
  // Instanced battlefield batches retain these colours without a new draw.
  // A thin wash on the roof lets the underlying enamel and dark
  // mechanical recesses carry through as the camera pulls back.
  // The original artillery walker supplies its own palette.
  const movingGun=/bearing|receiver|slide|rotary|action|payload/.test(key);
  const overlay=armorColor===undefined ? (movingGun?.08:.62) : (movingGun?.042:.285);
  const deck=colors[team];
  const plates:[number,number][]=[];
  const v=new T.Vector3(), normal=new T.Matrix3(), color=new T.Color();
  source.updateMatrixWorld(true);
  source.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const {position,normal:norm}=o.geometry.attributes;
    const base=p.length/3;
    const motion=o.userData.drive
    if(motion&&!drive)drive=new Array(base*4).fill(0)
    if(drive)for(let i=0;i<position.count;i++){
      if(motion)drive.push(motion[0],motion[1],motion[2],motion[3])
      else drive.push(0,0,0,0)
    }
    const [rough,metal]=finishes[o.name]??finishes.steel;
    const aperture=far?0:o.userData.aperture;
    const tag=o.name;
    if(!far) {
      if(o.userData.hinges)for(const h of o.userData.hinges)
        parts.push({start:base+h.first,end:base+h.end,act:[3,h.x,h.y,.91]});
      const act=strokeOf(o,source)??o.userData.machine;
      const kind=weapon&&(tag==='ion'||tag==='heat'||tag==='light')?2:
        barrel&&(tag==='steel'||tag==='trim'||tag==='titanium'||tag==='machined'||tag==='blued')?1:0;
      if(weapon && o.userData.excited && !act){
        // Kind 2 has three unused channels on the existing packed
        // attribute. Store linear radiance once for each light source.
        color.setHex(o.userData.excited);
        const spill=o.userData.spill && {range:o.userData.spill,position};
        parts.push({start:base,end:base+position.count,act:[2,color.r,color.g,color.b],spill});
      }else if(act||kind)parts.push({start:base,end:base+position.count,act:act??[kind,0,0,0]});
    }
    const tint=tag==='team'?(far?(team?0xff843e:0x43b6f5):(team?0xe57129:0x218ac8))
      :tag==='armor'?(armorColor ?? (team?surfaces.armor:0x7e97a9))
      :tag==='light'?(team?0xff9b51:0x75deff):surfaces[tag]??surfaces.steel;
    color.set(tint);
    normal.getNormalMatrix(o.matrixWorld);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      p.push(v.x,v.y,v.z);
      v.fromBufferAttribute(norm,i).applyNormalMatrix(normal);
      n.push(v.x,v.y,v.z);
      const shade=.904+.096*v.y;
      if(far&&tag==='armor'&&v.y>.1){
        const k=Math.min(1,(v.y-.1)*1.24)*overlay;
        c.push((color.r+(deck.r-color.r)*k)*shade,
          (color.g+(deck.g-color.g)*k)*shade,(color.b+(deck.b-color.b)*k)*shade);
      }else c.push(color.r*shade,color.g*shade,color.b*shade);
      if(aperture)uv.push(position.getZ(i)/aperture,position.getY(i)/aperture-2);
      else uv.push(rough,metal);
    }
    const index=o.geometry.index;
    if(!far&&!index) {
      plateEdges(p,base,edges);
      if(tag==='armor'||tag==='team'||tag==='steel')plates.push([base,p.length]);
    }
    else for(let i=0;i<position.count*3;i++)edges.push(1);
    for(let i=0;i<(index?.count??position.count);i++)idx.push(base+(index?index.getX(i):i));
  });
  if(!p.length)return;
  if(!far)bakeOcclusion(p,n,idx,c);
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  if(parts.length){
    // Signed fixed-point keeps hinge placement precise without spending
    // sixteen bytes per vertex. Selector is an unscaled integer.
    geo.userData.actuators=parts.some(p=>p.act[0]>=8);
    const machine=new Int16Array(p.length/3*4);
    const crowns:T.Vector3[]=source.userData.crowns??[new T.Vector3(1,0,0)];
    const crownResponse=source.userData.crownResponse??1;
    for(const {start,end,act,spill} of parts){
      if(act[0]===1){
        for(let i=start;i<end;i++){
          const heat=crownHeat(crowns,source.userData.boreRadius,p[i*3],p[i*3+1],p[i*3+2]);
          if(heat>0){
            machine[4*i]=1;
            machine[4*i+1]=Math.round(8192*heat*crownResponse);
          }
        }
        continue;
      }
      if(spill){
        // One bounce from the luminous aperture on the inside return.
        // The bore profile uses the same local axis as the lens. A
        // chin mount can advance or cant the entire tube before baking.
        const [a,b]=spill.range;
        for(let i=start;i<end;i++){
          const t=T.MathUtils.smoothstep(spill.position.getX(i-start),a*.001,b*.001);
          const gain=8192*T.MathUtils.lerp(.185,.008,t);
          machine[4*i]=2;
          for(let j=1;j<=3;j++)machine[4*i+j]=Math.round(act[j]*gain);
        }
        continue;
      }
      const values=[act[0],...act.slice(1).map(v=>Math.round(v*8192))];
      for(let i=start;i<end;i++)machine.set(values,i*4);
    }
    geo.setAttribute('machine',new T.BufferAttribute(machine,4));
  }
  if(drive)geo.setAttribute('drive',new T.Float32BufferAttribute(drive,4))
  const stamps=new Uint16Array(2*p.length/3);
  for(const [base,end] of plates)stampFaces(p,base,end,stamps);
  geo.setAttribute('stamping',new T.BufferAttribute(stamps,2,true));
  for(const [key,data] of Object.entries({position:p,normal:n,alloy:c,bevel:edges,uv}))
    geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
  const m=new T.Mesh(geo,paint);
  m.castShadow=m.receiveShadow=true;
  return m;
}

// Approximate short-range cavity shadows using a local grid. Only sample
// outside the face, and only within this rigid part so moving joints stay clean.
function bakeOcclusion(p:number[],n:number[],idx:number[],c:number[]){
  const grid=new Uint8Array(64**3);
  const key=(x:number,y:number,z:number)=>Math.floor(x+32)+64*Math.floor(y+32)+4096*Math.floor(z+32);
  const q=p.map(x=>x*26);
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],d=3*idx[i+2];
    const steps=Math.min(10,1+Math.floor(Math.max(Math.abs(q[a]-q[b]),Math.abs(q[a+1]-q[d+1]),Math.abs(q[b+2]-q[d+2]))));
    for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++){
      const u=j/steps,v=k/steps,w=1-u-v;
      grid[key(q[a]*u+q[b]*v+q[d]*w,q[a+1]*u+q[b+1]*v+q[d+1]*w,q[a+2]*u+q[b+2]*v+q[d+2]*w)]=1;
    }
  }
  for(let i=0;i<p.length;i+=3){
    const k=key(q[i]+1.68*n[i],q[i+1]+1.68*n[i+1],q[i+2]+1.68*n[i+2]);
    if(k<4096||k+4096>=grid.length)continue;
    const shade=1-.16*grid[k]-.045*(grid[k-1]+grid[k+1]+grid[k-64]+grid[k+64]+grid[k-4096]+grid[k+4096]);
    for(let j=i;j<i+3;j++)c[j]*=shade;
  }
}

// Each channel is the actual distance to one of a triangle's edges.
// Cancel coplanar diagonals so only folds in the armor roll the reflection.
function plateEdges(p:number[],base:number,out:number[]){
  const points:number[]=[];
  const pairs=new Map<number,number>();
  const normals:T.Vector3[]=[];
  const a=new T.Vector3(),b=a.clone(),d=a.clone(),v=a.clone();
  const start=base*3;
  for(let i=start;i<p.length;i+=3){
    points.push(Math.round(p[i]*4000)+8192*Math.round(p[i+1]*4000)+67108864*Math.round(p[i+2]*4000));
    out.push(1,1,1);
  }
  for(let i=start;i<p.length;i+=9){
    a.fromArray(p,i);b.fromArray(p,i+3);d.fromArray(p,i+6);
    const normal=new T.Vector3().crossVectors(v.subVectors(b,a),d.sub(a));
    const area=normal.length();
    normals.push(normal.normalize());
    if(area<.00006)continue;
    for(let j=0;j<3;j++){
      const u=(i-start)/3+(j+1)%3,w=(i-start)/3+(j+2)%3;
      const x=points[u],y=points[w];
      const key=Math.min(x,y)*1373+Math.max(x,y);
      const prev=pairs.get(key);
      if(prev!==undefined&&normal.dot(normals[Math.floor((prev-start)/9)])>.948){
        for(let t=0;t<3;t++)out[prev+t*3]=1;
        continue;
      }
      pairs.set(key,i+j);
      const length=a.fromArray(p,start+u*3).distanceTo(b.fromArray(p,start+w*3));
      if(length<.018)continue;
      for(let t=0;t<3;t++)out[i+j+t*3]=t===j?area/length:0;
    }
  }
}
