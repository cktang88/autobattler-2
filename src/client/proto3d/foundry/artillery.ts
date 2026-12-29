import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'

// Chassis fittings below the turret race. Keep the feed path on the inside
// and serviceable components on the outside of each track return.
export function artilleryDeck(h:Tooling,id:string,far:boolean){
  const {block,disc,loft,grille,shell}=h
  for(const s of [-1,1]){
    function line(tag:Surface,r:number,...path:Point[]){
      // Cross sections of the two parallel hydraulic lines follow the deck
      // slope. They enter the end fittings rather than stopping at a bend.
      shell(tag,path.map(([x,y,z])=>Array.from({length:8},(_,j):Point=>{
        const a=Math.PI*j/4
        return [x,y+Math.cos(a)*r,z+Math.sin(a)*r]
      })),s)
    }
    function lid(x:number,y:number,z:number,l:number,w:number){
      block('recess',x,y-.017,z,l,.02,w,s,.28)
      block('armor',x,y+.003,z,l-.011,.01,w-.01,s,.29)
      if(far)return
      for(const d of [-1,1]){
        disc('steel',x+d*l*.28,y+.011,z+w*.4,.008,.005,8,s)
        disc('trim',x+d*l*.28,y+.016,z+w*.4,.004,.002,6,s)
        disc('steel',x+d*l*.29-.012,y+.01,z-w*.43,.008,.026,8,s,true)
        block('steel',x+d*.019,y+.012,z,.009,.013,.012,s)
      }
      block('steel',x,y+.022,z,.048,.006,.012,s,.24)
    }
    if(id==='longarm'||id==='siegeplat'){
      // Recessed recovery pins tie into the ends of the front load beam.
      // Replaceable rub plates cover the span between the two pockets.
      const twin=id==='siegeplat'
      const x=twin?.469:.488,top=twin?.113:.044,z=twin?.174:.215
      block('steel',x-.028,top-.082,z,.095,.091,.079,s,.14)
      block('recess',x+.014,top-.066,z,.014,.054,.061,s)
      for(const y of [top-.078,top-.012])
        block('armor',x+.018,y,z,.061,.016,.077,s,.18)
      disc('steel',x+.035,top-.074,z,.011,.082,far?8:16,s)
      disc('trim',x+.035,top+.005,z,.014,.007,8,s)
      // The Longarm has independent recovery eyes and an open fork.
      const width=twin?z-.05:.076,center=twin?width*.51:z+.064
      block('steel',x-.033,top-.026,twin?z*.5-.02:center,.073,.033,width+.009,s,.11)
      loft('armor',[[x-.068,top-.006,top+.011,width*.46,center],
        [x-.019,top+.004,top+.021,width*.49,center],
        [x+.011,top-.03,top+.002,width*.415,center]],s,.13)
      if(!far){
        for(const p of [.18,.82])disc('steel',x-.029,top+.016,center+(p-.5)*width,.006,.006,6,s)
        block('recess',x+.006,top-.057,center,.009,.026,width*.74,s,.2)
        block('steel',x+.009,top-.051,center,.006,.009,width*.61,s)
      }
    }
    if(id==='siegeplat'){
      // An exposed ram and overlapping shields along each idler fork.
      // Keep the central traverse channel unobstructed at low elevation.
      loft('steel',[[.276,.092,.171,.043,.419],[.408,.028,.14,.081,.389],[.527,.006,.089,.069,.361],[.57,.014,.048,.041,.339]],s)
      loft('armor',[[.301,.159,.193,.026,.402],[.41,.106,.166,.065,.41],[.505,.078,.119,.063,.386],[.582,.029,.065,.029,.347]],s,.16)
      loft('armor',[[.328,.076,.12,.023,.447],[.411,.052,.096,.038,.447],[.526,.018,.068,.028,.42]],s)
      disc('steel',.416,.091,.329,.027,.125,far?8:16,s,true)
      if(!far){
        disc('trim',.534,.091,.329,.017,.031,12,s,true)
        disc('steel',.558,.091,.329,.022,.013,12,s,true)
        disc('glass',.571,.091,.329,.017,.004,12,s,true)
        for(const x of [.457,.504]){
          disc('steel',x,.091,.329,.031,.013,12,s,true)
          disc('steel',x,.114,.383,.01,.016,8,s)
        }
        line('trim',.005,[.33,.192,.412],[.432,.159,.422],[.505,.117,.401],[.566,.076,.36])
        block('steel',.564,.05,.35,.018,.027,.041,s,.14)
      }
      // Paired aft replenishment trunks. The power couplers face rearward.
      loft('steel',[[-.559,.064,.192,.046,.177],[-.487,.037,.245,.089,.218],[-.39,.021,.179,.088,.24]],s)
      loft('armor',[[-.562,.111,.223,.05,.171],[-.514,.133,.269,.071,.202],[-.427,.174,.289,.09,.198]],s)
      if(!far){
        disc('steel',-.583,.151,.178,.037,.048,16,s,true)
        disc('recess',-.589,.151,.178,.028,.013,12,s,true)
        disc('trim',-.59,.151,.178,.013,.009,8,s,true)
        grille(-.477,.279,.205,.046,.088,s)
      }
    }else if(id==='longarm'){
      // Outside the return springs the armoured inspection fairing tapers
      // inwards toward the idler, exposing the two-ended tensioning strut.
      loft('steel',[[.104,.029,.114,.027,.449],[.233,.024,.133,.05,.43],[.413,.033,.093,.049,.391],[.497,.009,.061,.026,.358]],s)
      loft('armor',[[.121,.094,.151,.043,.442],[.178,.069,.172,.068,.445],[.319,.083,.132,.051,.424],[.427,.062,.099,.044,.389]],s)
      loft('armor',[[.349,.035,.089,.033,.427],[.442,.017,.074,.051,.407],[.504,.006,.068,.043,.383],[.55,.012,.038,.014,.337]],s,.13)
      disc('steel',.338,.082,.403,.018,.155,far?7:12,s,true)
      if(!far){
        for(const z of [.404,.428])line('steel',.008,[.209,.149,z],[.299,.135,z],[.418,.103,z-.033])
        for(const x of [.224,.27,.323])block('steel',x,.191-.18*x,.441,.013,.016,.056,s,.15)
        disc('trim',.485,.082,.403,.013,.023,10,s,true)
        disc('steel',.503,.054,.393,.021,.041,12,s)
        disc('trim',.503,.093,.393,.01,.007,6,s)
      }
    }
    if(id==='carriage'){
      // Two removable nose skins step down from the recessed camera strip.
      loft('recess',[[.367,.113,.14,.071,.078],[.472,.087,.1,.051,.057]],s,.07)
      loft('armor',[[.371,.128,.146,.067,.078],[.423,.108,.132,.063,.073],[.476,.094,.105,.046,.057]],s,.14)
      if(!far){
        block('steel',.382,.141,.107,.017,.009,.032,s,.2)
        disc('steel',.456,.107,.031,.007,.008,6,s)
        block('recess',.361,.131,.06,.007,.013,.086,s)
        block('glass',.365,.134,.06,.003,.007,.068,s)
      }
      // Split ammunition lockers, one behind each spring tower. The short
      // armored trunk feeds the underside of the turntable.
      loft('steel',[[-.384,.116,.183,.033,.202],[-.32,.106,.202,.063,.215],[-.19,.081,.197,.069,.222],[-.112,.079,.149,.045,.184]],s)
      lid(-.257,.2,.221,.136,.102)
      loft('armor',[[.121,.038,.132,.022,.204],[.231,.069,.169,.068,.217],[.34,.057,.136,.039,.205]],s)
      block('recess',.247,.136,.255,.067,.026,.029,s,.22)
      block('glass',.253,.145,.27,.045,.012,.004,s)
      if(far)continue
      // Fender stays under the outboard corners, brake hoses and clamps.
      for(const x of [-.361,-.081,.314]){
        loft('steel',[[x-.048,.054,.071,.029,.223],[x,.077,.103,.064,.315],[x+.021,.075,.098,.03,.374]],s)
        disc('steel',x,.031,.292,.017,.065,10,s)
        disc('trim',x,.085,.292,.012,.02,8,s)
      }
      line('steel',.009,[-.211,.133,.289],[-.139,.148,.282],[-.026,.149,.269],[.042,.146,.246],[.119,.089,.208])
      for(const x of [-.146,-.053]){
        block('trim',x,.129,.275,.011,.031,.031,s,.28)
      }
      // Guard the exposed headlight without covering the lens.
      loft('steel',[[.374,.094,.138,.022,.206],[.417,.102,.133,.029,.193],[.449,.101,.12,.014,.178]],s)
      for(let j=0;j<5;j++)block('steel',-.467,.082+j*.012,.096,.018,.005,.108,s)
    }else if(id==='longarm'){
      // Walkway relieved around the cooler, a removable ram cover and a
      // lengthwise inspection channel in the nose of each forward truck.
      lid(-.206,.192,.392,.115,.126)
      loft('steel',[[.011,.113,.162,.022,.309],[.163,.093,.189,.037,.306],[.317,.093,.137,.029,.293],[.434,.06,.102,.018,.283]],s)
      loft('armor',[[.074,.133,.181,.027,.302],[.143,.139,.209,.041,.301],[.215,.122,.182,.033,.301],[.279,.102,.151,.017,.296]],s)
      if(far)continue
      for(const z of [.419,.441]){
        line('steel',.008,[-.134,.126,z],[-.087,.177,z],[.023,.175,z],[.116,.162,z],[.258,.144,z-.019],[.32,.097,z-.028])
        disc('trim',-.081,.176,z,.01,.016,8,s,true)
      }
      for(const x of [-.059,.028,.183])block('armor',x,.142-x*.107,.429,.014,.04,.048,s,.24)
      for(const x of [-.263,-.18,-.104,.095]){
        disc('steel',x,.193,.253,x>0?.033:.049,.013,14,s,true)
        disc('trim',x+.003,.193,.253,x>0?.034:.05,.003,14,s,true)
      }
      // Slotted wear strip along the inside face of the recoil trench.
      for(let i=0;i<6;i++){
        const x=.158+i*.046
        block('steel',x,.039,.22,.039,.019,.038,s,.18)
        block('recess',x,.055,.22,.024,.005,.009,s)
      }
    }else if(id==='siegeplat'){
      // Tie the rotary bed down to both load rails above the moving tracks.
      block('steel',-.061,-.008,.104,.263,.106,.264,s,.24)
      // Radial webs spread the load from the race into the bed rails.
      // Keep a low drainage trench beside the sliding buffer cylinders.
      for(const x of [-.187,.065]){
        loft('armor',[[x-.037,.025,.056,.067,.16],[x-.026,.021,.105,.094,.15],
          [x+.024,.028,.123,.076,.143],[x+.044,.023,.067,.057,.162]],s)
        if(!far)for(const z of [.169,.201])disc('trim',x,.111,z,.007,.008,8,s)
      }
      loft('steel',[[.081,.007,.074,.051,.152],[.144,.004,.053,.059,.17],
        [.342,.001,.036,.061,.172],[.411,.004,.043,.047,.148]],s)
      block('recess',.241,.019,.06,.29,.011,.088,s)
      if(!far){
        for(const x of [.147,.205,.263,.321,.379])
          block('steel',x,.021,.06,.014,.011,.079,s,.19)
        line('steel',.009,[.039,.091,.163],[.116,.071,.112],[.282,.047,.105],[.384,.043,.132])
      }
      loft('steel',[[-.311,.101,.261,.041,.27],[-.214,.092,.285,.059,.293],[-.103,.097,.231,.042,.309]],s)
      lid(-.209,.273,.312,.096,.093)
      loft('armor',[[.218,.092,.195,.04,.318],[.306,.08,.21,.066,.328],[.431,.049,.106,.056,.33]],s)
      grille(.293,.21,.327,.058,.078,s)
      // Twin recuperator reservoirs and protected fluid unions.
      for(const z of [.328,.393]){
        disc('steel',-.139,.24,z,.031,.292,far?8:18,s,true)
        disc('armor',-.136,.24,z,.033,.049,far?8:16,s,true)
        disc('steel',.152,.24,z,.024,.012,12,s,true)
        if(far)continue
        for(const x of [-.071,.024,.122])disc('trim',x,.24,z,.033,.009,12,s,true)
        line('steel',.009,[.156,.24,z],[.182,.238,z],[.21,.203,z-.01],[.243,.178,z-.037])
      }
      for(const x of [-.063,.106]){
        block('steel',x,.166,.362,.021,.054,.149,s,.19)
        if(!far)for(const z of [.301,.421])disc('trim',x,.218,z,.006,.009,8,s)
      }
    }
  }
}
