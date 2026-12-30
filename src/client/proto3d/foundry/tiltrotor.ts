import type {AirframeTools,FlightStation} from './aviation.ts'
import type {Frame,Point,Surface} from './hulls.ts'
import {flightHinge} from './aircraftSkin.ts'
import {rotaryTools} from './rotaryTools.ts'

// Heavy assault tiltrotor in hover configuration. A single wide cockpit
// sits over the chin mount, with a cargo ramp at the opposite end. Each
// flight nacelle has its own tail boom: leave clear air behind the ramp.
export function tiltrotor(tools:AirframeTools,far:boolean,racks:readonly FlightStation[]){
  const {pod,jacket,shaft,lens,greenhouse,wheel}=rotaryTools(tools,far)
  const {shell,loft,disc,grille,block}=tools
  const hold:Frame[]=[[-.373,.058,.178,.075],[-.327,.029,.221,.097],
    [-.214,-.002,.254,.119],[-.044,-.017,.273,.133],[.104,-.016,.271,.132],
    [.218,-.008,.223,.116],[.325,.006,.17,.105],[.416,.04,.13,.086],
    [.484,.056,.099,.053]]
  pod('steel',hold,1,.6)
  jacket('armor',hold.slice(1,6),-.671,.671,1,.005,.6)
  const brow:Frame[]=[[.126,.108,.25,.123],[.202,.103,.216,.124],[.269,.086,.182,.119],
    [.373,.073,.153,.102],[.455,.063,.14,.084],[.508,.059,.111,.056]]
  pod('armor',brow,1,.61)
  greenhouse([[.157,.206,.246,.103],[.207,.183,.279,.111],[.283,.156,.287,.116],
    [.332,.146,.274,.112],[.388,.134,.217,.105],[.443,.124,.155,.086]],[1,3,5],true)
  pod('steel',[[.146,.223,.254,.092],[.204,.258,.29,.092],[.283,.268,.298,.09],
    [.32,.261,.292,.088],[.348,.254,.27,.069]],1,.63,far?6:16)
  pod('steel',[[.386,.119,.155,.084],[.448,.107,.149,.087],[.493,.093,.132,.069],
    [.515,.084,.113,.06]],1,.68,far?6:16)
  if(!far){
    // Level windshield header and one protected escape hatch per seat.
    loft('armor',[[.303,.275,.291,.054],[.329,.258,.289,.077],
      [.352,.25,.274,.065]],1,.17)
    loft('armor',[[.409,.132,.149,.052],[.442,.128,.157,.061],[.482,.115,.146,.043]],1,.23)
    block('recess',.483,.121,0,.008,.017,.051,1,.13)
    block('glass',.487,.124,0,.005,.01,.042,1,.1)
    // Central load-bearing sill transfers traverse reactions to the keel.
    if(racks.some(r=>!r.top&&!r.z)){
      disc('recess',.327,-.011,0,.079,.049,26)
      disc('steel',.327,-.022,0,.068,.028,26)
      disc('armor',.327,-.033,0,.057,.015,24)
      disc('recess',.327,-.037,0,.053,.009,24)
    }
    loft('steel',[[-.202,.233,.261,.039],[-.132,.249,.28,.049],[-.052,.261,.285,.05],
      [.04,.26,.28,.042],[.11,.259,.273,.035]])
    if(racks.some(r=>r.top&&!r.z)){
      pod('steel',[[-.202,.245,.292,.032],[-.118,.249,.332,.062],
        [-.064,.256,.347,.057],[.018,.256,.285,.022]],1,.61,16)
      disc('armor',-.093,.31,0,.055,.032,20)
      disc('trim',-.093,.338,0,.05,.007,20)
      disc('steel',-.093,.343,0,.044,.037,20)
    }else grille(-.092,.284,0,.071,.056,1)
  }
  // Flush ramp recessed into the aft pressure frame. The lower hinge line
  // is open to the rear so the crew can unload between the long tail booms.
  pod('armor',[[-.392,.059,.168,.077],[-.372,.042,.192,.088],
    [-.329,.034,.206,.1]],1,.52,far?6:14)
  if(!far){
    pod('recess',[[-.396,.064,.159,.07],[-.38,.05,.176,.075]],1,.43,14)
    pod('steel',[[-.401,.073,.153,.066],[-.384,.062,.161,.068]],1,.38,12)
    block('recess',-.402,.126,0,.004,.013,.094)
    block('steel',-.404,.13,0,.004,.005,.08)
    block('armor',-.402,.088,0,.005,.026,.099,1,.19)
    shaft('steel',[-.394,.06,-.074],[-.394,.06,.074],.009,1,14)
  }

  for(const s of [-1,1]){
    // Side observation pods cover the chin ring and the forward blind
    // arcs beside the central payload. The window is flush into its hood.
    const chine:Frame[]=[[.108,.045,.166,.031,.12],[.188,.028,.156,.039,.127],
      [.297,.041,.147,.027,.12],[.39,.04,.123,.029,.102],
      [.462,.046,.104,.021,.083],[.502,.05,.094,.014,.062]]
    pod('steel',chine,s,.57,far?6:16)
    jacket('armor',chine.slice(1),.18,1.31,s,.006,.57)
    jacket('team',chine.slice(1,5),1.014,1.187,s,.009,.57)
    pod('steel',[[.422,.046,.104,.024,.049],[.479,.018,.097,.032,.038],
      [.512,.031,.087,.028,.035]],s,.73,far?6:14)
    if(s<0){
      lens(.514,.061,.035,.019,s,true)
    }else{
      pod('steel',[[.463,.029,.092,.031,.034],[.511,.037,.089,.034,.034],
        [.523,.044,.083,.028,.034]],s,.42,far?6:14)
      block('glass',.525,.049,.034,.008,.024,.044,s,.19)
      if(!far){
        block('recess',.529,.046,.034,.003,.008,.047,s,.2)
        block('light',.531,.058,.02,.004,.006,.008,s,.18)
        shaft('steel',[.49,.064,.063],[.49,.064,.083],.019,s,16)
        shaft('trim',[.49,.064,.079],[.49,.064,.086],.011,s,12)
      }
    }
    if(!far){
      // Escape panels, bulkhead seams and kick plates under the glazing.
      pod('armor',[[.212,.265,.291,.027,.047],[.235,.282,.299,.041,.048],
        [.284,.276,.304,.04,.047],[.309,.271,.295,.026,.044]],s,.51,12)
      block('steel',.266,.3,.05,.039,.006,.054,s,.24)
      block('glass',.266,.304,.05,.032,.004,.045,s,.23)
      shaft('steel',[.224,.29,.078],[.302,.297,.079],.004,s,10)
      shaft('trim',[.238,.292,.078],[.254,.294,.078],.005,s,10)
      // Folded grabs sit flush below the brow when the roof is closed.
      shaft('steel',[.29,.301,.036],[.29,.301,.064],.0035,s,8)
      shaft('steel',[.376,.212,.082],[.417,.16,.082],.003,s,8)
      shaft('steel',[.411,.179,.029],[.44,.148,.047],.002,s,8)
      shaft('steel',[.197,.187,.109],[.234,.226,.119],.006,s)
      shaft('steel',[.332,.258,.081],[.426,.149,.081],.005,s)
      loft('steel',[[.183,.175,.222,.012,.114],[.274,.145,.192,.012,.12],
        [.348,.137,.165,.012,.115],[.432,.119,.143,.01,.09]],s,.18)
      loft('armor',[[.211,.173,.192,.009,.129],[.281,.143,.167,.009,.132],
        [.362,.134,.152,.007,.12]],s,.19)
      shaft('trim',[.229,.168,.139],[.256,.157,.14],.004,s,8)
      jacket('armor',chine.slice(1,4),1.63,2.098,s,.005,.57)
      jacket('recess',chine.slice(2,4),1.741,1.981,s,.008,.57)
      shaft('steel',[.311,.073,.163],[.368,.071,.142],.004,s)
      for(const [x,y,z] of [[.221,.044,.156],[.315,.053,.147],[.409,.065,.124]]){
        shaft('recess',[x,y,z-.012],[x,y,z+.004],.008,s)
        shaft('trim',[x,y,z+.002],[x,y,z+.007],.004,s,8)
      }
      lens(.454,.073,.09,.01,s)
      // Landing lights are paired but do not obscure the tracker.
      block('recess',.516,.09,.037,.005,.012,.026,s)
      block('light',.519,.092,.037,.004,.006,.016,s)
      // Keel doubler and ramp latches.
      loft('armor',[[-.301,.013,.053,.017,.041],[-.202,-.015,.032,.035,.052],
        [.114,-.027,.022,.038,.053],[.245,-.009,.027,.026,.046]],s,.21)
      shaft('steel',[-.226,-.008,.054],[.146,-.024,.058],.007,s)
      shaft('trim',[-.407,.062,.048],[-.405,.062,.069],.005,s)
      block('recess',-.402,.102,.063,.009,.02,.009,s,.1)
      block('light',-.407,.107,.063,.004,.009,.005,s)
    }
    // Inboard landing sponsons are part of the hold. Their outboard walls
    // line up with the main wing carry-through box, separate from the pods.
    const bay:Frame[]=[[-.312,.058,.15,.019,.095],[-.244,.051,.166,.028,.114],
      [-.128,.032,.152,.035,.129],[.102,.018,.156,.037,.127],
      [.187,.017,.12,.029,.127],[.236,.044,.11,.021,.112]]
    pod('armor',bay,s,.57,far?6:16)
    if(!far){
      jacket('steel',bay.slice(1,4),1.15,1.963,s,.005,.57)
      jacket('armor',bay.slice(1,4),1.283,1.893,s,.009,.57)
      jacket('team',bay.slice(0,3),.67,.88,s,.005,.57)
      for(const x of [-.171,.126]){
        wheel(x,.029,.133,.043,s,1.02)
        shaft('steel',[x,.029,.116],[x+.033,.088,.102],.016,s)
        const well:Frame[]=[[x-.07,.021,.068,.015,.122],[x-.033,-.005,.085,.039,.135],
          [x+.029,-.004,.083,.04,.136],[x+.061,.023,.074,.019,.127]]
        pod('steel',well,s,.66,12)
        jacket('armor',well.slice(1,4),1.452,2.4,s,.005,.66)
        shaft('trim',[x-.026,.028,.173],[x+.02,.028,.178],.003,s)
      }
      shaft('steel',[-.193,.114,.157],[.13,.116,.172],.006,s)
      for(const x of [-.12,.054]){
        block('recess',x,.051,.168,.035,.019,.02,s,.13)
        block('trim',x,.054,.178,.017,.005,.004,s,.11)
      }
      // Top side of the hold, behind the main spar.
      const back:Frame[]=[[-.295,.038,.233,.102],[-.214,-.002,.254,.119],
        [-.089,-.011,.269,.128]]
      jacket('steel',back,.674,1.16,s,.01,.6)
      jacket('armor',back,.719,1.117,s,.014,.6)
      shaft('steel',[-.254,.212,.098],[-.139,.228,.112],.005,s)
      const cassette:Frame[]=[[-.258,.145,.229,.036,.064],[-.202,.161,.259,.038,.072],
        [-.123,.196,.27,.039,.079],[-.077,.205,.262,.033,.087]]
      pod('steel',cassette,s,.63,12)
      jacket('armor',cassette.slice(1),-.71,1.02,s,.005,.63)
      for(const d of [-1,1])shaft('trim',[-.197,.251,.075+d*.024],[-.172,.257,.076+d*.025],.004,s,8)
      block('recess',-.142,.266,.078,.027,.006,.026,s,.12)
      block('steel',-.146,.271,.078,.012,.004,.022,s,.14)
    }

    // A single shaft line passes from the wing carry-through box to the
    // cross-axis pivot on the tilting outboard engine. The outer winglets
    // droop below that pivot and never cross the swept rotor plane.
    const wing=[[.094,-.108,.173,.178,.075],[.19,-.059,.159,.184,.056],
      [.261,-.036,.155,.19,.047],[.326,-.047,.137,.17,.041],
      [.401,-.024,.127,.15,.032],[.476,-.062,.079,.122,.025],
      [.55,-.105,.01,.079,.016],[.584,-.135,-.04,.051,.009]]
    function foil(tag:Surface,rows:number[][],start:number,end:number,lift=0,part=tools){
      part.shell(tag,rows.map(([z,a,b,y,h]):Point[]=>{
        const p=(t:number,f:number):Point=>[a+(b-a)*t,y+h*(.23+Math.sin(t*Math.PI))*f+lift,z]
        const mid=start+(end-start)*.63
        return [p(start,-.66),p(mid,-.61),p(end,-.48),p(end,.54),p(mid,1),p(start,.83)]
      }),s)
    }
    if(far)foil('armor',wing,0,1)
    else{
      // The central panel is fixed to the nacelle. Only the two
      // outboard flaperons move under the rotor's wash.
      foil('steel',wing.slice(0,5),0,.213,-.004)
      flightHinge(tools,'travel','xy',-.034,.122,.32,part=>foil('steel',wing.slice(4,6),0,.213,-.004,part))
      flightHinge(tools,'travel','xy',-.092,.078,.216,part=>foil('steel',wing.slice(5),0,.213,-.004,part))
      foil('armor',wing,.218,.846)
      foil('steel',wing,.846,1)
      foil('team',wing.slice(4,7),.61,.77,.008)
      foil('steel',wing.slice(6),.16,.846,.003)
      shaft('steel',[.073,.159,.411],[.093,.171,.406],.02,s)
      shaft('armor',[.062,.178,.375],[.059,.161,.434],.028,s)
      shaft('steel',[.062,.178,.405],[.059,.161,.444],.024,s)
      shaft('trim',[.063,.172,.431],[.062,.168,.439],.026,s)
      shaft('steel',[-.038,.132,.458],[-.097,.071,.562],.006,s)
      pod('steel',[[-.144,.045,.055,.005,.582],[-.117,.04,.069,.014,.577],
        [-.038,.047,.069,.006,.577]],s,.63,10)
      disc('light',-.039,.059,.577,.004,.005,8,s,true)
    }
    // Outboard turbine, bevel gearbox and drive tower. The shroud has a
    // flared, recessed mouth rather than a flat grille projected in front.
    const engine:Frame[]=[[-.201,.112,.198,.038,.334],[-.146,.083,.23,.059,.334],
      [-.039,.052,.235,.073,.334],[.065,.047,.237,.079,.334],
      [.148,.061,.205,.068,.334],[.177,.077,.181,.055,.334]]
    pod('steel',engine,s,.54,far?8:20)
    jacket('armor',engine.slice(1,5),-1.36,1.34,s,.007,.54)
    jacket('armor',engine.slice(1,6),1.839,2.508,s,.006,.54)
    const lip:Frame[]=[[.14,.066,.204,.069,.334],[.196,.071,.202,.068,.334],
      [.214,.079,.197,.063,.334],[.22,.086,.191,.058,.334],
      [.218,.092,.184,.052,.334],[.19,.091,.185,.054,.334]]
    pod('armor',lip,s,.57,far?8:20)
    pod('recess',[[.186,.092,.185,.054,.334],[.194,.091,.185,.054,.334]],s,.57,far?8:14)
    // The aft core exhaust turns down for supplemental lift. Split the
    // nozzle into an insulated bell, pivot cheeks and a row of hot vanes.
    // Its stream passes outboard of the stores on a forward attack run.
    const bell:Frame[]=[[-.193,.069,.139,.028,.334],[-.161,.039,.161,.052,.334],
      [-.087,.032,.126,.066,.334],[-.035,.056,.113,.051,.334]]
    pod('steel',bell,s,.57,far?6:16)
    jacket('armor',bell.slice(0,3),1.341,2.47,s,.005,.57)
    const vent=(y:number,dx:number,dz:number,x=-.118):Point[]=>{
      const n=far?8:20
      return Array.from({length:n},(_,i)=>{
        const a=-i*Math.PI*2/n
        return [x+dx*Math.sin(a),y,.334+dz*Math.cos(a)]
      })
    }
    shell('steel',[vent(.069,.075,.064),vent(.026,.071,.056,-.121),
      vent(.011,.059,.045,-.127),vent(.012,.05,.039,-.127)],s)
    shell('recess',[vent(.01,.05,.039,-.127),vent(.005,.048,.037,-.127)],s)
    if(!far){
      shaft('steel',[-.114,.07,.385],[-.114,.07,.404],.027,s,16)
      shaft('trim',[-.114,.07,.402],[-.114,.07,.408],.019,s,14)
      shaft('recess',[-.114,.07,.405],[-.114,.07,.41],.012,s,12)
      shaft('steel',[-.112,.07,.406],[-.052,.083,.409],.006,s)
      shaft('trim',[-.053,.084,.409],[.003,.115,.415],.004,s)
      shell('heat',[vent(.006,.039,.027,-.127),vent(.004,.038,.027,-.127)],s)
      for(let i=-2;i<=2;i++){
        const x=-.127+i*.016
        flightHinge(tools,'load','xy',x,.004,-.56,part=>
          part.loft('steel',[[x-.008,.001,.009,.031-Math.abs(i)*.006,.334],
            [x+.003,-.004,.002,.032-Math.abs(i)*.006,.334]],s,0))
      }
    }
    disc('steel',.069,.202,.334,.061,.042,far?10:24,s)
    disc('armor',.069,.237,.334,.047,.019,far?10:22,s)
    if(!racks.some(r=>r.top&&r.z)){
      // With no over-mast cannon fitted, a weather cap locks to the end
      // of the fixed inner tube, clear of the rotating thrust collar.
      disc('steel',.069,.252,.334,.014,.138,far?6:16,s)
      disc('armor',.069,.387,.334,.025,.009,far?8:20,s)
      if(!far){
        disc('steel',.069,.394,.334,.019,.006,16,s)
        disc('trim',.069,.398,.334,.01,.004,8,s)
      }
    }
    if(!far){
      jacket('steel',lip.slice(1,3),-2.763,2.762,s,.003,.57)
      jacket('steel',engine.slice(2,5),1.406,1.812,s,.01,.54)
      // Fixed inlet guide row behind two sacrificial bird-strike bars.
      // The curved blades feed the shaft core inside the turbine casing.
      for(let i=0;i<9;i++){
        const a=i*2*Math.PI/9
        function vane(r:number,angle:number):Point[]{
          const point=(x:number,d:number):Point=>[x,.138+Math.cos(angle+d)*r,.334+Math.sin(angle+d)*r*1.12]
          return [point(.194,.336),point(.199,.451),point(.209,.33),
            point(.213,.21),point(.21,.093),point(.196,0)]
        }
        shell('armor',[vane(.016,a),vane(.031,a+.16),vane(.046,a+.404)],s)
        shaft('trim',vane(.023,a+.081)[1],vane(.045,a+.399)[1],.0019,s,6)
      }
      disc('recess',.195,.138,.334,.022,.016,18,s,true)
      disc('armor',.21,.138,.334,.019,.005,18,s,true)
      disc('steel',.214,.138,.334,.014,.007,18,s,true)
      disc('trim',.22,.138,.334,.007,.004,12,s,true)
      for(const d of [-1,1]){
        shaft('steel',[.207,.091,.334+d*.028],[.218,.124,.334+d*.022],.003,s)
        shaft('steel',[.218,.124,.334+d*.022],[.218,.181,.334+d*.022],.003,s)
      }
      // Flared rib around the forward nacelle and a pin-access panel on
      // the outside face shadow the pivot cylinder under the wing break.
      for(const i of [2,4]){
        const [x,y,t,r,z]=engine[i]
        jacket('steel',[[x-.003,y,t,r,z],[x+.003,y,t,r,z]],-1.22,2.334,s,.01,.54)
      }
      const door:Frame[]=[[-.149,.083,.229,.058,.334],[-.101,.065,.23,.067,.334],
        [-.044,.058,.234,.072,.334]]
      jacket('recess',door,.835,1.848,s,.011,.54)
      jacket('armor',door,.857,1.104,s,.015,.54)
      jacket('armor',door,1.652,1.822,s,.014,.54)
      for(let i=0;i<5;i++){
        const x=-.144+i*.018,z=.405+i*.003
        shell('armor',[[[x,.148,z],[x+.012,.148,z+.01],[x+.014,.148,z+.008],[x+.002,.148,z-.003]],
          [[x+.011,.205,z-.005],[x+.023,.205,z+.006],[x+.025,.205,z+.004],[x+.013,.205,z-.008]]],s)
      }
      shaft('steel',[-.137,.203,.406],[-.046,.202,.42],.005,s)
      shaft('trim',[-.147,.145,.408],[-.053,.145,.421],.003,s)
      jacket('team',engine.slice(2,5),.46,.59,s,.011,.54)
      shaft('steel',[.082,.234,.379],[.133,.207,.391],.005,s,8)
      shaft('trim',[.104,.222,.384],[.132,.209,.391],.006,s,8)
      for(const x of [-.09,.08]){
        shaft('trim',[x,.133,.384],[x,.135,.413],.006,s)
        shaft('steel',[x,.134,.41],[x,.135,.417],.003,s)
      }
      pod('steel',[[-.154,.181,.229,.028,.337],[-.127,.218,.243,.036,.334],
        [-.064,.219,.248,.037,.334],[-.023,.207,.235,.031,.334]],s,.53,14)
      grille(-.094,.245,.334,.055,.052,s)
      disc('recess',.069,.249,.334,.042,.009,20,s)
      disc('trim',.069,.257,.334,.036,.005,20,s)
      // Protected oil feeds follow the two sides of the tower.
      for(const t of [-1,1]){
        const z=.334+t*.042
        shaft('steel',[-.059,.228,z],[.056,.243,z],.006,s)
        shaft('trim',[-.018,.234,z],[.008,.237,z],.007,s)
      }
    }
    // A tapered torque box continues from the nacelle into a split tail.
    // Keep the outboard fins separate so discharge can pass between them.
    const boom:Frame[]=[[-.539,.147,.19,.013,.346],[-.451,.128,.2,.031,.342],
      [-.333,.093,.151,.021,.336],[-.209,.106,.19,.032,.334],
      [-.136,.089,.213,.052,.334],[-.078,.104,.205,.056,.334]]
    pod('steel',boom,s,.63,far?6:14)
    jacket('armor',boom.slice(1,5),-.635,1.37,s,.004,.63)
    const fin=[[.132,-.501,-.414,.352],[.194,-.537,-.459,.365],
      [.226,-.55,-.481,.385],[.26,-.579,-.532,.408]]
    shell('armor',fin.map(([y,a,b,z])=>[[a,y,z+.005],[b-.017,y,z+.012],
      [b,y,z],[b-.026,y,z-.01],[a,y,z-.004]]),s)
    const trim=[[.285,-.538,-.473,.151,.008],[.349,-.543,-.394,.159,.017],
      [.409,-.563,-.455,.13,.011]]
    foil('steel',trim,0,1)
    if(!far){
      jacket('team',boom.slice(0,4),.683,.959,s,.009,.63)
      shaft('steel',[-.469,.178,.375],[-.244,.151,.364],.005,s)
      shaft('trim',[-.448,.175,.377],[-.42,.173,.371],.006,s)
      shaft('steel',[-.504,.177,.368],[-.547,.246,.394],.008,s)
      shaft('trim',[-.513,.193,.377],[-.524,.212,.384],.009,s)
      loft('steel',[[-.57,.246,.261,.006,.403],[-.533,.189,.25,.008,.388],
        [-.472,.142,.179,.012,.359]],s,.28)
      loft('armor',[[-.508,.144,.184,.021,.349],[-.457,.153,.191,.032,.341],
        [-.399,.15,.186,.023,.339]],s,.23)
      shaft('trim',[-.49,.18,.367],[-.462,.189,.364],.004,s)
      pod('steel',[[-.588,.252,.267,.005,.41],[-.562,.245,.272,.012,.405],
        [-.526,.246,.267,.007,.404]],s,.7,10)
      disc('light',-.592,.26,.41,.005,.006,10,s,true)
      loft('steel',[[-.541,.131,.153,.008,.361],[-.482,.11,.17,.018,.35],
        [-.419,.137,.169,.023,.342]],s,.24)
    }
    // Twin carry-through beams on a ventral installation. The weapon
    // saddle is kept inboard of the nacelle to preserve the recoil lane.
    const box:Frame[]=[[-.089,.112,.156,.017,.204],[-.022,.049,.2,.034,.21],
      [.061,.047,.201,.041,.211],[.136,.061,.164,.035,.211],[.172,.089,.135,.019,.206]]
    pod('steel',box,s,.6,far?6:14)
    if(!far){
      jacket('armor',box.slice(1,5),.96,1.984,s,.005,.6)
      block('recess',.05,.092,.255,.061,.032,.009,s,.14)
      block('armor',.048,.097,.258,.049,.02,.007,s,.14)
      shaft('steel',[-.032,.134,.236],[.123,.128,.237],.005,s)
      for(const d of [-1,1])shaft('trim',[.048+d*.018,.11,.256],[.048+d*.018,.11,.264],.003,s,8)
    }
  }
}
