import { aerial, director, hatch, raceDoors, transom } from './deckworks.ts'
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
export function armor(h: Tooling, id: string, far: boolean, floor=-.321, weapons=0) {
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
    loft('armor',frames,1,.128)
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
      if(!far){
        // Stepped intake louvers interrupt the blank transom on each
        // successive floor. The lower grill follows the deck's setback.
        block('recess',x-roof,b+step*.29,0,.014,step*.35,w*1.08)
        for(const j of [.33,.45,.57])block('steel',x-roof-.009,b+step*j,0,.011,.006,w*.99)
        for(const s of sides)block('steel',x-roof-.004,b+step*.24,w*.55,.013,step*.45,.009,s)
      }
      if(!far)for(const s of sides){
        // Recessed instrument panels step down the sloped bridge cheeks.
        const face=(t:number,z:number,h:number):Point[]=>{
          const u=x+roof*t,v=b+.019+(step-.032)*(1-t)/.35
          return [[u,v-.015,z-.037],[u,v+h,z-.037],[u,v+h,z+.037],[u,v-.015,z+.037]]
        }
        shell('steel',[face(.67,.045,.005),face(.88,.045,.005)],s)
        shell('armor',[face(.69,.045,.009),face(.79,.045,.009)],s)
        shell('glass',[face(.805,.045,.008),face(.863,.045,.008)],s)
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
  // Replaceable strike faces follow the local bow rake and transverse
  // slope. A continuous steel backing bridges the butt joints, with a
  // recessed isolation layer and an exposed folded edge at each end.
  type Section=[x:number,inner:number,outer:number,inHeight:number,outHeight:number]
  function laminate(...run:Section[]){
    for(const s of sides){
      const layer=(f:Section,b:number,t:number,inset:number,edge=0):Point[]=>{
        const [x,l,r,y,z]=f
        const point=(d:number,h:number):Point=>[x,y+(z-y)*(d-l)/(r-l)+h,d]
        const a=l+inset,c=r-inset
        return edge ? [point(a,b),point(a,t-edge),point(a+edge,t),point(c-edge,t),point(c,t-edge),point(c,b)]
                    : [point(a,b),point(a,t),point(c,t),point(c,b)]
      }
      shell('steel',run.map(f=>layer(f,-.036,.005,0)),s)
      if(!far)shell('recess',run.map(f=>layer(f,.004,.011,.004)),s)
      for(let i=1;i<run.length;i++){
        const a=run[i-1],b=run[i]
        const section=(t:number)=>a.map((v,j)=>v+(b[j]-v)*t) as Section
        const gap=.003/(b[0]-a[0])
        const rows=far?[layer(section(gap),.003,.028,.008,.005),layer(section(1-gap),.003,.028,.008,.005)]:
          [layer(section(gap),.009,.024,.019,.004),layer(section(.116),.009,.031,.008,.005),
           layer(section(.87),.009,.031,.008,.005),layer(section(1-gap),.009,.024,.016,.004)]
        shell('armor',rows,s)
        if(far)continue
        // Countersunk dogs on the trailing edge allow a single section
        // to be lifted without unbolting the next layer.
        for(const q of [.23,.77]){
          const lug=(t:number):Section=>{
            const [x,l,r,y,z]=section(t),c=l+(r-l)*q,h=y+(z-y)*q
            return [x,c-.009,c+.009,h,h]
          }
          shell('steel',[layer(lug(.14),.024,.034,0),layer(lug(.29),.024,.034,0)],s)
          const [x,l,,y]=lug(.215)
          disc('trim',x,y+.033,l+.009,.0038,.003,6,s)
        }
      }
    }
  }
  switch(id){
    case 'warden':
      // Two leaves either side of the nose weld, a shorter folded
      // shoulder above each idler. Leave the running lights exposed.
      laminate([.164,.012,.171,.184,.14],[.242,.012,.18,.16,.112],[.357,.009,.129,.108,.073],[.463,.006,.084,.043,.014])
      laminate([.154,.317,.451,.184,.17],[.257,.305,.455,.155,.134],[.332,.241,.402,.12,.074])
      break
    case 'colossus':
      laminate([.378,.141,.306,.218,.21],[.449,.132,.273,.14,.129],[.515,.089,.232,.065,.047])
      laminate([.347,.329,.517,.215,.193],[.418,.31,.493,.15,.129],[.472,.289,.473,.103,.075])
      break
    case 'riot':
      laminate([.149,.011,.236,.184,.177],[.269,.009,.254,.138,.132],[.388,.008,.252,.081,.078])
      break
    case 'juggernaut':
      laminate([.124,.349,.426,.222,.223],[.246,.339,.414,.201,.201],[.362,.341,.404,.148,.148],[.443,.343,.391,.106,.106])
      laminate([.13,.46,.53,.212,.203],[.252,.453,.518,.191,.182],[.407,.433,.49,.126,.111])
      break
    case 'goliath':
      // Carry the inner leaf over the crest at z=.20. The second leaf
      // turns onto the outboard slope, leaving the plug at z=.227 free.
      laminate([.35,.148,.322,.191,.166],[.424,.135,.32,.155,.134])
      laminate([.431,.252,.342,.141,.122],[.527,.256,.307,.078,.06],[.588,.228,.276,.029,.019])
      break
    case 'leviathan':
      laminate([.414,.023,.174,.213,.207],[.526,.014,.13,.209,.204],[.622,.011,.094,.204,.196])
      laminate([.34,.344,.49,.326,.303],[.405,.325,.483,.215,.207],[.502,.287,.409,.171,.147])
      break
    case 'citadel':
      laminate([.433,.302,.466,.185,.191],[.488,.312,.49,.101,.102],[.537,.347,.473,.024,.016])
      break
  }
  if(id==='warden'){
    warden(h,far)
  } else if(id==='longarm'){
    loft('steel',[[-.494,.007,.152,.262],[-.374,.008,.198,.344],[-.112,.01,.172,.224],[.037,.033,.104,.19]])
    // The box-section torque beam sits behind the paired front idlers,
    // leaving an open throat under the gun when it is lowered for travel.
    block('steel',.107,-.041,0,.083,.099,.625,1,.24)
    block('armor',.112,.038,0,.077,.029,.61,1,.16)
    for(const s of sides){
      // Two inner return rails converge on the torsion beam. Their
      // shallow arch continues under the trimmed recovery eyes.
      loft('steel',[[.058,-.036,.061,.065,.205],[.17,-.041,.063,.042,.183],
        [.308,-.039,.085,.037,.204],[.455,-.071,.043,.047,.219]],s)
      loft('armor',[[.081,.048,.093,.075,.204],[.144,.051,.109,.061,.178],
        [.204,.053,.082,.036,.177]],s)
      if(!far){
        disc('steel',.142,.074,.185,.035,.049,16,s)
        disc('recess',.142,.123,.185,.026,.003,14,s)
        disc('trim',.142,.126,.185,.013,.006,8,s)
        tube('steel',.167,.047,.158,.022,.118,s)
        tube('trim',.281,.047,.158,.011,.152,s)
        tube('steel',.414,.047,.158,.023,.047,s)
      }
      // Low rear drive packs carry the recoil rail directly into the
      // track frame. The exhausts and cooler sit over the final drives.
      loft('steel',[[-.514,.061,.154,.06,.346],[-.428,.018,.202,.12,.369],[-.286,.054,.169,.081,.363]],s)
      loft('armor',[[-.502,.126,.179,.069,.352],[-.451,.157,.228,.099,.366],[-.342,.177,.232,.116,.37],[-.274,.155,.202,.077,.374]],s)
      fan(-.397,.229,.37,.055,s)
      for(const z of [.317,.385]){
        tube('steel',-.526,.111,z,.027,.064,s)
        disc('recess',-.528,.111,z,.021,.006,n,s,true)
      }
      if(!far)for(let j=0;j<4;j++)block('steel',-.457+j*.041,.118,.477,.016,.064,.017,s,.16)
      loft('armor',[[-.478,.039,.129,.089,.369],[-.369,.024,.21,.138,.371],[-.264,.04,.204,.132,.371],[-.159,.054,.165,.089,.347]],s)
      loft('armor',[[-.204,.034,.142,.113,.36],[.019,.037,.163,.14,.358],[.305,.047,.134,.119,.337],[.485,.038,.072,.097,.323]],s)
      guards(s,-.278,.064,.489,.154,3)
      guards(s,.065,.358,.458,.121,3)
      lamp(.46,.063,.326,s)
      // Exposed recoil slide and paired damper pistons along the open trench.
      tube('steel',-.329,.193,.253,.046,.247,s)
      tube('trim',-.089,.193,.253,.027,.22,s)
      tube('steel',.109,.193,.253,.044,.049,s)
      block('armor',.132,.047,.253,.061,.152,.106,s,.32)
      loft('steel',[[-.068,.014,.086,.023,.214],[.46,-.026,.046,.023,.214]],s)
      grille(-.04,.162,.372,.102,.113,s)
      insignia(.064,.103,.481,s,.85)
      mast(-.366,.217,.362,s)
      grille(.319,.133,.344,.083,.083,s)
      loft('team',[[.096,.137,.162,.014,.38],[.263,.118,.148,.014,.369]],s)
      if(!far)for(const x of [.036,.219,.399]){
        block('armor',x,.016,.222,.032,.061,.071,s,.23)
        disc('trim',x,.076,.23,.008,.006,6,s)
      }
    }
  } else if(id==='bastion'){
    bastion(h,far)
  } else if(id==='colossus'){
    // Four casemates cross the command island. The amidships guns stand
    // over the tracks, the smaller fore and aft seats above the keel.
    glacis([[-.509,.012,.113,.229],[-.411,-.017,.221,.357],[.385,-.008,.212,.363],[.512,-.087,.054,.253]])
    bridge(-.018,.216,.188,.197,3,.113)
    aerial(h,-.062,.617,1,far)
    for(const s of sides){
      // Bow and stern track units step back around the projecting turret
      // outriggers. Both the race and the roller cage remain visible.
      loft('steel',[[-.485,.013,.126,.091,.411],[-.398,.024,.204,.127,.404],
        [.343,.017,.194,.116,.409],[.482,.014,.073,.084,.401]],s)
      loft('armor',[[-.568,.054,.121,.034,.309],[-.492,.037,.198,.095,.366],
        [-.371,.047,.249,.134,.417],[-.228,.031,.251,.116,.388],[-.156,.036,.196,.068,.377]],s)
      loft('armor',[[.131,.029,.167,.061,.393],[.249,.045,.252,.129,.399],
        [.33,.043,.226,.131,.411],[.487,.034,.079,.067,.382]],s)
      guards(s,-.407,-.207,.519,.18,2)
      guards(s,.202,.368,.528,.177,2)
      for(const [y,r,hgt,tag] of [[.062,.192,.103,'steel'],[.164,.202,.029,'armor'],
        [.194,.19,.062,'recess'],[.249,.196,.023,'steel']] as const)
        disc(tag,0,y,.369,r,hgt,far?12:32,s)
      raceDoors(h,s,far)
      for(const d of [-1,1]){
        if(!far)for(let i=0;i<6;i++){
          const a=.076+i*.216
          disc('steel',d*.179*Math.sin(a),.193,.369+.179*Math.cos(a),.011,.057,8,s)
        }
      }
      if(!far){
        for(const z of [.301,.375]){
          disc('steel',-.563,.12,z,.031,.11,14,s,true)
          disc('recess',-.571,.12,z,.023,.012,12,s,true)
        }
        fan(-.447,.222,.352,.052,s)
      }
      // Narrow catwalks and doubled guard rails at either end of the sponsons.
      for(const d of [-1,1]){
        const x=.298*d
        grille(x,.252,.402,.183,.096,s)
        loft('armor',[[x-.125,.154,.249,.052,.283],[x-.054,.16,.251,.082,.29],[x+.064,.157,.251,.077,.282],[x+.123,.162,.248,.052,.283]],s,.14)
        for(const y of [.281,.313])block('steel',x,y,.283,.238,.009,.009,s)
        if(!far)for(const k of [-2,-1,0,1,2]){
          block('steel',x+k*.057,.249,.283,.006,.071,.007,s)
          block('steel',x+k*.057,.253,.402,.009,.01,.118,s)
        }
      }
      lamp(.465,.101,.381,s)
      mast(-.116,.435,.137,s)
      loft('team',[[.14,.213,.249,.021,.423],[.304,.23,.253,.021,.423],[.452,.107,.124,.021,.413]],s)
      if(!far)for(const x of [-.139,.101]){
        disc('steel',x,.416,.123,.039,.035,n,s)
        disc('armor',x,.449,.123,.032,.035,n,s)
        disc('recess',x,.483,.123,.023,.004,12,s)
        disc('steel',x,.487,.123,.017,.005,12,s)
        block('trim',x,.491,.123,.02,.004,.005,s)
      }
    }
    for(const [i,[x,y,z]] of monarchSeats.entries()){
      if(i>=weapons && z===0){
        if(x>0){
          // Bow watch station with a recessed rangefinder slit. The bearing
          // and its surrounding cap come off as one when this gun is fitted.
          loft('steel',[[.147,.143,.318,.192],[.277,.129,.284,.157],[.453,.056,.152,.092],[.542,.003,.041,.07]])
          loft('armor',[[.161,.248,.342,.175],[.238,.217,.335,.151],[.332,.166,.281,.129],[.49,.048,.127,.077],[.572,-.014,.026,.032]])
          block('glass',.27,.278,0,.133,.039,.223,1,.31)
          block('armor',.265,.316,0,.157,.024,.25,1,.3)
          if(!far)hatch(h,.263,.34,0)
          for(const s of sides){
            loft('steel',[[.239,.245,.333,.012,.139],[.34,.181,.277,.012,.117],[.483,.072,.137,.009,.057]],s)
            block('light',.338,.289,.071,.007,.012,.054,s)
            if(!far)for(const z of [.027,.108])block('steel',.339,.279,z,.007,.04,.006,s)
          }
        }else{
          // Stern coolant module closes the otherwise unused mounting well.
          loft('armor',[[-.526,.066,.181,.121],[-.438,.062,.292,.18],[-.268,.129,.292,.191],[-.197,.133,.241,.153]])
          if(!far)transom(h,-.522,.12)
          for(const s of sides){
            fan(-.355,.293,.089,.072,s)
            tube('steel',-.499,.235,.109,.029,.066,s)
            if(!far){
              disc('recess',-.503,.235,.109,.022,.005,16,s,true)
              disc('steel',-.506,.235,.109,.012,.005,8,s,true)
              loft('steel',[[-.527,.088,.154,.012,.072],[-.485,.129,.24,.014,.069],
                [-.443,.228,.284,.014,.069]],s,0)
            }
            grille(-.229,.262,.108,.038,.081,s)
          }
        }
        continue
      }
      if(i>=weapons)director(h,Math.abs(z),Math.sign(z),far)
      const r=z===0?.118:.157
      disc('steel',x,y-.151,z,r,.123,10)
      disc('armor',x,y-.057,z,r*1.08,.041,10)
      disc('steel',x,y-.016,z,r*.92,.016,n)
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
      // Rear cooling scoops wrap the exposed ends of the pressure vessels.
      loft('steel',[[-.546,.088,.173,.029,.204],[-.472,.031,.199,.12,.267],[-.368,.04,.204,.086,.318]],s)
      loft('armor',[[-.559,.101,.182,.033,.215],[-.478,.111,.239,.102,.289],[-.371,.143,.228,.103,.324]],s)
      loft('armor',[[-.466,.057,.118,.026,.463],[-.384,.044,.206,.061,.464],[-.316,.054,.214,.023,.482]],s)
      grille(-.431,.234,.31,.071,.081,s)
      if(!far){
        for(const z of [.202,.252]){
          disc('steel',-.564,.132,z,.027,.09,12,s,true)
          disc('recess',-.567,.132,z,.02,.007,12,s,true)
        }
        for(const x of [-.277,-.028]){
          block('steel',x,.176,.481,.025,.069,.043,s,.17)
          disc('steel',x,.241,.481,.016,.014,9,s)
          disc('trim',x,.255,.481,.009,.009,6,s)
        }
      }
      // Enclosed pressure vessels sit between armored end diaphragms.
      tube('steel',-.333,.154,.397,.089,.38,s)
      for(const x of [-.353,.033])block('armor',x,.016,.397,.052,.249,.203,s,.28)
      for(const x of [-.272,-.135,-.023])disc(x===-.135?'team':'armor',x,.154,.397,.095,.019,n,s,true)
      grille(.171,.196,.369,.097,.107,s)
      insignia(-.298,.134,.499,s)
      const shoe=floor+.024
      // A central splitter carries the point of the V beyond the idlers.
      // The left and right cutting edges sweep back to the cheek hinges.
      const edge=(z:number)=>.564-.347*(z-.023)
      loft('steel',[[.369,shoe*.72,.074,.062,.056],[.554,shoe*.8,.088,.038,.038],
        [.615,shoe*.91,.033,.012,.013]],s)
      loft('armor',[[.41,.062,.126,.055,.055],[.515,.072,.141,.039,.039],
        [.607,.032,.079,.026,.027]],s)
      loft('steel',[[.302,shoe*.68,.046,.039,.201],[.422,shoe*.65,.084,.042,.207],
        [.51,shoe*.52,.061,.039,.219]],s)
      // Independent moldboards, concave inner surface and replaceable teeth.
      const skin=(z:number,x:number):Point[]=>[
        [x+.106,shoe,z],[x+.021,shoe*.43,z],[x,.081,z],[x+.024,.081,z],[x+.051,shoe*.43,z],[x+.139,shoe,z]]
      shell('steel',[skin(.023,edge(.023)).reverse(),skin(.461,edge(.461)).reverse()],s)
      // Each plough wing sheds a damaged face independently of the
      // load-bearing moldboard. The lower lip stops above the teeth.
      for(const [a,b] of [[.027,.156],[.163,.301],[.308,.456]]){
        const leaf=(z:number):Point[]=>{
          const x=edge(z)
          return [[x+.017,.067,z],[x+.043,.067,z],[x+.073,shoe*.43,z],
            [x+.128,shoe+.029,z],[x+.102,shoe+.029,z],[x+.048,shoe*.43,z]].reverse() as Point[]
        }
        shell('armor',[leaf(a),leaf(b)],s)
        const rib=(z:number):Point[]=>{
          const x=edge(z)
          return [[x-.02,.045,z],[x+.031,.047,z],[x+.048,.112,z],[x-.022,.125,z]]
        }
        shell('armor',[rib(a),rib(b)],s)
        if(!far){
          for(const z of [a+.023,b-.023]){
            disc('steel',edge(z)+.039,.035,z,.009,.012,8,s,true)
            disc('steel',edge(z)+.009,.111,z,.011,.012,9,s)
            disc('trim',edge(z)+.009,.123,z,.005,.003,6,s)
          }
          // Overlapping backing rib at each change of cutting edge.
          const z=b-.025
          loft('steel',[[edge(z)-.089,-.015,.042,.023,z],
            [edge(z)-.054,-.041,.078,.024,z],[edge(z)+.013,shoe*.61,.1,.018,z]],s)
        }
      }
      for(let j=0;j<6;j++){
        const z=j*.071+.064, x=edge(z)
        loft('steel',[[x+.098,shoe,shoe+.033,.031,z],[x+.157,shoe-.013,shoe+.001,.029,z]],s)
      }
      tube('steel',.316,-.048,.219,.029,.14,s)
      tube('trim',.448,-.048,.219,.018,.085,s)
      // A triangular cheek protects the main hinge from a side impact.
      loft('armor',[[.281,-.052,.107,.023,.414],[.372,-.074,.142,.051,.469],
        [.419,shoe*.51,.133,.046,.517],[.474,shoe*.67,.06,.023,.56]],s)
      if(!far){
        block('steel',.401,.051,.481,.019,.041,.121,s,.2)
        disc('steel',.413,.073,.535,.017,.055,10,s,true)
        disc('trim',.469,.073,.535,.011,.012,8,s,true)
      }
      loft('steel',[[.294,-.139,.076,.062,.439],[.447,shoe*.81,.126,.037,.463],[.531,shoe,.107,.023,.476]],s)
      loft('armor',[[.313,-.102,.112,.052,.436],[.423,.035,.234,.043,.482],[.504,.128,.289,.037,.488],[.546,.144,.247,.035,.481]],s)
      loft('steel',[[.483,.166,.271,.031,.478],[.552,.194,.317,.029,.474],[.639,.129,.232,.021,.447],[.697,-.04,-.013,.006,.402]],s)
      // Overhead grapples fold against the face of the plow. The two
      // wrists share a shaft pattern, with a keeper on the outside.
      // Correct for the 3 m hull length and 2.256 m vertical envelope.
      const aspect=3/2.256
      for(const [x,y] of [[.363,.044],[.499,.214]]){
        const ring=(z:number,r:number,u=x,v=y,count=n):Point[]=>Array.from({length:count},(_,i)=>{
          const a=i*2*Math.PI/count
          return [u+r*Math.cos(a),v+r*aspect*Math.sin(a),z]
        })
        shell('steel',[ring(.421,.052),ring(.509,.052),ring(.519,.044)],s)
        shell('armor',[ring(.518,.041),ring(.531,.041),ring(.534,.037)],s)
        if(far)continue
        shell('recess',[ring(.533,.025),ring(.536,.025)],s)
        shell('trim',[ring(.534,.016,x,y,6),ring(.542,.016,x,y,6)],s)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3,u=x+.032*Math.cos(a),v=y+.032*aspect*Math.sin(a)
          shell('steel',[ring(.531,.004,u,v,6),ring(.537,.004,u,v,6)],s)
        }
      }
      if(!far){
        // Replaceable hardened edge and exposed connecting rod.
        loft('trim',[[.549,.19,.208,.018,.472],[.635,.116,.157,.026,.449],
          [.691,-.031,.002,.009,.404]],s)
        loft('steel',[[.371,.042,.096,.016,.49],[.399,.059,.124,.023,.516],
          [.454,.139,.186,.022,.52]],s)
        loft('trim',[[.445,.145,.179,.011,.52],[.488,.194,.225,.012,.519]],s)
        loft('armor',[[.542,.221,.291,.021,.49],[.565,.209,.299,.03,.486],
          [.606,.198,.259,.025,.473]],s)
      }
    }
  } else if(id==='siegeplat'){
    // The breech runs between two raised track beams with inboard buffers.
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
      // The aft crossmember takes the recoil load. The armored sills
      // follow the track returns, leaving a visible break between bogies.
      loft('steel',[[-.48,.067,.217,.064,.352],[-.378,.101,.296,.112,.373],[-.237,.104,.259,.104,.37]],s)
      loft('armor',[[-.474,.161,.24,.048,.342],[-.401,.215,.327,.095,.356],[-.269,.193,.3,.104,.372],[-.128,.142,.235,.061,.376]],s)
      tube('steel',-.432,.204,.239,.044,.191,s)
      tube('trim',-.243,.204,.239,.023,.142,s)
      block('armor',-.112,.094,.239,.049,.141,.077,s,.24)
      guards(s,-.421,-.067,.477,.165,4)
      guards(s,.073,.393,.464,.105,3)
      loft('armor',[[.061,.091,.192,.068,.374],[.176,.071,.221,.092,.388],[.357,.055,.174,.087,.366],[.472,.022,.102,.043,.334]],s)
      loft('team',[[.213,.182,.214,.077,.384],[.248,.165,.205,.078,.38]],s)
      grille(-.337,.32,.358,.091,.115,s)
      if(!far)for(const z of [.314,.386])tube('steel',-.493,.141,z,.026,.061,s)
      tube('steel',.23,.106,.217,.053,.142,s)
      tube('trim',.087,.106,.217,.025,.158,s)
      block('armor',.368,.035,.214,.041,.134,.107,s,.24)
      lamp(.441,.067,.34,s)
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
    aerial(h,-.299,.694,.88,far)
    if(!far){
      transom(h,-.523,.139)
      hatch(h,.448,.24,0)
    }
    for(const s of sides){
      // Two independently armored levels of axial stores between the side galleries.
      loft('armor',[[-.54,.033,.173,.071,.326],[-.437,.012,.29,.109,.355],[-.314,.031,.212,.097,.366],[.236,.009,.199,.113,.39],[.433,.016,.171,.089,.387],[.55,-.051,.081,.04,.289]],s)
      // An open waist between two armored magazines leaves the feed
      // conduits visible. The upper fairings follow the gallery stairs,
      // tapering back into the hull where the clip hoists pass below.
      loft('steel',[[-.395,.087,.314,.039,.37],[-.282,.069,.34,.081,.415],
        [-.165,.082,.306,.039,.398],[.091,.073,.278,.024,.408],[.251,.061,.342,.082,.407]],s)
      for(const [a,b,z] of [[-.41,-.092,.443],[.061,.304,.439]]){
        const c=(a+b)*.5
        loft('recess',[[a,.091,.298,.043,.381],[c,.059,.34,.101,z],[b,.118,.265,.047,.409]],s)
        for(const y of [.142,.254,.358]){
          loft('armor',[[a,y-.039,y-.016,.042,.39],[a+.064,y-.047,y+.004,.09,z],
            [c,y-.04,y+.012,.122,z],[b-.048,y-.039,y,.086,z-.011],[b,y-.051,y-.023,.043,.41]],s,.17)
        }
        // A pair of integral vertical armored doors protect the feed
        // motors. Their narrow joint falls on the projecting knuckle.
        for(const d of [-1,1]){
          const body=(t:number):Frame=>[c+d*t,.106,.332,.014,z+.119-t*.31]
          loft('steel',[body(.004),body(.072)].sort((u,v)=>u[0]-v[0]),s)
          if(!far)for(const y of [.181,.296]){
            block('armor',c+d*.033,y-.018,z+.118,.046,.043,.013,s,.19)
            disc('steel',c+d*.038,y+.02,z+.119,.007,.008,8,s)
          }
        }
        grille(c,.371,z,.078,.101,s)
        if(!far)for(const d of [-1,1]){
          const x=c+d*.051
          disc('steel',x,.356,z+.044,.011,.018,10,s)
          disc('trim',x,.374,z+.044,.005,.004,6,s)
          block('steel',x,.358,z,.012,.011,.102,s,.2)
        }
      }
      for(const y of [.169,.257]){
        disc('steel',-.197,y,.453,.029,.37,far?7:14,s,true)
        if(!far)for(const x of [-.151,-.098,.016,.081]){
          disc('steel',x,y,.453,.037,.022,12,s,true)
          disc('brass',x+.013,y,.453,.038,.004,12,s,true)
        }
      }
      loft('armor',[[.24,.012,.358,.081,.416],[.324,.008,.347,.107,.414],[.405,-.029,.217,.094,.405],[.526,-.048,.168,.063,.339],[.6,.066,.192,.022,.125]],s)
      loft('team',[[.248,.218,.24,.006,.498],[.323,.213,.236,.006,.521],[.396,.101,.122,.005,.503]],s)
      loft('steel',[[.357,.202,.226,.009,.227],[.47,.197,.222,.009,.19],[.665,.193,.212,.006,.049]],s)
      for(const x of [-.47,-.389])fan(x,.259,.127,.064,s)
      grille(.298,.351,.41,.066,.1,s)
      lamp(.542,.099,.28,s)
      if(!far){
        // The prow side is a stepped rangefinder housing. A folded
        // eyebrow shades the windows and a conduit returns to the bridge.
        loft('steel',[[.287,.095,.208,.016,.516],[.334,.074,.191,.021,.52],
          [.397,.041,.15,.019,.508],[.43,.039,.113,.021,.484]],s,.15)
        for(let j=0;j<4;j++){
          const x=.315+j*.023,y=.155-j*.014,z=.541-j*.0044
          block('recess',x,y-.037,z,.021,.058,.009,s,.12)
          block('glass',x,y-.026,z+.005,.015,.039,.005,s)
          block('trim',x,y+.016,z+.005,.02,.005,.013,s)
        }
        // The hydraulic feed doors slide in rails under the shoulder.
        // Flush handles span the middle of each door, clear of its seals.
        for(const [x,z] of [[-.251,.566],[.1825,.562]]){
          for(const y of [.127,.331]){
            disc('steel',x-.081,y,z-.007,.009,.162,10,s,true)
            for(const d of [-1,1])block('trim',x+d*.067,y-.009,z-.006,.008,.019,.023,s,.24)
          }
          for(const d of [-1,1]){
            const at=x+d*.022
            block('recess',at,.221,z-.002,.028,.06,.008,s,.16)
            for(const y of [.229,.266])block('steel',at,y,z+.003,.009,.007,.021,s)
            disc('trim',at,.232,z+.012,.004,.038,8,s)
          }
        }
      }
      mast(-.328,.459,.159,s)
      guards(s,-.512,-.335,.47,.139,2)
      if(!far){
        for(let i=0;i<6;i++){
          const x=.442+i*.037,z=.21-i*.028
          block('steel',x,.196,z,.006,.046,.009,s)
        }
        loft('trim',[[.44,.239,.244,.003,.21],[.628,.239,.244,.003,.069]],s,0)
      }
    }
  } else if(id==='citadel'){
    return redoubt(h,far,weapons)
  }
  const [x,y]=turretBeds[id]
  disc('steel',x,y-.127,0,.181,.089,n)
  disc('armor',x,y-.038,0,.17,.038,n)
  disc('steel',x,y,0,.153,.013,n)
}
