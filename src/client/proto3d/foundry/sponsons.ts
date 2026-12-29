import * as T from 'three';
import type { ModuleDef } from '../../../shared/types.ts';

// Locations on the actual load-bearing skin, measured in hull coordinates.
// Each row specifies a root and the end of the canted support, on one side.
// The opposite side is mirrored. On tall walkers, suspend the yoke from
// the underside of the nose so the sightline passes below the armor.
type Point = [number,number,number];
type Pair = [root:Point, seat:Point, inverted?:boolean];
const cheeks:Record<string,Pair> = {
  goliath:    [[.297,.154,.362],[.613,.084,.388],true],
  leviathan:  [[.36,.186,.423],[.48,.207,.404]],
  broodmother:[[.399,.216,.18],[.491,.141,.206],true],
  titan:      [[.319,.109,.141],[.497,.012,.149],true],
  citadel:    [[.483,.088,.485],[.559,.192,.538]],
  lance:      [[.336,.094,.251],[.438,.159,.246]],
  arachne:    [[.335,.074,.12],[.446,-.013,.182],true],
  monolith:   [[.47,.109,.23],[.606,.159,.213]],
};

export interface Outrigger {
  root:Point;
  seat:Point;
  down:boolean;
  scale:number;
  braced:boolean;
}

export function outboardStations(id:string, arms:ModuleDef[], drive:string) {
  const seats:(Outrigger|undefined)[]=[];
  const air=id==='carrier'||id==='dreadnought';
  if(!air&&!cheeks[id])return seats;
  const twin=arms.length>=2&&arms[0].id===arms[1].id;
  // Keep indirect weapons above the parapet. Direct fire from small
  // weapons on these hulls needs its own independent depression axis.
  const lateral=arms.map((m,i)=>{
    if (air) return id==='carrier'||i>0||m.mount!=='L'||m.id==='inferno';
    if(id==='titan'&&drive==='megatracks')return m.mount!=='XL'||m.projectile==='melee';
    if(id==='goliath'&&arms[0].id==='inferno'&&i>0)return true;
    if(!m.targetsGround||m.projectile==='arc'||m.projectile==='melee')return false;
    if(m.mount==='S'||m.mount==='M')return true;
    return m.mount==='L' && (m.id==='inferno'||(i>=(twin?2:1)&&['titan','arachne'].includes(id)));
  });
  let low=0,high=0;
  for(const [i,m] of arms.entries()){
    if(!lateral[i])continue;
    const aa=!!m.targetsAir&&!m.targetsGround;
    const ordinal=aa?high++:low++;
    const sign=ordinal%2===0?1:-1;
    const size=m.mount==='XL'?.28:m.mount==='L'?.231:m.mount==='M'?.155:.116;
    let [root,seat,down=false]:Pair=cheeks[id]??[[0,0,0],[0,0,0]];
    if(air){
      const carrier=id==='carrier';
      if(aa) {
        // High search radar and gun race on the dorsal spine.
        const x=(carrier?-.29:-.31)+ordinal*.176;
        root=[x,.174,0];seat=[x,carrier?.267:.283,0];
      } else {
        down=true;
        const paired=lateral.filter((v,k)=>v&&arms[k].targetsGround).length>=2;
        const z=paired&&ordinal<2?.109:0;
        const x=carrier?.011:.231;
        root=[x-.092,-.046,z*.66];
        seat=[ordinal===2?-.128:x,carrier?-.137:-.162,z];
      }
    } else if(id==='titan'&&drive==='megatracks'){
      // Below the prow, between the tracks. Reserve the centre
      // chin for the third gun if the hydraulic fist occupies the bow.
      if(aa){
        root=[.137,.164,.253];seat=[.327,.242,.364];down=false;
      }else if(ordinal>=2){
        root=[.412,.126,0];seat=[.526,.104,0];down=true;
      }else if(m.projectile==='melee'){
        seat=[.481,.021,.136];
      }
    } else if(id==='goliath'&&aa){
      root=[0,.209,0];seat=[-.034,.257,0];down=false;
    } else if(id==='titan'&&drive==='legs'){
      seat=[.423,-.104,.145];down=true;
    } else if(id==='monolith'&&drive==='legs'){
      seat=[.563,-.058,.19];down=true;
    } else if(id==='lance'&&drive==='legs'){
      seat=[.384,-.067,.225];down=true;
    }
    // The third small station uses the center chin, between the two
    // cheeks. Citadel's paired corner guns normally occupy the first two.
    if(!air&&id!=='titan'&&ordinal>=2){
      root=[root[0],root[1],root[2]*.72];
      seat=[seat[0]-.042,seat[1]+.087,seat[2]*.57];
    }
    const mirror=([x,y,z]:Point):Point=>[x,y,z*sign];
    seats[i]={root:mirror(root),seat:mirror(seat),down,scale:size,braced:!air};
  }
  return seats;
}

