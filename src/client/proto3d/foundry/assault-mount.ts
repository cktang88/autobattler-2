import {makeShell,type Point} from './hulls.ts'
import {coachwork} from './coachwork.ts'

// The projector is fed from both sides of the breech. The drums, couplers
// and optics are on the race. Only the middle section nods on its two pins.
export function assaultMount(far:boolean,width:number,axis:number,kind:string) {
  const {tools,finish}=makeShell(far)
  const {rod,plate,fixing}=coachwork(tools,far)
  const {disc,block,loft,grille}=tools
  const n=far?10:28, gap=width*.5, axle=.082
  const hot=kind==='plasmaorb'||kind==='heatray'
  const up:Point=[0,1,0], out:Point=[0,0,1]
  // Only the lower step is a full circle. The opposing rails form a
  // throat wide enough for the pitch case, even with the gun depressed.
  disc('steel',0,-.012,0,.269,.057,2*n)
  disc('steel',0,.035,0,.347,.071,2*n)
  disc('recess',0,.103,0,.334,.012,2*n)
  if(!far)disc('trim',0,.094,0,.341,.009,2*n)
  for(const s of [-1,1]){
    const z=gap+.293
    loft('steel',[[-.492,.137,.191,.092,z-.049],[-.391,.113,.256,.161,z-.073],
      [-.188,.103,.271,.211,z-.051],[.136,.105,.221,.196,z-.039],
      [.401,.137,.214,.147,z-.055],[.512,.148,.182,.075,z-.116]],s,.27)
    // Split yoke and oil bath. The transverse shaft shows through the
    // clear strip between the central gun and the outboard pressure cell.
    rod('recess',[axle,axis,gap-.024],[axle,axis,z],.101,s,n)
    rod('steel',[axle,axis,gap+.047],[axle,axis,z],.142,s,n)
    rod('armor',[axle,axis,gap+.077],[axle,axis,gap+.121],.135,s,n)
    block('steel',axle,.126,gap+.102,.224,.14,.103,s,.18)
    // Cylindrical fuel tanks on the two flame jets. Energy weapons
    // replace the forward tank halves with shrouded heat exchangers.
    const cy=axis+.026
    const fore=hot?.048:.232
    const a=z+.032
    rod('steel',[-.54,cy,a],[fore+.1,cy,a],.104,s,n)
    rod('recess',[-.489,cy,a],[fore+.053,cy,a],.144,s,n)
    rod('armor',[-.431,cy,a],[fore,cy,a],.148,s,n)
    rod('armor',[-.476,cy,a],[-.431,cy,a],.119,s,n,.148)
    rod('steel',[fore,cy,a],[fore+.059,cy,a],.144,s,n,.111)
    for(const u of [-.374,fore-.097]){
      disc('steel',u,cy,a,.156,.044,n,s,true)
      if(far)continue
      disc('trim',u+.012,cy,a,.159,.008,n,s,true)
      block('steel',u+.021,.194,a+.136,.069,.103,.053,s,.175)
      fixing([u+.021,.264,a+.164],out,.013,s)
      rod('steel',[u+.022,cy+.136,a+.074],[u+.022,.301,a+.155],.01,s)
    }
    disc('recess',-.559,cy,a,.123,.048,n,s,true)
    disc('steel',-.573,cy,a,.084,.048,n,s,true)
    disc('recess',-.58,cy,a,.06,.015,n,s,true)
    if(hot){
      loft('steel',[[.084,.17,.397,.118,a],[.179,.15,.445,.152,a],
        [.286,.161,.422,.15,a],[.39,.171,.347,.113,a-.051]],s,.22)
      loft('armor',[[.114,.336,.436,.122,a],[.157,.353,.462,.137,a],
        [.281,.331,.447,.13,a],[.335,.289,.399,.125,a-.029]],s,.193)
      grille(.207,.462,a,.132,.154,s)
      if(!far){
        block('recess',.202,.234,a+.151,.174,.104,.012,s)
        for(let i=0;i<7;i++){
          const x=.128+.022*i
          rod('steel',[x,.232,a+.159],[x+.024,.34,a+.159],.008,s,6)
        }
      }
    }
    // A narrow deflector wraps the lower outside quarter of each tank
    // then folds inward to protect the optics on the front of the saddle.
    loft('steel',[[-.463,.124,.204,.052,a+.094],[-.266,.103,.243,.081,a+.119],
      [.177,.121,.241,.09,a+.129],[.358,.122,.253,.107,a+.07],
      [.55,.156,.281,.063,a-.13]],s,.165)
    loft('armor',[[-.46,.151,.184,.046,a+.126],[-.296,.112,.242,.062,a+.161],
      [.03,.123,.222,.058,a+.177],[.232,.13,.273,.069,a+.158]],s,.185)
    loft('armor',[[.242,.13,.278,.07,a+.155],[.326,.129,.314,.102,a+.099],
      [.448,.14,.306,.113,a+.006],[.571,.145,.222,.061,a-.12]],s,.21)
    loft('team',[[.309,.302,.314,.077,a+.111],[.377,.301,.325,.079,a+.061]],s,.1)
    loft('recess',[[.397,.175,.232,.074,a-.109],[.578,.162,.218,.058,a-.142]],s,.125)
    block('glass',.574,.176,a-.142,.02,.034,.093,s,.12)
    block('light',.584,.189,a-.151,.007,.007,.046,s)
    if(far)continue
    // Bent supply pipe follows the slope of the cheek. A break in
    // the guard keeps the isolation joint accessible from outside.
    const q=a+.115
    rod('steel',[-.446,cy+.019,q],[-.386,cy+.078,q+.02],.02,s,12)
    rod('steel',[-.386,cy+.078,q+.02],[-.296,cy+.078,q+.02],.014,s,12)
    rod('steel',[fore-.11,cy+.078,q+.02],[fore-.002,cy+.078,q+.02],.014,s,12)
    rod('trim',[-.299,cy+.078,q+.02],[fore-.117,cy+.078,q+.02],.012,s,10)
    rod('steel',[fore-.002,cy+.078,q+.02],[fore+.053,cy-.012,q+.029],.017,s,12)
    rod('steel',[fore+.053,cy-.012,q+.029],[fore+.056,cy-.07,q+.029],.021,s)
    for(const u of [-.307,fore-.126]){
      rod('steel',[u,cy+.078,q+.02],[u+.026,cy+.078,q+.02],.024,s,10)
      rod('steel',[u,cy+.095,q+.013],[u,cy+.094,a+.088],.011,s,8)
    }
    // Replaceable upper guard spans only the center of the canister.
    // Keep the full circular profile at both of the clamping bands.
    const end=fore-.111
    const mid=(-.307+end)/2
    loft('steel',[[-.307,cy+.108,cy+.152,.069,a],[mid,cy+.093,cy+.163,.088,a],
      [end,cy+.108,cy+.152,.07,a]],s,.17)
    loft('armor',[[-.291,cy+.138,cy+.16,.062,a],[mid,cy+.135,cy+.17,.074,a],
      [end-.009,cy+.138,cy+.16,.063,a]],s,.19)
    for(const u of [-.265,end-.024])for(const d of [-1,1])
      fixing([u,cy+.164,a+d*.046],up,.007,s)
    // Aft manifold, isolation valve, and a pair of separately clamped
    // hard lines. They terminate on the fixed side of the shaft.
    disc('trim',-.588,cy,a,.037,.013,8,s,true)
    const b=gap+.117
    rod('steel',[-.497,cy,a],[-.497,cy,b],.052,s,16)
    for(const d of [-1,1]){
      const v=cy+d*.046
      rod('steel',[-.501,v,b+.061],[-.417,v,b-.01],.021,s,12)
      rod('trim',[-.419,v,b-.01],[-.053,v,b-.01],.016,s,12)
      rod('steel',[-.068,v,b-.01],[-.019,axis,b-.01],.024,s,12)
      disc('steel',-.35,v,b-.01,.027,.047,12,s,true)
      disc('steel',-.17,v,b-.01,.027,.029,12,s,true)
    }
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3
      fixing([axle+.106*Math.sin(angle),axis+.106*Math.cos(angle),gap+.123],out,.01,s)
    }
    const wall=a+.219
    plate('steel',[[-.278,.16,wall],[-.212,.207,wall],[.087,.204,wall],
      [.125,.161,wall],[.024,.136,wall],[-.187,.133,wall]],out,.019,s,.009)
    for(let i=0;i<3;i++){
      const x=-.156+i*.043
      block('recess',x,.151,wall+.02,.032,.037,.009,s)
      rod('steel',[x-.008,.151,wall+.026],[x+.01,.189,wall+.026],.006,s,6)
    }
    for(const x of [-.195,.028])fixing([x,.174,wall+.02],out,.011,s)
    for(const d of [-1,1])fixing([.328,.313,a+.101+d*.063],up,.009,s)
    disc('steel',.415,.271,a-.116,.064,.088,n,s,true)
    disc('recess',.498,.271,a-.116,.049,.013,n,s,true)
    disc('glass',.508,.271,a-.116,.037,.011,n,s,true)
    disc(s===1?'heat':'light',.517,.27,a-.116,.016,.006,12,s,true)
    rod('steel',[.439,.3,a-.101],[.385,.25,a-.008],.017,s)
    if(!hot){
      const u=kind==='incendiary'?.094:-.109
      disc('steel',u,.433,a,.054,.022,n,s)
      disc('recess',u,.455,a,.043,.011,n,s)
      disc('steel',u,.462,a,.029,.014,8,s)
      rod('steel',[u,.48,a-.045],[u,.48,a+.044],.008,s)
    }
  }
  return finish()
}
