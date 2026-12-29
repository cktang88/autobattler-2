import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'

export function siege(id:string,s:number,far:boolean,{loft,block,disc,grille,shell}:Tooling){
  function jack(x:number,z:number,y:number,l:number){
    const n=far?7:16
    disc('trim',x,y,z,.018,l,n,s,true)
    disc('steel',x+l*.33,y,z,.03,l*.67,n,s,true)
    if(!far)for(const f of [.34,.88])disc('recess',x+l*f,y,z,.034,.016,n,s,true)
  }
  function pin(x:number,z:number,y:number,r:number){
    disc('recess',x,y-.048,z,r,.051,far?8:20,s)
    disc('steel',x,y,z,r*.84,.02,far?8:20,s)
    if(!far){
      disc('recess',x,y+.019,z,r*.57,.006,16,s)
      disc('trim',x,y+.023,z,r*.32,.012,6,s)
    }
  }
  switch(id){
    case 'longarm':
      // Longitudinal recoil rails terminate in a tapered counterweight.
      loft('steel',[[-.635,.021,.132,.083,.177],[-.477,.027,.181,.118,.221],[-.105,.014,.187,.07,.231],[.109,.026,.139,.048,.19]],s)
      loft('armor',[[-.675,.032,.112,.061,.155],[-.602,.011,.216,.134,.185],[-.481,.027,.245,.124,.217],[-.294,.047,.227,.107,.241],[-.236,.076,.184,.062,.267]],s)
      loft('team',[[-.657,.085,.142,.033,.172],[-.607,.173,.218,.038,.212],[-.488,.203,.247,.033,.251]],s)
      jack(-.341,.268,.191,.41)
      loft('armor',[[.081,.029,.134,.067,.234],[.206,.028,.153,.094,.239],[.491,.014,.046,.028,.184]],s)
      if(!far){
        grille(-.421,.242,.198,.102,.086,s)
        block('steel',-.637,.071,.256,.047,.128,.049,s,.29)
      }
      break
    case 'siegeplat': {
      // An X-shaped outrigger table on four recoil shoes.
      for(const sign of [-1,1]){
        const x=sign*.406
        const brace=(a:number,b:number,z0:number,z1:number)=>{
          loft('steel',[[a,.035,.142,.054,z0],[(a+b)/2,.03,.187,.082,(z0+z1)/2],[b,.031,.134,.058,z1]],s)
        }
        if(sign<0)brace(x,-.096,.414,.152)
        else brace(.096,x,.152,.414)
        pin(x,.414,.158,.067)
      }
      jack(-.542,.328,.148,.297)
      loft('steel',[[-.588,.028,.114,.081,.42],[-.531,.012,.177,.099,.39],[-.48,.049,.131,.086,.362]],s)
      pin(-.533,.336,.167,.044)
      loft('armor',[[-.603,-.079,.061,.093,.482],[-.571,-.082,.145,.107,.476],[-.472,.012,.158,.092,.449],[-.314,.06,.184,.064,.335]],s)
      loft('steel',[[-.626,-.101,-.043,.11,.476],[-.57,-.066,.091,.108,.476]],s)
      if(!far)for(const k of [-1,0,1])block('recess',-.591,.023,.479+k*.049,.031,.066,.021,s)
      break
    }
    case 'lance':
      // The two aft gearboxes form the ends of a truss under the accelerator.
      loft('steel',[[-.554,.044,.089,.075,.407],[-.343,.024,.161,.067,.256],[-.116,.061,.208,.053,.129]],s)
      loft('armor',[[-.549,.065,.116,.079,.363],[-.446,.064,.212,.098,.288],[-.327,.048,.216,.08,.176],[-.172,.09,.201,.034,.114]],s)
      loft('armor',[[-.265,.097,.178,.088,.379],[-.192,.059,.196,.073,.29],[.128,.041,.164,.042,.19]],s)
      jack(-.464,.17,.113,.298)
      loft('steel',[[.108,.032,.095,.064,.241],[.312,.03,.114,.081,.211],[.616,.022,.065,.029,.142]],s)
      if(!far)grille(-.435,.212,.277,.067,.075,s)
      break
    case 'leviathan':
      // Forked bow, narrow waist and swept exhaust bays at the stern.
      loft('steel',[[-.52,.033,.116,.063,.433],[-.319,.006,.174,.119,.311],[.106,.018,.133,.116,.214],[.349,.044,.117,.084,.393]],s)
      loft('armor',[[-.661,.046,.129,.046,.523],[-.528,.029,.208,.095,.411],[-.338,.04,.237,.103,.275],[-.181,.017,.219,.088,.204],[-.105,.064,.167,.047,.195]],s)
      loft('team',[[-.641,.094,.144,.016,.51],[-.528,.156,.212,.029,.418],[-.337,.206,.24,.026,.272]],s)
      loft('armor',[[.071,.053,.162,.052,.26],[.246,.014,.202,.119,.348],[.445,.035,.181,.081,.399],[.645,.011,.044,.018,.464]],s)
      pin(.224,.317,.196,.066)
      if(!far)grille(-.357,.235,.265,.102,.076,s)
      break
    case 'citadel':
      // Six bogies independently suspended from an armoured central keep.
      for(const end of [-1,1]){
        const x=end*.34
        loft('steel',[[x-.164,.034,.144,.061,.25],[x-.08,.026,.213,.112,.297],[x+.091,.026,.212,.138,.31],[x+.164,.043,.127,.069,.298]],s)
        loft('armor',[[x-.167,.079,.145,.067,.28],[x-.097,.021,.24,.121,.266],[x+.061,.053,.241,.139,.262],[x+.203,.061,.144,.064,.159]],s)
        grille(x-.024,.241,.263,.128,.134,s)
      }
      loft('armor',[[-.21,.045,.189,.04,.471],[-.103,.024,.217,.104,.467],[.008,.026,.216,.138,.435],[.144,.04,.194,.092,.433],[.207,.031,.159,.037,.438]],s)
      pin(0,.491,.208,.077)
      if(!far)for(const u of [-1,1])jack(u*.178-.061,.464,.146,.142)
      break
    case 'monolith': {
      // An interrupted horseshoe of armoured coils with an open forward throat.
      const row=(angle:number):Point[]=>[[.194,.112],[.401,.079],[.456,.154],[.381,.239],[.243,.258],[.194,.227]].map(([r,y])=>[r*Math.cos(angle),y,r*Math.sin(angle)])
      for(let j=0;j<5;j++){
        const a=.624+j*.501
        shell(j===2?'team':'armor',[row(a),row(a+.152),row(a+.33),row(a+.48)],s)
      }
      loft('steel',[[-.563,.041,.152,.046,.197],[-.404,.077,.211,.126,.218],[-.286,.092,.23,.073,.23]],s)
      loft('armor',[[-.55,.088,.162,.084,.22],[-.479,.051,.262,.109,.248],[-.374,.069,.261,.111,.234],[-.238,.107,.209,.071,.247]],s)
      grille(-.428,.262,.238,.091,.128,s)
      if(!far)for(const z of [.194,.249,.304])disc('trim',-.571,.136,z,.019,.083,12,s,true)
      break
    }
  }
}
