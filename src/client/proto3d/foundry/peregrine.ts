import { projectorWorks } from './projectorWorks.ts'
import { Vector3 } from 'three'
import { makeShell,type Frame } from './hulls.ts'
import { rotaryTools } from './rotaryTools.ts'

// The sight, counterweight and fork traverse together. Only the coil
// pitches on the transverse trunnions. The ceramic high-voltage sleeves
// travel with the projector. The return rails stay on the pitch cradle.
export function peregrine(far:boolean) {
  const trunnion=new Vector3(.153,.062,0)
  const reach=.383
  const d=makeShell(far), y=makeShell(far)
  const {pod,jacket,shaft,lens}=rotaryTools(d.tools,far)
  const {disc,grille}=d.tools
  const n=far?10:22
  // The drum locks inside the forward socket. A narrow service
  // channel between the opposed shoes stays clear of the sight.
  disc('steel',0,-.031,0,.118,.025,n)
  disc('recess',0,-.013,0,.135,.031,n)
  if(!far){
    disc('steel',0,-.008,0,.137,.013,n)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9
      disc('steel',.127*Math.cos(a),.014,.127*Math.sin(a),.004,.008,6)
    }
  }
  disc('steel',0,.012,0,.117,.027,n)
  const breech:Frame[]=[[-.224,.013,.054,.049],[-.156,.001,.107,.083],
    [-.063,.009,.138,.11],[.017,.016,.149,.113],[.064,.003,.129,.098],[.087,.017,.084,.067]]
  pod('steel',breech,1,.67,far?8:18)
  jacket('armor',breech.slice(0,4),-.876,.876,1,.005,.67)
  jacket('armor',breech.slice(2),1.987,4.288,1,.004,.67)
  const sight:Frame[]=[[-.082,.102,.141,.039],[-.021,.116,.167,.059],
    [.052,.108,.174,.058],[.093,.104,.151,.042],[.111,.114,.137,.028]]
  pod('steel',sight,1,.52,far?6:12)
  jacket('armor',sight.slice(0,4),-1.017,1.017,1,.005,.52)
  if(!far){
    lens(.108,.128,.01,.018)
    lens(.104,.124,-.021,.009)
    grille(-.129,.123,0,.071,.089,1)
    disc('steel',-.036,.156,0,.027,.013,14)
    disc('trim',-.036,.166,0,.014,.006,12)
  }
  for(const s of [-1,1]){
    const shoulder:Frame[]=[[-.196,.021,.072,.017,.059],[-.151,.013,.10,.028,.092],
      [-.081,.006,.114,.039,.102],[-.004,.007,.124,.026,.119],
      [.074,.009,.122,.034,.114],[.137,.015,.099,.025,.104],
      [.176,.032,.084,.021,.099],[.189,.048,.063,.01,.095]]
    pod('steel',shoulder,s,.67,far?6:14)
    jacket('armor',shoulder.slice(3,7),-.719,1.282,s,.006,.67)
    jacket('armor',shoulder.slice(1,4),-.422,1.462,s,.005,.67)
    jacket('team',shoulder.slice(2,4),-.404,.231,s,.007,.67)
    const pin=(z:number):[number,number,number]=>[trunnion.x,trunnion.y,z]
    shaft('steel',pin(.056),pin(.127),.033,s,n)
    if(!far){
      shaft('trim',pin(.126),pin(.134),.026,s,16)
      shaft('recess',pin(.133),pin(.14),.02,s,16)
      shaft('armor',pin(.138),pin(.145),.012,s,8)
      shaft('steel',[-.141,.079,.11],[-.071,.097,.134],.009,s)
      shaft('trim',[-.088,.094,.13],[-.017,.093,.133],.005,s)
      shaft('steel',[-.018,.07,.138],[.067,.074,.142],.009,s)
      shaft('steel',[.067,.074,.142],[.132,.055,.123],.009,s)
      shaft('trim',[.066,.09,.14],[.119,.075,.128],.004,s)
      for(let j=0;j<4;j++){
        const x=-.16+.018*j
        shaft('steel',[x,.029,.128+j*.005],[x+.013,.085,.119+j*.006],.005,s,6)
      }
    }
    const arm:Frame[]=[[-.063,-.014,.019,.01,.056],[-.014,-.042,.045,.023,.057],
      [.034,-.049,.049,.018,.059],[.077,-.041,.043,.016,.057],
      [.12,-.022,.033,.013,.053],[.254,-.024,.025,.011,.053],
      [.319,-.018,.017,.009,.048],[.355,-.01,.01,.006,.038]]
    const rail=rotaryTools(y.tools,far)
    rail.pod('steel',arm,s,.67,far?6:12)
    rail.jacket('armor',arm.slice(1,5),-.967,1.49,s,.004,.67)
    rail.shaft('steel',[.063,-.026,.061],[.283,-.023,.057],.007,s,far?5:8)
    if(far)continue
    rail.shaft('trim',[.059,.022,.068],[.284,.019,.056],.005,s,8)
    rail.shaft('steel',[.231,.018,.059],[.336,.01,.046],.009,s,8)
    rail.shaft('trim',[.11,.021,.066],[.219,.019,.06],.005,s,8)
    for(const x of [.123,.229,.296]){
      rail.shaft('steel',[x,-.023,.058],[x+.005,.02,.061],.006,s,7)
      rail.shaft('trim',[x,.002,.056],[x,.002,.068],.005,s,7)
    }
  }
  return {deck:d.finish(),yoke:y.finish(),projector:inductor(far,reach*1000),trunnion,reach}
}

