import { warden } from './warden.ts'
import {warhulk} from './warhulk.ts'
import { bastion } from './bastion.ts'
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
    warden(h,far)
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
    bastion(h,far)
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
    // A transverse reserve drum feeds the fixed transfer shoe below the
    // turret race. The yawing gun keeps its own ready magazine.
    block('steel',-.372,.039,0,.245,.125,.711,1,.32)
    for(const s of sides){
      function drum(material:Surface,z:number,len:number,r:number) {
        const rim=(d:number):Point[]=>Array.from({length:n},(_,i)=>{
          const t=2*Math.PI*i/n
          return [-.42+r*Math.cos(t),.257+r*1.86*Math.sin(t),d]
        })
        shell(material,[rim(z),rim(z+len)],s)
      }
      drum('steel',0,.298,.093)
      drum('recess',.279,.074,.104)
      drum('armor',.342,.023,.112)
      drum('steel',.364,.019,.081)
      drum('trim',.382,.009,.032)
      for(const z of [.027,.177,.253])drum('armor',z,.013,.103)
      if(!far)for(let j=0;j<8;j++){
        const t=Math.PI*j/4
        block('steel',-.42+.064*Math.cos(t),.25+.12*Math.sin(t),.385,.012,.021,.009,s,.25)
      }
      for(const z of [.045,.135,.225]){
        loft('armor',arc(.093,.023,.41,.201,.017,z),s,.11)
        loft('steel',arc(.091,.023,.411,.201,.005,z+.023),s,.09)
        if(!far)for(const a of [.27,.68,1.19]){
          const px=.091+.41*Math.sin(a),py=.023+.201*Math.cos(a)
          block('steel',px,py-.003,z,.031,.021,.036,s,.25)
          disc('trim',px,py+.015,z,.004,.003,6,s)
        }
      }
      loft('steel',[[-.478,.011,.106,.091,.312],[-.284,.029,.163,.098,.335],[-.094,.008,.155,.087,.393],[.286,.001,.142,.106,.417],[.49,-.05,.061,.086,.426]],s)
      loft('armor',[[-.448,.065,.152,.087,.361],[-.238,.048,.187,.104,.371],[-.177,.036,.144,.067,.386]],s)
      loft('armor',[[-.148,.031,.139,.076,.429],[.042,.027,.234,.11,.44],[.251,.016,.201,.098,.428],[.448,-.042,.106,.09,.411],[.591,-.118,-.076,.027,.366]],s)
      loft('team',[[-.096,.137,.176,.011,.442],[.042,.213,.237,.011,.441],[.25,.184,.205,.011,.429],[.449,.093,.111,.009,.412]],s)
      lamp(.45,.048,.41,s)
      grille(.086,.229,.356,.121,.052,s)
      // Two feed belts wrap down from the drums into the race shoulders.
      const path:Frame[]=[]
      for(let j=0;j<=18;j++){
        const t=j/18,x=-.42+.427*t,y=.261+.201*Math.exp(-t*t*17),z=.093+.178*Math.sin(t*Math.PI*.76)
        path.push([x,y-.039,y,.049,z])
        if(!far){
          block('brass',x,y-.009,z,.014,.017,.076,s,.16)
          block('steel',x,y-.004,z+.021,.016,.014,.024,s,.18)
        }
      }
      loft('steel',path,s)
      block('armor',-.003,.197,.212,.092,.081,.127,s,.29)
      block('glass',.045,.219,.212,.007,.024,.092,s)
    }
  } else if(id==='goliath'){
    warhulk(h,far)
  } else if(id==='leviathan'){
    // Reverse-raked bow with the firing deck thrust well beyond the idler.
    glacis([[-.526,.028,.212,.276],[-.39,.009,.258,.352],[.185,.011,.246,.41],[.333,.021,.208,.326],[.584,.046,.14,.049]])
    loft('steel',[[.289,-.053,.157,.298],[.445,-.072,.113,.193],[.54,-.098,.051,.112],[.617,-.107,-.061,.032]])
    loft('armor',[[.289,.011,.227,.342],[.441,.005,.208,.29],[.573,.026,.205,.144],[.746,.174,.201,.011]],1,.34)
    bridge(-.29,.239,.136,.233,3,.108)
    disc('steel',-.299,.625,0,.044,.057,n)
    disc('armor',-.299,.679,0,.037,.024,n)
    disc('steel',-.299,.696,0,.009,.171,8)
    block('steel',-.299,.764,0,.026,.013,.196)
    block('steel',-.299,.819,0,.016,.011,.111)
    for(const s of sides){
      // Two independently armored levels of axial stores between the side galleries.
      loft('armor',[[-.54,.033,.173,.071,.326],[-.437,.012,.29,.109,.355],[-.314,.031,.212,.097,.366],[.236,.009,.199,.113,.39],[.433,.016,.171,.089,.387],[.55,-.051,.081,.04,.289]],s)
      block('recess',-.04,.098,.423,.602,.233,.093,s,.14)
      for(const y of [.13,.244,.358]){
        loft('armor',[[-.391,y-.03,y,.044,.381],[-.324,y-.04,y+.006,.099,.42],[.256,y-.04,y+.006,.099,.42],[.291,y-.038,y,.049,.381]],s)
      }
      for(const y of [.17,.284])for(let j=0;j<7;j++){
        const x=-.318+j*.081
        disc('steel',x,y,.471,.046,.078,n,s,true)
        for(const d of [.011,.062])disc('brass',x+d,y,.471,.048,.006,n,s,true)
        if(!far)disc('armor',x+.027,y,.471,.047,.023,n,s,true)
      }
      loft('armor',[[.24,.012,.358,.081,.416],[.324,.008,.347,.107,.414],[.405,-.029,.217,.094,.405],[.526,-.048,.168,.063,.339],[.6,.066,.192,.022,.125]],s)
      loft('team',[[.248,.218,.24,.006,.498],[.323,.213,.236,.006,.521],[.396,.101,.122,.005,.503]],s)
      loft('steel',[[.357,.202,.226,.009,.227],[.47,.197,.222,.009,.19],[.665,.193,.212,.006,.049]],s)
      for(const x of [-.47,-.389])fan(x,.259,.127,.064,s)
      grille(.298,.351,.41,.066,.1,s)
      lamp(.542,.099,.28,s)
      mast(-.328,.459,.159,s)
      guards(s,-.512,-.335,.47,.139,2)
      if(!far){
        for(let i=0;i<4;i++)grille(-.281+.143*i,.366,.427,.091,.092,s)
        for(let i=0;i<6;i++){
          const x=.442+i*.037,z=.21-i*.028
          block('steel',x,.196,z,.006,.046,.009,s)
        }
        loft('trim',[[.44,.239,.244,.003,.21],[.628,.239,.244,.003,.069]],s,0)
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
