import type { ModuleDef } from './types.ts';

// Locations on the actual load-bearing skin, measured in hull coordinates.
// Each row specifies a root and the end of the canted support, on one side.
// The opposite side is mirrored. On tall walkers, suspend the yoke from
// the underside of the nose so the sightline passes below the armor.
type Point = [number,number,number];
type Pair = [root:Point, seat:Point, inverted?:boolean];
const cheeks:Record<string,Pair> = {
  // Carry the chin yoke outside the forward track's shoulder. This keeps
  // the retreating side arc open under the armor and out of the end drive.
  goliath:    [[.339,.162,.388],[.659,.089,.654],true],
  leviathan:  [[.36,.186,.423],[.48,.207,.404]],
  broodmother:[[.399,.216,.18],[.557,.08,.206],true],
  titan:      [[.319,.109,.141],[.497,.012,.149],true],
  lance:      [[.137,-.046,.203],[.191,-.247,.142],true],
  arachne:    [[.026,.2,0],[.026,.291,0]],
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
    if (air) return true;
    if(id==='arachne')return m.mount==='L';
    // The first weapon always gets the turntable, including L/M-only fits.
    if(id==='titan'&&drive==='megatracks')return i>0;
    if(id==='goliath'&&arms[0].id==='inferno'&&i>0)return true;
    if((id==='lance'||id==='monolith'||id==='broodmother')&&arms.length===1)return false;
    if(!m.targetsGround||m.projectile==='arc'||m.projectile==='melee')return false;
    if(m.mount==='S'||m.mount==='M')return true;
    return m.mount==='L' && (m.id==='inferno'||(i>=(twin?2:1)&&id==='titan'));
  });
  let low=0,high=0;
  for(const [i,m] of arms.entries()){
    if(!lateral[i])continue;
    const aa=!!m.targetsAir&&!m.targetsGround;
    const ordinal=aa?high++:low++;
    const sign=id==='goliath'&&!aa&&m.id!=='inferno'?-1:id==='titan'&&drive==='megatracks'?(low+high===2?-1:1):ordinal%2===0?1:-1;
    const size=id==='carrier'?(m.mount==='L'?(aa?.231:.296):(aa?.176:.209)):
      id==='dreadnought'?(m.mount==='L'?.317:.194):
      id==='goliath'&&!aa?(m.id==='inferno'?.432:.217):
      id==='monolith'||id==='lance'?(drive==='legs'?.231:.186):m.mount==='XL'?.28:m.mount==='L'?.231:m.mount==='M'?.155:.116;
    let [root,seat,down=false]:Pair=cheeks[id]??[[0,0,0],[0,0,0]];
    if(air){
      if(id==='carrier'){
        // A longer ventral weapon hangs between the bow cheeks. The
        // opposite chin drive trails behind the bridge so both can
        // train across the keel. On the AA variant one battery guards
        // the stern while the other sits above the forward canopy.
        const paired=arms.filter(m=>m.targetsGround).length>=2;
        const second=ordinal>0;
        const z=aa?(second?.13:.098):paired?(second?.221:.209):0;
        const x=aa?(second?.162:-.214):(second?.107:.407);
        down=!aa;
        root=aa?[x,second?.119:.177,z]:[x-.19,-.012,z*.825];
        // Stagger the second chin vertically as well as laterally
        // when the primary carries four rows of loaded missile cells.
        const chin=second?(arms[0].id==='missilebattery'?-.205:-.134):-.137;
        seat=[x,aa?(second?.323:.335):chin,z];
      }else if(m.mount==='L'){
        // The cruiser has a protected chin turret. Only its anti-air
        // variant occupies the top station ahead of the bridge.
        down=!aa;
        root=aa?[.264,.156,0]:[.222,-.065,0];
        seat=aa?[.287,.404,0]:[.282,-.171,0];
      }else{
        // Independent shoulder magazines leave the middle channel
        // clear for a large battery firing fore or aft.
        down=!aa;
        root=aa?[.048,.098,.268]:[-.056,-.047,.202];
        seat=aa?[.048,.395,.299]:[-.064,-.197,.236];
      }
    } else if(id==='titan'&&drive==='megatracks'){
      // The second fitted weapon takes the opposite boom regardless
      // of target class. Dual-role guns need an open sky above the
      // missile cells and rotor, just like a dedicated flak mount.
      if(m.targetsAir){
        root=[.232,.116,.372];
        // The rotary has a longer swept tip than the sixteen-cell rack.
        seat=aa?[.542,.175,.421]:m.id==='avenger'?[.578,.161,.427]:[.548,.161,.414];down=false;
      }else if(ordinal>=2){
        root=[.412,.126,0];seat=[.526,.104,0];down=true;
      }else if(m.projectile==='melee'){
        seat=[.481,.021,.136];
      }else{
        // Stagger the short plasma sleeve behind the long cannon. That
        // opens the cannon's diagonal across the opposite muzzle.
        root=[.238,.116,.186];seat=m.mount==='L'?[.644,.012,.209]:[.683,.017,.202];down=true;
      }
    } else if(id==='goliath'&&m.id==='inferno'){
      // An inverted saddle hangs in the throat of a split pressure
      // bridge. Centre the supply and toe axis between the front drives.
      root=[.266,.216,0];seat=[.643,.21,0];
    } else if(id==='goliath'&&aa){
      root=[-.034,.32,0];seat=[-.034,.407,0];down=false;
    } else if(id==='goliath'&&arms[0].id==='inferno'){
      // The mating side gun advances half a journal, putting the entire
      // cone outside the burner head even at opposite traverse limits.
      seat=[.696,.089,.677];
    } else if(id==='titan'&&drive==='legs'){
      seat=[.423,-.104,.145];down=true;
    } else if(id==='lance'&&drive!=='legs'){
      // The alternate tracked carrier has a higher track return than
      // the walking frame. Its gun must sit above the front idler.
      seat=[.45,.16,.2];down=false;
    } else if(id==='monolith'&&drive==='legs'){
      // Keep the cannon's rearward sweep ahead of an advancing knee.
      root=[.318,-.055,0];seat=[.534,-.143,0];down=true;
    }
    // The third small station uses the center chin, between the two
    // cheeks.
    if(!air&&id!=='titan'&&ordinal>=2){
      root=[root[0],root[1],root[2]*.72];
      seat=[seat[0]-.042,seat[1]+.087,seat[2]*.57];
    }
    const mirror=([x,y,z]:Point):Point=>[x,y,z*sign];
    seats[i]={root:mirror(root),seat:mirror(seat),down,scale:size,braced:!air};
  }
  return seats;
}
