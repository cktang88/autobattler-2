import {peregrineDuct, carrierDeck, carrierDucts} from './impeller.ts'
import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'

// Bow ring relative to hull length and height. The weapon rig shares
// this datum so a nose-down shot clears the forward deck at both LODs.
export const bowRing = [.36,.345] as const
export const monolithRing = [.45,.401] as const
export const lanceRing = [.343,.453] as const

// Flight decks, field carriages and siege machinery. Local +X is the bow.
export function expedition(h:Tooling,id:string,far:boolean,forwardCoil=false) {
  const {loft,disc,grille,block,shell}=h
  const sides=[-1,1], n=far?12:32
  function fan(x:number,z:number,y:number,r:number,s:number) {
    // Compensate for the carrier's long flight decks. Keep the ducts round.
    const rz=id==='carrier'?r*6.55/4.4:r
    function course(tag:Surface,bottom:number,top:number,k:number){
      const section=(dy:number):Point[]=>Array.from({length:n},(_,i)=>{
        const a=i*Math.PI*2/n
        return [x+r*k*Math.sin(a),y+dy,z+rz*k*Math.cos(a)]
      })
      shell(tag,[section(bottom),section(top)],s)
    }
    if(far){
      // The impeller is parked in tactical view. One continuous lip
      // retains the full outer diameter without drawing six cap seams.
      course('armor',-.09,.028,1.085)
      course('recess',.028,.031,.84)
      course('steel',.031,.044,.207)
      return
    }
    course('steel',-.09,-.005,1)
    course('armor',-.048,.006,1.02)
    course('trim',.006,.013,.87)
    course('recess',.013,.017,.83)
    course('steel',.017,.036,.23)
    course('armor',.035,.044,.18)
    // Replace the exposed outer drum with removable arc segments.
    // Leave a gap between neighbours, and keep all returns outside
    // the .805 blade-tip circle even on the stretched carrier decks.
    for(let j=0;j<6;j++){
      const start=j*Math.PI/3
      const guard=(tag:Surface,margin:number,skin:number,low:number,high:number)=>{
        const steps=far?2:6
        shell(tag,Array.from({length:steps+1},(_,i)=>{
          const theta=start+margin+(Math.PI/3-2*margin)*i/steps
          return [[.969,low],[.969,high],[skin-.023,high],[skin,high-.007],[skin,low+.008],[skin-.025,low]]
            .map(([k,h]):Point=>[x+r*k*Math.sin(theta),y+h,z+rz*k*Math.cos(theta)])
        }),s)
      }
      guard('armor',.021,1.085,-.061,.028)
      if(far)continue
      guard('steel',.15,1.104,-.045,-.016)
      for(const a of [start+.103,start+.945]){
        block('trim',x+r*1.023*Math.sin(a),y+.027,z+rz*1.023*Math.cos(a),.006,.004,.006,s)
      }
    }

  }
  function optic(x:number,y:number,z:number,s:number){
    block('steel',x,y,z,.057,.039,.086,s,.28)
    block('glass',x+.029,y+.009,z,.009,.022,.071,s)
    block('light',x+.035,y+.011,z,.005,.009,.038,s)
  }
  function mast(x:number,z:number,y:number,s:number){
    if(far)return
    disc('steel',x,y,z,.014,.036,10,s)
    disc('trim',x,y+.036,z,.005,.036,8,s)
    disc('steel',x,y+.072,z,.0025,.121,6,s)
  }
  function bearing(x=0,r=.16){
    disc('recess',x,.13,0,r,.089,n)
    disc('steel',x,.219,0,r*.94,.022,n)
    disc('armor',x,.241,0,r*.9,.026,n)
  }
  switch(id){
    case 'scout':
      // A narrow crew cell leaves all four rockers exposed. The upper
      // longerons continue into the window pillars and the radiator saddle.
      loft('steel',[[-.461,.012,.109,.09],[-.31,-.022,.157,.137],[.119,-.041,.157,.151],[.461,.001,.083,.061]])
      loft('armor',[[-.42,.084,.135,.084],[-.23,.03,.196,.142],[-.147,.026,.236,.177],[.089,.014,.234,.173],[.261,.034,.153,.112],[.499,.047,.097,.046]])
      loft('glass',[[.057,.158,.235,.142],[.107,.15,.234,.131],[.251,.139,.155,.101]])
      loft('steel',[[.087,.226,.242,.009],[.26,.144,.16,.006]])
      loft('armor',[[-.223,.18,.226,.121],[-.145,.196,.248,.137],[.106,.22,.244,.142]])
      grille(-.334,.158,0,.125,.161,1)
      for(const s of sides){
        loft('armor',[[-.293,.074,.133,.014,.121],[-.117,.017,.176,.041,.167],[.079,.018,.158,.023,.176],[.31,.063,.129,.012,.101]],s)
        loft('glass',[[-.156,.159,.211,.016,.161],[-.066,.17,.227,.018,.164],[.084,.154,.224,.019,.158],[.211,.146,.171,.016,.128]],s)
        loft('armor',[[.077,.147,.236,.014,.152],[.105,.148,.236,.016,.145],[.261,.13,.157,.013,.106]],s)
        loft('team',[[-.166,.099,.111,.008,.201],[.069,.139,.153,.008,.195]],s)
        loft('steel',[[-.444,.058,.092,.017,.086],[-.241,.117,.145,.021,.171],[-.178,.093,.131,.024,.165]],s)
        // Triangular camera shoulders pivot on the upper spring mounts.
        // Each housing sits over its axle with an open steering pocket
        // beneath it. The two return struts land on the crash rails.
        loft('armor',[[.193,.106,.158,.029,.151],[.234,.108,.177,.053,.192],
          [.298,.083,.167,.072,.266],[.344,.075,.146,.068,.263],
          [.395,.063,.133,.038,.243]],s)
        loft('steel',[[.287,.047,.127,.052,.279],[.373,.052,.112,.054,.239],
          [.46,.032,.092,.037,.119]],s)
        // A stepped central skid leads the wheel line. Its two raised
        // shoulders frame a black recessed cooling channel on the bonnet.
        loft('steel',[[.244,.074,.147,.064,.063],[.385,.031,.131,.085,.081],
          [.494,.008,.091,.062,.062],[.559,.021,.071,.035,.034]],s)
        loft('armor',[[.257,.131,.164,.041,.086],[.327,.119,.156,.049,.083],
          [.459,.079,.131,.042,.065],[.556,.057,.091,.029,.039]],s)
        if(!far){
          disc('steel',.228,.147,.17,.029,.036,16,s)
          disc('recess',.228,.181,.17,.021,.005,14,s)
          disc('trim',.228,.185,.17,.011,.006,6,s)
          disc('steel',.355,.097,.261,.04,.046,16,s,true)
          disc('glass',.399,.097,.261,.03,.007,16,s,true)
          disc('trim',.395,.097,.261,.042,.005,16,s,true)
          disc('light',.405,.097,.261,.009,.003,9,s,true)
          for(const x of [.294,.319,.344]){
            block('recess',x,.161-(x-.294)*.42,.274,.011,.008,.063,s,.24)
          }
          disc('steel',.362,.086,.198,.014,.064,10,s,true)
          loft('team',[[.331,.148,.158,.039,.083],[.361,.145,.153,.037,.079]],s)
          for(const x of [.282,.309,.336,.363]){
            block('steel',x,.141-(x-.282)*.13,.015,.012,.009,.029,s,.19)
          }
        }
        // A swept, self-contained battery sill sits between the wishbones.
        // Leave air at each end so wheel lock is visible from above.
        loft('steel',[[-.191,.032,.11,.022,.176],[-.13,.003,.155,.076,.217],
          [.053,.018,.128,.058,.217],[.174,.063,.095,.019,.158]],s)
        loft('armor',[[-.18,.089,.133,.029,.184],[-.123,.11,.178,.056,.243],
          [.037,.059,.144,.052,.228],[.151,.078,.117,.018,.18]],s,.15)
        loft('steel',[[.226,.083,.143,.018,.102],[.334,.044,.137,.059,.117],[.454,.036,.069,.024,.088]],s)
        if(!far){
          for(const x of [-.131,.012])disc('steel',x,.121,.245,.009,.028,8,s)
          for(let j=0;j<4;j++)block('recess',-.103+j*.021,.169-j*.005,.241,.009,.008,.049,s)
          disc('steel',-.443,.137,.091,.025,.127,14,s,true)
          disc('recess',-.449,.137,.091,.018,.007,12,s,true)
        }
        mast(-.22,.112,.188,s)
        if(!far)for(let j=0;j<5;j++)block('recess',-.112+j*.022,.046,.204,.013,.037,.007,s)
      }
      bearing(0,.091)
      break
    case 'carriage':
      // A self-propelled gun buggy. The bearing sits between the axles,
      // ahead of the power pack and behind the sloping sensor glacis.
      loft('steel',[[-.465,.006,.116,.158],[-.326,-.088,.12,.225],[.238,-.079,.111,.226],[.469,.016,.081,.122]])
      loft('armor',[[-.476,.066,.151,.166],[-.377,.07,.205,.218],[-.208,.066,.17,.215],[-.141,.049,.138,.185],[.133,.035,.134,.213],[.311,.044,.154,.203],[.484,.052,.092,.107]])
      grille(-.324,.198,0,.121,.238,1)
      loft('glass',[[.289,.117,.152,.103],[.35,.104,.135,.127],[.373,.091,.131,.091]])
      loft('armor',[[.257,.132,.164,.108],[.31,.152,.17,.142],[.36,.134,.15,.133]])
      disc('recess',0,.121,0,.18,.027,n)
      disc('steel',0,.148,0,.164,.023,n)
      disc('trim',0,.171,0,.146,.007,n)
      for(const s of sides){
        // An uninterrupted sill carries the rear tandem, with a cutout
        // ahead of it to clear the front wheel at full steering lock.
        loft('steel',[[-.459,.021,.101,.065,.217],[-.268,.009,.144,.091,.225],[.025,.001,.125,.092,.222],[.209,.037,.101,.034,.212]],s)
        loft('armor',[[-.471,.046,.094,.045,.333],[-.387,.105,.147,.085,.344],[-.278,.1,.142,.091,.348],[-.132,.089,.126,.074,.335],[-.016,.086,.125,.088,.34],[.062,.029,.084,.051,.302]],s)
        loft('team',[[-.319,.132,.148,.081,.345],[-.275,.126,.144,.086,.346]],s)
        loft('armor',[[.19,.043,.082,.038,.269],[.27,.091,.132,.081,.326],[.364,.087,.126,.091,.347],[.443,.041,.086,.058,.301]],s)
        // Rotary feed magazines sit above the tandem axles. Their
        // forward ends turn inboard under the turret race. A crescent
        // of the drum stays visible above each half-shell.
        const z=.343
        disc('steel',-.506,.137,z,.113,.383,far?10:24,s,true)
        disc('armor',-.479,.137,z,.117,.131,far?10:24,s,true)
        disc('armor',-.18,.137,z,.117,.04,far?10:24,s,true)
        disc('recess',-.51,.137,z,.091,.011,far?8:20,s,true)
        disc('steel',-.517,.137,z,.064,.009,far?8:18,s,true)
        loft('steel',[[-.161,.051,.21,.076,.336],[-.106,.069,.192,.084,.289],
          [-.05,.085,.153,.071,.186]],s)
        loft('armor',[[-.174,.07,.161,.039,.437],[-.117,.089,.193,.062,.388],
          [-.028,.08,.136,.047,.294]],s)
        // A removable feed cover wraps the inside of the drum, with
        // its narrow end tucked under the turret ring.
        loft('steel',[[-.465,.152,.231,.037,.266],[-.397,.172,.265,.076,.283],
          [-.236,.168,.264,.071,.282],[-.074,.147,.211,.044,.209]],s)
        loft('armor',[[-.449,.202,.246,.023,.295],[-.397,.189,.281,.062,.293],
          [-.237,.18,.277,.064,.289],[-.154,.148,.237,.051,.244]],s)
        if(!far){
          grille(-.307,.278,.294,.094,.079,s)
          for(const x of [-.388,-.229]){
            block('steel',x,.265,.281,.013,.021,.089,s,.18)
            disc('trim',x,.285,.261,.005,.003,6,s)
          }
          disc('trim',-.524,.137,z,.031,.012,10,s,true)
          for(let i=0;i<7;i++){
            const q=.17+i*.41
            const y=.137+.105*Math.sin(q),offset=z+.105*Math.cos(q)
            disc('armor',-.344,y,offset,.017,.158,10,s,true)
            disc('steel',-.339,y,offset,.018,.016,8,s,true)
          }
          for(const x of [-.472,-.356,-.202]){
            disc('steel',x,.137,z,.124,.018,20,s,true)
            block('steel',x+.009,.231,z,.021,.033,.056,s,.17)
            disc('trim',x+.009,.263,z,.006,.004,6,s)
          }
        }
        // Rear ammunition drawers run out along their exposed inner rails.
        loft('steel',[[-.555,.079,.144,.051,.214],[-.465,.07,.194,.087,.249],
          [-.327,.045,.178,.057,.263]],s)
        loft('armor',[[-.56,.094,.167,.046,.21],[-.473,.143,.216,.078,.245],[-.389,.126,.209,.064,.242]],s)
        if(!far){
          disc('steel',-.564,.123,.211,.024,.019,10,s,true)
          disc('trim',-.569,.123,.211,.011,.013,6,s,true)
          block('steel',-.474,.211,.241,.072,.009,.059,s,.17)
          block('recess',-.474,.219,.241,.044,.004,.031,s)
          for(const z of [.317,.376])disc('steel',-.217,.129,z,.009,.187,8,s,true)
        }
        optic(.415,.076,.169,s)
        disc('steel',-.461,.118,.164,.032,.09,far?8:16,s,true)
        if(far)continue
        grille(-.367,.147,.34,.082,.083,s)
        for(const x of [-.177,-.078,.021]){
          block('armor',x,.078,.239,.088,.057,.081,s,.22)
          block('trim',x,.135,.239,.036,.007,.012,s)
        }
        for(const x of [-.418,-.247])disc('steel',x,.143,.32,.011,.007,8,s)
      }
      break
    case 'aegis': {
      // Low, rounded armoured bonnet ahead of a separate gun tub and powerpack.
      loft('steel',[[-.497,.002,.168,.335],[-.206,-.044,.196,.38],[.152,-.069,.178,.346],[.431,-.04,.086,.253],[.5,.005,.066,.075]])
      loft('armor',[[-.49,.08,.228,.294],[-.32,.067,.238,.397],[.112,.034,.22,.377],
        [.256,.022,.191,.341],[.369,.015,.162,.282],[.462,.01,.124,.144],[.52,.021,.069,.05]],1,.19)
      // Independent recuperator banks on a common low transaxle. The
      // exposed return pipes run down the open centre of the power pack.
      loft('steel',[[-.496,.124,.269,.256],[-.441,.089,.312,.332],[-.326,.155,.29,.311]])
      for(const s of sides){
        loft('steel',[[-.558,.172,.32,.066,.155],[-.475,.139,.368,.148,.216],[-.331,.196,.346,.118,.198]],s)
        loft('armor',[[-.561,.289,.338,.061,.153],[-.497,.31,.409,.128,.203],
          [-.372,.316,.404,.142,.234],[-.319,.23,.325,.097,.23]],s)
        grille(-.433,.407,.211,.099,.176,s)
        disc('steel',-.578,.245,.149,.051,.101,far?8:16,s,true)
        disc('recess',-.581,.245,.149,.038,.006,far?8:14,s,true)
        disc('steel',-.489,.301,.033,.028,.148,far?6:14,s,true)
        // Match the circular turret race on this long, narrow hull.
        // The paired knuckles must also read round from overhead.
        function knuckle(tag:Surface,x:number,y:number,z:number,r:number,h:number,count=far?9:20){
          const section=(t:number):Point[]=>Array.from({length:count},(_,i)=>{
            const a=i*Math.PI*2/count
            return [x+Math.sin(a)*r*1.48/3,t,z+Math.cos(a)*r]
          })
          shell(tag,[section(y),section(y+h)],s)
        }
        // The repair frame carries a pair of folding recovery booms. A
        // C-shaped jaw at each end leaves a gap in front of the transaxle.
        loft('steel',[[.091,.092,.192,.036,.346],[.219,.064,.207,.098,.388],
          [.367,.027,.161,.069,.404],[.498,.014,.127,.049,.388]],s)
        loft('armor',[[.126,.135,.206,.042,.402],[.202,.118,.244,.079,.439],
          [.282,.087,.214,.078,.452],[.359,.076,.176,.046,.469]],s)
        loft('armor',[[.367,.068,.17,.045,.468],[.446,.046,.165,.046,.437],
          [.507,.029,.139,.039,.385]],s)
        knuckle('steel',.223,.163,.428,.087,.095)
        knuckle('recess',.223,.257,.428,.071,.006)
        knuckle('armor',.223,.262,.428,.058,.014)
        loft('steel',[[.414,.039,.121,.036,.389],[.498,.02,.164,.061,.37],
          [.544,.002,.139,.072,.324],[.591,-.011,.112,.037,.227]],s)
        loft('armor',[[.519,.026,.141,.047,.322],[.567,.015,.13,.068,.287],
          [.614,-.004,.094,.046,.215],[.638,-.008,.051,.022,.152]],s)
        knuckle('steel',.509,.017,.371,.071,.148)
        knuckle('armor',.509,.164,.371,.056,.012)
        // Backing tooth turns toward the inner jaw, never crossing it.
        loft('steel',[[.488,.012,.084,.021,.394],[.554,.008,.079,.039,.416],
          [.619,.011,.074,.027,.356],[.644,.02,.049,.016,.294]],s)
        if(!far){
          for(const [x,y,z] of [[.509,.176,.371],[.223,.276,.428]]){
            knuckle('steel',x,y,z,.027,.005,12)
            knuckle('trim',x,y+.004,z,.017,.007,6)
            for(let j=0;j<5;j++){
              const a=j*Math.PI*.4
              knuckle('steel',x+.021*Math.sin(a),y,z+.042*Math.cos(a),.005,.004,6)
            }
          }
          // Access panels, lifting lugs and seals on the service deck.
          loft('steel',[[-.319,.202,.261,.129,.144],[-.223,.218,.254,.118,.144],
            [-.158,.198,.245,.086,.125]],s)
          loft('armor',[[-.309,.243,.268,.111,.144],[-.221,.221,.262,.108,.144],
            [-.171,.231,.25,.068,.124]],s)
          knuckle('recess',-.261,.258,.138,.063,.009)
          knuckle('steel',-.261,.266,.138,.053,.004)
          block('trim',-.261,.269,.138,.009,.008,.057,s,.2)
          for(const z of [.066,.195]){
            block('steel',-.295,.262,z,.018,.014,.044,s,.2)
            knuckle('trim',-.295,.274,z,.009,.006,6)
          }
          for(const [z,r] of [[.361,.02],[.409,.014]]){
            disc('steel',.243,.171,z,r,.122,12,s,true)
            disc('trim',.36,.171,z,r*.61,.071,10,s,true)
            disc('steel',.415,.171,z,r*.95,.014,12,s,true)
          }
          block('steel',.425,.1,.381,.027,.083,.088,s,.15)
          for(const x of [.59,.61,.63]){
            block('steel',x,.018,.242-(x-.59)*1.28,.012,.042,.076,s,.28)
          }
          for(const x of [-.474,-.4,-.356])disc('trim',x,.301,.033,.031,.009,10,s,true)
        }
      }
      // Turntable machined round after the unequal length and beam scales.
      for(const [tag,r,y,dy] of [['recess',.318,.207,.027],['steel',.293,.234,.019],['trim',.277,.253,.007],['armor',.261,.26,.009]] as const){
        const ring=(t:number):Point[]=>Array.from({length:n},(_,i)=>{
          const a=i*Math.PI*2/n
          return [Math.sin(a)*r*1.48/3,t,Math.cos(a)*r]
        })
        shell(tag,[ring(y),ring(y+dy)])
      }
      loft('steel',[[.243,.188,.205,.187],[.38,.166,.186,.187]])
      loft('armor',[[.25,.201,.212,.17],[.373,.182,.194,.17]])
      for(const s of sides){
        loft('armor',[[.121,.133,.205,.047,.351],[.259,.089,.208,.056,.355],[.418,.048,.155,.038,.28],[.501,.028,.083,.016,.105]],s)
        loft('team',[[-.461,.175,.19,.009,.43],[-.209,.186,.201,.009,.498]],s)
        if(!far)for(const x of [-.472,-.39])block('steel',x,.407,.216,.009,.011,.188,s)
        // Keep the sponson lip below the traversing shields.
        loft('steel',[[-.277,.169,.254,.051,.342],[.105,.193,.237,.065,.343],[.203,.178,.212,.042,.214]],s)
        grille(-.106,.247,.348,.162,.061,s)
        block('armor',-.401,.13,.393,.171,.221,.084,s,.18)
        block('steel',-.191,.108,.425,.232,.118,.168,s,.16)
        optic(.394,.143,.202,s)
        mast(-.31,.328,.229,s)
        if(far)continue
        for(let j=0;j<3;j++){
          const x=-.267+j*.077
          block('armor',x,.136,.481,.072,.098,.063,s,.16)
          block('trim',x,.16,.514,.011,.038,.009,s)
        }
        // Rear radiator louvres, hood latches and wheel arch lips.
        for(let j=0;j<7;j++)block('recess',-.478+j*.021,.188,.435,.013,.13,.007,s)
        for(const x of [.267,.353])block('steel',x,.203-(x-.267)*.15,.17,.021,.011,.049,s,.21)
        loft('armor',[[.163,.082,.113,.079,.409],[.207,.121,.147,.091,.415],[.317,.124,.151,.091,.415],[.368,.074,.104,.081,.409]],s)
      }
      break
    }
    case 'saucer': {
      // The shallow H-frame leaves a through slot in front of the
      // turntable. Both bows are load paths into the lift trunnions.
      loft('steel',[[-.468,.017,.121,.071],[-.317,-.049,.179,.175],[-.136,-.084,.142,.262],[.117,-.061,.147,.245],[.302,.012,.103,.161]])
      loft('armor',[[-.457,.097,.153,.063],[-.311,.129,.214,.148],[-.069,.092,.203,.167],[.083,.093,.166,.124],[.301,.073,.145,.141]],1,.13)
      block('recess',.302,.035,0,.014,.079,.273)
      block('steel',.311,.044,0,.019,.031,.159,1,.14)
      if(forwardCoil){
        // Offset annular observation cell. The rearward traverse cam
        // lifts the gun above this roof before the tube reaches it.
        const center=-.163
        const cell=(tag:Surface,rows:number[][])=>shell(tag,rows.map(([y,r])=>
          Array.from({length:far?14:36},(_,i):Point=>{
            const a=2*Math.PI*i/(far?14:36)
            return [center+.87*r*Math.sin(a),y,r*Math.cos(a)]
          })))
        cell('steel',[[.117,.139],[.153,.178],[.195,.193],[.219,.188]])
        cell('brass',[[.215,.189],[.222,.189]])
        cell('glass',[[.222,.188],[.25,.184],[.279,.172],[.307,.137]])
        cell('armor',[[.302,.146],[.311,.143],[.326,.113],[.339,.069]])
        if(!far){
          for(let i=0;i<15;i++){
            const a=(i+.5)*Math.PI*2/15
            shell('steel',[[.219,.189],[.25,.186],[.28,.173],[.308,.142]].map(([y,r])=>
              [[-.014,0],[.014,0],[.014,-.006],[-.014,-.006]].map(([d,h]):Point=>
                [center+.87*(r+h)*Math.sin(a+d),y,(r+h)*Math.cos(a+d)])))
          }
          // Roof spine joins the upper access hatch to the antenna
          // pedestal aft of the gun's travel. The two returns sit over
          // the side cheeks of the observation cell.
          loft('steel',[[-.442,.118,.217,.031],[-.352,.178,.293,.062],[-.276,.228,.348,.079],[-.107,.299,.366,.057],[-.056,.272,.317,.047]])
          loft('armor',[[-.431,.177,.243,.027],[-.356,.244,.306,.053],[-.271,.311,.359,.067],[-.148,.327,.377,.066],[-.083,.312,.343,.053]],1,.13)
          block('recess',-.186,.353,0,.088,.021,.087,1,.22)
          block('armor',-.186,.374,0,.08,.01,.078,1,.19)
          block('steel',-.165,.384,0,.018,.007,.047,1,.14)
          grille(-.274,.358,0,.052,.072,1)
          for(const sign of sides){
            loft('armor',[[-.341,.239,.301,.027,.044],[-.263,.277,.336,.053,.111],[-.199,.284,.321,.028,.133]],sign,.13)
            loft('steel',[[-.308,.249,.269,.011,.115],[-.238,.233,.264,.038,.174],[-.18,.223,.246,.015,.184]],sign)
            disc('trim',-.235,.337,.121,.007,.008,8,sign)
            disc('steel',-.349,.286,.032,.009,.041,8,sign)
            disc('steel',-.349,.327,.032,.003,sign<0?.052:.109,8,sign)
            block('trim',-.228,.365,.049,.018,.011,.018,sign)
          }
        }
        loft('steel',[[.048,.103,.17,.123],[.138,.098,.202,.165],[.223,.124,.211,.166],[.304,.062,.144,.127]])
        disc('recess',.178,.189,0,.103,.031,n)
        disc('steel',.178,.219,0,.091,.043,n)
        disc('trim',.178,.262,0,.082,.008,n)
      }else bearing(0,.126)
      for(const s of sides){
        // Cranked split bows with a hard inner wall, progressively
        // narrowing nose and a two-stage stepped leading edge.
        loft('steel',[[-.292,.018,.126,.074,.221],[-.117,-.036,.165,.13,.257],[.088,-.057,.17,.134,.249],[.293,-.051,.148,.119,.263],[.406,-.024,.113,.084,.234],[.568,.018,.054,.021,.197]],s,.16)
        loft('armor',[[-.264,.075,.16,.057,.225],[-.167,.082,.202,.093,.279],[-.061,.065,.197,.121,.275],[.072,.094,.193,.093,.262],[.214,.083,.179,.132,.272],[.333,.071,.146,.105,.259],[.453,.052,.109,.062,.218],[.562,.019,.067,.019,.193]],s,.135)
        loft('steel',[[.315,.039,.091,.089,.264],[.461,.026,.097,.058,.219],[.562,.018,.069,.021,.194],[.591,.026,.047,.007,.181]],s)
        loft('armor',[[.098,.038,.106,.017,.365],[.217,.002,.142,.041,.38],[.336,.031,.124,.036,.356],[.476,.025,.079,.012,.272]],s)
        loft('team',[[.218,.056,.071,.004,.421],[.324,.057,.072,.005,.396],[.399,.048,.061,.004,.34]],s)
        // The lift fans supply vertical thrust. Two outboard pump jets
        // vent aft below them. Forward-swept stabilisers off their spines
        // leave the gun slot and the downwash lanes between the bows open.
        loft('steel',[[-.123,.028,.097,.027,.391],[-.047,.004,.145,.046,.374],
          [.103,-.014,.133,.06,.382],[.256,.021,.097,.034,.416]],s)
        loft('armor',[[-.097,.082,.121,.032,.388],[-.038,.057,.16,.057,.383],
          [.09,.034,.151,.049,.403],[.217,.058,.111,.029,.42]],s,.14)
        disc('steel',-.159,.074,.391,.047,.099,far?8:18,s,true)
        disc('recess',-.163,.074,.391,.038,.009,far?8:18,s,true)
        loft('steel',[[.052,.047,.104,.031,.413],[.173,.009,.125,.064,.45],
          [.304,.012,.089,.037,.51],[.449,.049,.064,.008,.541]],s)
        loft('armor',[[.112,.071,.124,.029,.437],[.192,.051,.147,.048,.464],
          [.277,.048,.128,.026,.496],[.303,.054,.112,.023,.508]],s,.18)
        loft('armor',[[.31,.052,.111,.023,.51],[.351,.05,.086,.018,.523],
          [.452,.057,.073,.008,.542]],s,.19)
        if(!far){
          disc('trim',-.138,.074,.391,.048,.009,16,s,true)
          for(let j=-1;j<=1;j++)block('steel',-.164,.072+j*.016,.391,.009,.005,j===0?.071:.064,s)
          disc('steel',.177,.122,.467,.034,.024,18,s)
          disc('recess',.177,.146,.467,.029,.005,16,s)
          disc('armor',.177,.151,.467,.022,.007,16,s)
          loft('team',[[.237,.063,.138,.036,.482],[.253,.06,.135,.033,.487]],s,.18)
          disc('steel',.383,.057,.54,.011,.066,10,s,true)
          disc('glass',.448,.057,.54,.009,.007,10,s,true)
        }
        // Rigid inboard shackle and swept outrigger connect to the
        // underside of each duct. Nothing crosses the blade plane.
        loft('steel',[[-.417,.282,.381,.041,.422],[-.324,.226,.337,.059,.263],[-.258,.104,.209,.081,.149]],s)
        loft('armor',[[-.402,.331,.393,.038,.387],[-.328,.287,.367,.049,.255],[-.274,.161,.258,.063,.138]],s)
        loft('steel',[[-.303,.323,.407,.041,.373],[-.23,.239,.331,.031,.339],[-.121,.132,.21,.039,.312]],s)
        loft('armor',[[-.292,.347,.409,.034,.364],[-.236,.286,.359,.025,.343],[-.139,.18,.251,.033,.314]],s)
        disc('steel',-.143,.132,.31,.048,.109,n,s)
        disc('armor',-.143,.242,.31,.034,.012,n,s)
        const {x,z,y,r}=peregrineDuct
        fan(x,z,y,r,s)
        // Prow lift ducts follow the fall of the deck. The visible
        // throat sits above the armor all the way to the forward lip.
        const intake=(q:number)=>.202-.023*q-.036*q*q
        const throat=(t:number,drop:number,half:number):[number,number,number,number,number]=>{
          const h=intake(t)-drop
          return [.123+.26*t,h-.027,h,half,.211]
        }
        loft('steel',[throat(0,.001,.022),throat(.09,0,.043),throat(.82,0,.043),throat(1,.004,.019)],s,.12)
        loft('recess',[throat(.04,-.005,.022),throat(.095,-.005,.036),throat(.805,-.005,.036),throat(.952,-.005,.018)],s,.06)
        // A deflector below the chine separates the downward exhaust
        // from the outboard skirt. Keep a narrow shadow under its lip.
        loft('steel',[[.118,-.056,.025,.022,.265],[.175,-.074,.004,.069,.281],
          [.299,-.062,.002,.073,.273],[.386,-.034,.019,.032,.246]],s,.17)
        if(far)continue
        for(const d of [-1,1]){
          loft('armor',[.011,.128,.817,.971].map(t=>{
            const h=intake(t)
            return [.123+.26*t,h-.021,h+.016,.007,.211+d*(t<.1||t>.9?.021:.039)]
          }),s,.16)
          loft('trim',[.132,.41,.8].map(t=>{
            const h=intake(t)
            return [.123+.26*t,h+.008,h+.017,.002,.211+d*.036]
          }),s)
        }
        // Staggered vanes and their transverse control linkage stand
        // proud of the inlet floor, exposing the gap under each vane.
        for(let j=0;j<8;j++){
          const t=.125+j*.099,u=.123+.26*t,h=intake(t)
          loft('steel',[[u-.008,h+.001,h+.011,.034,.211],[u+.008,h+.01,h+.023,.035,.211]],s,.09)
          loft('armor',[[u+.003,h+.015,h+.021,.033,.211],[u+.01,h+.017,h+.024,.033,.211]],s,.07)
        }
        loft('steel',[[.165,-.064,.014,.014,.337],[.229,-.063,.009,.018,.353],
          [.312,-.045,.014,.015,.34],[.367,-.026,.022,.012,.289]],s)
        loft('recess',[[.166,-.046,-.016,.007,.351],[.231,-.043,-.015,.007,.37],[.315,-.026,.002,.007,.351]],s,.06)
        for(let j=0;j<5;j++){
          const k=j*.026
          block('steel',.186+k,-.049+.11*k,.375-Math.abs(.045-k)*.25,.008,.037,.01,s,.13)
        }
        // Two-piece cheek rail. The armor wraps over the chine but stops
        // at the prow, exposing a sliver of the steel deflector below it.
        loft('steel',[[.088,.137,.18,.009,.337],[.194,.136,.186,.034,.354],
          [.294,.119,.163,.047,.338],[.377,.078,.143,.039,.303],[.535,.036,.077,.01,.216]],s)
        loft('armor',[[.099,.152,.185,.008,.335],[.204,.132,.193,.032,.355],
          [.281,.12,.171,.037,.341],[.309,.111,.16,.021,.332]],s,.16)
        loft('armor',[[.312,.101,.158,.019,.331],[.359,.092,.153,.037,.313],
          [.429,.057,.124,.028,.27],[.536,.038,.079,.008,.216]],s,.19)
        // Angled inspection hatch and its countersunk catches. Its
        // inboard edge follows the louvres in the cooling channel.
        loft('steel',[[.111,.177,.194,.027,.273],[.195,.171,.187,.041,.284],
          [.257,.15,.174,.029,.278]],s,.06)
        loft('armor',[[.118,.19,.198,.023,.274],[.197,.178,.191,.036,.284],
          [.247,.169,.18,.025,.278]],s,.09)
        for(const [x,y,z] of [[.147,.195,.263],[.222,.184,.297],[.335,.156,.346],[.387,.14,.32]]){
          disc('steel',x,y-.003,z,.006,.005,8,s)
          disc('trim',x,y+.002,z,.003,.002,6,s)
        }
        loft('recess',[[.181,.128,.143,.006,.405],[.239,.105,.123,.005,.419],[.327,.086,.101,.006,.394]],s,.04)
        loft('trim',[[.207,.126,.13,.003,.418],[.245,.113,.117,.003,.424],[.306,.099,.103,.003,.407]],s,.05)
        // Short offset intake feeding the lift gearbox. Splitter sits
        // just behind the forward lip of the armoured casing.
        loft('steel',[[-.227,.143,.175,.025,.232],[-.173,.175,.216,.041,.228],[-.098,.171,.222,.037,.236]],s)
        block('recess',-.096,.198,.237,.007,.018,.061,s,.1)
        block('steel',-.092,.197,.237,.006,.019,.005,s)
        loft('trim',[[-.198,.188,.199,.004,.252],[-.17,.21,.219,.004,.26],[-.105,.214,.224,.004,.26]],s)
        // A trailing torque link keeps the fan saddle from twisting.
        loft('steel',[[-.387,.316,.375,.016,.294],[-.288,.245,.302,.013,.304],[-.167,.156,.21,.016,.299]],s)
        loft('trim',[[-.336,.297,.309,.006,.294],[-.214,.195,.206,.006,.302]],s)
        disc('steel',-.368,.299,.288,.016,.079,10,s)
        // Exterior hoop braces stop short of the inner fan lip.
        for(let j=0;j<6;j++){
          const a=(j+.5)*Math.PI/3
          const band=(d:number):Point[]=>[[.985,.028],[1.063,.03],[1.086,.017],[1.091,-.054],[1.056,-.055],[1.043,.018],[.985,.02]]
            .map(([k,h])=>[x+k*r*Math.sin(a+d),y+h,z+k*r*Math.cos(a+d)])
          shell('steel',[band(-.043),band(.043)],s)
          disc('trim',x+1.024*r*Math.sin(a),y+.029,z+1.024*r*Math.cos(a),.005,.004,6,s)
        }
        disc('trim',-.143,.253,.31,.014,.006,8,s)
        loft('trim',[[-.302,.304,.322,.009,.413],[-.214,.219,.242,.01,.385],[-.129,.145,.163,.012,.338]],s)
        for(const k of [-1,1]){
          disc('steel',-.454,.105,.092+k*.027,.024,.099,14,s,true)
          disc('recess',-.457,.105,.092+k*.027,.017,.005,12,s,true)
        }
        // Inlet lip and armoured service ladder on the outer wall.
        loft('steel',[[-.141,.064,.151,.009,.371],[-.057,.037,.157,.016,.393],[.023,.022,.148,.014,.365],[.106,.043,.136,.011,.361]],s)
        loft('armor',[[-.098,.071,.139,.009,.389],[-.052,.063,.151,.012,.402],[.028,.055,.126,.011,.377]],s)
        for(let i=0;i<4;i++)block('steel',-.071+.019*i,.08,.415-.005*i,.009,.041,.015,s)
        // Access bays aft of the intake and their transverse locks.
        block('recess',.016,.189,.262,.169,.011,.116,s,.12)
        block('armor',.016,.2,.262,.152,.008,.103,s,.16)
        for(const u of [-.038,.068]){
          block('steel',u,.206,.298,.017,.007,.022,s)
          disc('trim',u,.207,.231,.005,.004,6,s)
        }
        loft('steel',[[.326,.139,.152,.042,.275],[.407,.106,.132,.029,.254],[.469,.08,.108,.022,.223]],s)
        loft('armor',[[.329,.15,.159,.033,.276],[.402,.121,.138,.025,.253],[.459,.09,.113,.017,.224]],s)
        block('glass',.551,.034,.213,.019,.019,.01,s)
        block('light',.557,.041,.214,.014,.006,.011,s)
        disc('steel',.292,.073,.116,.021,.034,12,s,true)
        disc('brass',.325,.073,.116,.013,.005,10,s,true)
      }
      break
    }
    case 'scorpion':
      loft('steel',[[-.43,-.047,.148,.172],[-.244,-.093,.207,.314],[.131,-.08,.214,.276],[.448,.014,.129,.092]])
      loft('armor',[[-.453,.089,.204,.158],[-.267,.112,.24,.211],[.196,.095,.239,.158],[.445,.048,.153,.092]])
      grille(-.325,.238,0,.139,.234,1)
      for(const s of sides){
        for(let j=0;j<3;j++){
          const x=-.35+j*.095
          block('armor',x,.076,.259,.089,.167,.134,s,.28)
          block('steel',x,.137,.327,.063,.052,.014,s,.2)
        }
        optic(.351,.159,.095,s)
      }
      bearing()
      break
    default:return capital(h,id,far,fan,optic,mast,bearing)
  }
  return true
}

