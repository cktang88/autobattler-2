import { aerial, hatch } from './deckworks.ts'
import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'

// The crest of each octagonal corner tower is the turret's actual yaw seat.
// The two front batteries control the gate, the rear pair protect the flanks.
export const citadelSeats = [
  [.336,.406,-.386], [.336,.406,.386],
  [-.336,.534,-.386], [-.336,.534,.386],
] as const

export function redoubt(hull:Tooling,far:boolean,weapons:number){
  const {loft,disc,block,grille,shell}=hull
  const n=far?12:24
  // Each setback has a gallery, recessed gunmetal lip, slim row of observation
  // ports and a cast cap. Breaches on the centreline carry the vehicle gate.
  function gallery(x:number,y:number,l:number,w:number,rise:number){
    const top=y+rise
    loft('steel',[[x-l,y,top-.029,w*.81],[x-l+.036,y,top-.017,w],[x+l-.016,y,top-.017,w],[x+l,y,top-.031,w*.94]])
    block('glass',x,top-.029,0,l*1.938,.027,w*1.968)
    block('armor',x,top-.006,0,l*1.98,.014,w*1.995,1,.34)
    if(!far)for(const s of [-1,1]){
      for(let j=.017;j<w*.85;j+=.033){
        block('steel',x+l*.972,top-.024,j,.011,.019,.004,s)
        block('brass',x+l*.972,top-.019,j+.016,.006,.011,.018,s)
      }
      for(let j=-l*.73;j<l*.86;j+=.054){
        block('steel',x+j,top-.024,w*.984,.011,.017,.007,s)
        block('brass',x+j+.021,top-.018,w*.984,.021,.008,.005,s)
      }
    }
  }

  // A central command island rests on four hollow radial bridge girders.
  // Each arm flares into a separately driven barbette at its outer end.
  gallery(-.006,.086,.188,.188,.161)
  gallery(-.016,.241,.158,.145,.157)
  gallery(-.034,.393,.114,.112,.117)
  gallery(-.047,.507,.071,.062,.105)
  disc('steel',-.051,.616,0,.043,.026,n)
  disc('armor',-.051,.642,0,.031,.018,n)
  aerial(hull,-.051,.657,.76,far)
  if(!far){
    // Survey gantries either side of the command deck. The suspended
    // walkway sits just below the window strip, clear of the shutters.
    for(const s of [-1,1]){
      loft('steel',[[-.161,.446,.462,.024,.117],[-.1,.448,.465,.036,.131],
        [.064,.448,.465,.036,.131],[.092,.446,.462,.017,.125]],s)
      for(let j=0;j<6;j++){
        const x=-.111+j*.033
        block('steel',x,.462,.164,.004,.041,.005,s)
        if(j%2===0)loft('steel',[[x-.022,.393,.411,.01,.132],[x,.444,.462,.014,.151]],s,0)
      }
      for(const y of [.48,.5])block('trim',-.028,y,.164,.171,.003,.004,s)
      block('steel',-.108,.519,.083,.026,.016,.023,s)
      disc('steel',-.108,.532,.083,.006,.08,8,s)
      disc('trim',-.108,.612,.083,.002,.069,6,s)
    }
  }
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      // A low armoured coolant header follows the diagonal bridge and
      // descends into the outer drive. Expose the bends at either end.
      // Local axes run radially out and tangent to the curved inner arch.
      const section=(u:number,b:number,t:number,w:number,v=0):Point[]=>{
        const point=(y:number,d:number):Point=>[end*(.657*u-.754*d),y,.754*u+.657*d]
        const row=[point(b,v-w),point(t,v-w),point(t,v+w),point(b,v+w)]
        return end===1?row:row.reverse()
      }
      shell('steel',[section(.112,.092,.27,.13),section(.238,.172,.271,.111),
        section(.324,.173,.254,.097),section(.442,.083,.262,.127)],s)
      for(const d of [-1,1]){
        const v=d*.109
        shell('armor',[section(.14,.212,.294,.019,v),section(.26,.213,.286,.016,v),section(.431,.185,.293,.017,v)],s)
        shell('steel',[section(.15,.033,.082,.012,v),section(.23,.091,.126,.012,v),
          section(.288,.119,.144,.012,v),section(.345,.105,.132,.012,v),section(.431,.024,.053,.012,v)],s)
        if(!far)for(let j=0;j<6;j++){
          const u=.17+.041*j,b=.123-Math.pow(u-.282,2)*5
          shell('steel',[section(u,b,b+.021,.009,v),section(u+.02,.199,.224,.009,v)],s)
          shell('steel',[section(u+.02,.199,.224,.009,v),section(u+.041,b,b+.021,.009,v)],s)
        }
      }
      shell('armor',[section(.162,.241,.305,.084),section(.26,.242,.304,.073),section(.405,.24,.281,.078)],s)
      // Flexible line in a steel channel on either side of the stripe.
      // Sink the base into the bridge to avoid coplanar seams.
      shell('team',[section(.208,.292,.31,.011),section(.26,.292,.31,.011),section(.417,.265,.289,.011)],s)
      if(!far)for(const k of [-1,1]){
        const v=k*.053
        shell('recess',[section(.215,.285,.317,.031,v),section(.268,.284,.316,.033,v),section(.373,.267,.298,.028,v)],s)
        for(let j=0;j<5;j++){
          const u=.233+j*.021,t=.321-Math.max(0,u-.26)*.18
          shell('steel',[section(u,t-.015,t,.024,v),section(u+.009,t-.012,t+.004,.024,v)],s)
        }
        const pipe=(u:number,t:number,r:number):Point[]=>Array.from({length:10},(_,i)=>{
          const a=i*.2*Math.PI
          const d=k*.099+Math.sin(a)*r
          return [end*(.657*u-.754*d),t+Math.cos(a)*r,.754*u+.657*d]
        })
        const duct=(u:number,t:number,r:number)=>end>0?pipe(u,t,r):pipe(u,t,r).reverse()
        shell('steel',[duct(.154,.209,.014),duct(.201,.301,.014),duct(.321,.305,.014),duct(.405,.248,.014)],s)
        for(const u of [.205,.294])shell('trim',[duct(u,.302,.018),duct(u+.009,.302,.018)],s)
      }
      // Widen each bridge near the gantry and reveal a second channel
      // carrying the hydraulic lines above the arch.
      for(const d of [-1,1]){
        const v=d*.143
        shell('steel',[section(.175,.137,.234,.046,v),section(.253,.12,.248,.058,v),
          section(.341,.129,.207,.029,v)],s)
        shell('armor',[section(.167,.184,.253,.036,v),section(.233,.165,.279,.052,v),
          section(.304,.163,.247,.041,v),section(.366,.138,.218,.029,v)],s)
        if(!far)for(const w of [.011,.032]){
          shell('steel',[section(.19,.253,.264,.006,v-d*w),section(.237,.271,.289,.006,v-d*w),
            section(.313,.235,.254,.006,v-d*w),section(.374,.173,.215,.006,v-d*w)],s)
        }
      }
      const x=.336*end
      loft('armor',[[x-.154,.024,.092,.109,.432],[x-.091,-.021,.196,.148,.415],
        [x+.091,-.021,.196,.148,.415],[x+.154,.023,.092,.109,.432]],s,.35)
      for(const d of [-1,1]){
        const c=x+d*.084
        loft('armor',[[c-.048,.031,.169,.037,.515],[c-.024,-.033,.235,.049,.516],[c+.024,-.033,.235,.049,.516],[c+.048,.031,.169,.037,.515]],s)
        grille(c,.236,.516,.044,.051,s)
      }
      if(!far){
        // A deep vertical radiator between the two armored trunnion
        // covers. The top pipe returns into the wall of the turret well.
        loft('steel',[[x-.068,.012,.126,.024,.558],[x-.05,-.006,.171,.036,.567],
          [x+.05,-.006,.171,.036,.567],[x+.068,.012,.126,.024,.558]],s,.17)
        block('recess',x,.018,.604,.091,.126,.009,s,.08)
        for(let j=0;j<8;j++){
          const y=.021+.015*j
          shell('armor',[-.042,.042].map(dx=>[
            [x+dx,y,.604],[x+dx,y+.009,.604],[x+dx,y+.003,.616],[x+dx,y-.002,.616]
          ]),s)
        }
        disc('steel',x-.069,.15,.598,.009,.138,12,s,true)
        for(const dx of [-.059,.049]){
          disc('trim',x+dx,.15,.598,.011,.01,10,s,true)
          block('steel',x+dx,.142,.574,.012,.038,.033,s,.15)
        }
        // Suspension access from the arch. Inner armored cheeks cover
        // the extended belt return and retain room for the track to flex.
        const near=x-end*.13
        block('steel',near,.016,.452,.2,.066,.244,s,.25)
        loft('armor',[[near-.092,.029,.072,.027,.558],[near-.06,.014,.111,.033,.56],
          [near+.06,.014,.111,.033,.56],[near+.092,.029,.072,.027,.558]],s)
        for(const d of [-1,1])block('steel',near+d*.044,.056,.593,.013,.032,.009,s)
        if(end>0){
          // Recessed ranging channel and a replaceable ram shoe. A
          // compact aperture sits below each outer barbette.
          loft('steel',[[.497,.015,.122,.042,.48],[.538,.006,.107,.043,.501],
            [.58,.004,.074,.026,.462],[.61,.011,.048,.011,.427]],s)
          block('recess',.539,.031,.543,.055,.046,.01,s,.14)
          block('glass',.539,.042,.549,.049,.024,.004,s)
          for(const dx of [-.013,.013])block('light',.539+dx,.052,.552,.015,.005,.003,s)
          loft('steel',[[.564,-.012,.037,.046,.403],[.608,-.016,.048,.041,.401],
            [.626,-.004,.026,.032,.4]],s,.22)
          disc('recess',.624,.013,.4,.014,.006,12,s,true)
          disc('trim',.629,.013,.4,.007,.004,8,s,true)
        }
      }
      if(!far)for(const u of [.253,.291,.329,.367]){
        shell('trim',[section(u,.265,.304,.004,-.069),section(u+.006,.265,.304,.004,-.069)],s)
      }
      loft('armor',[[-.151,.214,.264,.031,.187],[-.111,.215,.482,.029,.129],
        [-.082,.218,.533,.021,.102],[-.036,.223,.357,.028,.136]].map(([x,b,t,w,v])=>[x+(.087+end*.087),b,t,w,v]),s)
    }
    grille(.127,.403,.052,.046,.053,s)
    block('glass',.174,.129,.043,.043,.072,.083,s,.17)
    block('light',.197,.18,.043,.008,.009,.061,s)
  }
  for(const [index,[x,h,w]] of citadelSeats.entries()){
    const z=Math.abs(w),s=Math.sign(w)
    const section=(y:number,r:number):Point[]=>Array.from({length:10},(_,i)=>{
      const a=(i+.5)*Math.PI/5
      return [x+r*Math.sin(a),y,z+r*Math.cos(a)]
    })
    shell('armor',[section(.015,.142),section(.108,.142),section(.285,.097),section(.314,.092)],s)
    shell('steel',[section(.112,.145),section(.121,.143)],s)
    shell('steel',[section(.28,.103),section(.301,.104)],s)
    shell('glass',[section(.301,.099),section(.326,.098)],s)
    shell('armor',[section(.326,.107),section(h-.022,.088)],s)
    if(x<0){
      // The raised stern pair fires over the gate batteries. A tapered
      // collar carries the extra load into the corner tower.
      shell('steel',[section(.369,.105),section(.39,.113),section(.409,.106)],s)
      shell('steel',[section(.455,.103),section(.464,.103)],s)
      if(!far)for(const d of [-1,1]){
        loft('armor',[[x-.064,.359,.433,.012,z+d*.076],[x-.021,.352,.481,.016,z+d*.098],
          [x+.026,.351,.465,.016,z+d*.098],[x+.064,.359,.424,.012,z+d*.076]],s)
      }
    }
    disc('steel',x,h-.022,z,.089,.013,n,s)
    disc('armor',x,h-.009,z,.082,.011,n,s)
    if(index>=weapons){
      // Replace the open battery with a short protected lookout. Keep
      // the perimeter glazing below the neighbouring gun's traverse.
      disc('steel',x,h,z,.075,.037,far?8:16,s)
      disc('glass',x,h+.036,z,.071,.019,far?8:16,s)
      disc('armor',x,h+.055,z,.078,.011,far?8:16,s)
      if(!far){
        hatch(hull,x,h+.066,z,s)
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4
          block('steel',x+.07*Math.sin(a),h+.035,z+.07*Math.cos(a),.007,.023,.007,s)
        }
      }
    }
    // Recessed bearing gap below the turret. Short ribbed buttresses
    // step into the drive housings without entering the swept volume.
    disc('steel',x,.242,z,.134,.022,n,s)
    disc('recess',x,.261,z,.124,.013,n,s)
    if(!far){
      // Ribbed travel stops below the turret race and separate upper
      // boot clamp. Short of the yaw plane, clear of the windows.
      shell('steel',[section(.353,.101),section(.361,.099)],s)
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        const skirt=(y:number,r:number):Point[]=>[[r-.016,-.056],[r+.004,-.067],[r+.008,.053],[r-.016,.068]].map(([k,b])=>[x+k*Math.sin(a+b),y,z+k*Math.cos(a+b)] as Point)
        shell('armor',[skirt(.326,.106),skirt(.361,.102),skirt(h-.028,.091)],s)
      }
      for(let i=0;i<10;i++){
        const theta=(i+.5)*Math.PI/5
        const dx=Math.sin(theta),dz=Math.cos(theta)
        disc('steel',x+.119*dx,.179,z+.119*dz,.012,.067,8,s)
        disc('trim',x+.116*dx,.273,z+.116*dz,.006,.009,6,s)
        const a=i*Math.PI/5
        block('brass',x+.095*Math.sin(a),.307,z+.095*Math.cos(a),.012,.01,.012,s)
      }
      block('team',x,.054,z+.137,.052,.039,.008,s)
      for(const side of [-1,1])block('steel',x+side*.112,.031,z+.059,.041,.103,.065,s,.28)
    }
  }
}

// Two independent casemates flank the command block. Smaller roof guns
// defend the bow and stern. Keep these origins shared with the armor geometry.
export const monarchSeats=[
  [0,.329,-.369],[0,.329,.369],
  [.32,.283,0],[-.333,.283,0],
] as const
