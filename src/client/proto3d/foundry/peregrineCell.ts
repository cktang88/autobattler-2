import type {Tooling} from './platforms.ts'
import type {Frame,Point} from './hulls.ts'
import {liftDuct,peregrineDuct} from './impeller.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'
import {peregrineVectoring} from './peregrineFlow.ts'

// The battery rides a shallow H-frame. Two aft fans and two bow lift
// slots bracket the mass of the power cell. A flush aft shackle leaves
// the full upper hemisphere open to the independently traversing gun.
function saddle(t:Tooling,far:boolean,s:number){
  const {disc}=t
  const {pod,jacket,shaft,foil,nozzle}=aircraftSkin(t,far)
  liftDuct(t,peregrineDuct,1,s,far)
  const spine:Frame[]=[[-.544,.009,.102,.041,.165],[-.477,-.046,.151,.068,.164],
    [-.392,-.059,.181,.055,.164],[-.271,-.07,.188,.048,.16],
    [-.153,-.058,.175,.081,.16],[-.081,-.028,.168,.093,.202]]
  pod('steel',spine,s,.68,far?8:16)
  jacket('armor',spine.slice(1,5),-.85,1.276,s,.006,.68)
  // Outlets face aft. A tapered fence behind each fan masks the
  // downwash from the exhaust jet at low forward speed.
  nozzle(-.581,.061,.159,.043,.054,s)
  foil([[.148,-.489,-.327,.068,.04],[.251,-.534,-.388,.088,.039],
    [.363,-.561,-.454,.136,.032],[.462,-.534,-.48,.177,.013]],s,'tail')
  const finger:Frame[]=[[-.558,.105,.131,.009,.412],[-.528,.078,.151,.038,.38],
    [-.482,.016,.159,.042,.354],[-.456,-.011,.092,.035,.331]]
  pod('steel',finger,s,.62,far?6:12)
  jacket('team',finger.slice(1,3),-.584,1.121,s,.004,.62)
  const clevis:Frame[]=[[-.149,-.015,.114,.036,.274],[-.069,-.056,.174,.081,.327],
    [.026,-.039,.169,.075,.342],[.197,-.036,.13,.046,.313]]
  pod('steel',clevis,s,.57,far?6:14)
  jacket('armor',clevis.slice(1),-.981,.853,s,.005,.57)
  if(far)return
  peregrineVectoring(t,s)
  jacket('recess',spine.slice(1,3),-.297,.676,s,.009,.68)
  for(let i=0;i<4;i++){
    const x=-.459+.017*i,y=.158+i*.006
    shaft('steel',[x,y,.139],[x,y-.002,.199],.005,s,7)
  }
  // Bolt-on trunnions and an exposed torque link. Leave the vanes
  // accessible from above and keep the lower exit equally clear.
  for(const [x,z,y] of [[-.468,.337,.126],[-.111,.311,.124]]){
    disc('steel',x,y-.019,z,.029,.046,16,s)
    disc('trim',x,y+.026,z,.021,.005,16,s)
    disc('recess',x,y+.031,z,.014,.004,12,s)
    disc('armor',x,y+.035,z,.01,.004,8,s)
  }
  shaft('steel',[-.487,.159,.34],[-.431,.119,.229],.012,s)
  shaft('trim',[-.464,.147,.307],[-.45,.135,.271],.013,s)
  shaft('steel',[-.098,.108,.421],[.082,.079,.394],.016,s)
  shaft('trim',[-.082,.11,.417],[-.001,.094,.405],.009,s)
  shaft('steel',[-.09,.108,.425],[-.029,.137,.344],.012,s)
  shaft('steel',[-.136,.117,.28],[-.08,.146,.192],.017,s)
}

