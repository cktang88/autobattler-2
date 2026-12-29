import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'
import { wheelStops } from './chassis.ts'

export function roadBody(id:string,s:number,far:boolean,{loft,shell,block,disc,grille}:Tooling){
  const axles=wheelStops[id]
  if(!axles)return false

  // Transverse sections keep the polished rod, gland and cylinder coaxial
  // as the suspension rises inboard. Positive Z points towards the wheel.
  function ram(a:Point,b:Point,r:number) {
    if(far)return
    const row=(k:number,w:number):Point[]=>Array.from({length:9},(_,i)=>{
      const q=i*2*Math.PI/9
      return [a[0]+(b[0]-a[0])*k+Math.cos(q)*w,a[1]+(b[1]-a[1])*k+Math.sin(q)*w,a[2]+(b[2]-a[2])*k]
    })
    shell('steel',[row(0,r),row(.48,r),row(.52,r*1.16),row(.59,r*1.16)],s)
    shell('trim',[row(.585,r*.62),row(1,r*.62)],s)
    shell('recess',[row(.91,r*.9),row(1,r*.9)],s)
  }
  function hinge(x:number,y:number,z:number,r:number){
    disc('steel',x,y-.03,z,r,.036,far?8:16,s)
    if(!far){
      disc('recess',x,y+.005,z,r*.76,.005,12,s)
      disc('trim',x,y+.009,z,r*.43,.008,6,s)
    }
  }
  function sensor(x:number,y:number,z:number,r:number){
    loft('steel',[[x-.074,y-r,y+r*1.22,r*1.72,z],[x,y-r,y+r*1.11,r*1.52,z]],s,.32)
    disc('recess',x-.004,y,z,r,.012,12,s,true)
    disc('glass',x+.007,y,z,r*.75,.004,12,s,true)
    if(far)return
    disc('light',x+.01,y+r*.26,z+r*.21,r*.115,.003,8,s,true)
    loft('armor',[[x-.066,y+r,y+r*1.54,r*1.94,z],[x+.019,y+r*.9,y+r*1.19,r*1.6,z]],s)
  }
  function hatch(x:number,y:number,z:number,length:number,width:number,tag:Surface){
    block('recess',x,y-.012,z,length,.015,width,s,.19)
    block(tag,x,y+.002,z,length-.012,.014,width-.012,s,.19)
    if(far)return
    for(const d of [-1,1]){
      block('steel',x+length*.27*d,y+.012,z+width*.42,.032,.014,.021,s,.23)
      block('recess',x+length*.27*d,y+.015,z-width*.32,.021,.004,.016,s)
    }
    block('steel',x,y+.015,z-width*.28,.051,.009,.009,s)
  }
  // Floating mudguards attach to the steering upright. Leave the sides open
  // to expose the tyre shoulders and the ends of the steering links.
  for(const x of axles){
    loft('steel',[[x-.074,.02,.078,.044,.231],[x-.027,-.032,.083,.138,.289],[x+.037,-.031,.089,.139,.285],[x+.068,.014,.072,.049,.247]],s)
    loft('steel',[[x-.105,.007,.026,.056,.419],[x-.06,.048,.08,.07,.414],[x+.053,.051,.082,.071,.414],[x+.105,.012,.029,.052,.419]],s)
    loft('armor',[[x-.099,.027,.043,.051,.417],[x-.058,.063,.105,.077,.406],[x+.035,.065,.102,.079,.405],[x+.097,.02,.043,.055,.418]],s)
    if(!far){
      for(const d of [-1,1])ram([Math.min(.416,x+d*.068),.113,.137],[x+d*.039,.073,.385],.022)
      hinge(x,.105,.354,.032)
      for(const d of [-1,1])disc('steel',x+d*.034,.099,.444,.007,.008,6,s)
    }
  }

  switch(id){
    case 'scout': {
      // Open-wheel reconnaissance car. Two cooling spines taper past the
      // rear hubs and a low optical head sits between the front wishbones.
      loft('steel',[[-.462,.056,.121,.058,.223],[-.323,.035,.211,.111,.208],[-.075,.029,.166,.08,.183],[.234,.039,.164,.083,.146],[.49,.02,.106,.072,.08]],s)
      loft('armor',[[-.514,.08,.126,.034,.26],[-.393,.044,.221,.084,.249],[-.268,.035,.221,.089,.233],[-.086,.066,.163,.059,.211],[.031,.081,.121,.025,.193]],s)
      grille(-.333,.221,.242,.1,.091,s)
      loft('armor',[[.044,.077,.146,.052,.179],[.169,.045,.233,.077,.171],[.314,.06,.227,.067,.157],[.473,.067,.136,.042,.103],[.539,.073,.114,.019,.059]],s)
      loft('team',[[.17,.174,.235,.042,.171],[.252,.172,.232,.037,.163]],s,.23)
      loft('steel',[[.145,.132,.211,.071,.066],[.268,.121,.267,.074,.069],[.426,.099,.16,.037,.043]],s)
      loft('glass',[[.229,.196,.244,.042,.048],[.28,.192,.266,.059,.064],[.412,.132,.171,.036,.044]],s)
      sensor(.549,.082,.044,.026)
      if(!far){
        for(const x of axles)ram([x-.017,.143,.131],[x,.117,.351],.028)
        disc('steel',-.405,.173,.23,.015,.065,10,s)
        disc('steel',-.405,.234,.23,.004,s===1?.162:.084,7,s)
        disc('steel',-.281,.12,.292,.019,.435,10,s,true)
        for(const x of [-.229,-.067,.137])disc('armor',x,.12,.292,.025,.023,10,s,true)
      }
      break
    }
    case 'carriage': {
      // Recessed stowage bins over the rear bogie. A continuous V-shaped
      // lower belt and separate sloped cab bridge the two axle groups.
      loft('steel',[[-.497,.007,.166,.106,.24],[-.374,-.046,.209,.139,.234],[.294,-.044,.187,.142,.245],[.467,.018,.108,.113,.216]],s)
      loft('armor',[[-.529,.036,.19,.122,.242],[-.459,.027,.245,.153,.25],[-.131,.022,.245,.159,.247],[.008,.031,.196,.107,.242]],s,.25)
      for(const x of [-.372,-.218])hatch(x,.245,.276,.146,.177,'armor')
      loft('armor',[[-.072,.044,.144,.094,.268],[.089,.021,.249,.145,.244],[.232,.036,.249,.146,.242],[.43,.049,.144,.11,.215],[.514,.036,.085,.075,.154]],s,.29)
      loft('team',[[.102,.168,.25,.076,.314],[.188,.168,.25,.076,.314]],s,.26)
      loft('steel',[[.136,.128,.226,.126,.112],[.281,.134,.266,.121,.107],[.478,.066,.143,.092,.097]],s)
      loft('armor',[[.161,.163,.224,.103,.101],[.252,.179,.271,.108,.105],[.325,.219,.254,.104,.106]],s)
      sensor(.387,.206,.12,.031)
      if(!far){
        grille(-.358,.227,.124,.126,.052,s)
        for(const x of [-.417,-.276,-.136]){
          loft('armor',[[x-.061,.069,.168,.05,.407],[x-.046,.053,.187,.059,.404],[x+.058,.056,.187,.058,.405]],s)
          block('steel',x,.126,.463,.064,.022,.007,s)
        }
        disc('steel',-.484,.174,.183,.016,.143,10,s)
        disc('steel',-.484,.312,.183,.004,.087,6,s)
      }
      break
    }
    case 'aegis': {
      // Split glacis with an exposed traverse damper on each side. The
      // tapered break between bow and fenders protects the sight apertures.
      loft('steel',[[.018,.024,.122,.089,.231],[.138,.015,.194,.156,.294],[.37,.007,.152,.142,.307],[.501,.024,.069,.078,.298]],s)
      loft('armor',[[.024,.07,.167,.048,.344],[.142,.043,.218,.114,.362],[.244,.049,.218,.105,.372],[.431,.037,.129,.098,.391],[.516,.036,.064,.043,.383]],s)
      loft('team',[[.245,.135,.218,.058,.418],[.313,.1,.185,.056,.428]],s,.21)
      grille(.191,.218,.358,.079,.098,s)
      loft('steel',[[.069,.017,.167,.084,.113],[.237,-.003,.217,.14,.137],[.481,-.014,.118,.122,.122],[.565,.002,.054,.092,.09]],s)
      loft('armor',[[.126,.124,.214,.078,.082],[.243,.147,.253,.106,.107],[.351,.104,.217,.117,.121],[.524,.055,.116,.111,.118],[.581,.033,.063,.056,.074]],s)
      sensor(.403,.18,.141,.029)
      loft('armor',[[-.492,.112,.192,.056,.199],[-.397,.101,.266,.087,.227],[-.221,.117,.266,.088,.24],[-.085,.074,.202,.048,.263]],s)
      hatch(-.309,.266,.233,.136,.089,'armor')
      if(!far){
        disc('steel',-.317,.184,.302,.032,.302,12,s,true)
        disc('trim',-.016,.184,.302,.019,.101,12,s,true)
        for(const x of [-.271,-.122,.041])disc('armor',x,.184,.302,.038,.029,12,s,true)
        for(let i=0;i<3;i++){
          const x=.408+i*.033
          block('steel',x,.173-i*.019,.071,.014,.017,.097,s)
        }
      }
      break
    }
    case 'centipede': {
      // Steering knuckle and hydraulic drawbar ahead of the tracked bed.
      loft('steel',[[.023,.029,.133,.087,.157],[.184,.031,.155,.079,.142],[.338,.008,.119,.128,.178]],s)
      loft('armor',[[.178,.047,.091,.039,.334],[.253,.031,.18,.092,.354],[.37,.041,.18,.112,.365],[.449,.058,.1,.043,.354]],s)
      hinge(.29,.18,.35,.044)
      loft('team',[[.349,.103,.181,.053,.401],[.37,.103,.181,.057,.401],[.414,.081,.135,.036,.37]],s)
      loft('steel',[[.201,.06,.17,.051,.083],[.286,.02,.207,.112,.111],[.471,.036,.177,.094,.104],[.535,.04,.09,.059,.063]],s)
      loft('armor',[[.229,.112,.175,.043,.099],[.297,.126,.232,.097,.104],[.433,.131,.224,.093,.096],[.514,.069,.113,.059,.071]],s)
      sensor(.509,.169,.096,.041)
      loft('armor',[[-.552,.049,.184,.073,.16],[-.454,.062,.242,.106,.175],[-.264,.057,.242,.111,.174],[-.156,.08,.181,.076,.184]],s)
      grille(-.359,.242,.149,.167,.099,s)
      if(!far){
        disc('steel',-.482,.223,.253,.035,.215,12,s,true)
        for(let j=0;j<4;j++)disc('armor',-.475+j*.059,.223,.253,.041,.016,12,s,true)
        for(const z of [.218,.264]){
          disc('steel',.079,.127,z,.023,.121,12,s,true)
          disc('trim',.2,.127,z,.014,.091,12,s,true)
        }
      }
      break
    }
  }
  return true
}
