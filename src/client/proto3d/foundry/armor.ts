import type { Tooling } from './platforms.ts'
import type { Frame, Point, Surface } from './hulls.ts'

// Centre of the final drive ring in hull space.
export const turretBeds:Record<string,[number,number]>={
  warden:[-.051,.215], longarm:[-.175,.257], bastion:[-.115,.257],
  colossus:[.155,.257], centipede:[-.087,.257], riot:[-.091,.257],
  siegeplat:[0,.257], juggernaut:[-.121,.257], goliath:[-.034,.257],
  leviathan:[.204,.257], citadel:[0,.41],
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
    if(id!=='citadel'){
      block('steel',x,deck,0,cab,.027,.172,1,.25)
      block('glass',x,deck+.024,0,cab*.9,.024,.14)
      block('armor',x,deck+.048,0,cab*1.17,.012,.184,1,.29)
    }
    for(const s of sides){
      if(id!=='citadel')mast(x-cab*.32,deck+.058,.057,s)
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
      block('steel',.324,.109,.363,.173,.009,.071,s)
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
    block('recess',-.415,.155,0,.163,.123,.444,1,.31)
    for(let i=-2;i<=2;i++){
      block('armor',-.418,.238,.085*i,.149,.108,.079,1,.36)
      if(!far)block('brass',-.418,.344,.085*i,.116,.005,.009)
    }
  } else if(id==='colossus'){
    glacis([[-.476,.029,.179,.307],[-.212,.023,.219,.378],[.26,.009,.186,.388],[.433,.013,.131,.303],[.555,-.024,.052,.072]])
    loft('armor',[[.22,.145,.205,.135],[.444,.072,.153,.111],[.578,-.026,.051,.068]])
    bridge(-.263,.166,.219,.365,3,.082)
    for(const s of sides){
      loft('armor',[[-.498,.069,.14,.081,.411],[-.367,.047,.213,.128,.422],[.289,.04,.197,.123,.417],[.456,.034,.083,.078,.416]],s)
      guards(s,-.456,.37,.544,.164,7)
      lamp(.456,.062,.424,s)
      grille(-.275,.212,.419,.167,.119,s)
      loft('armor',[[-.412,.132,.203,.074,.35],[-.31,.139,.371,.064,.226],[-.241,.181,.379,.045,.224],[-.084,.164,.21,.074,.358]],s)
      mast(-.163,.213,.424,s)
      insignia(-.279,.111,.563,s,.88)
      loft('team',[[.286,.184,.201,.034,.421],[.434,.085,.106,.025,.417]],s)
    }
  } else if(id==='centipede'){
    // Tractor and two tracked caissons. Leave daylight through both hitches.
    loft('armor',[[.2,.006,.187,.244],[.261,-.014,.213,.315],[.381,.01,.19,.273],[.508,.025,.087,.177]])
    block('glass',.333,.175,0,.142,.048,.522,1,.25)
    block('armor',.323,.221,0,.173,.017,.56,1,.26)
    disc('steel',.294,.23,0,.064,.02,n)
    disc('armor',.294,.249,0,.052,.011,n)
    block('steel',.391,.152,0,.051,.053,.341,1,.31)
    block('glass',.416,.163,0,.008,.029,.296)
    mast(.248,.236,.202,1)
    for(const s of sides){
      loft('armor',[[.197,.069,.17,.083,.391],[.338,.062,.17,.113,.38],[.47,.022,.086,.083,.296]],s)
      lamp(.461,.061,.304,s)
      grille(.328,.236,.167,.107,.079,s)
      insignia(.271,.122,.492,s,.89)
    }
    fan(-.374,.195,0,.106,1)
    for(const x of [-.377,-.027]){
      block('steel',x,.016,0,.291,.157,.683,1,.27)
      block('armor',x,.153,0,.29,.042,.809,1,.23)
      for(const s of sides){
        guards(s,x-.125,x+.126,.455,.143,3)
        block('steel',x,.191,.254,.21,.016,.11,s,.21)
        grille(x,.208,.254,.167,.085,s)
        tube('steel',x+.125,.074,.211,.058,.112,s)
        disc('brass',x+.171,.074,.211,.063,.011,n,s,true)
        if(!far){
          for(const d of [-1,1])disc('trim',x+d*.108,.192,.376,.005,.058,6,s)
          disc('trim',x-.113,.248,.376,.005,.226,6,s,true)
        }
      }
    }
  }
  else if(id==='riot'){
    glacis([[-.43,.012,.175,.256],[-.31,-.011,.207,.327],[.16,-.009,.182,.347],[.408,.002,.068,.313]])
    for(const s of sides){
      loft('armor',[[-.451,.033,.133,.056,.366],[-.367,.025,.205,.106,.355],[-.188,.04,.211,.098,.355]],s)
      loft('armor',[[.134,.029,.193,.109,.359],[.233,.013,.182,.105,.354],[.412,.011,.083,.067,.352]],s)
      for(const y of [.093,.184])tube('armor',-.211,y,.435,.043,.369,s)
      block('steel',-.021,.228,.41,.377,.016,.149,s)
      lamp(.407,.058,.355,s)
      insignia(-.298,.134,.457,s)
      block('team',-.303,.205,.354,.087,.006,.081,s)
      // Concave folding blade with a hardened wear shoe below its leading edge.
      const skin=(z:number,x:number):Point[]=>[
        [x+.02,-.098,z],[x-.012,-.011,z],[x+.007,.082,z],[x+.023,.082,z],[x+.003,-.011,z],[x+.038,-.098,z]]
      shell('armor',[skin(0,.547).reverse(),skin(.405,.447).reverse()],s)
      for(let j=0;j<6;j++){
        const z=j*.067+.034, x=.547-z*.247
        loft('steel',[[x+.014,-.099,-.084,.031,z],[x+.052,-.105,-.096,.031,z]],s)
      }
      tube('steel',.36,-.008,.152,.025,.127,s)
      if(!far)for(const z of [.067,.333]){
        const x=.547-z*.247
        loft('steel',[[x+.002,-.024,-.005,.011,z],[x+.019,-.067,.077,.011,z],[x+.029,.059,.077,.011,z]],s)
      }
    }
  } else if(id==='siegeplat'){
    block('recess',0,.014,0,.84,.067,.672,1,.29)
    block('armor',.411,.041,0,.112,.091,.537,1,.26)
    for(const s of sides){
      loft('armor',[[-.46,.012,.202,.082,.352],[-.361,.03,.236,.112,.354],[.262,.026,.156,.103,.357],[.463,.042,.108,.074,.355]],s)
      tube('steel',-.386,.113,.129,.032,.766,s)
      tube('trim',-.33,.135,.179,.018,.613,s)
      block('recess',0,.079,.453,.673,.071,.015,s)
      insignia(.156,.114,.464,s)
      loft('steel',[[-.316,.151,.224,.04,.32],[-.184,.109,.22,.035,.228],[-.14,.087,.144,.029,.208]],s)
      for(const x of [-.144,.021,.177]){
        const y=.202-.13*x
        block('armor',x,y-.035,.36,.14,.068,.123,s,.24)
        block('steel',x,y+.029,.36,.113,.012,.102,s,.12)
        if(!far)block('trim',x,y+.04,.36,.059,.006,.008,s)
      }
      for(const x of [-.344,.344]){
        block('steel',x,.089,.439,.118,.074,.149,s,.24)
        disc('steel',x,-.069,.5,.067,.251,n,s)
        disc('trim',x,-.024,.5,.069,.133,n,s)
        disc('armor',x,-.094,.5,.101,.034,8,s)
        disc('steel',x,-.104,.5,.112,.017,8,s)
        loft('armor',[[x-.076,.114,.198,.054,.5],[x-.043,.119,.259,.089,.5],[x+.052,.119,.252,.092,.5],[x+.083,.108,.182,.059,.5]],s)
        disc('steel',x,.246,.5,.039,.015,n,s)
        if(x>0)lamp(x+.08,.142,.5,s)
        else mast(x,.26,.5,s)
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
      for(const z of [.068,.199])loft('armor',arc(.093,.023,.41,.201,.019,z),s,.11)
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
    glacis([[-.484,.043,.141,.303],[-.338,.034,.206,.397],[.101,.032,.214,.445],[.419,.041,.124,.231],[.594,-.038,-.016,.011]])
    for(const s of sides){
      loft('armor',[[-.502,.031,.152,.101,.42],[-.373,.028,.189,.152,.411],[-.122,.027,.193,.152,.412],[.004,.055,.134,.092,.378]],s)
      loft('armor',[[-.014,.057,.13,.115,.397],[.094,.035,.184,.149,.416],[.328,.041,.129,.137,.411],[.471,.03,.066,.074,.409]],s)
      guards(s,-.46,-.101,.561,.146,3)
      guards(s,.034,.403,.55,.125,3)
      loft('armor',[[.045,.142,.218,.091,.351],[.189,.137,.203,.104,.328],[.477,.069,.094,.043,.148]],s)
      lamp(.447,.086,.157,s)
      loft('steel',[[.209,.153,.198,.045,.064],[.368,.111,.15,.035,.055]],s)
      block('glass',.319,.15,.064,.024,.021,.067,s)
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
    glacis([[-.526,.035,.153,.274],[-.369,.022,.19,.342],[.33,.009,.179,.391],[.574,.017,.089,.095]])
    bridge(-.183,.16,.137,.287,3,.114)
    for(const s of sides){
      loft('armor',[[-.539,.041,.124,.082,.373],[-.392,.024,.167,.112,.371],[.268,.03,.159,.099,.409],[.437,.025,.112,.121,.469],[.564,.033,.084,.054,.481]],s)
      for(const x of [-.19,.109]){
        block('recess',x,.064,.443,.24,.136,.139,s)
        for(let i=0;i<5;i++){
          const u=x-.093+i*.046
          disc('steel',u,.196,.456,.022,.008,10,s)
          disc('brass',u,.204,.456,.014,.006,10,s)
        }
        block('steel',x,.046,.516,.245,.151,.012,s,.21)
        for(let i=0;i<5;i++){
          const u=x-.092+i*.046
          block('armor',u,.066,.528,.041,.096,.018,s,.28)
          block('brass',u,.102,.539,.026,.033,.007,s,.28)
        }
      }
      tube('steel',-.565,.222,.179,.129,.26,s)
      disc('recess',-.576,.222,.179,.108,.019,n,s,true)
      disc('steel',-.578,.222,.179,.066,.013,n,s,true)
      fan(-.393,.348,.179,.068,s)
      lamp(.551,.057,.489,s)
      mast(-.168,.164,.343,s)
      block('armor',.319,.038,.455,.153,.135,.243,s,.25)
      insignia(.319,.109,.577,s)
      block('team',.319,.17,.46,.089,.006,.148,s)
      guards(s,-.496,-.311,.476,.128,2)
    }
  } else if(id==='citadel'){
    bridge(0,.028,.451,.436,4,.086)
    loft('armor',[[.28,.024,.238,.134],[.417,-.012,.159,.138],[.508,-.034,.096,.101]])
    block('recess',.508,-.02,0,.009,.111,.133)
    if(!far)for(let i=-3;i<=3;i++)block('steel',.515,.001,.017*i,.007,.083,.012)
    for(const s of sides){
      guards(s,-.242,.242,.48,.124,4)
      for(const x of [-.346,.346]){
        // Sloping corner redoubts and protected observation cupolas.
        const stages=[[.012,.155],[.123,.141],[.29,.089],[.309,.091],[.322,.078],[.357,.067]]
        for(let i=1;i<stages.length;i++){
          const [b,r]=stages[i-1], [t,q]=stages[i]
          const row=(y:number,R:number):Point[]=>Array.from({length:8},(_,j)=>{
            const a=(j+.5)*Math.PI/4
            return [x+R*Math.sin(a),y,.432+R*Math.cos(a)]
          })
          shell(i===4?'glass':'armor',[row(b,r),row(t,q)],s)
        }
        disc('steel',x,.356,.432,.052,.016,12,s)
        disc('armor',x,.372,.432,.041,.019,12,s)
        if(x<0)mast(x,.391,.432,s)
        else lamp(.485,.079,.423,s)
        block('team',x,.064,.565,.083,.048,.013,s)
      }
      grille(.39,.108,.19,.089,.086,s)
    }
  }
  const [x,y]=turretBeds[id]
  disc('steel',x,y-.127,0,.181,.089,n)
  disc('armor',x,y-.038,0,.17,.038,n)
  disc('steel',x,y,0,.153,.013,n)
}