// Insulated interrupter between the return rails. Only the two short
// radial shoes move during run-up. The discharge stays on the bore axis.
function inductor(far:boolean,lip:number) {
  const {section,slide}=projectorWorks(far)
  const w=section(slide)
  w.turn('blued',0,0,[[-55,0],[-54,35],[-43,42],[59,42],[72,33],[279,31],[282,37],[294,37],[309,24]],24)
  w.band('titanium',0,0,59,76,44,3,28)
  w.band('ceramic',0,0,76,113,37,3,24)
  w.band('ceramic',0,0,247,281,37,3,24)
  if(far){
    w.band('copper',0,0,113,248,36,3,21)
  }else{
    // A single unbroken winding. Both ends disappear into the bus bars
    // on the service side instead of closing each turn into a washer.
    const turns=10, n=turns*18
    const wire=Array.from({length:n+1},(_,i):[number,number,number]=>{
      const a=i*Math.PI*2*turns/n
      return [105+151*i/n,35*Math.cos(a),35*Math.sin(a)]
    })
    w.conduit('copper',4.2,wire,n)
    w.band('carbide',0,0,111,247,32,2,26)
    for(const x of [84,97,259,272])w.band('ceramic',0,0,x,x+7,40,2,24)
    for(const s of [-1,1]){
      const m=w.sides(s)
      m.rod('titanium',[69,22,34],[292,20,30],4,3,9)
      m.rod('machined',[66,22,34],[104,22,34],5,5,9)
      m.rod('carbide',[105,22,34],[119,22,34],5,5,7)
      m.rod('carbide',[251,20,31],[265,20,31],5,5,7)
      m.rod('machined',[265,20,31],[289,20,30],5,5,9)
      m.stock('blued',[[72,-24,-18,10,30],[117,-33,-22,13,27],
        [202,-34,-28,12,25],[264,-29,-21,10,26],[282,-25,-18,9,28]],.13)
    }
  }
  w.turn('titanium',0,0,[[278,32],[283,42],[292,43],[305,39],[317,35],[320,29],[335,29],[349,26]],26)
  w.band('blued',0,0,299,310,41,2,26)
  // A cup-shaped carbon counterelectrode faces a central arc pin.
  // The rim is non-luminous and remains the observed exit at both LODs.
  w.turn('carbide',0,0,far?[[338,28],[364,34],[lip,28],[lip,22],[355,19]]:
    [[332,24],[342,31],[358,33],[369,32],[lip-2,29],[lip,27],[lip,22],[375,21],[353,19]],32)
  w.turn('ceramic',0,0,[[354,20],[360,20],[363,16],[359,12]],24)
  w.turn('machined',0,0,[[319,0],[322,14],[354,13],[359,9],[364,7],[365,0]],20)
  if(!far){
    const bell=w.turn('titanium',0,0,[[375,21],[369,20],[361,19],[359,14]],29)
    bell.userData.excited=0x738cff
    bell.userData.spill=[360,376]
    const spark=w.turn('glass',0,0,[[361,13],[364,11],[368,7],[370,4],[371,0]],24)
    spark.userData.excited=0x727eff
    spark.userData.aperture=.013
    w.band('machined',0,0,371,377,32,1,32)
    w.band('copper',0,0,347,364,33,2,28)
    w.band('ceramic',0,0,314,335,34,3,28)
    w.band('blued',0,0,335,344,36,2,28)
    for(const s of [-1,1]){
      const shunt=section(slide,[5,.013,0,0])
      const a=s===1?0:Math.PI
      shunt.casing('blued',0,0,a,1.41,[[286,43],[294,47],[322,46],[350,36],[345,34],[318,38]],0,10)
      shunt.casing('titanium',0,0,a,.87,[[299,46],[306,48],[325,46],[343,40],[332,40],[312,45]],0,7)
      shunt.rod('carbide',[313,s*46,0],[313,s*49,0],5,4,10)
      shunt.rod('machined',[313,s*49,0],[313,s*50,0],2.5,2,6)
      shunt.seal()
      w.casing('carbide',0,0,a,.91,[[149,38],[154,42],[201,43],[216,40],[215,38]],-10,8)
      w.rod('copper',[124,s*36,0],[285,s*40,0],2,3,9)
    }
  }
  w.seal()
  return slide
}
