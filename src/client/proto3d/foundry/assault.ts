import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'

// All fittings below belong to the stationary chassis. Keep shoulders below
// the sweep of the gun and leave space around the centre for the yaw bearing.
export function assault(id:string,s:number,far:boolean,{loft,disc,block,grille,shell}:Tooling){
  function canister(x:number,y:number,z:number,length:number,r:number){
    const n=far?8:22
    disc('steel',x,y,z,r,length,n,s,true)
    disc('armor',x+.022,y,z,r*1.046,length-.048,n,s,true)
    disc('recess',x+length-.004,y,z,r*.79,.012,n,s,true)
    if(far)return
    disc('trim',x+length,y,z,r*.45,.017,12,s,true)
    for(const u of [.21,.79]){
      disc('recess',x+u*length-.01,y,z,r*1.074,.021,n,s,true)
      disc('steel',x+u*length-.006,y,z,r*1.11,.013,n,s,true)
    }
  }
  switch(id){
    case 'warden':
      // Inset glacis between long armoured shoulders. Offset observation post.
      loft('steel',[[.088,.067,.18,.103,.232],[.282,.058,.18,.144,.236],[.508,.008,.078,.064,.288]],s)
      loft('armor',[[.058,.132,.167,.042,.343],[.162,.126,.221,.133,.268],[.319,.08,.185,.154,.208],[.49,.046,.096,.091,.164],[.549,.042,.067,.024,.126]],s)
      loft('team',[[.21,.173,.211,.028,.3],[.319,.143,.188,.031,.29],[.48,.074,.101,.018,.209]],s)
      loft('armor',[[-.491,.076,.12,.052,.248],[-.39,.034,.205,.11,.249],[-.194,.069,.197,.097,.246],[-.106,.096,.142,.049,.262]],s)
      grille(-.297,.202,.264,.139,.121,s)
      if(s===1){
        block('steel',.278,.17,.211,.136,.064,.124,s,.27)
        block('glass',.334,.201,.211,.044,.031,.111,s,.23)
        block('armor',.304,.23,.211,.115,.015,.136,s,.18)
      }
      break
    case 'riot': {
      // A recessed flame line behind a high wraparound shield. Vented corners
      // carry the ram cylinders and protect two lengthwise pressure bottles.
      canister(-.503,.166,.329,.359,.093)
      loft('steel',[[-.422,.051,.14,.09,.247],[-.284,.037,.164,.148,.288],[-.117,.073,.141,.067,.313]],s)
      loft('armor',[[-.49,.132,.178,.044,.441],[-.384,.082,.22,.066,.442],[-.204,.083,.202,.06,.435],[-.098,.066,.127,.023,.407]],s)
      loft('steel',[[.166,.01,.11,.062,.26],[.501,-.066,.108,.075,.28]],s)
      const arc=(z:number,x:number,h:number):Point[]=>[[x-.046,-.082,z],[x,-.113,z],[x-.034,.007,z],[x,h,z],[x-.046,h-.008,z],[x-.079,.012,z]]
      shell('armor',[arc(0,.61,.103),arc(.17,.59,.122),arc(.385,.531,.205),arc(.536,.398,.232)],s)
      for(let j=0;j<6;j++){
        const z=(j+.5)*.084,x=.606-z*.137-Math.max(0,z-.337)*.73
        loft(j===4?'team':'steel',[[x-.068,-.094,.037,.042,z],[x-.026,-.122,-.025,.039,z],[x+.025,-.13,-.107,.031,z]],s)
      }
      if(!far){
        disc('trim',.217,.133,.452,.016,.224,12,s,true)
        disc('steel',.14,.133,.452,.029,.157,12,s,true)
        for(let j=0;j<4;j++)block('recess',.488+j*.024,.14-j*.008,.425-j*.033,.026,.013,.022,s)
      }
      break
    }
    case 'colossus':
      // Separated ramming horns, each boxed back into its own track return.
      loft('steel',[[.061,.022,.163,.095,.389],[.317,-.029,.181,.16,.399],[.499,-.084,.112,.121,.341],[.622,-.092,-.024,.049,.24]],s)
      loft('armor',[[.094,.11,.176,.062,.473],[.287,.066,.232,.151,.405],[.461,.033,.197,.142,.348],[.583,-.052,.101,.081,.245],[.649,-.076,-.012,.023,.205]],s)
      loft('team',[[.287,.207,.236,.036,.432],[.465,.166,.199,.029,.38],[.577,.065,.107,.012,.267]],s)
      for(const k of [0,1,2]){
        const x=.365-k*.088
        loft('steel',[[x-.084,-.02,.131,.026,.526],[x-.052,-.048,.171,.038,.54],[x,-.072,.119,.03,.557]],s)
      }
      if(!far){
        grille(.317,.23,.363,.071,.047,s)
        block('recess',.473,.045,.466,.029,.081,.037,s,.21)
        block('light',.484,.067,.469,.013,.019,.029,s)
      }
      break
    case 'juggernaut':
      // Counterbalance the heavy front drive with two drum magazines.
      loft('steel',[[-.492,.043,.147,.077,.322],[-.392,.031,.164,.171,.345],[-.114,.008,.142,.133,.321],[.031,.026,.137,.09,.334]],s)
      canister(-.546,.15,.376,.401,.123)
      loft('armor',[[-.554,.091,.161,.034,.211],[-.439,.056,.211,.086,.218],[-.204,.041,.221,.063,.229],[-.072,.089,.159,.045,.234]],s)
      grille(-.291,.22,.216,.118,.063,s)
      loft('armor',[[.031,.078,.218,.09,.306],[.184,.044,.234,.151,.303],[.389,.044,.192,.144,.301],[.565,.021,.066,.041,.174]],s)
      if(!far)for(let i=0;i<6;i++)block('steel',-.372+i*.034,.241,.372,.024,.041,.083,s,.21)
      break
    case 'goliath':
      // Narrow prow suspended between two outboard drives. A pair of torsion
      // arms and feed chutes overhang the daylight gap at the waist.
      loft('steel',[[-.502,.023,.145,.074,.244],[-.333,.024,.202,.153,.26],[-.166,.046,.207,.11,.23],[.058,.062,.153,.052,.279]],s)
      loft('armor',[[-.601,.113,.161,.038,.294],[-.481,.068,.223,.074,.279],[-.261,.066,.255,.103,.242],[-.102,.109,.234,.092,.214],[.023,.099,.174,.051,.26]],s)
      loft('armor',[[.143,.018,.193,.118,.169],[.386,.044,.138,.089,.124],[.586,.044,.087,.023,.036]],s)
      loft('team',[[.144,.148,.194,.016,.195],[.386,.114,.142,.021,.146],[.529,.072,.106,.012,.076]],s)
      if(!far){
        for(let j=0;j<7;j++){
          const f=j/6
          block('steel',-.36+.216*f,.231,.24-.047*f,.031,.031,.099,s,.24)
        }
        for(const z of [.38,.474])disc('trim',-.155,.139,z,.018,.252,12,s,true)
      }
      break
    case 'bastion':
      // Buttress the recoil cylinders with open triangular forearms.
      loft('armor',[[.138,.052,.156,.063,.289],[.297,.033,.163,.088,.24],[.512,.029,.103,.052,.152],[.603,.013,.049,.016,.109]],s)
      loft('steel',[[.33,.046,.111,.036,.351],[.427,.046,.12,.064,.29],[.544,.029,.071,.028,.134]],s)
      loft('armor',[[-.584,.078,.168,.047,.507],[-.419,.081,.238,.093,.383],[-.233,.079,.227,.103,.296],[-.168,.099,.164,.071,.23]],s)
      if(!far)grille(-.246,.228,.268,.073,.059,s)
      break
  }
}
