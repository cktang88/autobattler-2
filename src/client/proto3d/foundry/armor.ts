import { redoubt, monarchSeats } from './redoubt.ts'
import {train} from './train.ts'
import type { Tooling } from './platforms.ts'
import type { Frame, Point, Surface } from './hulls.ts'

// Centre of the final drive ring in hull space.
export const turretBeds:Record<string,[number,number]>={
  warden:[-.063,.216], longarm:[-.228,.221], bastion:[-.093,.211],
  colossus:[.155,.257], centipede:[-.087,.257], riot:[-.105,.273],
  siegeplat:[-.061,.194], juggernaut:[-.121,.257], goliath:[-.034,.257],
  leviathan:[.155,.273], citadel:[0,.41],
}

// Decks and track fairings use hull coordinates (+x forward). Each design has
// its own section lines. Keep the common slew bearing clear above 0.25.
export function armor(h: Tooling, id: string, far: boolean) {
  const {loft, block, disc, grille, shell} = h
  const sides = [-1,1]
  const n = far ? 10 : 24
  function lamp(x:number,y:number,z:number,s:number) {
    block('steel',x,y-.013,z,.032,.029,.077,s,.28)
    block('glass',x+.016,y-.009,z,.006,.018,.065,s)
    if(!far)for(const d of [-1,1])block('light',x+.019,y-.004,z+d*.014,.005,.009,.022,s)
  }

  // A continuous steel rim behind removable side shields. Hinge pins on the
  // outboard faces follow the panel spacing and disappear at tactical zoom.
  function guards(s:number,a:number,b:number,z:number,y:number,count:number) {
    const depth=id==='colossus'||id==='goliath'?.183:id==='warden'?.153:.116
    block('recess',(a+b)/2,y-depth+.021,z-.011,b-a,depth-.021,.026,s,.19)
    for(let i=0;i<count;i++){
      const u=a+(b-a)*i/count+.003, v=a+(b-a)*(i+1)/count-.003
      const low=y-depth+(i===0||i===count-1?.021:0)
      loft('armor',[[u,low+.022,y-.012,.014,z],[u+.014,low,y,.019,z],[v-.018,low,y,.019,z],[v,low+.012,y-.006,.013,z]],s)
      if(far)continue
      if(depth>.14)loft('steel',[[u+.016,low+.033,low+.051,.004,z+.018],[v-.018,low+.033,low+.051,.004,z+.018]],s,.23)
      for(const x of [u+.026,v-.026]){
        block('steel',x,y-.01,z,.017,.017,.034,s,.3)
        disc('trim',x,y+.006,z,.004,.003,6,s)
      }
      block('steel',(u+v)/2,low+.022,z+.019,(v-u)*.56,.006,.002,s)
    }
  }
  function fan(x:number,y:number,z:number,r:number,s:number) {
    disc('steel',x,y-.012,z,r,.018,n,s)
    disc('recess',x,y+.005,z,r*.89,.004,n,s)
    if(far)return
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const spoke=(f:number,angle:number):Point=>[x+r*f*Math.cos(angle),y+.009,z+r*f*Math.sin(angle)]
      const row=(f:number,d:number):Point[]=>{
        const p=spoke(f,a+d), q=spoke(f,a+d+.22)
        return [p,[p[0],p[1]+.006,p[2]],[q[0],q[1]+.002,q[2]],q]
      }
      shell('steel',[row(.2,0),row(.86,.28)],s)
    }
    disc('armor',x,y+.007,z,r*.274,.012,12,s)
    disc('trim',x,y+.019,z,r*.113,.004,6,s)
  }
  function tube(tag:Surface,x:number,y:number,z:number,r:number,l:number,s:number){
    disc(tag,x,y,z,r,l,n,s,true)
    for(const d of [x+l*.08,x+l*.85])disc('steel',d,y,z,r*1.084,l*.074,n,s,true)
    disc('recess',x+l,y,z,r*.73,.005,n,s,true)
    disc('trim',x+l+.004,y,z,r*.28,.005,n,s,true)
  }
  function insignia(x:number,y:number,z:number,s:number,k=1){
    for(let i=-1;i<=1;i++){
      const a=x+i*.032*k
      loft('team',[[a-.021*k,y-.034*k,y-.033*k,.003,z],[a-.003*k,y-.034*k,y+.034*k,.003,z],
        [a+.001*k,y-.034*k,y+.034*k,.003,z],[a+.019*k,y+.033*k,y+.034*k,.003,z]],s,0)
    }
  }
  function mast(x:number,y:number,z:number,s:number){
    disc('steel',x,y-.011,z,.018,.031,10,s)
    disc('trim',x,y+.017,z,.009,.031,8,s)
    disc('steel',x,y+.046,z,.003,.092,6,s)
  }
  function glacis(frames:Frame[]){
    loft('armor',frames,1,.31)
    for(const s of sides){
      const line=frames.map(([x,b,t,r]):Frame=>[x,t-.009,t+.003,r*.05,r*.65])
      loft('steel',line,s,0)
      if(!far) loft('trim',line.map(([x,b,t,r,z]):Frame=>[x,b,t+.001,r*.15,z]),s,0)
    }
  }
  // Stepped control station with continuous smoked observation band below
  // the eave. The bridge gets narrower at every deck.
  function bridge(x:number,y:number,l:number,r:number,tiers:number,step:number) {
    for(let i=0;i<tiers;i++){
      const b=y+i*step, t=b+step
      const roof=l-i*.026,w=r-i*.055
      loft('armor',[[x-roof,b,t-.025,w*.82],[x-roof*.71,b,t-.012,w],[x+roof*.65,b,t-.012,w],[x+roof,b,b+.017,w*.87]],1,.36)
      block('glass',x,b+step-.018,0,1.59*roof,.018,w*1.89)
      block('armor',x,t-.004,0,1.72*roof,.011,w*1.94,1,.27)
      if(!far)for(const s of sides){
        for(let j=1;j<6;j++)block('steel',x+.797*roof,t-.017,j*w*.152,.013,.017,.006,s)
        for(let j=-2;j<=2;j++)block('steel',x+j*roof*.269,t-.017,w*.942,.008,.017,.012,s)
      }
    }
    const deck=y+tiers*step
    const cab=l-(tiers-1)*.026
    {
      block('steel',x,deck,0,cab,.027,.172,1,.25)
      block('glass',x,deck+.024,0,cab*.9,.024,.14)
      block('armor',x,deck+.048,0,cab*1.17,.012,.184,1,.29)
    }
    for(const s of sides){
      mast(x-cab*.32,deck+.058,.057,s)
      if(!far)for(let i=0;i<tiers;i++){
        const edge=r-i*.055
        for(const m of [-1,1])block('light',x+cab*.37*m,y+step*(i+1)-.014,edge*.947,.023,.008,.004,s)
      }
    }
  }
  if(id==='warden'){
    // Three planes meet at the toe. The dark centre insert continues up
    // between the split shoulders, just underneath the breech.
    glacis([[-.46,.024,.146,.237],[-.31,.01,.192,.326],[.068,.01,.205,.396],[.32,.024,.123,.299],[.589,-.032,-.017,.012]])
    loft('steel',[[.074,.154,.21,.106],[.32,.089,.129,.071],[.58,-.037,-.013,.005]])
    block('glass',.263,.143,0,.032,.011,.116)
    for(const s of sides){
      loft('armor',[[-.469,.062,.125,.091,.36],[-.369,.063,.187,.132,.358],[.133,.068,.186,.132,.356],[.324,.066,.113,.107,.368],[.45,.043,.076,.069,.377]],s)
      guards(s,-.421,.225,.492,.153,5)
      insignia(-.224,.105,.512,s)
      lamp(.442,.068,.38,s)
      grille(-.321,.187,.361,.105,.121,s)
      mast(-.351,.19,.285,s)
      loft('armor',[[.072,.086,.199,.099,.247],[.302,.049,.144,.072,.222],[.49,-.006,.057,.044,.08]],s)
      loft('team',[[.123,.174,.19,.031,.358],[.318,.107,.12,.029,.369],[.441,.069,.084,.022,.381]],s)
    }
  } else if(id==='longarm'){
    loft('steel',[[-.494,.007,.152,.262],[-.374,.008,.198,.344],[.048,.01,.172,.244],[.22,.033,.135,.19]])
    for(const s of sides){
      loft('armor',[[-.501,.039,.129,.084,.369],[-.435,.024,.195,.129,.371],[-.296,.04,.195,.132,.371],[-.24,.054,.165,.074,.317]],s)
      loft('armor',[[-.094,.034,.172,.09,.362],[.097,.037,.176,.125,.338],[.305,.047,.134,.101,.337],[.469,.038,.072,.076,.323]],s)
      guards(s,-.087,.112,.461,.154,2)
      guards(s,.125,.358,.438,.107,2)
      lamp(.46,.063,.326,s)
      loft('armor',[[-.17,.136,.198,.076,.351],[-.053,.121,.189,.106,.351],[.095,.115,.182,.096,.349]],s)
      grille(-.04,.19,.359,.094,.095,s)
      // Cased propellant tubes stowed along the magazine wall.
      for(let i=0;i<3;i++) tube('brass',-.304,.071+i*.065,.468,.029,.205,s)
      block('steel',-.203,.229,.421,.232,.013,.179,s)
      block('steel',-.204,.237,.476,.191,.009,.009,s)
      insignia(.064,.103,.481,s,.85)
      mast(-.406,.195,.362,s)
      grille(-.388,.195,.267,.096,.077,s)
      loft('team',[[.096,.159,.18,.021,.338],[.305,.12,.138,.021,.337]],s)
    }
    lamp(.217,.092,0,1)
  } else if(id==='bastion'){
    loft('steel',[[-.49,.019,.164,.28],[-.295,-.017,.213,.36],[.088,-.006,.159,.344],[.164,.004,.103,.262]])
    for(const s of sides){
      loft('armor',[[-.489,.054,.157,.095,.417],[-.38,.039,.216,.123,.416],[-.172,.01,.208,.122,.415],[-.098,.052,.151,.08,.375]],s)
      loft('armor',[[-.088,.015,.131,.088,.373],[.081,.02,.19,.139,.366],[.203,.049,.122,.112,.369],[.462,.063,.105,.101,.365],[.553,.032,.084,.092,.368],[.636,.019,.061,.068,.368]],s)
      loft('armor',[[.012,.094,.214,.109,.367],[.201,.07,.192,.106,.363],[.394,.049,.164,.095,.359],[.61,.032,.083,.07,.37]],s)
      loft('steel',[[.018,.116,.146,.014,.262],[.392,.086,.132,.018,.26],[.572,.053,.081,.019,.284]],s)
      for(const x of [.227,.314,.401])block('steel',x,.165-(x-.23)*.16,.361,.012,.023,.139,s,.19)
      block('steel',.143,.043,.183,.044,.042,.179,s,.21)
      guards(s,-.432,-.181,.534,.178,2)
      guards(s,.004,.179,.498,.135,2)
      insignia(-.242,.122,.554,s)
      lamp(.152,.081,.242,s)
      lamp(.631,.037,.368,s)
      tube('steel',-.183,.099,.392,.032,.217,s)
      grille(.061,.19,.367,.072,.094,s)
      mast(-.382,.217,.432,s)
      loft('team',[[.212,.105,.125,.024,.371],[.462,.091,.109,.024,.367]],s)
    }
    // Raised capacitor block behind the rail bearing.
    block('recess',-.415,.155,0,.19,.171,.533,1,.31)
    for(let i=-2;i<=2;i++){
      block('armor',-.418,.265,.103*i,.174,.139,.095,1,.36)
      if(!far)block('brass',-.418,.404,.103*i,.122,.005,.009)
    }
  } else if(id==='colossus'){
    glacis([[-.476,.029,.179,.307],[-.212,.023,.219,.378],[.26,.009,.186,.388],[.433,.013,.131,.303],[.599,-.024,.052,.072]])
    loft('armor',[[-.11,.188,.329,.221],[.074,.141,.358,.177],[.319,.087,.271,.145],[.616,-.026,.051,.082]])
    bridge(-.242,.199,.19,.256,3,.094)
    for(const s of sides){
      loft('armor',[[-.498,.069,.17,.081,.411],[-.367,.047,.294,.128,.422],[.21,.04,.266,.123,.383],[.456,.034,.083,.078,.368]],s)
      loft('steel',[[-.044,.052,.186,.102,.266],[.084,.078,.209,.124,.215],[.246,.122,.23,.142,.201],[.469,.01,.113,.1,.173]],s)
      guards(s,-.456,.324,.523,.188,7)
      for(let j=0;j<7;j++){
        const x=j*.114-.426
        loft('armor',[[x-.023,.024,.16,.042,.506],[x,.009,.208,.058,.5],[x+.063,.009,.209,.058,.5],[x+.087,.034,.165,.04,.495]],s)
        if(!far)block('steel',x+.031,.186,.519,.057,.029,.047,s,.12)
      }
      lamp(.418,.092,.321,s)
      grille(-.37,.295,.29,.083,.069,s)
      mast(-.208,.319,.191,s)
      loft('team',[[.284,.17,.198,.026,.353],[.431,.079,.11,.024,.35]],s)
      if(!far)for(let j=0;j<3;j++)block('steel',.105+j*.061,.342-j*.021,.114,.046,.009,.012,s)
    }
    for(const [x,y,z] of monarchSeats){
      const r=x>0?.124:.081
      disc('steel',x,y-.116,z,r,.096,n)
      disc('armor',x,y-.02,z,r*.97,.02,n)
    }
    return
  } else if(id==='centipede'){
    train(h,far)
    return
  }
  else if(id==='riot'){
    glacis([[-.43,.012,.175,.256],[-.31,-.011,.207,.327],[.16,-.009,.182,.347],[.408,.002,.068,.313]])
    for(const s of sides){
      loft('armor',[[-.451,.033,.133,.056,.366],[-.367,.025,.205,.106,.355],[-.188,.04,.211,.098,.355]],s)
      loft('armor',[[.134,.029,.193,.109,.359],[.233,.013,.182,.105,.354],[.412,.011,.083,.067,.352]],s)
      for(const y of [.085,.193])tube('steel',-.219,y,.443,.053,.379,s)
      loft('armor',[[.129,.015,.221,.108,.331],[.251,.008,.204,.097,.338],[.376,.008,.106,.102,.313],[.431,.006,.065,.089,.289]],s)
      loft('steel',[[.144,.174,.214,.143,.203],[.281,.107,.152,.137,.186],[.411,.043,.079,.137,.159]],s)
      loft('armor',[[.149,.184,.224,.114,.203],[.281,.115,.162,.117,.186],[.403,.048,.092,.109,.16]],s)
      block('steel',-.022,.242,.414,.389,.017,.109,s,.22)
      if(!far)for(let i=0;i<3;i++)block('steel',-.163+i*.123,.19,.363,.057,.073,.072,s,.29)
      block('steel',-.021,.228,.41,.377,.016,.149,s)
      lamp(.407,.058,.355,s)
      insignia(-.298,.134,.457,s)
      block('team',-.303,.205,.354,.087,.006,.081,s)
      // Concave folding blade with a hardened wear shoe below its leading edge.
      const skin=(z:number,x:number):Point[]=>[
        [x+.02,-.098,z],[x-.012,-.011,z],[x+.007,.082,z],[x+.023,.082,z],[x+.003,-.011,z],[x+.038,-.098,z]]
      shell('armor',[skin(0,.488).reverse(),skin(.405,.408).reverse()],s)
      for(let j=0;j<6;j++){
        const z=j*.067+.034, x=.488-z*.198
        loft('steel',[[x+.014,-.099,-.084,.031,z],[x+.052,-.105,-.096,.031,z]],s)
      }
      tube('steel',.36,-.008,.152,.025,.104,s)
      if(!far)for(const z of [.067,.333]){
        const x=.488-z*.198
        loft('steel',[[x+.002,-.024,-.005,.011,z],[x+.019,-.067,.077,.011,z],[x+.029,.059,.077,.011,z]],s)
      }
    }
  } else if(id==='siegeplat'){
    // Open recoil pit between the four independent hydraulic spades.
    block('recess',0,-.062,0,.879,.084,.686,1,.29)
    block('armor',.419,-.025,0,.101,.138,.496,1,.26)
    block('armor',-.42,-.025,0,.089,.294,.641,1,.19)
    for(const s of sides){
      loft('armor',[[-.448,.004,.257,.081,.365],[-.36,-.014,.296,.109,.369],[.212,-.008,.206,.103,.357],[.441,.001,.127,.062,.345]],s)
      loft('steel',[[-.45,.252,.271,.054,.359],[-.36,.283,.308,.072,.365],[.212,.193,.223,.061,.36],[.441,.114,.14,.043,.354]],s)
      loft('steel',[[-.37,.017,.229,.026,.241],[-.214,.021,.106,.033,.208],[.354,.022,.075,.036,.171]],s)
      tube('steel',-.386,.074,.116,.031,.766,s)
      tube('trim',-.332,.109,.143,.016,.644,s)
      block('recess',0,.049,.459,.627,.084,.012,s)
      insignia(.131,.132,.473,s)
      // Two stout jack barrels each side with unpainted shafts, bolted
      // saddle and broad octagonal feet. Tops stay clear of the paired bore.
      for(const x of [-.364,.364]){
        block('steel',x,.107,.418,.114,.091,.147,s,.24)
        disc('steel',x,-.069,.483,.068,.349,n,s)
        for(const side of [-1,1]){
          disc('trim',x+side*.034,-.067,.545,.019,.33,n,s)
          disc('steel',x+side*.034,.081,.545,.022,.196,n,s)
        }
        disc('armor',x,-.096,.485,.111,.051,8,s)
        disc('steel',x,-.112,.485,.121,.021,8,s)
        disc('steel',x,.208,.483,.092,.022,8,s)
        disc('armor',x,.23,.483,.095,.101,8,s)
        disc('steel',x,.331,.483,.069,.012,8,s)
        grille(x,.343,.483,.065,.069,s)
        if(x>0)lamp(x+.089,.26,.483,s)
        else mast(x,.346,.513,s)
      }
      loft('armor',[[.317,-.088,.124,.029,.183],[.435,-.08,.126,.026,.191],[.511,-.105,-.052,.033,.195]],s)
      block('steel',.49,-.118,.195,.084,.023,.093,s,.25)
      if(!far){
        for(const x of [-.268,-.122,.026,.174,.31]){
          const y=.254-.15*(x+.25)
          block('steel',x,y,.348,.013,.054,.013,s)
          block('armor',x,.111,.462,.022,.068,.015,s,.24)
        }
        loft('steel',[[-.291,.305,.311,.004,.348],[.318,.214,.22,.004,.348]],s,0)
        block('steel',-.413,.279,.139,.008,.047,.008,s)
        block('steel',-.413,.325,.137,.008,.006,.274,s)
      }
    }
  } else if(id==='juggernaut'){
    // The ram and shoulders are bent over three different radii, with
    // sacrificial longitudinal ribs projecting beyond the return curve.
    const arc=(x:number,y:number,rx:number,ry:number,r:number,z:number):Frame[]=>{
      const count=far?4:11
      return Array.from({length:count+1},(_,i)=>{
        const a=i*1.518/count
        return [x+rx*Math.sin(a),y-.088,y+ry*Math.cos(a),r,z]
      })
    }
    loft('armor',[[-.399,.022,.153,.23],[-.271,.006,.205,.373],[.106,.006,.195,.389]])
    loft('armor',arc(.049,.022,.435,.194,.293,0),1,.17)
    for(const s of sides){
      for(const z of [.045,.135,.225]){
        loft('armor',arc(.093,.023,.41,.201,.017,z),s,.11)
        loft('steel',arc(.091,.023,.411,.201,.005,z+.023),s,.09)
        if(!far)for(const a of [.27,.68,1.19]){
          const px=.091+.41*Math.sin(a),py=.023+.201*Math.cos(a)
          block('steel',px,py-.003,z,.031,.021,.036,s,.25)
          disc('trim',px,py+.015,z,.004,.003,6,s)
        }
      }
      for(const [x,r,z] of [[-.266,.164,.341],[.205,.31,.416]]){
        const front=arc(x,.037,r,.159,.101,z)
        const rear=front.slice(1).reverse().map(([u,b,t,w,c]):Frame=>[x-(u-x)*.804,b,t,w,c])
        loft('armor',[...rear,...front],s,.31)
        loft('steel',arc(x,.038,r+.01,.166,.027,z),s,.22)
        lamp(x+r*.853,.127,z,s)
      }
      block('armor',-.071,.016,.39,.199,.203,.219,s,.35)
      insignia(-.059,.117,.501,s,1.16)
      block('team',-.059,.218,.392,.097,.005,.093,s)
      grille(-.303,.204,.214,.091,.116,s)
    }
  } else if(id==='goliath'){
    glacis([[-.484,.043,.141,.303],[-.338,.034,.206,.397],[.101,.032,.214,.445],[.311,.039,.177,.435],[.432,.009,.113,.318],[.555,-.031,.022,.117],[.614,-.04,-.018,.008]])
    for(const s of sides){
      loft('armor',[[-.502,.031,.152,.101,.42],[-.373,.028,.189,.152,.411],[-.122,.027,.193,.152,.412],[.004,.055,.134,.092,.378]],s)
      loft('armor',[[-.014,.057,.13,.115,.397],[.094,.035,.184,.149,.416],[.328,.041,.129,.137,.411],[.471,.03,.066,.074,.409]],s)
      guards(s,-.46,-.101,.561,.146,3)
      guards(s,.034,.403,.55,.125,3)
      // Sponsons tie the prow into the outer track shoulders. Each shoe
      // follows the break in slope and folds around the nose of its track.
      loft('steel',[[.028,.132,.206,.121,.35],[.278,.108,.184,.165,.351],[.406,.042,.131,.158,.292],[.537,-.02,.031,.062,.127]],s)
      loft('armor',[[.041,.169,.236,.092,.403],[.215,.145,.209,.124,.39],[.342,.109,.181,.121,.347],[.431,.058,.136,.084,.278]],s)
      loft('armor',[[.438,.048,.132,.083,.268],[.49,.021,.092,.063,.203],[.577,-.023,.013,.011,.079]],s)
      loft('steel',[[.188,.186,.218,.041,.167],[.324,.151,.186,.052,.152],[.529,.012,.046,.016,.064]],s)
      // Twin inset recovery winch ports, armored covers and latch pins.
      loft('recess',[[.314,.159,.181,.046,.068],[.419,.106,.126,.035,.056]],s)
      loft('armor',[[.224,.181,.214,.069,.082],[.322,.15,.187,.051,.068]],s)
      lamp(.445,.105,.25,s)
      block('glass',.319,.15,.064,.024,.021,.067,s)
      if(!far){
        for(let i=0;i<5;i++){
          const x=.331+i*.017
          block('steel',x,.173-.0089*i,.068-.002*i,.007,.008,.066,s)
        }
        for(const x of [.091,.173,.255]){
          const y=.238-(x-.041)*.167
          block('steel',x,y-.007,.383,.016,.012,.127,s)
          for(const z of [.336,.431])disc('trim',x,y+.002,z,.006,.004,8,s)
        }
      }
      block('armor',-.068,.129,.413,.295,.088,.218,s,.27)
      insignia(-.079,.175,.525,s)
      block('team',-.077,.216,.425,.095,.006,.118,s)
      // Matched inclined heat exchangers with inset cores.
      loft('armor',[[-.488,.117,.322,.132,.195],[-.426,.165,.338,.146,.195],[-.26,.163,.208,.141,.195]],s)
      loft('recess',[[-.427,.321,.342,.108,.195],[-.27,.194,.221,.109,.195]],s)
      if(!far)for(let i=0;i<10;i++)block('steel',-.413+.014*i,.329-.0108*i,.195,.009,.012,.209,s)
      mast(-.316,.189,.416,s)
    }
  } else if(id==='leviathan'){
    // Waterline-style torpedo bulges cover nearly the whole track run.
    glacis([[-.552,.012,.218,.34],[-.394,.007,.242,.405],[.321,.006,.239,.417],[.47,-.009,.193,.349],[.557,-.018,.079,.192]])
    bridge(-.155,.236,.134,.312,3,.102)
    // Coaxial director and stepped search mast on the aft bridge roof.
    disc('steel',-.174,.594,0,.044,.057,n)
    disc('armor',-.174,.649,0,.037,.023,n)
    disc('steel',-.174,.666,0,.009,.146,8)
    block('steel',-.174,.717,0,.026,.013,.176)
    block('steel',-.174,.766,0,.016,.011,.104)
    // Aft power cylinders are long and prominent even in plan.
    for(const s of sides){
      loft('armor',[[-.548,.002,.197,.084,.403],[-.41,-.016,.248,.105,.418],[.318,-.022,.246,.115,.427],[.489,-.017,.166,.099,.451],[.554,.012,.069,.084,.383]],s)
      for(const x of [-.176,.088]){
        block('recess',x,.035,.52,.232,.172,.06,s)
        block('steel',x,.198,.524,.242,.027,.084,s)
        block('steel',x,.007,.526,.24,.026,.066,s)
        // End-on launch tubes. Mirror an elliptic section to undo the long
        // X dimension of this hull before the outer scale is applied.
        for(let j=0;j<5;j++) for(const y of [.079,.158]){
          const center=x-.092+j*.046
          const section=(z:number,r:number):Point[]=>Array.from({length:far?6:12},(_,i)=>{
            const a=i*2*Math.PI/(far?6:12)
            return [center+r*.46*Math.cos(a),y+r*Math.sin(a),z]
          })
          shell('steel',[section(.542,.038),section(.575,.038)],s)
          shell('brass',[section(.575,.027),section(.583,.026)],s)
          if(!far)shell('recess',[section(.583,.016),section(.586,.016)],s)
        }
        grille(x,.247,.416,.077,.064,s)
      }
      for(const x of [-.314,-.044,.221]){
        loft('armor',[[x-.023,.013,.213,.041,.517],[x-.012,-.027,.252,.054,.517],[x+.014,-.027,.252,.054,.517],[x+.024,.012,.213,.041,.517]],s)
        if(!far)block('steel',x,.249,.506,.018,.01,.088,s)
      }
      tube('steel',-.565,.319,.192,.147,.276,s)
      disc('recess',-.576,.319,.192,.123,.019,n,s,true)
      disc('steel',-.578,.319,.192,.066,.013,n,s,true)
      for(const x of [-.49,-.416,-.352])disc('armor',x,.319,.192,.156,.012,n,s,true)
      fan(-.385,.251,.411,.061,s)
      lamp(.533,.113,.351,s)
      mast(-.161,.246,.339,s)
      block('armor',.312,.031,.458,.144,.198,.227,s,.25)
      insignia(.317,.137,.576,s)
      block('team',.319,.226,.46,.065,.008,.1,s)
      guards(s,-.496,-.311,.494,.192,2)
      if(!far){
        for(let j=0;j<4;j++)block('steel',.327+j*.037,.228-j*.01,.112,.031,.013,.135,s,.27)
        for(let i=0;i<3;i++){
          const y=.325+i*.102
          for(let j=-2;j<=2;j++)block('brass',-.155+(.134-.026*i)*.799,y,(.312-.055*i)*(.42+j*.157),.009,.009,.026,s)
        }
      }
    }
  } else if(id==='citadel'){
    return redoubt(h,far)
  }
  const [x,y]=turretBeds[id]
  disc('steel',x,y-.127,0,.181,.089,n)
  disc('armor',x,y-.038,0,.17,.038,n)
  disc('steel',x,y,0,.153,.013,n)
}