function capital(h:Tooling,id:string,far:boolean,
  fan:(x:number,z:number,y:number,r:number,s:number)=>void,
  optic:(x:number,y:number,z:number,s:number)=>void,
  mast:(x:number,z:number,y:number,s:number)=>void,
  bearing:(x?:number,r?:number)=>void){
  const {loft,disc,grille,block,shell}=h
  const n=far?12:32
  switch(id){
    case 'carrier':
      loft('steel',[[-.566,.007,.123,.289],[-.473,-.101,.19,.386],[-.216,-.109,.141,.261],[-.051,-.047,.125,.269]])
      loft('armor',[[-.56,.056,.122,.207],[-.448,.087,.231,.264],[-.236,.079,.23,.196],[-.077,.049,.149,.131]])
      // Flush command island. The segmented search array surrounds the
      // AA mounting pad. Keep the hard point planar at .267 hull height.
      disc('recess',-.29,.131,0,.127,.107,n)
      disc('steel',-.29,.234,0,.121,.011,n)
      disc('recess',-.29,.244,0,.111,.006,n)
      disc('armor',-.29,.248,0,.056,.019,n)
      if(!far){
        for(let j=0;j<6;j++){
          const start=j*Math.PI/3
          const sector=(tag:Surface,gap:number,profile:number[][])=>{
            shell(tag,Array.from({length:7},(_,k)=>{
              const a=start+gap+k*(Math.PI/3-2*gap)/6
              return profile.map(([r,y]):Point=>[-.29+r*Math.cos(a),y,r*Math.sin(a)])
            }))
          }
          // Sloping glazed faces return to a raised outer armor lip.
          // Narrow service trenches separate the individual cassettes.
          sector('armor',.021,[[.104,.239],[.123,.239],[.123,.251],[.117,.262],[.104,.262]])
          sector('glass',.042,[[.071,.246],[.105,.246],[.105,.257],[.071,.263]])
          sector('steel',.019,[[.055,.245],[.069,.245],[.069,.263],[.055,.266]])
          sector('trim',.157,[[.107,.259],[.111,.259],[.111,.265],[.107,.265]])
          for(const arc of [.096,.951]){
            const a=start+arc
            disc('steel',-.29+.115*Math.cos(a),.261,.115*Math.sin(a),.0035,.004,6)
          }
        }
      }
      for(const s of [-1,1]){
        // Flared launch lanes. Each fascia and its guide lights follow
        // the same centreline, swept out from the aft command island.
        const deck=carrierDeck
        const stations=[-.499,-.322,-.158,-.042,.123,.24,.406,.493,.56]
        const widths=[.065,.174,.182,.113,.16,.126,.119,.104,.053]
        const strip=(tag:Surface,y:number,t:number,z:number,k:number)=>
          loft(tag,stations.map((x,i)=>[x,y,t,widths[i]*k,deck(x)+z]),s)
        strip('steel',-.055,.093,0,.85)
        strip('armor',.073,.132,0,1)
        strip('recess',.132,.138,0,.69)
        strip('trim',.137,.14,0,.014)
        for(const {x,z,y,r} of carrierDucts)fan(x,z,y,r,s)
        // The cantilever loads of the forward fan pair return through
        // an open diagonal box spar to the centre of the command hull.
        loft('steel',[[-.139,-.092,.034,.061,.059],[-.047,-.089,.057,.069,.103],
          [.063,-.06,.067,.086,.199],[.178,-.04,.084,.037,.287]],s)
        loft('armor',[[-.089,.04,.117,.037,.109],[-.028,.023,.109,.041,.141],
          [.123,.033,.101,.053,.239],[.193,.052,.068,.011,.267]],s)
        if(!far)for(const d of [-1,1]){
          const z=d*.046
          loft('steel',[[-.074,.027,.107,.009,.11+z],[.019,.049,.113,.009,.168+z],
            [.132,.061,.09,.009,.251+z]],s,0)
        }
        // Sloped blast screens enclose the outboard service passage.
        // Follow the actual deck taper, preserving the centre strip.
        if(!far)for(let j=1;j<stations.length;j++){
          const x=stations[j-1],l=stations[j]-x
          const edge=(k:number)=>deck(x+k*l)+.85*(widths[j-1]+k*(widths[j]-widths[j-1]))
          loft('steel',[[x,-.043,.077,.012,edge(0)],[x+l,-.034,.072,.012,edge(1)]],s)
          const count=Math.ceil(l/.17)
          for(let m=0;m<count;m++){
            const panel=(q:number,lo:number,hi:number,w:number):[number,number,number,number,number]=>{
              const k=(m+q)/count
              return [x+k*l,lo,hi,w,edge(k)+.009]
            }
            loft('armor',[panel(.02,.003,.048,.012),panel(.14,-.039,.078,.023),
              panel(.69,-.031,.076,.023),panel(.973,.021,.051,.013)],s,.14)
            // Paired tensioning rails run inside a shadowed recess, with
            // the forward end anchored to the removable thrust shoe.
            loft('recess',[panel(.16,-.008,.052,.024),panel(.63,.002,.051,.024),
              panel(.81,.024,.047,.023)],s,0)
            for(const y of [.014,.032])
              loft('steel',[panel(.18,y,y+.007,.028),panel(.65,y+.004,y+.011,.028)],s,0)
            loft('trim',[panel(.21,.029,.035,.029),panel(.43,.032,.038,.029)],s,0)
            loft('steel',[panel(.65,.009,.068,.026),panel(.73,.016,.067,.028)],s,0)
          }
        }
        loft('steel',[[.425,-.059,.048,.067,deck(.425)],[.528,-.074,.051,.069,deck(.528)],[.567,-.023,.058,.046,deck(.567)]],s,.16)
        if(!far){
          block('recess',.568,.004,deck(.567),.008,.034,.072,s)
          for(const d of [-1,1])block('light',.573,.018,deck(.567)+d*.028,.004,.009,.012,s)
        }
        // Offset catapult rails leave the rotor wells clear. The tow shoe
        // and gas return share an inboard spine, clipped to the deck at
        // each spar. The forward guide tapers to the recessed shuttle.
        loft('steel',[[-.238,.092,.155,.022,.155],[-.048,.087,.161,.028,.212],[.154,.083,.155,.031,.229],[.304,.091,.153,.027,.259],[.481,.049,.136,.017,.327]],s)
        loft('recess',[[.217,.13,.155,.018,.247],[.325,.129,.154,.018,.269],[.478,.097,.14,.012,.329]],s)
        loft('armor',[[.234,.116,.159,.031,.402],[.382,.106,.205,.069,.459],[.468,.084,.182,.071,.47],[.528,.073,.132,.016,.437]],s)
        loft('steel',[[.318,.062,.128,.048,.476],[.419,.032,.129,.043,.511],[.555,.049,.099,.013,.481]],s)
        // Lateral thrust vector nacelle joins both spars midships,
        // with a swept inlet whose roof follows the rotor clearance arc.
        loft('steel',[[-.162,.009,.126,.036,.425],[-.114,-.014,.155,.069,.433],[.011,-.013,.134,.055,.441],[.072,.022,.117,.023,.471]],s)
        loft('armor',[[-.144,.074,.157,.047,.436],[-.072,.109,.191,.056,.427],[.027,.112,.184,.061,.433],[.079,.057,.143,.017,.466]],s)
        // Open the thrust-vector module outboard. The lip projects
        // beyond both fan housings while the vanes sit back in the throat.
        loft('steel',[[-.139,.025,.098,.023,.473],[-.11,-.014,.14,.036,.493],
          [.014,-.014,.122,.031,.491],[.064,.028,.095,.016,.485]],s)
        loft('armor',[[-.144,.089,.121,.014,.477],[-.098,.112,.159,.036,.497],
          [.016,.101,.142,.032,.499],[.066,.076,.106,.016,.481]],s)
        if(!far){
          block('recess',-.049,.013,.522,.134,.096,.018,s)
          for(let i=0;i<7;i++){
            const x=-.106+i*.019
            loft('steel',[[x,.019,.107,.014,.521],[x+.008,.021,.104,.009,.536]],s,0)
          }
          for(const x of [-.117,.02]){
            block('steel',x,.004,.526,.014,.123,.039,s)
            block('armor',x,.031,.546,.01,.065,.008,s)
          }
          block('steel',-.048,.005,.526,.149,.013,.038,s)
          // A swivel boss visibly couples each of the moving vanes.
          disc('steel',-.119,.124,.522,.013,.024,12,s)
          disc('trim',-.119,.147,.522,.007,.004,6,s)
          // Anti-blast shutters on the inboard face below the launch rail.
          for(let j=4;j<=7;j++){
            const a=stations[j-1],b=stations[j]
            const u=deck(a)-widths[j-1]*.85,v=deck(b)-widths[j]*.85
            loft('armor',[[a,-.036,.081,.012,u],[a*.3+b*.7,-.048,.077,.018,u*.3+v*.7],
              [b,-.016,.063,.01,v]],s)
            loft('steel',[[a*.9+b*.1,.001,.024,.006,u*.9+v*.1-.011],
              [a*.3+b*.7,.006,.027,.005,u*.3+v*.7-.016]],s,0)
          }
        }
        block('steel',-.159,.021,.439,.033,.096,.098,s,.19)
        block('recess',-.177,.038,.439,.006,.065,.078,s)
        loft('team',[[.361,.152,.207,.043,.446],[.388,.151,.207,.044,.451]],s)
        if(!far){
          for(const d of [-1,1]){
            loft('trim',[[.216,.152,.159,.003,.247+d*.014],[.324,.152,.158,.003,.269+d*.014],[.469,.139,.146,.003,.326+d*.009]],s,0)
            for(let i=0;i<3;i++)block('steel',-.183,.047+.021*i,.439+d*.018,.011,.006,.034,s)
          }
          for(const [x,z] of [[.241,.251],[.293,.263],[.354,.281],[.407,.301],[.465,.325]]){
            // Guide hardware keys into the tapered inboard rail, including
            // where the shuttle narrows past the last pair of lift fans.
            block('steel',x,.127,z-.019,.023,.017,.017,s)
            block('brass',x,.14,z-.022,.017,.009,.004,s)
            block('light',x,.137,z-.028,.012,.005,.003,s)
          }
          grille(-.026,.187,.432,.078,.057,s)
          grille(.423,.193,.473,.058,.056,s)
          optic(.47,.137,.434,s)
        }
        loft('armor',[[-.49,.111,.229,.037,.154],[-.401,.139,.271,.051,.174],[-.296,.15,.218,.044,.182]],s)
        if(!far){
          // Armored glacis with a recessed two-piece bridge window.
          // Stagger the frames along the slope of the deck.
          loft('steel',[[-.198,.19,.223,.031,.104],[-.157,.177,.204,.042,.081],[-.075,.129,.171,.042,.065]],s)
          loft('glass',[[-.161,.174,.204,.034,.078],[-.105,.149,.192,.044,.067],[-.081,.136,.157,.038,.065]],s)
          loft('armor',[[-.198,.211,.228,.027,.1],[-.146,.2,.219,.047,.08],[-.098,.184,.202,.047,.067]],s)
          block('steel',-.095,.15,.054,.009,.046,.006,s,.15)
          block('light',-.094,.179,.084,.009,.006,.025,s)
          loft('armor',[[-.195,.202,.22,.016,.051],[-.132,.154,.203,.022,.018],[-.07,.13,.16,.011,.008]],s)
          // Aft heat exchangers and two catwalks frame the main race.
          loft('steel',[[-.567,.098,.166,.043,.089],[-.5,.153,.236,.062,.091],[-.442,.216,.242,.033,.108]],s)
          loft('armor',[[-.549,.131,.19,.037,.085],[-.498,.179,.247,.056,.089],[-.455,.21,.25,.04,.097]],s)
          grille(-.486,.248,.094,.058,.084,s)
          loft('steel',[[-.472,.191,.233,.01,.13],[-.365,.218,.246,.014,.124],[-.231,.214,.241,.012,.147],[-.157,.178,.204,.008,.132]],s)
          for(let i=0;i<4;i++)block('steel',-.351+i*.049,.221,.143,.017,.019,.033,s)
        }
        // A pair of blast-deflector fins and an elevated operations
        // gallery run outboard of the gun race, aft of the rotor disks.
        loft('steel',[[-.591,.019,.092,.012,.368],[-.503,-.032,.167,.066,.332],
          [-.422,.021,.18,.071,.303],[-.328,.067,.144,.027,.249]],s)
        loft('armor',[[-.579,.064,.122,.013,.358],[-.49,.099,.204,.051,.334],
          [-.41,.122,.207,.045,.304],[-.334,.098,.148,.014,.26]],s)
        loft('steel',[[-.596,.259,.28,.005,.398],[-.56,.131,.3,.009,.377],
          [-.494,.135,.233,.015,.349],[-.452,.163,.195,.016,.33]],s)
        if(!far){
          loft('armor',[[-.588,.263,.28,.004,.402],[-.555,.172,.295,.008,.383],
            [-.49,.174,.224,.013,.36],[-.47,.174,.198,.013,.345]],s)
          loft('glass',[[-.493,.183,.219,.019,.246],[-.432,.184,.23,.035,.252],
            [-.382,.164,.213,.032,.248],[-.356,.158,.197,.018,.233]],s)
          loft('armor',[[-.502,.213,.231,.013,.245],[-.437,.223,.248,.042,.251],
            [-.38,.21,.228,.037,.248],[-.35,.187,.204,.017,.235]],s)
          for(const [x,y,z] of [[-.456,.205,.28],[-.421,.204,.285],[-.393,.195,.282]]){
            block('steel',x,y,z,.006,.029,.009,s)
            block('light',x+.009,y+.009,z,.009,.005,.007,s)
          }
          // Recessed exhaust throat at the very end of each launch lane.
          block('steel',-.566,.015,.218,.024,.094,.139,s,.14)
          block('recess',-.581,.026,.218,.009,.073,.119,s,.08)
          for(let i=0;i<3;i++)block('trim',-.586,.036+i*.023,.218,.009,.004,.112,s)
          // Twin sheaves guide the return cable beneath the nose fence.
          loft('steel',[[.397,.084,.161,.008,.53],[.46,.074,.172,.018,.528],[.538,.05,.113,.008,.473]],s)
          for(const x of [.407,.444]){
            disc('recess',x,.146,.529,.013,.027,12,s)
            disc('trim',x,.173,.529,.008,.004,10,s)
          }
          loft('trim',[[.307,.147,.152,.003,.404],[.382,.198,.208,.004,.426],[.483,.158,.179,.003,.447]],s)
        }
        block('glass',-.386,.228,.217,.109,.026,.012,s)
        optic(-.083,.106,.077,s)
        mast(-.389,.158,.211,s)
      }
      break
    case 'broodmother':
      // Vault over an open hangar. Two longerons reach the loading lip,
      // leaving a full-depth cavity between the doorposts.
      loft('steel',[[-.462,.017,.185,.153],[-.302,-.116,.277,.211],[.059,-.137,.314,.192],[.139,-.109,.253,.172]])
      loft('armor',[[-.474,.087,.176,.117],[-.239,.089,.328,.162],[.082,.135,.357,.16],[.289,.188,.322,.186],[.444,.162,.241,.161]])
      block('recess',.143,-.101,0,.009,.291,.32)
      for(const x of [.178,.245,.312,.379]){
        block('steel',x,.14,0,.021,.06,.313)
        block('light',x,.137,0,.013,.005,.064)
      }
      block('steel',.289,-.134,0,.32,.047,.294,1,.18)
      block('recess',.405,.153,0,.087,.041,.286)
      block('light',.45,.166,0,.006,.009,.21)
      for(const s of [-1,1]){
        loft('steel',[[-.322,.01,.141,.115,.291],[-.255,-.056,.165,.157,.304],[.222,-.061,.161,.157,.303],[.308,.016,.15,.095,.301]],s)
        for(const x of [-.102,.081]){
          const ring=(z:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
            const a=i*Math.PI*2/n
            return [x+r*Math.cos(a),.197+r*Math.sin(a),z]
          })
          shell('steel',[ring(.163,.02),ring(.186,.061),ring(.216,.079),ring(.366,.079),ring(.399,.068),ring(.417,.037),ring(.421,.012)],s)
          for(const z of [.222,.36])shell('trim',[ring(z,.081),ring(z+.009,.081)],s)
          shell('armor',[ring(.28,.08),ring(.305,.08)],s)
          block('armor',x,.081,.432,.163,.068,.055,s,.22)
          if(!far)block('brass',x,.107,.462,.038,.012,.008,s)
        }
        for(const x of [-.282,-.194,.181,.282]){
          const outer=Math.abs(x)>.2
          loft('armor',[[x-.019,.087,outer?.277:.196,.123,.297],[x+.019,.074,outer?.264:.188,.126,.295]],s)
        }
        loft('armor',[[.182,-.065,.297,.031,.158],[.305,-.104,.248,.049,.16],[.44,-.127,.162,.034,.146],[.47,-.092,.191,.024,.168]],s)
        loft('team',[[.335,.172,.238,.04,.191],[.374,.164,.21,.036,.191]],s)
        // Cantilevered hangar cheeks leave the launch aperture open.
        // Each covers a hoist cylinder whose rod enters the door track.
        loft('steel',[[.217,.089,.244,.031,.28],[.296,.074,.287,.071,.293],[.422,.035,.22,.049,.228],[.521,.019,.106,.027,.193]],s)
        loft('armor',[[.233,.174,.221,.035,.283],[.314,.193,.304,.067,.289],[.42,.125,.241,.058,.239],[.492,.079,.191,.04,.21],[.546,.053,.088,.018,.19]],s)
        loft('team',[[.339,.242,.292,.039,.275],[.367,.215,.275,.039,.26]],s)
        loft('steel',[[-.531,.029,.114,.033,.254],[-.398,-.007,.188,.071,.262],[-.284,.076,.221,.075,.302],[-.231,.081,.212,.031,.343]],s)
        loft('armor',[[-.507,.078,.166,.044,.262],[-.419,.132,.247,.051,.269],[-.285,.151,.279,.053,.306]],s)
        if(!far){
          disc('steel',.286,.107,.272,.026,.136,14,s,true)
          disc('trim',.381,.107,.272,.014,.086,12,s,true)
          disc('steel',.455,.107,.272,.023,.022,12,s,true)
          block('armor',.463,.072,.249,.023,.046,.058,s,.18)
          for(const z of [.235,.286]){
            disc('steel',-.539,.102,z,.022,.065,12,s,true)
            disc('recess',-.544,.102,z,.017,.007,12,s,true)
          }
          // A split roll-up door drum and its two external bearings.
          block('steel',.376,.239,.069,.052,.049,.133,s,.21)
          for(const z of [.024,.114])block('trim',.38,.257,z,.042,.013,.012,s,.17)
          loft('steel',[[.207,.257,.34,.018,.148],[.302,.24,.318,.019,.146],[.413,.182,.267,.017,.137]],s)
          for(const x of [.234,.266,.298])block('armor',x,.296,.133,.015,.041-(x-.234)*.18,.055,s,.16)
        }
        // Stow the ramps across the hangar for travel. The two leaves
        // register against the doorposts above the lower hinge beam.
        block('recess',.421,-.103,.072,.043,.258,.144,s)
        loft('armor',[[.429,-.106,.151,.068,.072],[.466,-.089,.127,.065,.072],[.489,-.036,.056,.058,.072]],s)
        block('steel',.442,-.121,.073,.053,.047,.153,s,.23)
        if(!far){
          block('recess',.49,-.025,.072,.005,.072,.095,s)
          for(let j=0;j<5;j++)block('steel',.493,-.021+j*.014,.072,.011,.006,.089,s)
          for(const z of [.024,.118]){
            block('steel',.46,-.107,z,.035,.064,.028,s,.18)
            block('trim',.467,.083,z,.023,.015,.012,s)
            block('brass',.48,-.09,z,.008,.012,.018,s)
          }
          // Armored access doors shield the lower hydraulic bay.
          for(let j=0;j<4;j++){
            const x=-.176+j*.113
            block('recess',x,-.042,.462,.111,.118,.016,s)
            block('armor',x,-.033,.474,.103,.099,.022,s,.16)
            for(const u of [-.027,.027])block('steel',x+u,.046,.486,.019,.029,.009,s)
            block('trim',x,-.019,.486,.04,.006,.005,s)
          }
          // Protective hoops and a handrail along the exposed cylinders.
          for(const x of [-.102,.081]){
            disc('steel',x,.185,.412,.023,.037,12,s)
            block('steel',x,.217,.414,.015,.044,.018,s)
          }
          disc('trim',-.114,.257,.414,.007,.211,8,s,true)
        }
        loft('armor',[[.221,.079,.254,.064,.176],[.349,.022,.223,.073,.176],[.454,-.071,.202,.028,.182]],s)
        for(const x of [.296,.357,.418]){
          block('steel',x,-.091,.128,.017,.194,.014,s)
          block('light',x,.082,.104,.019,.006,.013,s)
        }
        for(let i=0;i<5;i++)block('brass',.26+i*.036,.062,.119,.013,.009,.019,s)
        mast(-.245,.117,.292,s)
        grille(-.274,.312,.067,.096,.071,s)
      }
      disc('steel',0,.314,0,.143,.039,n)
      disc('armor',0,.353,0,.129,.017,n)
      break
    case 'dreadnought':
      // Boat keel and knuckle line. The narrow foredeck continues the gun
      // race into the ram, with raised sheer plates to either side.
      loft('steel',[[-.519,-.014,.101,.117],[-.36,-.076,.157,.181],[-.17,-.113,.165,.212],[.095,-.139,.168,.218],[.277,-.133,.134,.148],[.463,-.095,.113,.054],[.543,.059,.094,.008]],1,.38)
      loft('armor',[[-.51,.046,.118,.093],[-.31,.078,.195,.154],[-.144,.059,.214,.191],[.117,.052,.214,.193],[.278,.049,.163,.135],[.431,.04,.138,.072],[.568,.079,.099,.006]])
      loft('steel',[[.098,.166,.219,.088],[.284,.128,.175,.068],[.477,.092,.132,.027],[.543,.085,.106,.006]])
      loft('recess',[[.153,.195,.21,.059],[.291,.153,.175,.047],[.479,.118,.133,.015]])
      loft('armor',[[-.466,.115,.201,.068],[-.41,.156,.228,.081],[-.234,.174,.23,.081],[-.183,.178,.202,.066]])
      grille(-.349,.23,0,.143,.104,1)
      for(const s of [-1,1]){
        loft('armor',[[-.329,.015,.135,.026,.148],[-.121,.008,.209,.039,.186],[.104,.022,.213,.039,.181],[.302,.039,.16,.023,.115],[.49,.072,.118,.009,.042],[.564,.08,.099,.003,.006]],s)
        loft('trim',[[.128,.193,.214,.007,.109],[.302,.155,.172,.005,.073],[.51,.106,.122,.003,.021]],s)
        loft('team',[[.215,.054,.187,.033,.145],[.236,.057,.182,.033,.138]],s)
        // Waterline belt and separate angled keel plates taper under
        // the ram. Leave the illuminated bridge recess above the belt.
        loft('steel',[[-.16,-.066,.02,.018,.199],[.084,-.089,.028,.022,.207],
          [.281,-.058,.034,.016,.142],[.448,-.026,.045,.009,.068]],s,.12)
        loft('armor',[[-.148,-.021,.012,.015,.216],[-.105,-.072,.029,.023,.219],
          [.066,-.089,.031,.022,.219],[.097,-.048,.019,.016,.219]],s,.14)
        loft('armor',[[.104,-.068,.025,.023,.216],[.262,-.076,.048,.021,.159],
          [.419,-.012,.066,.011,.084],[.492,.047,.067,.008,.042]],s,.13)
        // Forward trim planes have a cranked leading edge. The
        // exposed spar continues across the root into the belt armor.
        loft('steel',[[.042,.037,.074,.016,.312],[.116,.023,.092,.079,.25],
          [.213,.038,.1,.059,.202],[.352,.063,.085,.016,.113]],s,.14)
        loft('armor',[[.072,.062,.084,.021,.306],[.146,.076,.111,.066,.245],
          [.233,.081,.118,.049,.192],[.346,.076,.098,.012,.114]],s,.18)
        if(!far){
          loft('steel',[[.028,.047,.069,.006,.332],[.085,.052,.091,.014,.317],
            [.184,.083,.112,.007,.269]],s)
          loft('armor',[[.021,.054,.068,.003,.335],[.07,.068,.094,.01,.328],
            [.139,.084,.109,.008,.297],[.212,.092,.108,.004,.256]],s)
          loft('recess',[[.097,.092,.099,.009,.287],[.167,.101,.116,.015,.243],
            [.248,.102,.118,.006,.19]],s)
          loft('trim',[[.122,.099,.106,.002,.275],[.166,.114,.12,.003,.246],
            [.224,.113,.121,.002,.209]],s)
          // Segmented sloping foredeck belt. Each plate locks against
          // the next below the sightline of the central battery.
          for(let i=0;i<3;i++){
            const x=.245+i*.065, z=.139-i*.028, y=.179-i*.014
            loft('steel',[[x,y-.052,y,.02,z],[x+.062,y-.061,y-.013,.017,z-.028]],s)
            loft('armor',[[x+.004,y-.038,y+.005,.018,z+.004],
              [x+.018,y-.046,y+.004,.023,z-.001],[x+.059,y-.047,y-.009,.016,z-.021]],s)
            disc('trim',x+.018,y+.003,z-.002,.004,.004,6,s)
          }
        }
        // The command deck sits below the cannon bearing. A projecting
        // eyebrow shades the glazing and carries an outboard cable chase.
        loft('steel',[[-.164,.054,.176,.021,.211],[-.111,.039,.193,.039,.215],
          [.079,.053,.201,.04,.212],[.168,.085,.172,.018,.18]],s)
        loft('glass',[[-.128,.101,.157,.021,.232],[-.083,.099,.166,.027,.233],
          [.068,.097,.172,.026,.232],[.118,.107,.154,.018,.208]],s)
        loft('armor',[[-.142,.141,.177,.026,.229],[-.071,.156,.202,.031,.235],
          [.069,.162,.207,.033,.235],[.149,.127,.181,.021,.197]],s)
        loft('armor',[[-.142,.067,.104,.019,.231],[-.081,.048,.115,.029,.234],
          [.075,.044,.109,.032,.231],[.151,.081,.135,.016,.194]],s)
        // Ventral chine and spar bend upward to meet the tapered prow.
        // Break the long lower edge into compression and tension members.
        loft('steel',[[.112,-.102,-.028,.014,.197],[.264,-.116,-.017,.024,.155],
          [.414,-.081,.019,.021,.082],[.493,-.034,.052,.012,.041]],s)
        loft('armor',[[.136,-.098,-.052,.015,.202],[.237,-.118,-.041,.021,.175],
          [.328,-.103,-.017,.026,.131],[.428,-.054,.016,.012,.081]],s)
        if(!far){
          // Recess the bridge lights. Stout ribs transfer the outer
          // stringer into the outboard trim-plane hinge below each mullion.
          for(let j=0;j<6;j++){
            const x=-.093+j*.032,z=.259-j*.0003
            block('steel',x,.094,z,.006,.077,.01,s)
            block('light',x+.012,.126,z,.012,.007,.004,s)
          }
          loft('trim',[[-.079,.111,.115,.003,.264],[.069,.108,.112,.003,.263]],s,0)
          for(const x of [-.107,-.04,.027,.094]){
            loft('steel',[[x-.029,.044,.086,.008,.26],[x-.012,.041,.123,.009,.261],
              [x+.01,.083,.107,.008,.259]],s,0)
          }
          // Paired access covers sit on different slopes of the keel.
          for(let j=0;j<3;j++){
            const x=.241+j*.068,z=.182-j*.028
            loft('armor',[[x,-.038,.034,.011,z],[x+.042,-.039,.051,.012,z-.017],
              [x+.064,-.017,.043,.009,z-.028]],s)
            loft('recess',[[x+.009,-.017,.007,.005,z+.005],[x+.046,-.016,.013,.005,z-.009]],s,0)
            loft('steel',[[x+.013,-.009,-.004,.004,z+.008],[x+.041,-.007,0,.004,z-.003]],s,0)
          }
          // Extend the outboard nacelle with an upper bypass channel.
          // Keep the front ring open all the way around its intake.
          loft('steel',[[-.341,.155,.185,.022,.389],[-.274,.168,.203,.041,.39],
            [-.166,.176,.213,.043,.391],[-.082,.132,.18,.032,.39],[-.046,.116,.141,.013,.392]],s)
          loft('armor',[[-.197,.185,.217,.039,.391],[-.137,.18,.221,.043,.392],
            [-.063,.15,.182,.034,.391]],s)
          block('recess',-.114,.197,.39,.052,.014,.046,s)
          for(let j=0;j<4;j++)block('steel',-.137+j*.012,.207-.005*j,.39,.006,.016,.046,s)
          for(const z of [.345,.434]){
            loft('steel',[[-.208,.163,.199,.008,z],[-.128,.159,.21,.009,z],[-.041,.111,.131,.005,z]],s)
            block('trim',-.141,.201,z,.009,.012,.012,s)
          }
        }
        // Swept spars bridge daylight between the outboard fans and fuselage.
        loft('steel',[[-.336,.002,.104,.032,.334],[-.25,-.007,.128,.123,.274],[-.162,.003,.12,.107,.257],[-.106,.027,.118,.035,.195]],s)
        loft('armor',[[-.318,.078,.134,.026,.357],[-.237,.096,.166,.106,.269],[-.186,.103,.17,.106,.249],[-.129,.083,.163,.026,.183]],s)
        // Thin bifurcated stabilizers grow out of each engine keel.
        loft('steel',[[-.672,.087,.106,.009,.257],[-.462,.048,.133,.022,.314],[-.324,.032,.141,.043,.345],[-.122,.081,.138,.021,.35]],s)
        loft('armor',[[-.684,.084,.109,.004,.253],[-.559,.084,.129,.021,.289],[-.392,.087,.145,.029,.331],[-.241,.091,.161,.032,.367]],s)
        loft('armor',[[-.624,.262,.269,.004,.208],[-.59,.201,.272,.011,.223],[-.515,.104,.183,.015,.275],[-.429,.077,.127,.017,.315]],s)
        loft('armor',[[-.641,-.118,-.103,.005,.241],[-.613,-.117,-.052,.009,.252],[-.508,.051,.103,.014,.299],[-.464,.068,.102,.01,.319]],s)
        loft('team',[[-.594,.187,.213,.011,.226],[-.563,.17,.195,.015,.244]],s)
        loft('steel',[[-.497,.125,.142,.006,.293],[-.323,.129,.155,.016,.341]],s)
        loft('armor',[[-.271,.165,.235,.04,.087],[-.191,.154,.278,.038,.072],[-.12,.17,.223,.034,.058]],s)

        const ring=(x:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
          const a=i*Math.PI*2/n
          return [x,.052+r*Math.sin(a)/.82,.389+r*Math.cos(a)]
        })
        // Ring winding faces -X, so the outer cowling runs inlet to exhaust.
        shell('armor',[ring(-.043,.087),ring(-.061,.098),ring(-.103,.109),ring(-.16,.114),ring(-.301,.112),ring(-.347,.098),ring(-.391,.079)],s)
        shell('steel',[ring(-.355,.096),ring(-.386,.094),ring(-.424,.08),ring(-.452,.082)],s)
        shell('team',[ring(-.119,.112),ring(-.142,.114)],s)
        shell('steel',[ring(-.019,.085),ring(-.028,.094),ring(-.056,.098)],s)
        shell('trim',[ring(-.018,.084),ring(-.027,.095)],s)
        disc('recess',-.019,.052,.389,.079,.004,n,s,true)
        disc('steel',-.015,.052,.389,.026,.021,n,s,true)
        disc('light',.006,.052,.389,.012,.002,n,s,true)
        grille(-.297,.191,.107,.13,.054,s)
        mast(-.242,.072,.212,s)
        optic(.174,.169,.133,s)
        if(far)continue
        for(const [x,r] of [[-.314,.111],[-.282,.114],[-.18,.115],[-.083,.106],[-.39,.096]])
          shell('steel',[ring(x,r),ring(x-.007,r)],s)
        // Armored clamshell covering only the outboard compressor
        // quadrant. The inboard spar and exhaust stay exposed.
        for(const [x1,x2] of [[-.304,-.24],[-.235,-.158]]){
          const tile=(x:number,k:number):Point[]=>{
            const point=(a:number,r:number):Point=>[x,.052+r*Math.sin(a)/.82,.389+r*Math.cos(a)]
            return [point(-k,.108),point(-k,.119),point(-k*.45,.126),
              point(k*.49,.126),point(k,.119),point(k,.108),
              point(k*.49,.106),point(-k*.45,.106)]
          }
          shell('armor',[tile(x2,.45),tile(x2-.012,.71),tile(x1+.012,.71),tile(x1,.45)],s)
          block('steel',(x1+x2)*.5,.035,.514,.033,.034,.009,s,.12)
          block('trim',(x1+x2)*.5,.049,.521,.021,.005,.004,s)
        }
        for(let i=0;i<16;i++){
          const vane=(a:number,r:number,x:number):Point=>[x,.052+r*Math.sin(a+i*Math.PI/8)/.82,.389+r*Math.cos(a+i*Math.PI/8)]
          shell('steel',[[vane(0,.024,-.013),vane(.21,.024,-.004),vane(.22,.024,-.002),vane(0,.024,-.009)],
            [vane(.17,.078,-.013),vane(.47,.078,-.006),vane(.49,.078,-.002),vane(.17,.078,-.009)]],s)
        }
        for(let j=0;j<4;j++){
          const x=.184+j*.059
          loft('armor',[[x,.181-j*.013,.205-j*.013,.017-j*.003,.022-j*.003],[x+.054,.168-j*.013,.193-j*.013,.014-j*.003,.019-j*.003]],s)
          block('steel',-.405+j*.038,.185,.103,.034,.018,.041,s,.16)
        }
        // Reinforced pylon spar follows the rake of the inlet.
        loft('steel',[[-.284,.128,.153,.019,.32],[-.226,.138,.175,.041,.269],[-.152,.137,.176,.031,.223]],s)
        loft('armor',[[-.271,.14,.159,.014,.314],[-.216,.152,.18,.032,.262],[-.155,.155,.18,.026,.218]],s)
        loft('trim',[[-.25,.163,.171,.004,.312],[-.196,.171,.18,.004,.269]],s)
        disc('steel',-.191,.172,.246,.012,.011,10,s)
        // Split variable-area exhaust. The actuator saddles land on
        // the aft band, leaving a radial gap between the nozzle petals.
        disc('recess',-.458,.052,.389,.079,.011,n,s,true)
        disc('steel',-.466,.052,.389,.035,.012,16,s,true)
        disc('heat',-.47,.052,.389,.026,.005,16,s,true)
        for(let i=0;i<12;i++){
          const petal=(x:number,r:number,w:number):Point[]=>[[-w,r-.006],[-w,r],[0,r+.004],[w,r],[w,r-.006],[0,r-.002]].map(([d,k])=>{
            const a=i*Math.PI/6+d
            return [x,.052+k*Math.sin(a)/.82,.389+k*Math.cos(a)]
          })
          shell('steel',[petal(-.383,.096,.247),petal(-.424,.085,.245),petal(-.472,.089,.219)],s)
        }
        loft('steel',[[-.411,.142,.161,.011,.431],[-.305,.161,.187,.014,.446],[-.251,.144,.177,.012,.465]],s)
        loft('armor',[[-.396,.149,.166,.007,.431],[-.308,.168,.192,.012,.445],[-.278,.165,.182,.009,.456]],s)
        block('brass',-.327,.18,.444,.012,.014,.024,s)
        block('steel',-.232,.156,.453,.098,.014,.014,s,.2)
        block('steel',-.232,.192,.389,.094,.019,.072,s,.2)
        grille(-.232,.211,.389,.072,.058,s)
      }
      // Carry the gun ahead of the bridge on a tapered deckhouse. A round
      // slewing race seats in the roof, independent of the keel mounts.
      loft('steel',[[-.113,.178,.224,.092],[.096,.144,.248,.148],[.322,.082,.29,.126],[.436,.078,.232,.052],[.483,.094,.132,.029]])
      loft('armor',[[-.096,.203,.234,.079],[.096,.217,.263,.114],[.281,.185,.317,.125],[.366,.171,.305,.096],[.447,.142,.164,.047]])
      const [bx,by]=bowRing
      disc('recess',bx,by-.078,0,.075,.043,n)
      disc('steel',bx,by-.035,0,.068,.019,n)
      disc('trim',bx,by-.016,0,.063,.016,n)
      if(!far)for(const side of [-1,1]){
        grille(.054,.257,.058,.101,.053,side)
        loft('armor',[[.155,.19,.244,.014,.119],[.237,.174,.276,.018,.126],[.334,.14,.252,.011,.114]],side)
        block('steel',.28,.256,.132,.073,.031,.012,side)
        block('light',.283,.257,.139,.052,.007,.003,side)
      }
      break
    case 'lance': {
      // Two box girders carry the gun carriage. The upper corners of the
      // counterweight take the reaction through paired telescopic struts.
      loft('steel',[[-.532,-.019,.153,.452],[-.353,-.021,.142,.474],[-.106,-.039,.117,.285],[.134,.006,.103,.195]])
      block('recess',-.149,.106,0,.552,.036,.342,1,.16)
      block('steel',-.471,.139,0,.127,.189,.603,1,.24)
      grille(-.475,.33,0,.084,.354,1)
      for(const s of [-1,1]){
        // Short armored sponsons end at the slew axis. The outer
        // reaction shoes protect the exposed return lines without
        // entering the cone swept by a depressed accelerator.
        loft('steel',[[-.508,.011,.188,.096,.379],[-.39,.012,.233,.158,.371],[-.15,-.024,.132,.116,.288],[.232,-.031,.12,.094,.27],[.336,.004,.094,.072,.251],[.408,.019,.062,.047,.246]],s)
        loft('armor',[[-.295,.092,.192,.102,.316],[-.094,.081,.187,.102,.278],[.205,.067,.16,.089,.27],[.325,.042,.139,.074,.257],[.416,.024,.083,.042,.246]],s)
        loft('team',[[.086,.137,.196,.08,.273],[.119,.13,.194,.079,.272]],s)
        optic(.388,.059,.25,s)
        grille(.212,.164,.269,.062,.083,s)
        loft('steel',[[-.146,.026,.159,.032,.361],[-.068,.037,.18,.068,.39],[.046,.038,.127,.046,.379],[.155,.043,.107,.026,.343]],s)
        loft('armor',[[-.127,.123,.181,.026,.367],[-.057,.098,.218,.049,.392],[.024,.079,.186,.052,.399],[.103,.055,.119,.013,.383]],s)
        loft('armor',[[.176,.056,.129,.031,.349],[.225,.048,.157,.046,.364],[.282,.041,.145,.029,.341],[.361,.02,.099,.019,.305],[.396,.027,.06,.008,.281]],s)
        loft('steel',[[.15,.037,.098,.015,.352],[.206,.015,.121,.046,.359],[.294,.012,.098,.036,.322]],s)
        for(const y of [.059,.101]){
          disc('steel',.024,y,.379,.019,.079,far?6:12,s,true)
          disc('trim',.093,y,.379,.011,.119,far?6:12,s,true)
          disc('steel',.171,y,.379,.018,.058,far?6:12,s,true)
          if(!far)for(const x of [.094,.176])disc('brass',x,y,.379,.02,.008,10,s,true)
        }
        // The inclined recoil bed is carried on two box beams tied into
        // the existing hydraulic rams. A hollow fore arch leaves room
        // below for the defensive turret to swing past the forward leg.
        loft('steel',[[-.073,.116,.223,.049,.147],[.03,.108,.242,.064,.149],
          [.181,.047,.326,.088,.161],[.274,.084,.401,.099,.103],[.375,.208,.357,.054,.059]],s)
        loft('armor',[[.064,.141,.234,.035,.186],[.167,.103,.302,.067,.192],
          [.266,.149,.388,.068,.153],[.337,.181,.361,.059,.122],[.383,.247,.32,.018,.079]],s)
        loft('steel',[[-.02,.157,.243,.074,.09],[.101,.209,.302,.062,.088],
          [.247,.296,.397,.057,.066],[.35,.312,.409,.069,.069]],s)
        if(!far){
          grille(-.019,.206,.391,.055,.042,s)
          loft('recess',[[.204,.12,.151,.014,.362],[.246,.139,.157,.016,.355],[.308,.11,.142,.009,.332]],s)
          loft('recess',[[.126,.182,.216,.018,.236],[.157,.162,.257,.018,.248],
            [.214,.216,.294,.016,.23],[.263,.264,.29,.015,.208]],s,0)
          for(let i=0;i<6;i++){
            const x=.15+i*.017
            block('steel',x,.174+i*.016,.263-i*.005,.008,.063,.013,s)
          }
          loft('trim',[[.009,.239,.248,.006,.125],[.141,.319,.328,.006,.11],
            [.273,.393,.402,.006,.071]],s)
          for(const x of [.039,.148,.319])
            block('steel',x,.127,.27,.023,x>.25?.019:.064,.126,s,.12)
        }
        // Tall sloping buttress and boxed knee over each aft track.
        loft('armor',[[-.537,.122,.262,.079,.44],[-.484,.146,.399,.106,.39],[-.401,.159,.552,.111,.297],[-.344,.167,.559,.083,.259],[-.271,.164,.293,.039,.243]],s,.14)
        loft('steel',[[-.492,.185,.291,.062,.454],[-.398,.186,.382,.084,.423],[-.277,.143,.232,.096,.36],[-.159,.111,.18,.057,.319]],s)
        loft('armor',[[-.424,.232,.342,.045,.483],[-.375,.189,.366,.068,.445],[-.278,.157,.263,.063,.397],[-.156,.135,.193,.041,.337]],s)
        loft('trim',[[-.48,.391,.402,.084,.388],[-.401,.546,.557,.085,.297],[-.348,.551,.563,.068,.258]],s)
        // Open gantry from the aft track boxes to the hydraulic head.
        loft('steel',[[-.473,.321,.429,.042,.351],[-.389,.659,.771,.053,.114],[-.34,.663,.746,.041,.089]],s)
        loft('armor',[[-.473,.365,.421,.046,.37],[-.396,.673,.785,.049,.129],[-.345,.689,.786,.051,.103]],s)
        loft('trim',[[-.382,.668,.712,.016,.092],[-.15,.327,.365,.015,.109],[-.106,.198,.229,.016,.113]],s)
        loft('steel',[[-.384,.661,.728,.03,.095],[-.241,.456,.498,.027,.099]],s)
        block('steel',-.365,.711,.056,.089,.072,.137,s,.18)
        if(!far)for(let j=0;j<3;j++)block('trim',-.383+j*.017,.783,.091,.006,.007,.04,s)
        // Longitudinal carriage rails and return buffers.
        block('steel',-.139,.126,.146,.513,.068,.075,s,.17)
        block('trim',-.15,.194,.146,.463,.009,.051,s)
        block('armor',-.028,.185,.148,.171,.058,.055,s,.2)
        disc('steel',-.294,.223,.097,.029,.168,n,s,true)
        disc('trim',-.321,.223,.097,.017,.081,n,s,true)
        const ram=(tag:Surface,start:number,end:number,r:number)=>{
          const section=(t:number):Point[]=>Array.from({length:far?8:18},(_,j)=>{
            const a=j*Math.PI*2/(far?8:18)
            return [-.336+t*.305,.454-t*.23+r*Math.cos(a),.258-t*.059+r*Math.sin(a)]
          })
          shell(tag,[section(start),section(end)],s)
        }
        ram('steel',0,.543,.048)
        ram('trim',.527,.978,.024)
        ram('armor',.452,.557,.052)
        ram('steel',.893,1,.039)
        block('steel',-.033,.18,.195,.074,.074,.071,s,.23)
        if(far)continue
        for(const t of [.076,.131,.426,.559,.852])ram(t===.559?'brass':'steel',t,t+.022,t>.8?.031:.051)
        // Outer inspection panels, vented access hatch and hold-down clamps.
        loft('recess',[[-.444,.267,.324,.007,.493],[-.39,.249,.436,.008,.411],[-.336,.234,.416,.009,.347]],s)
        loft('armor',[[-.439,.277,.321,.009,.493],[-.391,.262,.415,.009,.417],[-.344,.246,.4,.01,.36]],s)
        grille(-.123,.19,.293,.093,.09,s)
        for(const x of [.01,.139,.287]){
          const y=x>.25?.149:.18-x*.057
          block('steel',x,y,.271,.077,.009,.103,s,.23)
          block('armor',x,y+.009,.271,.069,.008,.095,s,.21)
          for(const dz of [-.031,.031])disc('trim',x+.02,y+.017,.271+dz,.005,.003,8,s)
        }
        for(let j=0;j<6;j++){
          const x=.049+j*.037
          block('steel',x,.042,.359,.014,.055,.013,s,.17)
          block('trim',x,.084,.366,.011,.009,.006,s)
        }
        for(const x of [-.466,-.407,-.348]){
          block('steel',x,.083,.503,.046,.093,.062,s,.22)
          block('armor',x,.166,.505,.047,.023,.065,s,.16)
        }
      }
      // Keep the race circular in world space on the long 6×10 hull.
      const [x,y]=lanceRing
      function race(tag:Surface,b:number,t:number,r:number){
        shell(tag,[b,t].map(d=>Array.from({length:n},(_,i):Point=>{
          const a=2*Math.PI*i/n
          return [x+.6*r*Math.sin(a),y+d,r*Math.cos(a)]
        })))
      }
      race('steel',-.129,-.051,.097)
      race('armor',-.089,-.032,.104)
      race('recess',-.034,-.009,.092)
      race('steel',-.012,0,.086)
      if(!far)for(let i=0;i<16;i++){
        const a=Math.PI*i/8
        disc('trim',x+.059*Math.sin(a),y-.035,.098*Math.cos(a),.005,.009,6)
      }
      break
    }
    case 'monolith':
      // Hexagonal armored raft over two split track runs. The nose drops
      // below the deck in two stages to protect the forward driving station.
      loft('steel',[[-.547,.003,.129,.127],[-.391,-.011,.142,.246],[-.263,-.038,.168,.433],[-.059,-.036,.168,.472],[.204,-.038,.168,.447],[.315,-.02,.136,.31],[.529,-.009,.088,.15]])
      loft('armor',[[-.498,.072,.198,.125],[-.29,.089,.221,.363],[-.082,.089,.221,.424],[.238,.089,.221,.373],[.492,.036,.164,.148]])
      loft('armor',[[.306,.061,.224,.127],[.441,.03,.216,.133],[.63,-.027,.107,.074],[.72,-.024,.064,.041]])
      loft('steel',[[.371,.188,.227,.103],[.453,.173,.218,.092],[.487,.161,.183,.086]])
      for(const s of [-1,1]){
        // Paired prow vanes deflect debris away from the tower bases.
        // Exhaust trunks flare aft to clear the rear track returns.
        loft('steel',[[.213,.044,.187,.052,.37],[.336,.039,.211,.074,.328],[.515,.014,.141,.072,.214],[.677,-.018,.081,.023,.152]],s)
        loft('armor',[[.262,.127,.244,.05,.388],[.364,.158,.269,.063,.326],[.492,.083,.195,.063,.241],[.583,.038,.162,.037,.189],[.692,.014,.086,.016,.147]],s,.135)
        loft('steel',[[-.624,.047,.162,.043,.209],[-.509,.022,.221,.08,.254],[-.361,.066,.226,.083,.319],[-.258,.094,.19,.048,.382]],s)
        loft('armor',[[-.578,.109,.19,.051,.22],[-.495,.167,.256,.065,.254],[-.392,.157,.27,.061,.328],[-.322,.137,.223,.048,.343]],s)
        block('steel',-.614,.059,.211,.048,.106,.105,s,.21)
        block('recess',-.641,.074,.211,.009,.076,.085,s)
        if(!far){
          for(let i=0;i<4;i++)block('steel',-.648,.077+.019*i,.211,.018,.006,.085,s)
          grille(-.48,.258,.26,.073,.076,s)
          loft('steel',[[.39,.172,.257,.021,.333],[.478,.142,.204,.026,.271],[.591,.053,.151,.014,.208]],s)
          optic(.618,.068,.161,s)
          disc('steel',.635,.057,.145,.028,.056,14,s,true)
          disc('glass',.69,.057,.145,.02,.007,14,s,true)
        }
        // Recess the four towers behind a continuous hexagonal parapet.
        for(const d of [-1,1]){
          const x=d*.348
          loft('steel',[[x-.145,.136,.208,.037,.322+d*.159],[x,.171,.268,.051,.322],[x+.145,.131,.211,.037,.322-d*.159]],s)
          loft('armor',[[x-.142,.162,.235,.034,.322+d*.159],[x,.201,.282,.043,.322],[x+.142,.166,.23,.034,.322-d*.159]],s)
          disc('steel',d<0?-.403:.072,.259,0,.033,.331,n,s,true)
          if(!far)for(const k of [.136,.169,.341])disc('trim',d*k,.259,0,.039,.013,n,s,true)
        }
        loft('armor',[[-.221,.154,.223,.028,.468],[-.159,.192,.273,.035,.477],[.16,.193,.273,.035,.477],[.225,.16,.224,.027,.46]],s)
        loft('team',[[-.155,.213,.225,.007,.508],[.155,.213,.225,.007,.508]],s)
        optic(.65,.052,.032,s)
        optic(.453,.188,.043,s)
        // Air intakes, removable diagonal cheeks and two cross-deck manifolds.
        for(const d of [-1,1]){
          const x=d*.383
          loft('armor',[[x-.117,.07,.16,.061,.318+d*.124],[x-.078,.039,.199,.071,.318+d*.083],[x+.082,.039,.199,.071,.318-d*.087],[x+.114,.068,.154,.061,.318-d*.121]],s)
          block('recess',d*.324,.202,.073,.146,.024,.138,s,.18)
          for(const z of [.04,.106])grille(d*.324,.227,z,.113,.047,s)
          block('steel',d*.19,.21,.028,.102,.037,.036,s,.25)
          if(!far)for(const k of [-1,0,1]){
            block('steel',x+k*.055,.193,.318-d*k*.059,.036,.017,.068,s,.25)
            disc('trim',x+k*.055,.21,.318-d*k*.059,.007,.006,6,s)
          }
        }
        for(const x of [-.196,.181]){
          const z=.195
          const ring=(y:number,r:number):Point[]=>Array.from({length:n},(_,i)=>{
            const a=i*Math.PI*2/n
            return [x+r*Math.sin(a),y,z+r*Math.cos(a)]
          })
          if(far){
            shell('armor',[ring(.208,.139),ring(.267,.11),ring(.393,.073),ring(.477,.082)],s)
            disc('recess',x,.477,z,.072,.006,n,s)
            continue
          }
          disc('steel',x,.205,z,.148,.034,8,s)
          disc('recess',x,.239,z,.128,.013,n,s)
          // Curved condenser wall with a narrow waist and rolled throat.
          shell('armor',[ring(.247,.119),ring(.278,.103),ring(.309,.091),ring(.343,.081),ring(.375,.075),ring(.412,.073),ring(.443,.075),ring(.473,.079)],s)
          shell('team',[ring(.308,.093),ring(.318,.09)],s)
          disc('steel',x,.47,z,.082,.01,n,s)
          disc('recess',x,.48,z,.074,.003,n,s)
          if(!far){
            for(let i=0;i<12;i++){
              const a=i*Math.PI/6
              disc('armor',x+.128*Math.cos(a),.239,z+.128*Math.sin(a),.009,.024,8,s)
            }
            for(const [y,r] of [[.262,.114],[.345,.083],[.438,.077]])disc('steel',x,y,z,r,.003,n,s)
            for(let i=-5;i<=5;i++){
              const d=i*.012
              block('steel',x,.484,z+d,2*Math.sqrt(.07**2-d**2),.002,.002,s)
            }
          }
        }
        loft('armor',[[-.293,.016,.127,.036,.438],[-.208,.003,.207,.049,.463],[.201,.003,.207,.049,.463],[.288,.016,.127,.036,.438]],s)
        grille(-.011,.22,.373,.212,.094,s)
        block('recess',0,.047,.51,.262,.109,.01,s)
        if(!far)for(let k=0;k<8;k++)block('steel',0,.047+k*.014,.518,.255,.005,.015,s)
        for(const x of [-.168,.168]){
          block('steel',x,.035,.497,.059,.129,.037,s,.23)
          block('team',x,.086,.516,.047,.037,.007,s)
          mast(x,.423,.205,s)
        }
      }
      // A forward casemate carries the gun clear of the four cooling
      // stacks. Its side rails land on the prow above the drive housings.
      const [mx,my]=monolithRing
      loft('steel',[[.28,.182,.268,.091],[.349,.188,.351,.118],[.465,.164,.367,.106],[.555,.128,.214,.07],[.62,.102,.131,.039]])
      loft('armor',[[.32,.235,.293,.082],[.391,.249,.365,.116],[.468,.206,.36,.114],[.57,.142,.182,.059]])
      disc('recess',mx,my-.081,0,.107,.045,n)
      disc('steel',mx,my-.036,0,.091,.022,n)
      disc('trim',mx,my-.014,0,.088,.014,n)
      for(const s of [-1,1]){
        loft('steel',[[.251,.21,.261,.016,.085],[.337,.197,.332,.024,.118],[.478,.206,.315,.022,.113],[.57,.126,.182,.013,.068]],s)
        loft('armor',[[.293,.231,.292,.009,.116],[.375,.217,.338,.022,.133],[.488,.176,.287,.017,.119],[.55,.137,.192,.012,.088]],s)
        if(!far){
          block('recess',.402,.271,.154,.059,.033,.007,s)
          block('light',.402,.282,.159,.04,.007,.004,s)
          for(const x of [.365,.451])disc('trim',x,.313,.124,.008,.019,8,s)
        }
      }
      break
    default:return false
  }
  return true
}
