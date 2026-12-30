import { Vector3 } from 'three'
import { makeShell,type Frame } from './hulls.ts'
import { rotaryTools } from './rotaryTools.ts'

// The sight, counterweight and fork traverse together. Only the coil
// pitches on the transverse trunnions. The ceramic high-voltage sleeves
// travel with the projector. The return rails stay on the pitch cradle.
export function peregrine(far:boolean) {
  const trunnion=new Vector3(.153,.062,0)
  const reach=.383
  const d=makeShell(far), y=makeShell(far), p=makeShell(far)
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
  const tube=(tag:Parameters<typeof disc>[0],x:number,end:number,r:number,subdiv=n)=>
    p.tools.disc(tag,x,0,0,r,end-x,subdiv,1,true)
  tube('recess',-.055,.367,.033)
  tube('steel',-.043,.079,.042)
  const turns=far?4:12
  for(let i=0;i<turns;i++){
    const x=.084+i*.203/turns
    tube('brass',x,x+.15/turns,.038,far?8:16)
  }
  for(const x of [.068,.276,.326])tube('steel',x,x+.022,.044)
  tube('trim',.297,.327,.036)
  tube('steel',.345,.377,.034)
  if(!far){
    for(const x of [.063,.095,.173,.269,.31,.359])tube('steel',x,x+.008,.041,16)
    tube('trim',.37,.378,.033,20)
  }
  tube('recess',.377,.38,.024)
  tube('heat',.38,reach,.01)
  return {deck:d.finish(),yoke:y.finish(),projector:p.finish(),trunnion,reach}
}