// A slotted, swept bow with built-in split thrust vanes. The dark
// grille extends down the inboard shoulder, opposed to the upper
// surface's smooth leading edge over the phased array.
function outrigger(t:Tooling,far:boolean,s:number){
  const {disc,grille}=t
  const {pod,jacket,shaft,lens,foil}=aircraftSkin(t,far)
  const ramp:Frame[]=[[-.151,.038,.115,.021,.24],[-.083,-.026,.18,.097,.237],
    [.042,-.099,.211,.136,.247],[.177,-.12,.219,.147,.221],
    [.307,-.117,.183,.132,.213],[.437,-.09,.141,.094,.219],
    [.509,-.058,.098,.067,.203],[.557,-.013,.063,.031,.183]]
  pod('steel',ramp,s,.72,far?8:18)
  jacket('armor',ramp.slice(1,7),-.943,.761,s,.006,.72)
  jacket('armor',ramp.slice(2,6),1.871,3.049,s,.003,.72)
  jacket('team',ramp.slice(5),-.934,.743,s,.007,.72)
  const prow:Frame[]=[[.083,-.084,.02,.058,.299],[.179,-.139,.008,.074,.272],
    [.316,-.151,.003,.093,.236],[.438,-.127,.009,.089,.218],
    [.532,-.081,.019,.056,.206],[.569,-.032,.007,.021,.192]]
  pod('steel',prow,s,.66,far?6:14)
  jacket('armor',prow.slice(2),1.704,3.701,s,.006,.66)
  const chine:Frame[]=[[-.011,.046,.137,.034,.331],[.068,.019,.159,.039,.364],
    [.207,.018,.167,.054,.382],[.309,.012,.136,.054,.325],
    [.403,-.019,.091,.042,.286],[.477,-.024,.046,.026,.266],
    [.561,-.031,-.008,.008,.229]]
  pod('steel',chine,s,.65,far?6:12)
  jacket('armor',chine.slice(0,3),-.627,1.013,s,.006,.65)
  jacket('armor',chine.slice(3),-.721,1.14,s,.006,.65)
  jacket('armor',chine.slice(2,4),-.284,1.126,s,.004,.65)
  // A passive array in each raked wing end. The bright leading
  // edge doubles as the tactical ID stripe at formation distance.
  foil([[.269,.029,.357,.109,.042],[.367,.007,.319,.074,.039],
    [.452,-.016,.235,.038,.024],[.549,-.008,.147,.037,.018],
    [.586,.014,.08,.068,.01]],s,'main',[.591,.807])
  const end:Frame[]=[[-.023,.012,.047,.008,.576],[.024,.008,.085,.019,.575],
    [.073,.019,.082,.017,.571],[.134,.027,.061,.012,.56],[.16,.032,.051,.009,.552]]
  const scanner=(b:Tooling)=>{
    const head=aircraftSkin(b,far)
    head.pod('steel',end,s,.81,far?6:12)
    head.jacket('armor',end.slice(1,4),-.812,1.463,s,.005,.81)
    head.lens(.159,.04,.553,.009,s)
  }
  if(far)scanner(t)
  else{
    disc('steel',.051,.021,.565,.026,.049,14,s)
    disc('trim',.051,.068,.565,.02,.006,14,s)
    flightHinge(t,'idle','xz',.051,s*.565,s*.356,scanner)
  }
  // The forward engine intake shares a fixed sill with the leading
  // edge. The intake shutter group animates with the other coolers.
  const trunk:Frame[]=[[.09,.159,.198,.028,.273],[.158,.147,.225,.066,.279],
    [.219,.161,.226,.071,.274],[.293,.141,.203,.071,.266],
    [.357,.113,.186,.063,.252],[.428,.081,.135,.049,.232],[.453,.077,.116,.031,.224]]
  pod('steel',trunk,s,.53,far?6:12)
  jacket('recess',trunk.slice(1,5),-.715,.478,s,.004,.53)
  jacket('armor',trunk.slice(4),-.986,1.144,s,.006,.53)
  if(far)return
  grille(.182,.231,.269,.074,.071,s)
  const pump:Frame[]=[[-.076,.119,.17,.019,.313],[-.029,.156,.197,.059,.295],
    [.042,.143,.222,.066,.289],[.092,.165,.221,.056,.279],[.13,.167,.213,.029,.277]]
  pod('steel',pump,s,.57,14)
  jacket('armor',pump.slice(1,4),-.684,.816,s,.006,.57)
  jacket('recess',pump.slice(0,2),-.573,.717,s,.009,.57)
  // Locking lugs on the removable panel and the cooling line under
  // its outboard sill. Follow the same curve as the intake trunk.
  for(const [x,y,z] of [[-.011,.197,.32],[.068,.22,.312],[.366,.171,.282]]){
    disc('steel',x,y-.016,z,.009,.018,10,s)
    disc('trim',x,y+.001,z,.005,.005,8,s)
  }
  shaft('steel',[.024,.176,.356],[.146,.162,.376],.009,s)
  shaft('trim',[.063,.173,.363],[.121,.166,.373],.006,s)
  shaft('steel',[.251,.128,.394],[.362,.097,.329],.009,s)
  shaft('trim',[.321,.131,.354],[.382,.099,.311],.004,s)
  // Downward-canted rear vanes feed the fan inlet. The lower nozzle
  // projects below the chine and its splitters continue across it.
  for(const d of [-1,1]){
    const runner:Frame[]=trunk.slice(1,6).map(([x,,y,,z])=>[x,y-.041,y+.007,.013,z!+d*.051])
    pod('armor',runner,s,.73,10)
    jacket('trim',runner.slice(1,4),-.203,.331,s,.002,.73)
  }
  for(let i=0;i<5;i++){
    const a=.239+i*.021,y=.226-i*.006,z=.274-i*.003
    const vane=(k:number):Point[]=>[[a-.003,y-.008,z+k],[a+.014,y-.004,z+k],
      [a+.013,y+.005,z+k],[a-.003,y+.003,z+k]]
    flightHinge(t,'load','xy',a,y,.694,b=>b.shell('armor',[vane(-.047),vane(.043)],s))
  }
  const exit:Frame[]=[[.22,-.136,-.051,.029,.261],[.272,-.168,-.041,.061,.246],
    [.373,-.169,-.041,.065,.223],[.448,-.129,-.031,.039,.216]]
  pod('steel',exit,s,.51,12)
  jacket('recess',exit.slice(1,3),2.377,3.935,s,.007,.51)
  for(let i=0;i<4;i++){
    const x=.274+i*.028,z=.248-i*.006
    shaft('steel',[x,-.169,z-.054],[x,-.169,z+.052],.008,s,8)
  }
  // Dark visor, protected forward-looking radar and two recessed
  // optical channels. There are no forward-facing tail lights.
  const eye:Frame[]=[[.43,-.026,.097,.036,.202],[.513,-.052,.074,.069,.203],
    [.56,-.032,.048,.054,.196],[.576,-.021,.037,.042,.191]]
  pod('recess',eye,s,.67,14)
  jacket('armor',eye.slice(1),1.016,1.636,s,.005,.67)
  lens(.574,.009,.177,.021,s,true)
  lens(.573,.012,.216,.012,s)
  shaft('steel',[.358,.136,.327],[.481,.023,.29],.01,s)
  shaft('trim',[.413,.089,.313],[.46,.046,.301],.005,s)
  for(const [x,z,y] of [[.373,.303,.139],[.456,.25,.128],[.068,.382,.157]]){
    disc('steel',x,y-.03,z,.013,.026,10,s)
    disc('trim',x,y-.004,z,.009,.005,8,s)
    disc('recess',x,y,z,.005,.003,6,s)
  }
}