// Bake the immobile support into the hull batch. Orient struts in physical
// space before compensating for the nonuniform longitudinal hull scale.
export function support(hull:T.Group, point:Outrigger, dims:T.Vector3, hullWidth:number, far:boolean){
  const group=new T.Group();
  group.scale.set(1/dims.x,1/dims.y,1/hullWidth);
  hull.add(group);
  const origin=new T.Vector3(...point.root).multiply(dims);
  const end=new T.Vector3(...point.seat).multiply(dims);
  const size=point.scale*dims.z;
  const up=point.down?-1:1;
  const normal=new T.Vector3(0,1,0);
  function strut(tag:string,a:T.Vector3,b:T.Vector3,r:number,t:number,n=12){
    const dir=b.clone().sub(a);
    const part=new T.Mesh(new T.CylinderGeometry(t*size,r*size,dir.length(),far?7:n));
    part.position.lerpVectors(a,b,.5);
    part.name=tag;
    part.quaternion.setFromUnitVectors(normal,dir.normalize());
    group.add(part);
  }
  function at(h:number,z=0){return end.clone().add(new T.Vector3(0,h*size*up,z*size));}
  strut('steel',origin,at(-.106),.308,.21,8);
  strut('armor',at(-.19),at(-.045),.217,.31,16);
  strut('recess',at(-.046),at(.008),.295,.273,22);
  if(far)return;
  strut('trim',at(-.068),at(-.047),.301,.302,22);
  // Long underslung arms use a stepped torque tube. A bolted collar
  // captures the shoe at the hull end, twin braces pick up the outer race.
  const wrist=at(-.106);
  if(point.braced&&point.down&&origin.distanceTo(wrist)>size*.64){
    const along=(t:number)=>origin.clone().lerp(wrist,t);
    strut('armor',along(.08),along(.52),.326,.289,8);
    strut('recess',along(.507),along(.595),.291,.276,12);
    strut('trim',along(.563),along(.588),.282,.279,12);
    for(const d of [-1,1]){
      const pin=along(.416);pin.z+=d*.281*size;
      const cap=pin.clone();cap.z+=d*.054*size;
      strut('steel',pin,cap,.09,.082);
      const nut=cap.clone();nut.z+=d*.016*size;
      strut('trim',cap,nut,.044,.044,6);
      strut('armor',cap,at(-.134,d*.237),.056,.039,8);
    }
  }
  for(const d of [-1,1]){
    const a=origin.clone();a.z+=d*.193*size;
    strut('armor',a,at(-.097,d*.186),.091,.067,8);
    strut('steel',at(-.078,d*.259),at(-.018,d*.259),.035,.035,8);
  }
}

// A rotating pedestal under the barrel trunnions. The skirt bottoms
// inside the fixed deck, above which a narrower neck leaves space for
// the depressed breech. Return the height above the deck in gun units.
export function raisedRace(bearing:T.Group,height:number,radius:number,far:boolean) {
  function tier(tag:string,low:number,high:number,bottom:number,top:number) {
    const mesh=new T.Mesh(new T.CylinderGeometry(radius*top,radius*bottom,high-low,far?10:28));
    mesh.name=tag;
    mesh.position.y=(low+high)/2-height;
    bearing.add(mesh);
  }
  tier('steel',-.024,height*.32,1.05,.98);
  tier('armor',height*.29,height*.83,.988,.80);
  tier('recess',height*.81,height+.009,.81,.83);
  if(!far&&height>.08){
    tier('trim',height*.21,height*.29,1.022,1.022);
    // Cast radial webs tie the load into the full-width lower skirt.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const rib=new T.Mesh(new T.BoxGeometry(.11*radius,.59*height,.17*radius));
      rib.name='steel';
      rib.position.set(.917*radius*Math.sin(a),-.457*height,.917*radius*Math.cos(a));
      rib.rotation.set(-.24,a,0,'YXZ');
      bearing.add(rib);
    }
  }
  return height;
}
