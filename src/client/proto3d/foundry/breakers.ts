import {Group,type Object3D} from 'three'
import type {Turret} from '../weapons3d.ts'
import {makeShell,type Point,type Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'

const sides=[-1,1]
const front:Point=[1,0,0],side:Point=[0,0,1],up:Point=[0,1,0]
type Bake=(key:string,part:Group,parent:Group)=>void

// Turn a section about the tool axis. The closed ends are also used
// for hollow sleeves and the replaceable wear rings on the carriage.
function lathe(h:Tooling,far:boolean){
  return (tag:Surface,profile:number[][],n=far?10:28,start=0,sweep=Math.PI*2)=>{
    const winding=profile.reduce((v,[x,r],i)=>{
      const [X,R]=profile[(i+1)%profile.length]
      return v+x*R-X*r
    },0)
    if(winding<0)profile=profile.slice().reverse()
    h.shell(tag,Array.from({length:n+1},(_,i)=>{
      const a=start+i*sweep/n,c=Math.cos(a),s=Math.sin(a)
      return profile.map(([x,r]):Point=>[x,r*c,r*s])
    }))
  }
}

// The hammer uses twin pressure reservoirs and an open striker track.
// The drill uses a central rotary pump and an oil cooler over the wrist.
// Both packages terminate at the fixed end of the sliding cylinders.
export function pressurePack(fixed:Tooling,piston:Tooling,hammer:boolean,far:boolean){
  const {rod,fixing,plate}=coachwork(fixed,far)
  const sleeve=lathe(piston,far)
  sleeve('steel',[[.555,.097],[.579,.121],[.623,.118],[.647,.1],[.639,.091],[.578,.091]])
  for(const s of sides){
    if(hammer){
      rod('steel',[.014,.104,.189],[.454,.104,.189],.066,s,far?8:20)
      rod('armor',[.044,.104,.189],[.305,.104,.189],.073,s,far?8:20)
      fixed.loft('steel',[[.245,.105,.153,.044,.177],[.393,.087,.161,.068,.174],
        [.476,.047,.126,.051,.164],[.506,.053,.081,.031,.156]],s)
    }else{
      fixed.loft('steel',[[-.089,.101,.158,.05,.095],[.043,.087,.205,.093,.114],
        [.317,.078,.211,.076,.124],[.39,.086,.134,.061,.099]],s)
      fixed.loft('armor',[[.019,.114,.179,.059,.135],[.104,.108,.219,.074,.134],
        [.248,.124,.217,.058,.133],[.298,.131,.199,.049,.122]],s)
    }
    if(far)continue
    // The upper guide and the lower rod land on the same piston bridge.
    piston.loft('steel',[[.596,-.042,.048,.021,.074],[.658,-.048,.073,.063,.132],
      [.702,-.052,.051,.051,.134]],s)
    piston.disc('trim',.601,0,.167,.051,.023,14,s,true)
    piston.disc('steel',.718,0,.167,.056,.013,16,s,true)
    piston.loft('armor',[[.526,.052,.079,.018,.068],[.585,.069,.115,.043,.077],
      [.637,.047,.105,.033,.092],[.684,.027,.067,.027,.122]],s)
    const slide=coachwork(piston,far)
    slide.fixing([.61,.11,.074],up,.01,s)
    slide.rod('steel',[.624,.011,.183],[.665,.043,.211],.016,s)
    if(hammer){
      for(const x of [.012,.14]){
        fixed.loft('steel',[[x-.012,.156,.201,.019,.059],[x+.012,.149,.198,.021,.059]],s)
        fixing([x,.198,.059],up,.007,s)
      }
      for(const x of [.057,.282]){
        fixed.disc('steel',x,.104,.189,.077,.024,18,s,true)
        fixed.loft('steel',[[x,.002,.051,.045,.179],[x+.028,.009,.062,.042,.196]],s)
        fixing([x+.011,.18,.188],up,.008,s)
      }
      fixed.disc('trim',.331,.104,.189,.071,.019,18,s,true)
      fixed.disc('steel',.349,.104,.189,.072,.018,18,s,true)
      plate('armor',[[.034,.091,.223],[.07,.162,.224],[.235,.16,.225],
        [.301,.125,.226],[.331,.061,.223],[.066,.051,.223]],side,.041,s,.01)
      rod('steel',[.051,.12,.265],[.229,.12,.265],.012,s)
      rod('trim',[.114,.12,.265],[.168,.12,.265],.014,s)
      rod('steel',[.393,.094,.223],[.476,.089,.193],.016,s)
      rod('steel',[.465,.093,.189],[.492,.009,.162],.018,s)
      rod('trim',[.285,.118,.098],[.309,.171,.055],.017,s)
      rod('steel',[.003,.11,.203],[-.078,.111,.183],.017,s)
      rod('steel',[-.083,.112,.183],[-.127,.04,.159],.02,s)
    }else{
      rod('steel',[.104,.117,.216],[.32,.125,.196],.027,s,15)
      rod('trim',[.146,.119,.213],[.251,.123,.203],.029,s,15)
      rod('steel',[.315,.125,.197],[.416,.065,.19],.024,s,15)
      rod('steel',[.409,.069,.189],[.428,.031,.197],.02,s)
      fixed.block('steel',.182,.209,.136,.132,.012,.093,s,.241)
      for(let j=0;j<5;j++){
        const x=.124+j*.027
        fixed.loft('trim',[[x,.216,.225,.038,.136],[x+.013,.221,.23,.035,.136]],s,0)
      }
      fixing([.085,.219,.137],up,.01,s)
      fixing([.281,.209,.126],up,.01,s)
      plate('steel',[[.067,.077,.2],[.044,.172,.2],[.098,.208,.2],
        [.143,.154,.2],[.139,.08,.2]],side,.013,s,.005)
    }
    for(const x of [.097,.282])fixing([x,.082,hammer?.263:.213],side,.009,s)
  }
  if(!hammer){
    rod('recess',[.041,.178,0],[.262,.174,0],.062,1,far?8:20)
    rod('steel',[.061,.178,0],[.157,.177,0],.068,1,far?8:20)
    if(!far){
      rod('trim',[.163,.177,0],[.181,.176,0],.068,1,18)
      rod('steel',[.182,.176,0],[.227,.175,0],.065,1,20)
      for(const s of sides)rod('steel',[.242,.167,0],[.31,.14,.152],.019,s)
    }
  }
}

// A captive striker compresses the forward shoes as the slide lands.
// The contact itself stays on the fixed centre chisel. The rear of the
// striker overlaps the guide box throughout the second, shorter stroke.
export function hammerHead(h:Tooling,t:Turret,tip:Object3D,index:number,far:boolean,bake:Bake){
  const {rod,fixing,plate}=coachwork(h,far)
  const weight=makeShell(far),slug=weight.tools
  const moving=coachwork(slug,far)
  h.loft('steel',[[.859,-.064,.058,.17],[.926,-.128,.124,.243],
    [1.101,-.161,.134,.31],[1.214,-.134,.104,.337],[1.248,-.117,.077,.307]],1,.24)
  h.loft('recess',[[1.182,-.147,.129,.313],[1.249,-.126,.115,.337],
    [1.268,-.102,.091,.31]],1,.14)
  h.loft('steel',[[1.211,-.126,.094,.078],[1.305,-.095,.075,.071],
    [1.335,-.071,.061,.056]],1,.215)
  h.loft('trim',[[1.298,-.079,.069,.061],[1.354,-.045,.039,.043]],1,.194)
  // The visible mass is a split head with a wide dovetail on each
  // cheek, carrying two independently replaceable cutter inserts.
  for(const s of sides){
    h.loft('armor',[[.906,-.063,.092,.039,.201],[.963,-.116,.131,.064,.223],
      [1.067,-.139,.161,.065,.257],[1.169,-.127,.168,.056,.29],
      [1.229,-.132,.126,.047,.292]],s,.219)
    h.loft('steel',[[1.112,-.111,.084,.024,.323],[1.167,-.133,.152,.037,.335],
      [1.259,-.094,.096,.021,.342]],s,.21)
    for(let j=0;j<2;j++){
      const z=.136+j*.125
      const x=1.325-j*.018
      h.loft('steel',[[1.227,-.118,.112,.056,z],[1.277,-.107,.105,.06,z],
        [x,-.056,.064,.052,z]],s,.18)
      h.loft('trim',[[x-.036,-.075,.073,.053,z],[x+.008,-.025,.021,.048,z]],s,.172)
    }
    // A polished return rail remains uncovered in the raised trough.
    rod('steel',[.912,.137,.206],[1.201,.146,.225],.027,s,far?6:16)
    h.loft('armor',[[1.127,.104,.171,.042,.218],[1.179,.097,.192,.067,.225],
      [1.234,.089,.152,.055,.222]],s)
    slug.loft('steel',[[.811,.093,.132,.033,.205],[.865,.11,.171,.046,.202],
      [.999,.116,.182,.05,.203],[1.03,.11,.157,.029,.21]],s)
    if(far)continue
    rod('trim',[1.013,.157,.211],[1.152,.163,.22],.022,s,16)
    rod('steel',[.882,.139,.21],[.933,.137,.211],.038,s,16)
    rod('steel',[1.148,.165,.215],[1.186,.165,.222],.035,s,16)
    h.disc('brass',1.133,.159,.216,.029,.017,14,s,true)
    plate('steel',[[1.106,.093,.327],[1.149,.158,.331],[1.206,.145,.336],
      [1.24,.072,.34],[1.252,-.061,.342],[1.158,-.107,.331]],side,.027,s,.009)
    for(const [x,y] of [[1.173,.106],[1.207,-.049]]){
      rod('steel',[x,y,.336],[x,y,.372],.033,s,16)
      rod('trim',[x,y,.372],[x,y,.378],.024,s,13)
      fixing([x,y,.378],side,.013,s)
    }
    // A locking wedge and relief passage behind each tool cartridge.
    for(const z of [.139,.266]){
      h.loft('steel',[[1.193,.094,.119,.044,z],[1.242,.094,.129,.031,z],
        [1.266,.087,.123,.027,z]],s)
      fixing([1.243,.129,z],up,.011,s)
      fixing([1.278,-.053,z+.043],front,.009,s)
    }
    rod('steel',[.872,-.036,.215],[1.016,-.044,.305],.031,s,15)
    rod('trim',[.932,-.038,.252],[1.012,-.043,.304],.032,s,15)
    rod('steel',[1.026,-.045,.298],[1.133,-.043,.324],.039,s,15)
    h.loft('recess',[[1.009,.035,.116,.021,.309],[1.088,.027,.126,.016,.329]],s)
    rod('steel',[1.02,.067,.328],[1.106,.087,.339],.011,s,9)
    moving.plate('armor',[[.882,.125,.239],[.912,.169,.239],[1.001,.173,.239],
      [1.02,.135,.239]],side,.015,s,.004)
    moving.rod('steel',[.885,.158,.188],[.993,.173,.2],.016,s,14)
    moving.fixing([.921,.177,.213],up,.009,s)
  }
  h.loft('steel',[[1.031,.104,.14,.139],[1.145,.097,.19,.154],[1.202,.101,.184,.142]])
  h.loft('armor',[[1.127,.145,.186,.159],[1.16,.157,.214,.154],[1.215,.126,.188,.16]])
  h.loft('recess',[[1.031,.133,.159,.118],[1.136,.143,.187,.104]])
  slug.loft('steel',[[.814,.038,.111,.109],[.857,.123,.186,.143],
    [.97,.114,.179,.158],[1.044,.123,.164,.117]])
  slug.loft('armor',[[.834,.123,.151,.089],[.884,.144,.22,.141],
    [.994,.151,.215,.132],[1.031,.134,.181,.107]])
  if(!far){
    slug.loft('recess',[[.891,.186,.223,.093],[.983,.179,.219,.092]])
    for(let j=0;j<4;j++){
      const x=.898+j*.022
      slug.loft('steel',[[x,.208,.226,.083],[x+.013,.213,.23,.079]],1,.15)
    }
    for(const s of sides){
      slug.block('team',.938,.213,.119,.078,.012,.025,s,.2)
      fixing([1.168,.207,.113],up,.011,s)
      rod('steel',[.949,.136,.134],[1.153,.167,.144],.019,s,12)
    }
  }
  t.action=new Group()
  t.recoil.add(t.action)
  t.travel=[.096,0,0]
  bake(index+'action',weight.finish(),t.action)
  tip.position.x=1.354
}

// A short-axis milling drum with three banks of carbide point picks.
// Each helical web starts on a load flange and tapers towards the
// centre pilot. The pockets lean into rotation, leaving a chip channel
// down the back of the flight instead of a smooth spiral cone.
export function drillHead(h:Tooling,t:Turret,tip:Object3D,index:number,far:boolean,bake:Bake){
  const feed=makeShell(far)
  const {rod,fixing}=coachwork(h,far),moving=coachwork(feed.tools,far)
  const journal=lathe(h,far),rotary=lathe(feed.tools,far)
  const n=far?10:32
  // Captured bearing and the stationary chip deflector. Keep the
  // outer shroud behind the first row of spinning picks.
  h.disc('steel',.817,0,0,.177,.139,n,1,true)
  journal('steel',[[.833,.169],[.867,.215],[.919,.219],[.93,.184],[.89,.167]])
  journal('armor',[[.889,.19],[.917,.238],[.953,.241],[.965,.207],[.952,.174]])
  journal('recess',[[.952,.18],[.957,.21],[.98,.21],[.979,.164]])
  if(!far){
    journal('trim',[[.94,.233],[.951,.246],[.964,.241],[.958,.229]])
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6
      journal('steel',[[.852,.184],[.87,.229],[.911,.235],[.929,.202]],4,a+.028,.437)
      const r=.216
      fixing([.956,r*Math.cos(a),r*Math.sin(a)],front,.01)
    }
    for(const s of sides){
      h.loft('armor',[[.801,.031,.111,.021,.132],[.836,.092,.188,.063,.138],
        [.91,.109,.184,.058,.16],[.949,.095,.157,.032,.178]],s)
      h.loft('steel',[[.806,.124,.162,.031,.115],[.869,.153,.222,.052,.118],
        [.947,.157,.201,.036,.119]],s)
      rod('steel',[.826,.151,.109],[.909,.168,.164],.026,s,14)
      rod('trim',[.858,.16,.13],[.891,.165,.152],.027,s,14)
      fixing([.883,.216,.108],up,.012,s)
    }
  }
  const cut=feed.tools
  cut.disc('steel',.945,0,0,.151,.144,n,1,true)
  rotary('brass',[[.968,.147],[.986,.191],[1.006,.191],[1.018,.149]])
  rotary('steel',[[.994,.185],[1.022,.204],[1.053,.178],
    [1.155,.124],[1.282,.037],[1.281,.023],[1.047,.037]])
  const polar=(x:number,r:number,a:number):Point=>[x,r*Math.cos(a),r*Math.sin(a)]
  if(!far){
    rotary('trim',[[1.018,.198],[1.022,.212],[1.039,.207],[1.043,.179]])
    // The staggered chip flingers are on the spindle and run up with it.
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9
      rotary('steel',[[.984,.184],[.997,.24],[1.029,.219],[1.033,.176]],3,a+.093,.29)
      moving.rod('trim',polar(1.001,.23,a+.089),polar(1.014,.218,a+.341),.009,1,7)
    }
  }
  const turns=far?9:30
  for(let j=0;j<3;j++){
    const phase=Math.PI*2*j/3
    const at=(u:number,dr:number,angle:number):Point=>{
      const x=1.024+u*.274
      const r=.199-.078*u-.084*u*u+dr*(1-.47*u)
      return polar(x,r,phase+u*4.17+angle)
    }
    const path=Array.from({length:turns+1},(_,i)=>{
      const u=i/turns
      return [at(u,-.067,-.279),at(u,.006,-.19),at(u,.017,-.049),
        at(u,.015,.12),at(u,-.058,.269)]
    })
    cut.shell('steel',path)
    if(!far){
      // A brazed edge, followed by individual square sockets and picks.
      cut.shell('trim',Array.from({length:turns+1},(_,i)=>{
        const u=i/turns
        return [at(u,.004,.041),at(u,.018,.026),at(u,.02,.128),at(u,.008,.137)]
      }))
      for(let i=0;i<10;i++){
        const u=(i+.34)/10,w=.022-.01*u
        const A=at(u-.013,.002,-.051),B=at(u+.029,.033,.073),C=at(u+.057,.051,.163)
        moving.rod('recess',A,B,w*1.22,1,8,w)
        moving.rod('steel',at(u,.013,.006),B,w*1.072,1,7,w*.915)
        moving.rod('trim',B,C,w*.811,1,8,w*.304)
      }
      moving.rod('brass',at(.084,.003,-.235),at(.129,.014,-.122),.014,1,9,.009)
    }
    // A replaceable three-prong pilot keeps the initial bite centred.
    moving.rod('steel',polar(1.217,.052,phase+.09),polar(1.309,.028,phase+.584),.032,1,far?6:11,.023)
  }
  moving.rod('steel',[1.227,0,0],[1.311,0,0],.055,1,n,.034)
  moving.rod('trim',[1.298,0,0],[1.35,0,0],.036,1,far?7:15,.009)
  const rotor=t.spin=new Group()
  t.recoil.add(rotor)
  t.spinV=t.idleSpin=3
  bake(index+'rotary',feed.finish(),rotor)
  tip.position.x=1.35
}