export function peregrineCell(t:Tooling,far:boolean,forwardCoil:boolean){
  const {disc,grille}=t
  const {pod,jacket,greenhouse,shaft,lens}=aircraftSkin(t,far)
  const keel:Frame[]=[[-.506,.029,.126,.061],[-.417,-.011,.173,.137],
    [-.198,-.095,.191,.165],[-.071,-.126,.223,.219],[.144,-.104,.23,.212],
    [.282,-.052,.178,.164],[.367,-.026,.123,.109],[.39,.012,.076,.066]]
  pod('steel',keel,1,.69)
  jacket('armor',keel.slice(1,5),-1.064,1.064,1,.005,.69)
  jacket('armor',keel.slice(2,7),2.092,4.191,1,.007,.69)
  // An armoured rangefinder occupies the open centre of the prow,
  // between the two downward thruster shoes.
  const visor:Frame[]=[[.117,.115,.223,.081],[.203,.082,.234,.096],
    [.287,.039,.191,.109],[.365,.032,.158,.09],[.421,.031,.096,.051]]
  pod('steel',visor,1,.66,far?6:12)
  jacket('armor',visor.slice(1,4),-.968,.968,1,.006,.66)
  const face:Frame[]=[[.342,.06,.132,.071],[.391,.041,.124,.085],
    [.424,.047,.097,.057],[.431,.052,.089,.043]]
  pod('glass',face,1,.55,far?6:12)
  jacket('armor',face.slice(1),-1.071,1.071,1,.005,.55)
  if(!far){
    for(const s of [-1,1]){
      shaft('steel',[.246,.201,.089],[.34,.156,.079],.008,s)
      shaft('trim',[.337,.157,.082],[.396,.123,.059],.004,s)
    }
    grille(.312,.188,0,.067,.098,1)
  }
  const focus=forwardCoil?.178:0
  const n=far?12:32
  const shield:Frame[]=[[-.472,.09,.15,.052],[-.403,.087,.177,.105],
    [-.272,.112,.221,.154],[-.198,.129,.237,.164],[-.094,.128,.222,.155]]
  pod('steel',shield,1,.65,far?8:16)
  jacket('armor',shield.slice(0,4),-.873,.873,1,.005,.65)
  // The single-coil version carries a tandem observer behind the
  // gun. The other fits use an uncrewed fire-control blister.
  if(forwardCoil){
    greenhouse([[-.357,.149,.222,.089],[-.282,.192,.318,.131],
      [-.19,.184,.36,.163],[-.131,.188,.364,.169],[-.06,.188,.31,.151],
      [-.021,.163,.276,.097],[.028,.144,.226,.069]],[1,3,5],true)
    const cap:Frame[]=[[-.417,.14,.209,.041],[-.298,.196,.321,.091],
      [-.207,.305,.369,.113],[-.113,.347,.377,.103],[-.071,.311,.342,.077]]
    pod('armor',cap,1,.65,far?6:16)
    jacket('steel',cap.slice(1,3),-.711,.711,1,.005,.65)
    if(!far){
      for(const s of [-1,1]){
        const sill:Frame[]=[[-.357,.168,.201,.009,.079],[-.272,.161,.213,.019,.128],
          [-.129,.152,.219,.023,.163],[-.049,.168,.209,.021,.137],[.026,.186,.219,.017,.074]]
        pod('steel',sill,s,.57,10)
        jacket('armor',sill.slice(1,4),-.612,1.261,s,.006,.57)
        shaft('steel',[-.288,.237,.136],[-.245,.313,.095],.01,s)
        shaft('steel',[-.169,.206,.169],[-.109,.265,.162],.007,s)
        shaft('trim',[-.181,.25,.161],[-.131,.261,.168],.004,s)
      }
      disc('steel',-.153,.366,0,.061,.012,18)
      disc('armor',-.153,.376,0,.053,.008,18)
      shaft('trim',[-.169,.384,-.024],[-.169,.384,.024],.003)
      grille(-.224,.352,0,.043,.058,1)
    }
  }else{
    const blister:Frame[]=[[-.429,.137,.174,.041],[-.354,.121,.214,.093],
      [-.275,.157,.238,.112],[-.203,.147,.234,.119],[-.156,.116,.218,.073]]
    pod('armor',blister,1,.64,far?6:16)
    jacket('steel',blister.slice(2),-.731,.731,1,.004,.64)
    if(!far)grille(-.273,.244,0,.091,.129,1)
  }
  const r=forwardCoil?.098:.141
  disc('steel',focus,.153,0,r*1.21,.084,n)
  disc('recess',focus,.227,0,r*1.117,.024,n)
  disc('armor',focus,.25,0,r*.998,.017,n)
  for(const s of [-1,1]){
    saddle(t,far,s)
    outrigger(t,far,s)
    if(far)continue
    const panel:Frame[]=[[-.407,.064,.162,.036,.131],[-.308,.022,.199,.04,.154],
      [-.226,.047,.205,.033,.167],[-.163,.086,.198,.042,.176]]
    pod('steel',panel,s,.57,12)
    jacket('armor',panel.slice(1),-.491,1.12,s,.005,.57)
    shaft('steel',[-.388,.147,.165],[-.203,.185,.187],.008,s)
    shaft('trim',[-.329,.161,.178],[-.235,.179,.189],.005,s)
    lens(.426,.072,.022,s===1?.017:.01,s)
    disc('steel',.042,-.101,.095,.058,.041,18,s)
  }
  if(!far){
    disc('steel',focus,.262,0,r*.881,.011,n)
    disc('trim',focus,.27,0,r*.857,.005,n)
  }
}
