import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'
import {trainSeats} from '../../../shared/mountgeo.ts'

// Rolled edge plates over a recessed load-bearing channel. The die follows
// the rail width and rise, keeping the formed shoulders tangent to the top.
// Stations are in thousandths of the hull envelope, ordered aft to fore.
type Die=[x:number,floor:number,crest:number,center:number,halfWidth:number]
export function fleetFittings(h:Tooling,id:string,far:boolean){
  const {shell,disc,block,loft,grille}=h
  for(const side of [-1,1]){
    function cover(...path:Die[]){
      function row([x,b,t,z,w]:Die,under=0):Point[]{
        const bend=Math.min((t-b)*.68,w*.59)
        const pts:Point[]=[]
        for(const d of [-1,1]){
          const n=far?1:4
          for(let j=0;j<=n;j++){
            const a=(d<0?j:n-j)/n*Math.PI/2
            pts.push([x/1000,(t-bend+Math.sin(a)*bend-under)/1000,
              (z+d*(w-bend+Math.cos(a)*bend-under*.32))/1000])
          }
        }
        pts.unshift([x/1000,b/1000,(z-w+under*.32)/1000])
        pts.push([x/1000,b/1000,(z+w-under*.32)/1000])
        return pts
      }
      if(far){shell('armor',path.map(r=>row(r)),side);return}
      shell('recess',path.map(r=>row(r,5)),side)
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],gap=Math.min(.08,1.7/(b[0]-a[0]))
        const at=(t:number)=>a.map((v,k)=>v+(b[k]-v)*t) as Die
        shell('armor',[row(at(gap),2),row(at(gap*2)),row(at(1-gap*2)),row(at(1-gap),2)],side)
      }
    }
    // Cold drawn tube with crimp collars, local bulkheads normal to +X.
    function conduit(r:number,...path:Point[]){
      if(far)return
      const section=([x,y,z]:Point,radius:number):Point[]=>Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5
        return [x/1000,(y+radius*Math.cos(a))/1000,(z+radius*Math.sin(a))/1000]
      })
      shell('steel',path.map(v=>section(v,r)),side)
      for(const [x,y,z] of [path[0],path[path.length-1]]){
        disc('trim',(x-r*.47)/1000,y/1000,z/1000,r*.00133,r*.001,10,side,true)
      }
    }
    function pin(x:number,y:number,z:number,r:number){
      if(far)return
      disc('steel',x,y-.027,z,r,.03,16,side)
      disc('recess',x,y+.003,z,r*.78,.002,12,side)
      disc('trim',x,y+.005,z,r*.41,.004,6,side)
    }
    function port(x:number,y:number,z:number,r:number){
      if(far)return
      disc('steel',x-.006,y,z,r,.036,16,side,true)
      disc('recess',x-.008,y,z,r*.79,.005,14,side,true)
      for(const t of [-1,0,1])block('steel',x-.01,y+t*r*.39,z,.005,.003,r*1.23,side)
    }
    switch(id){
      case 'scout':
        // Tapered crash rails transfer loads from the nose around the
        // windscreen. Harnesses fold back over the exposed suspension.
        cover([170,76,128,116,18],[254,64,145,149,41],[384,63,125,138,43],[492,35,93,92,29],[545,36,66,75,16])
        cover([-494,71,104,96,17],[-371,69,158,145,43],[-268,75,161,178,31],[-198,65,133,177,21])
        conduit(9,[-401,111,144],[-305,163,203],[-236,145,202],[-144,111,224])
        conduit(7,[81,137,185],[201,123,178],[295,116,169])
        pin(.295,.139,.145,.019)
        port(-.457,.11,.114,.024)
        if(!far){
          grille(.351,.132,.137,.045,.038,side)
          block('steel',.491,.064,.095,.038,.029,.061,side,.22)
          block('glass',.511,.067,.095,.006,.019,.05,side)
          block('light',.515,.071,.096,.003,.006,.028,side)
        }
        break
      case 'aegis':
        // Wraparound split sight. The glass continues around the ends
        // of the bonnet to give each half an unobstructed flank view.
        loft('steel',[[.307,.18,.216,.097,.094],[.381,.156,.203,.119,.119],[.434,.122,.17,.065,.064]],side)
        loft('glass',[[.368,.17,.192,.106,.115],[.411,.151,.189,.081,.088],[.453,.138,.161,.036,.039]],side)
        loft('armor',[[.313,.203,.216,.089,.097],[.38,.19,.213,.102,.108],[.448,.156,.174,.042,.043]],side)
        if(!far){
          block('light',.443,.15,.053,.019,.007,.031,side)
          conduit(6,[265,193,83],[293,216,117],[355,204,165])
        }
        // Swept outrigger housings, with a break over the transverse
        // pivot. Expose the bellows between the transmission halves.
        cover([-497,159,225,361,43],[-416,118,286,421,67],[-278,143,254,424,69],[-165,137,223,402,46],[-121,126,194,368,27])
        cover([102,108,213,323,41],[218,133,254,383,58],[311,84,218,397,39],[408,56,148,323,21])
        conduit(12,[-297,225,403],[-183,228,446],[-98,208,401],[46,178,393],[157,198,379])
        for(const z of [.403,.447])port(-.443,.216,z,.021)
        if(!far){
          grille(-.381,.283,.427,.07,.067,side)
          for(let i=0;i<4;i++)block('steel',-.1+i*.041,.135,.39,.026,.063,.039,side,.17)
          pin(.223,.253,.383,.032)
        }
        break
      case 'carriage':
        // Clamshell around a front recovery winch. Leave the centre
        // slot clear below the fairlead and either lamp exposed.
        cover([270,129,165,116,26],[353,111,182,113,34],[427,81,161,101,33],[492,45,104,81,18])
        if(!far){
          block('steel',.438,.083,.04,.045,.03,.081,side,.16)
          block('recess',.465,.088,.035,.01,.018,.068,side)
          for(const x of [.371,.401,.431])block('steel',x,.132-(x-.376)*.36,.037,.012,.026,.077,side)
          pin(.365,.179,.115,.015)
        }
        // Floating front wheel guards tie back to two tensioners. The
        // central gap is deliberately open at steering lock.
        cover([209,67,112,327,29],[256,81,145,368,61],[337,79,157,381,69],[407,54,124,365,56],[496,39,73,286,25])
        cover([-487,66,105,335,33],[-387,83,152,385,62],[-264,98,163,401,52],[-95,93,146,378,57],[21,64,112,343,31])
        conduit(8,[190,89,256],[284,143,287],[376,124,302])
        pin(.295,.151,.397,.018)
        if(!far)for(const z of [.365,.395]){
          block('steel',-.21,.151,z,.173,.01,.016,side,.24)
          for(const x of [-.285,-.132])disc('trim',x,.159,z,.005,.004,6,side)
        }
        break
      case 'warden':
        if(!far){
          // Raised hinge and folded return on each swept skirt.
          for(const [x,z,y] of [[-.298,.49,.182],[-.174,.505,.198],[-.051,.512,.193],[.073,.502,.182],[.19,.48,.148]]){
            block('steel',x+.047,y-.087,z+.009,.067,.023,.031,side,.24)
            disc('trim',x+.014,y-.075,z+.024,.008,.068,10,side,true)
            loft('steel',[[x-.007,y-.162,y-.144,.007,z+.023],[x+.048,y-.094,y-.071,.007,z+.017]],side)
          }
        }
        // Open scallop between a V-shaped spring shield and the glacis.
        cover([119,95,184,389,59],[262,78,184,414,65],[347,30,144,387,43],[414,8,82,339,31],[491,-18,29,288,13])
        loft('steel',[[.214,.008,.103,.078,.328],[.391,-.012,.062,.05,.308],[.493,-.024,.017,.015,.286]],side)
        conduit(11,[190,151,315],[278,142,331],[368,103,312],[436,48,307])
        pin(.246,.182,.403,.032)
        if(!far){
          for(const x of [.265,.31])block('steel',x,.123,.312,.023,.021,.081,side,.13)
          loft('team',[[.373,.113,.123,.026,.368],[.398,.091,.101,.019,.35]],side)
        }
        break
      case 'longarm':
        // Scissor guards turn down over the front sprockets, wrapping
        // each exposed idler journal and diverging at the recovery beam.
        cover([137,57,164,393,49],[276,51,149,422,46],[406,24,127,401,54],[497,6,78,351,43],[547,-21,31,318,23])
        conduit(9,[112,131,389],[232,164,391],[314,137,377],[428,92,354])
        pin(.41,.125,.4,.025)
        if(!far){
          for(let i=0;i<4;i++) block('steel',.251+i*.022,.144-i*.003,.427,.013,.009,.048,side)
          disc('steel',.468,.024,.349,.036,.069,14,side,true)
          disc('trim',.535,.024,.349,.019,.006,8,side,true)
        }
        break
      case 'siegeplat':
        // Twin shock accumulators sit outboard of the open loader bed.
        cover([-392,143,284,443,47],[-294,134,332,479,74],[-161,108,291,489,65],[-69,103,207,457,39])
        cover([82,76,169,449,38],[194,106,255,474,67],[309,81,205,433,63],[475,42,107,382,24])
        for(const z of [474,511]){
          conduit(14,[-231,262,z],[-116,258,z],[-23,243,z],[147,217,z],[243,173,z-23])
          port(-.34,.224,z/1000,.023)
        }
        if(!far){
          grille(-.273,.328,.481,.067,.056,side)
          pin(.231,.24,.459,.026)
          for(const x of [-.08,.044]){
            block('steel',x,.129,.479,.022,.116,.089,side,.21)
            for(const z of [.474,.511])disc('trim',x-.009,.24-x*.21,z,.017,.018,12,side,true)
          }
        }
        break
      case 'bastion':
        // Outboard bolt-on impact rails sweep back into the bogies.
        // The rail swings wide at its pivot and ducks under each toe.
        cover([72,29,106,449,31],[201,56,181,523,48],[321,27,178,541,53],[438,-9,121,522,44],[538,-27,74,478,32],[626,-88,3,412,17])
        if(!far){
          pin(.302,.175,.523,.029)
          conduit(9,[319,113,555],[419,91,569],[528,29,516],[567,-21,453])
          loft('steel',[[.476,-.026,.074,.018,.457],[.543,-.067,.046,.031,.459],[.602,-.122,-.026,.022,.427]],side)
          block('team',.47,.059,.53,.027,.02,.033,side,.18)
        }
        // Cooling air trunks wrap around the outer face of the power drums.
        cover([-574,91,175,443,38],[-471,107,217,489,46],[-365,125,227,509,39],[-224,98,195,492,22])
        port(-.555,.132,.445,.027)
        if(!far){
          // Outer laminated skirts share a trunnion at their step.
          for(const [x,z] of [[-.329,.59],[.251,.546]]){
            loft('steel',[[x-.086,.001,.062,.011,z-.036],[x,.012,.107,.023,z-.01],
              [x+.084,.026,.074,.012,z-.031]],side)
            loft('armor',[[x-.072,.03,.07,.01,z-.021],[x,.049,.112,.015,z+.002],
              [x+.051,.043,.089,.011,z-.009]],side)
            for(const d of [-1,1])block('steel',x+d*.023,.057,z+.009,.016,.026,.014,side,.18)
          }
          conduit(7,[125,81,159],[168,135,156],[219,135,157],[262,74,181])
        }
        break
      case 'colossus':
        if(!far){
          // Command island roof air intakes and panoramic stereo sight.
          grille(.006,.616,.056,.064,.052,side)
          loft('steel',[[.022,.601,.643,.023,.026],[.051,.592,.648,.028,.03],[.092,.566,.611,.021,.042]],side)
          block('glass',.075,.602,.037,.026,.018,.038,side,.16)
          disc('steel',-.062,.642,.031,.011,.049,10,side)
          for(const [x,z] of [[-.357,.519],[-.257,.519],[.244,.528],[.327,.528]]){
            block('steel',x,.077,z+.019,.042,.062,.021,side,.23)
            block('recess',x,.094,z+.03,.026,.024,.005,side)
            disc('trim',x-.026,.138,z+.024,.008,.052,8,side,true)
          }
        }
        // Cut the forward apron into separate idler caps around a
        // recessed viewing bay. Narrow aft cowls over the transmission.
        cover([288,109,214,476,38],[385,77,202,457,74],[464,27,141,392,67],[549,2,91,353,49],[594,2,51,329,17])
        cover([-593,61,108,352,26],[-503,88,215,408,51],[-418,105,244,466,48],[-284,138,233,483,32])
        if(!far){
          for(const z of [348,377]){
            conduit(8,[361,134,z],[421,161,z],[508,105,z],[541,54,z])
            port(-.558,.12,z/1000,.018)
          }
          pin(.395,.196,.464,.026)
          grille(.416,.177,.44,.045,.057,side)
        }
        break
      case 'centipede':
        // The two axles on each module are separated by a broad cooling
        // duct. The end sleeves stop short of the articulation envelope.
        for(const seat of trainSeats){
          const x=seat*1000
          cover([x-72,66,132,403,37],[x-32,88,217,456,59],[x+6,136,246,435,67],[x+44,79,184,436,51],[x+68,55,117,388,21])
          if(far)continue
          block('steel',seat,.119,.501,.045,.049,.031,side,.17)
          grille(seat,.242,.432,.029,.067,side)
          for(const u of [-.022,.021]){
            block('steel',seat+u,.188,.473,.004,.036,.036,side)
            block('trim',seat+u,.217,.473,.006,.006,.021,side)
          }
        }
        // Hooded roof optics over a wraparound forward sight.
        cover([311,323,382,178,55],[339,358,416,204,78],[394,364,429,207,81],[431,313,381,203,69])
        block('glass',.43,.335,.203,.009,.036,.087,side,.17)
        break
      case 'riot':
        // Paired longitudinal coolant lines bridge the pressure vessels
        // under an open guard. A scallop gives access to the regulator.
        cover([-407,114,176,431,33],[-341,152,277,453,51],[-239,211,286,437,47],[-179,209,251,432,31])
        cover([8,148,271,437,43],[87,109,253,426,57],[172,74,183,406,26])
        if(!far){
          for(const z of [410,452]){
            conduit(11,[-312,253,z],[-231,283,z],[-134,276,z],[-4,268,z],[78,227,z])
            disc('steel',-.105,.277,z/1000,.015,.028,10,side,true)
          }
          pin(-.302,.285,.451,.028)
          block('steel',-.132,.249,.427,.021,.035,.093,side,.13)
          port(-.367,.193,.474,.02)
        }
        break
      case 'juggernaut':
        // Forward armored scoops cap the segmented battering plate on
        // each side. Their lower race exposes a pair of shock pistons.
        cover([34,117,208,453,49],[183,91,231,481,57],[287,46,197,481,49],
          [417,-5,109,436,44],[503,-36,43,389,24])
        conduit(13,[161,181,487],[253,204,493],[328,171,479],[448,63,431])
        if(!far){
          for(const z of [.417,.463]){
            disc('steel',.271,.086,z,.022,.091,14,side,true)
            disc('trim',.36,.086,z,.014,.065,12,side,true)
          }
          pin(.224,.217,.485,.024)
          // A perforated heat deflector floats clear of the brass links.
          loft('steel',[[-.214,.332,.367,.021,.239],[-.127,.279,.323,.039,.263],[-.039,.274,.303,.017,.272]],side)
          for(let j=0;j<4;j++)block('recess',-.119+j*.014,.315-j*.003,.264,.008,.008,.048,side)
        }
        break
      case 'goliath':
        // Separate armored covers for the visible lateral drive shafts
        // between the front support horns and the starved waist.
        cover([-216,33,143,474,38],[-145,107,228,486,44],[-69,148,237,481,42],[46,112,213,493,36],[122,47,139,463,21])
        cover([176,33,141,446,31],[244,81,212,466,49],[367,32,154,434,41],[471,-17,69,401,29],[536,-36,14,346,12])
        if(!far){
          conduit(11,[-235,162,463],[-106,224,493],[-21,208,504],[75,179,483])
          for(const x of [-.142,-.036])pin(x,.231,.471,.02)
          grille(.264,.202,.464,.059,.044,side)
          // Matched folding footrests on both sides of the cooling banks.
          for(const x of [-.457,-.396,-.335]){
            block('steel',x,.088,.528,.023,.055,.057,side,.18)
            block('trim',x,.142,.543,.029,.006,.031,side)
          }
        }
        break
      case 'leviathan':
        // The raised engine-room intake sits abaft the main bearing,
        // inside the side gun envelope. Offset radar on the bridge wing.
        cover([-167,213,269,131,61],[-135,218,304,152,83],[-76,224,298,148,76],[-18,213,253,139,54])
        grille(-.111,.302,.152,.061,.106,side)
        if(!far){
          loft('steel',[[-.396,.33,.378,.017,.203],[-.263,.33,.361,.018,.213],[-.175,.231,.298,.016,.197]],side)
          for(const [x,y,z] of [[-.214,.346,.204],[-.236,.454,.151],[-.251,.562,.103]]){
            loft('steel',[[x-.08,y-.011,y+.008,.011,z],[x+.043,y-.01,y+.008,.017,z]],side)
            for(const u of [-.077,-.014,.039])block('trim',x+u,y,z,.004,.037,.004,side)
            disc('steel',x-.08,y+.035,z,.004,.12,8,side,true)
          }
          if(side===1){
            disc('steel',-.362,.423,.13,.021,.182,10,side)
            disc('armor',-.362,.599,.13,.032,.027,14,side)
            disc('trim',-.362,.622,.13,.005,.089,8,side)
          }
          // Dropped service chases carry sensor lines down the bridge.
          for(const [x,y,z] of [[-.167,.289,.11],[-.185,.395,.087],[-.209,.506,.062]]){
            block('steel',x,y,z,.029,.033,.073,side,.23)
            block('glass',x+.015,y+.009,z,.006,.018,.057,side)
            block('light',x+.019,y+.014,z,.004,.005,.027,side)
          }
        }
        // Split breakwater. The snub lower jaws leave the leading edge
        // of the upper bow exposed between two separate impact shoes.
        cover([184,141,223,473,24],[276,88,303,496,49],[388,29,212,478,58],[521,-7,147,436,49],[616,-24,39,401,21])
        cover([-584,41,141,396,24],[-487,54,228,423,57],[-391,78,275,455,66],[-301,123,217,482,39])
        if(!far){
          port(-.582,.089,.396,.031)
          conduit(9,[256,232,503],[303,243,541],[398,172,541],[484,109,469])
          pin(-.397,.272,.448,.028)
          loft('steel',[[.491,.019,.119,.017,.48],[.57,-.009,.083,.023,.45],[.619,-.022,.038,.012,.422]],side)
          disc('steel',.549,.031,.419,.022,.07,16,side,true)
          disc('glass',.616,.031,.419,.016,.006,16,side,true)
        }
        break
      case 'citadel':
        if(!far){
          // Field-replaceable bogie pads, stepped bullnose and hydraulic couplers.
          for(const sign of [-1,1]){
            const x=.338*sign
            for(const u of [-.083,.083]){
              block('steel',x+u,.032,.564,.068,.091,.036,side,.18)
              block('armor',x+u,.049,.582,.054,.065,.027,side,.28)
              disc('steel',x+u-.031,.123,.582,.009,.062,12,side,true)
            }
            const s=.485*sign
            disc('steel',s-.049,.102,.389,.034,.096,14,side,true)
            if(sign>0){
              disc('glass',s+.046,.102,.389,.025,.007,14,side,true)
              disc('light',s+.052,.102,.389,.014,.004,10,side,true)
            }
          }
        }
        // Corner batteries ride over their own armored power units.
        // A narrow neck steps in below each barbette to clear traverse.
        cover([-601,21,108,463,33],[-553,12,184,479,68],[-486,43,226,478,81],[-404,91,216,508,56],[-311,43,157,525,28])
        cover([293,18,149,527,21],[387,38,219,514,51],[468,18,204,482,79],[537,13,148,444,62],[601,15,79,397,24])
        if(!far){
          for(const z of [.443,.481])port(-.604,.068,z,.021)
          grille(-.456,.221,.516,.064,.052,side)
          conduit(8,[-521,149,518],[-484,161,568],[-406,157,574],[-351,117,529])
          for(const x of [.404,.449])pin(x,.215,.515,.018)
          // Short tiedowns over the prow's removable lower hatch.
          for(const z of [405,451])conduit(5,[509,136,z+12],[523,169,z+9],[552,142,z-8],[555,106,z-10])
        }
        break
      case 'lance':
        // Recoil return lines climb from the outer rail at the sight
        // housings and duck into the chilled rear pressure accumulators.
        cover([317,82,125,391,12],[382,77,188,402,36],[459,59,172,389,33],[581,39,113,338,29],[664,26,73,301,14])
        cover([-582,44,128,395,29],[-511,84,258,419,58],[-402,112,288,462,57],[-298,131,195,446,37],[-217,68,136,398,17])
        if(!far){
          for(const z of [0,23])conduit(7,[364,159,374+z],[405,194,376+z],[459,182,359+z],[581,124,313+z],[638,74,290+z])
          port(-.587,.089,.396,.028)
          pin(-.41,.287,.459,.028)
          for(const y of [123,159])conduit(8,[-456,y,486],[-393,y,529],[-335,y,517],[-277,y-31,431])
        }
        break
      case 'monolith':
        if(!far)for(const x of [-196,181]){
          // Condenser draw-off into the hydraulic feed at either end.
          for(const dz of [-17,17]){
            const sign=Math.sign(x)
            const pipe:Point[]=[[x,381,250+dz],[x+sign*44,347,323+dz],
              [x+sign*113,322,358+dz],[x+sign*157,254,336+dz]]
            conduit(11,...(sign<0?pipe.reverse():pipe))
          }
          pin(x/1000,.279,.463,.029)
          block('steel',x/1000,.216,.461,.057,.052,.065,side,.2)
        }
        // Twin hydrostatic drive blisters with an open bridge for the
        // flexible lines feeding both halves of the split track.
        cover([-339,21,92,399,22],[-257,21,181,463,48],[-172,73,256,479,61],[-106,83,246,484,56],[-39,46,129,463,31])
        cover([46,63,122,464,28],[113,88,242,491,48],[196,94,253,477,62],[289,32,193,431,47],[385,15,109,359,21])
        if(!far){
          for(const z of [477,509])conduit(11,[-123,191,z],[-56,195,z+12],[48,195,z+12],[129,191,z])
          grille(-.139,.253,.477,.068,.052,side)
          pin(.177,.251,.474,.031)
          for(const x of [-.179,.169]){
            block('steel',x,.047,.525,.101,.077,.033,side,.25)
            for(const d of [-1,0,1])block('recess',x,.077+d*.016,.541,.068,.008,.005,side)
          }
        }
        break
      case 'broodmother':
        // Detached from the hangar opening, the swept optical booms
        // protect the side of each loading ramp during recovery.
        cover([189,42,135,403,27],[257,39,237,399,52],[343,45,206,396,48],[423,14,118,367,37],[537,-23,61,321,22])
        cover([-531,27,108,333,21],[-441,68,191,367,43],[-362,91,235,402,46],[-285,117,193,411,29])
        if(!far){
          conduit(9,[268,168,423],[339,158,453],[422,94,413],[505,48,339])
          disc('steel',.479,.019,.32,.027,.068,16,side,true)
          disc('glass',.546,.019,.32,.02,.008,16,side,true)
          disc('light',.554,.023,.318,.008,.002,12,side,true)
          pin(.279,.232,.397,.022)
          port(-.539,.072,.335,.024)
          for(const x of [-102,81])conduit(6,[x-66,228,329],[x-37,284,329],[x+37,284,329],[x+66,228,329])
        }
        break
    }
  }
}
