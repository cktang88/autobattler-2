import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'
import {trucks} from './chassis.ts'

// Warhulk. An open trough under the gun separates the two windbreaks on
// the prow. Each cheek folds over one of the forward track assemblies.
export function warhulk({loft,shell,disc,block,grille}:Tooling,far:boolean){
  loft('steel',[[-.514,.034,.141,.193],[-.402,-.034,.171,.374],[.153,-.044,.165,.431],[.33,-.068,.071,.278],[.422,-.083,.013,.216]])
  loft('armor',[[-.501,.097,.188,.175],[-.346,.114,.214,.323],[.114,.105,.216,.392],[.266,.023,.125,.291]])
  // Recessed recoil channel and blast louvers. The sloping floor terminates
  // well before the tips of the blades, leaving a V cutout in plan.
  loft('recess',[[.119,.159,.222,.086],[.184,.107,.191,.093],[.342,.029,.097,.124],[.429,-.061,.024,.137]])
  grille(-.402,.209,0,.137,.202,1)
  if(!far){
    for(let i=0;i<11;i++){
      const x=.188+i*.014,y=.195-.0084*i
      loft('steel',[[x,y-.014,y+.007,.078],[x+.008,y-.012,y,.078]],1,0)
    }
    block('steel',-.455,.172,0,.089,.05,.149,1,.23)
    disc('recess',-.459,.216,0,.039,.01,24)
    disc('steel',-.459,.225,0,.031,.007,24)
  }
  for(const s of [-1,1]){
    // Rolling shoulder plates descend in two tiers. The track packs each
    // have their own forward kick and trailing lip, exposing the pivots.
    for(const [a,b,span,,h] of trucks.goliath){
      const z=span+.128
      const nose=a>0
      const fall=(x:number)=>nose?Math.max(0,x-.253)*.436:0
      loft('steel',[[a-.005,.026,h-.073,.107,span],[a+.039,.003,h-.027,.118,span],[b-.064,.008,h-.037-fall(b-.064),.096,span],[b,.012,h-.029-fall(b),.072,span]],s)
      // Each skirt is wider across the bottom. A second shorter overlay
      // covers the mounting bolts and casts a shadow over the lower leaf.
      const lower=(x:number,inset:number):Point[]=>{
        const top=h-.054-fall(x)*.45
        const bottom=-.064+inset*.68
        const outside=z-.011-inset
        return [[x,bottom,outside-.026],[x,top-.018,outside-.081],
          [x,top,outside-.065],[x,top-.011,outside-.047],
          [x,bottom+.018,outside],[x,bottom,outside-.009]]
      }
      const upper=(x:number,inset:number):Point[]=>{
        const top=h-fall(x), edge=z-inset
        return [[x,top-.059,span-.148],[x,top-.014,span-.13],[x,top,span-.081],
          [x,top-.019,edge-.076],[x,top-.046,edge-.037],
          [x,top-.111,edge],[x,top-.121,edge-.007],[x,top-.117,edge-.033]]
      }
      shell('armor',[lower(a+.016,.039),lower(a+.051,0),lower(b-.05,0),lower(b-.012,.042)],s)
      const joint=a+(b-a)*.55
      for(const [u,v] of [[a-.018,joint-.003],[joint+.003,b+.004]]){
        const edge=u<a?.028:.004,tip=v>b?.034:.004
        shell('armor',[upper(u,edge),upper(u+.022,.001),upper(v-.023,0),upper(v,tip)],s)
        if(far)continue
        for(const x of [u+.03,v-.035]){
          const y=h-fall(x)
          disc('steel',x-.013,y-.012,z-.12,.009,.027,10,s,true)
          block('steel',x,y-.103,z-.009,.013,.018,.008,s,.18)
        }
        // The top seam follows the drop toward the bow, not world Y.
        loft('steel',[[u+.019,h-fall(u+.019)-.016,h-fall(u+.019)-.008,.009,span+.006],
          [v-.02,h-fall(v-.02)-.016,h-fall(v-.02)-.008,.009,span+.006]],s,0)
      }
      if(!far){
        for(const x of [a+.065,b-.068]){
          block('steel',x,-.059,z-.018,.022,.024,.008,s,.16)
          block('trim',x,-.055,z-.011,.009,.008,.003,s)
        }
        disc('steel',a-.027,.081,span-.049,.031,.101,12,s,true)
        disc('trim',a-.029,.081,span-.049,.014,.011,10,s,true)
      }
    }
    // Forward tine. Each station describes the upper crease and its inboard
    // and outboard margins. A thin hardened nose cap extends beyond the keel.
    const wedge=(x:number,bottom:number,y:number,l:number,c:number,r:number):Point[]=>{
      const t=y-bottom
      return [[x,bottom,l+.006],[x,bottom+.016,l],[x,y-t*.36,l],[x,y-.004,c-.014],
        [x,y,c],[x,y-t*.21,r-.021],[x,y-t*.43,r],[x,bottom+.014,r],[x,bottom,r-.017]]
    }
    shell('steel',[wedge(.091,.021,.216,.072,.222,.431),wedge(.283,-.014,.189,.075,.211,.43),
      wedge(.462,-.069,.109,.111,.222,.383),wedge(.569,-.083,.031,.154,.224,.304),wedge(.64,-.086,-.042,.205,.224,.245)],s)
    shell('armor',[wedge(.046,.152,.229,.094,.217,.343),wedge(.209,.138,.232,.068,.192,.408),
      wedge(.311,.105,.202,.069,.199,.421),wedge(.425,.059,.149,.078,.208,.368)],s)
    shell('armor',[wedge(.429,.055,.147,.079,.208,.366),wedge(.536,-.023,.077,.132,.223,.318),
      wedge(.616,-.059,-.004,.171,.22,.266),wedge(.657,-.072,-.032,.208,.224,.239)],s)
    loft('steel',[[.576,-.081,-.04,.083,.224],[.651,-.083,-.05,.024,.223],[.666,-.074,-.064,.011,.225]],s)
    // Back-swept shoulder and inlaid team band flank the prow's raised ridge.
    loft('armor',[[.042,.149,.208,.059,.398],[.152,.163,.225,.083,.394],
      [.211,.146,.222,.076,.39],[.327,.102,.177,.043,.397],[.389,.092,.137,.012,.368]],s)
    loft('team',[[.261,.179,.225,.007,.19],[.287,.164,.21,.069,.26],[.348,.139,.18,.052,.365],[.362,.138,.161,.018,.396]],s,0)
    loft('armor',[[-.23,.131,.219,.053,.395],[-.179,.136,.231,.111,.372],[.043,.143,.226,.106,.368],[.14,.159,.202,.061,.347]],s)
    loft('steel',[[.152,.13,.206,.014,.083],[.285,.116,.187,.018,.081],[.459,.037,.097,.009,.109],[.613,-.039,-.017,.004,.176]],s)
    if(!far){
      // Ports, inspection panels, tie-down eyes and recessed optical slit.
      loft('steel',[[.166,.21,.239,.061,.278],[.227,.21,.244,.059,.282],[.265,.184,.217,.043,.291]],s)
      block('glass',.255,.202,.289,.012,.017,.058,s)
      disc('steel',.495,.088,.227,.021,.015,20,s)
      disc('recess',.495,.101,.227,.015,.005,16,s)
      disc('armor',.495,.106,.227,.01,.004,12,s)
      for(const x of [-.126,.012]){
        block('steel',x,.217,.401,.122,.015,.082,s,.24)
        block('armor',x,.231,.401,.113,.007,.073,s,.24)
        for(const d of [-1,1])block('steel',x+.044*d,.229,.419,.013,.014,.033,s)
      }
    }
    // Lean both radiator stacks out over the aft tracks. Each cassette has
    // a hollow front lip and a full-height bank of canted, vertical fins.
    const bank=(x:number,y:number,z:number,r:number,depth:number):Point[]=>[
      [x-depth,y,z+r-.018],[x-depth+.016,y,z+r],[x-.016,y,z+r],[x,y,z+r-.016],
      [x,y,z-r+.016],[x-.016,y,z-r],[x-depth+.016,y,z-r],[x-depth,y,z-r+.018]]
    shell('armor',[bank(-.268,.148,.351,.14,.243),bank(-.276,.242,.364,.148,.257),
      bank(-.365,.401,.394,.131,.171),bank(-.381,.421,.394,.113,.136)],s)
    loft('recess',[[-.363,.342,.406,.108,.39],[-.27,.188,.25,.121,.366]],s)
    for(const d of [-1,1]){
      loft('steel',[[-.378,.381,.419,.014,.393+d*.117],[-.259,.215,.256,.014,.363+d*.129]],s)
    }
    block('steel',-.364,.399,.39,.031,.019,.217,s,.22)
    block('steel',-.264,.23,.365,.034,.026,.237,s,.24)
    if(!far){
      for(let j=-7;j<=7;j++){
        const z=j*.014
        loft('steel',[[-.36,.388,.409,.003,.39+z],[-.264,.221,.25,.003,.366+z*1.1]],s,0)
      }
      for(const z of [.263,.466]){
        block('steel',-.276,.25,z,.053,.016,.029,s,.21)
        disc('trim',-.25,.262,z,.006,.006,8,s)
      }
      grille(-.394,.208,.151,.125,.064,s)
      disc('steel',-.49,.406,.391,.009,.031,12,s)
      disc('steel',-.49,.435,.391,.003,.129,6,s)
    }
  }
}
