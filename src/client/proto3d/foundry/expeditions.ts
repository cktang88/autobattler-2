import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'

// Flight decks, field carriages and siege machinery. Local +X is the bow.
export function expedition(h:Tooling,id:string,far:boolean) {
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
    course('steel',-.09,-.005,1)
    course('armor',-.048,.006,1.02)
    course('trim',.006,.013,.87)
    course('recess',.013,.017,.83)
    course('steel',.017,.036,.23)
    course('armor',.035,.044,.18)
    if(far)return
    for(let j=0;j<12;j++){
      const ring=(d:number,a:number,t:number):Point=>[x+r*d*Math.cos(a+j*Math.PI/6),y+t,z+rz*d*Math.sin(a+j*Math.PI/6)]
      shell('steel',[[ring(.2,0,.018),ring(.2,.27,.027),ring(.2,.25,.029),ring(.2,-.05,.02)],
        [ring(.81,.09,.018),ring(.81,.33,.027),ring(.81,.32,.03),ring(.81,.08,.021)]],s)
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
      loft('steel',[[-.45,.005,.13,.139],[-.18,-.028,.17,.21],[.11,-.041,.179,.242],[.48,.004,.089,.054]])
      loft('armor',[[-.27,.107,.189,.137],[-.135,.079,.222,.235],[.083,.073,.237,.239],[.29,.056,.183,.155],[.486,.042,.107,.055]])
      loft('team',[[.26,.161,.194,.149],[.312,.14,.178,.13]])
      block('armor',-.344,.085,0,.203,.083,.265,1,.23)
      grille(-.342,.169,0,.142,.18,1)
      for(const s of sides){
        loft('armor',[[-.236,.046,.14,.026,.178],[-.072,.011,.2,.052,.223],[.064,.009,.211,.05,.228],[.195,.052,.132,.027,.186]],s)
        optic(.193,.128,.153,s)
        mast(-.189,.145,.163,s)
        if(!far)for(let j=0;j<5;j++)block('recess',-.065+j*.024,.079,.273,.014,.078,.016,s,.19)
      }
      bearing(0,.091)
      break
    case 'carriage':
      loft('steel',[[-.111,-.02,.089,.132],[.031,-.066,.157,.246],[.32,-.047,.127,.22],[.416,.007,.098,.131]])
      disc('steel',-.489,.002,0,.057,.024,20)
      disc('recess',-.489,.026,0,.031,.003,20)
      for(const s of sides){
        loft('steel',[[-.473,.001,.036,.018,.019],[-.08,-.003,.072,.019,.183],[.136,-.011,.058,.029,.218]],s)
        loft('armor',[[-.013,.031,.097,.068,.394],[.058,.063,.156,.1,.388],[.274,.053,.163,.11,.39],[.393,.013,.074,.092,.397]],s)
        loft('team',[[.239,.148,.165,.092,.39],[.27,.148,.166,.093,.39]],s)
        optic(.355,.062,.382,s)
        block('steel',.142,.021,.293,.175,.073,.173,s,.21)
      }
      grille(.005,.156,0,.065,.165,1)
      disc('steel',.18,.107,0,.15,.041,n)
      for(const s of sides)loft('armor',[[.034,.124,.161,.034,.111],[.115,.128,.264,.027,.106],[.235,.124,.265,.026,.106],[.328,.125,.154,.034,.111]],s)
      disc('steel',.18,.239,0,.124,.027,n)
      break
    case 'aegis': {
      // Low, rounded armoured bonnet ahead of a separate gun tub and powerpack.
      loft('steel',[[-.497,.002,.168,.335],[-.206,-.044,.196,.38],[.152,-.069,.178,.346],[.431,-.04,.086,.253],[.5,.005,.066,.075]])
      loft('armor',[[-.49,.08,.228,.34],[-.32,.067,.238,.397],[.112,.034,.22,.397],[.256,.022,.199,.369],[.369,.015,.182,.344],[.427,.012,.158,.295],[.467,.01,.126,.224],[.495,.014,.093,.139],[.509,.021,.077,.063],[.511,.029,.071,.014]],1,.32)
      block('steel',-.414,.202,0,.17,.185,.708,1,.17)
      block('armor',-.414,.37,0,.173,.029,.732,1,.18)
      grille(-.414,.4,0,.139,.61,1)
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
        // Bent cheek walls, split top rail and a triangulated brace at the heel.
        loft('steel',[[-.199,.199,.276,.069,.342],[.105,.193,.264,.065,.343],[.203,.178,.225,.042,.214]],s)
        loft('armor',[[-.169,.241,.532,.029,.373],[.049,.23,.537,.034,.373],[.13,.219,.438,.028,.278],[.16,.217,.337,.023,.221]],s)
        loft('trim',[[-.167,.52,.536,.033,.373],[.05,.525,.541,.037,.373],[.13,.429,.441,.031,.278]],s)
        loft('team',[[-.118,.258,.34,.005,.403],[-.074,.343,.432,.005,.408]],s,0)
        loft('steel',[[-.266,.221,.258,.016,.379],[-.17,.299,.459,.019,.379],[-.145,.307,.457,.018,.38]],s)
        block('armor',-.401,.13,.393,.171,.221,.084,s,.18)
        block('steel',-.191,.108,.425,.232,.118,.168,s,.16)
        optic(.394,.143,.202,s)
        mast(-.31,.328,.229,s)
        if(far)continue
        block('steel',-.102,.455,.405,.073,.041,.006,s)
        for(let j=0;j<4;j++){
          const x=-.139+j*.052
          block('steel',x,.27,.407,.009,.24,.01,s,.18)
          block('trim',x,.5,.415,.011,.009,.006,s)
        }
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
    case 'saucer':
      loft('armor',[[-.399,.023,.135,.037],[-.217,-.06,.246,.139],[.049,-.089,.249,.156],[.306,-.01,.151,.084]])
      bearing(0,.126)
      for(const s of sides){
        loft('steel',[[-.354,.194,.251,.061,.346],[-.273,.167,.233,.121,.275],[-.166,.109,.214,.098,.188],[-.108,.056,.174,.043,.116]],s)
        fan(-.31,.421,.278,.18,s)
        // Crescent vanes sweep around the open barrel channel.
        loft('armor',[[-.152,.041,.11,.018,.136],[-.059,.008,.175,.128,.222],[.026,-.004,.164,.16,.283],[.141,.002,.111,.101,.382],[.251,.029,.098,.058,.424],[.367,.041,.084,.032,.397],[.481,.048,.063,.004,.33]],s)
        loft('team',[[.14,.077,.113,.091,.382],[.187,.075,.108,.073,.4]],s)
        grille(.007,.165,.284,.082,.101,s)
        optic(.187,.126,.102,s)
      }
      break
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
      loft('steel',[[-.566,.007,.123,.289],[-.473,-.101,.19,.437],[-.216,-.109,.179,.368],[-.051,-.047,.125,.269]])
      loft('armor',[[-.56,.056,.122,.207],[-.448,.087,.231,.264],[-.236,.079,.23,.196],[-.077,.049,.149,.131]])
      bearing(-.29,.127)
      for(const s of [-1,1]){
        loft('steel',[[-.491,-.023,.134,.081,.28],[-.302,-.07,.14,.133,.274],[.447,-.081,.128,.116,.276],[.564,-.01,.104,.076,.259]],s)
        block('trim',.128,.124,.253,.841,.014,.148,s,.29)
        block('recess',.128,.138,.253,.837,.005,.139,s)
        for(const x of [-.393,.396]){
          block('armor',x,-.027,.39,.272,.148,.146,s,.4)
          fan(x,.421,.151,.079,s)
          block('team',x,.031,.469,.145,.035,.013,s)
        }
        for(const x of [-.217,-.069,.079,.227,.375,.513]){
          block('armor',x,.007,.167,.026,.117,.037,s,.23)
          if(far)continue
          block('trim',x,.143,.253,.063,.002,.004,s)
          block('light',x,.078,.144,.022,.007,.011,s)
          for(const z of [.194,.312])block('brass',x,.143,z,.107,.002,.003,s)
        }
        optic(-.083,.106,.077,s)
        mast(-.389,.158,.211,s)
      }
      break
    case 'broodmother':
      // Vault over an open hangar. Two longerons reach the loading lip,
      // leaving a full-depth cavity between the doorposts.
      loft('steel',[[-.462,.017,.185,.153],[-.302,-.116,.277,.211],[.11,-.137,.314,.203],[.245,-.109,.253,.178]])
      loft('armor',[[-.474,.087,.176,.117],[-.239,.089,.328,.162],[.082,.135,.357,.16],[.289,.159,.282,.152],[.444,.108,.179,.134]])
      block('recess',.246,-.101,0,.009,.291,.32)
      block('steel',.332,-.134,0,.234,.047,.294,1,.18)
      block('recess',.405,.091,0,.087,.031,.244)
      block('light',.45,.103,0,.006,.009,.191)
      for(const s of [-1,1]){
        loft('steel',[[-.322,.01,.141,.115,.291],[-.255,-.056,.165,.157,.304],[.222,-.061,.161,.157,.303],[.308,.016,.15,.109,.282]],s)
        for(const x of [-.174,0,.174]){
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
        for(const x of [-.282,-.088,.088,.282]){
          const outer=Math.abs(x)>.2
          loft('armor',[[x-.019,.087,outer?.277:.196,.123,.297],[x+.019,.074,outer?.264:.188,.126,.295]],s)
        }
        loft('armor',[[.182,-.065,.297,.031,.158],[.305,-.104,.248,.049,.16],[.44,-.127,.162,.034,.146],[.47,-.092,.12,.024,.147]],s)
        loft('team',[[.335,.172,.238,.04,.159],[.374,.164,.21,.036,.155]],s)
        for(const z of [.035,.094]){
          loft('steel',[[.309,-.104,-.075,.022,z],[.426,-.106,-.079,.022,z],[.562,-.201,-.185,.018,z]],s)
          if(!far)loft('trim',[[.315,-.075,-.069,.004,z],[.426,-.079,-.072,.004,z],[.56,-.185,-.179,.004,z]],s)
        }
        for(let i=0;i<5;i++)block('brass',.26+i*.036,.062,.119,.013,.009,.019,s)
        mast(-.245,.117,.292,s)
        grille(-.274,.312,.067,.096,.071,s)
      }
      disc('steel',0,.314,0,.143,.039,n)
      disc('armor',0,.353,0,.129,.017,n)
      break
    case 'dreadnought':
      loft('steel',[[-.519,-.014,.101,.142],[-.27,-.081,.197,.259],[.106,-.131,.193,.252],[.468,-.101,.11,.052],[.54,.061,.093,.008]])
      loft('armor',[[-.51,.046,.106,.131],[-.31,.078,.207,.181],[.151,.046,.215,.209],[.431,.04,.138,.072],[.568,.079,.099,.006]])
      for(const s of [-1,1]){
        loft('armor',[[-.404,.041,.148,.089,.22],[-.29,.023,.179,.159,.26],[-.107,.014,.171,.144,.244],[.007,.023,.091,.044,.206]],s)
        loft('armor',[[-.539,.097,.356,.019,.308],[-.481,.129,.359,.019,.309],[-.303,.112,.162,.037,.207]],s)
        for(const [x,r,l,t] of [[-.434,.106,.4,'steel'],[-.37,.124,.288,'armor'],[-.149,.125,.034,'team'],[-.082,.112,.038,'trim'],[-.046,.109,.026,'steel'],[-.019,.09,.007,'recess'],[-.01,.038,.013,'glass']] as const)
          disc(t,x,.045,.38,r,l,n,s,true)
        if(!far)for(let i=0;i<12;i++){
          const a=i*Math.PI/6
          block('steel',-.011,.039+.061*Math.sin(a),.38+.061*Math.cos(a),.012,.015,.014,s)
        }
        grille(-.311,.206,.097,.141,.071,s)
        mast(-.194,.116,.189,s)
        optic(.219,.149,.099,s)
      }
      bearing()
      break
    case 'lance':
      loft('steel',[[-.491,-.019,.129,.37],[-.353,-.021,.178,.42],[-.106,-.039,.173,.285],[.134,.006,.103,.195]])
      for(const s of [-1,1]){
        loft('armor',[[-.497,.023,.186,.096,.379],[-.42,.018,.24,.169,.358],[-.312,.002,.203,.146,.312],[-.164,-.024,.18,.118,.265],[.419,-.031,.16,.089,.264],[.602,.004,.129,.072,.251],[.703,.024,.083,.042,.246]],s)
        loft('team',[[.21,.129,.166,.08,.264],[.246,.122,.165,.078,.264]],s)
        loft('armor',[[-.546,.037,.341,.198,.212],[-.451,.058,.353,.216,.228],[-.327,.079,.221,.087,.19]],s)
        loft('steel',[[-.396,.181,.264,.037,.217],[-.096,.154,.202,.021,.156]],s)
        disc('trim',-.378,.237,.174,.018,.214,n,s,true)
        loft('steel',[[-.49,.219,.447,.044,.258],[-.423,.221,.45,.042,.241],[-.167,.135,.21,.029,.185]],s)
        loft('armor',[[-.531,.202,.366,.051,.349],[-.455,.186,.469,.043,.258],[-.393,.153,.382,.044,.24]],s)
        optic(.671,.06,.252,s)
        grille(.354,.16,.264,.095,.083,s)
        grille(-.187,.183,.301,.112,.063,s)
      }
      grille(-.487,.347,0,.073,.364,1)
      bearing(-.035,.157)
      break
    case 'monolith':
      // Hexagonal armored raft over two split track runs. The nose drops
      // below the deck in two stages to protect the forward driving station.
      loft('steel',[[-.51,.003,.129,.171],[-.276,-.038,.168,.499],[.246,-.038,.168,.499],[.529,-.009,.088,.15]])
      loft('armor',[[-.49,.072,.198,.164],[-.25,.089,.221,.469],[.238,.089,.221,.469],[.492,.036,.164,.148]])
      loft('armor',[[.306,.061,.224,.127],[.441,.03,.216,.133],[.563,-.027,.107,.094],[.579,-.024,.064,.078]])
      loft('steel',[[.371,.188,.227,.103],[.453,.173,.218,.092],[.487,.161,.183,.086]])
      for(const s of [-1,1]){
        optic(.546,.056,.043,s)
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
      bearing()
      break
    default:return false
  }
  return true
}
