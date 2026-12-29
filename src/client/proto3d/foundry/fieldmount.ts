// Cross sections of the moving turret cheeks. X is measured from the slew
// axis. Inner edges refer to the outside of the fitted gun(s), so a different
// breech width changes both the feed path and the plate outline.
type Row=[x:number,bottom:number,top:number,inset:number,outset:number]
interface Jigs{
  skin:(rows:number[][],side:number,tag:string)=>void
  shaft:(tag:string,x:number,y:number,z:number,r:number,w:number,axis?:'x'|'y'|'z',n?:number)=>unknown
  strut:(tag:string,a:number[],b:number[],r:number)=>void
  hose:(p:number[][],r:number)=>void
  drive:(s:number,z:number,r:number)=>void
  optic:(x:number,y:number,z:number,r:number)=>void
}
const sides:Record<string,Row[]>={
  // Warden's low mantlet sweeps back to a deep stern, while the fire support
  // unit carries its pressurised plumbing above a minimal shielded yoke.
  warden:[[-.473,.159,.264,-.13,.012],[-.331,.124,.363,-.103,.155],[-.103,.112,.421,-.051,.186],[.147,.126,.307,.006,.167],[.368,.156,.201,.018,.062]],
  riot:[[-.331,.103,.168,-.078,.07],[-.046,.118,.376,-.009,.099],[.109,.097,.393,.003,.142],[.21,.094,.273,.017,.106],[.314,.104,.159,.04,.081]],
  colossus:[[-.345,.16,.249,-.079,.083],[-.205,.117,.321,-.057,.142],[.03,.084,.372,-.027,.228],[.188,.069,.384,.002,.214],[.385,.102,.196,.023,.156],[.453,.079,.115,.028,.094]],
  juggernaut:[[-.506,.126,.251,-.13,.026],[-.346,.114,.392,-.11,.103],[-.139,.083,.404,-.009,.162],[.073,.103,.333,.002,.149],[.201,.109,.19,.026,.073]],
  goliath:[[-.334,.09,.179,-.084,.072],[-.106,.081,.239,-.039,.171],[.031,.048,.388,-.009,.187],[.127,.062,.426,.011,.233],[.25,.102,.235,.024,.172],[.313,.125,.159,.023,.081]],
  bastion:[[-.451,.126,.224,-.216,.021],[-.303,.093,.351,-.108,.12],[-.058,.101,.367,-.009,.16],[.195,.096,.268,.018,.142],[.424,.119,.197,.042,.09]],
  longarm:[[-.631,.14,.217,-.082,.018],[-.411,.091,.324,-.077,.078],[-.082,.119,.427,.003,.145],[.084,.104,.445,.012,.159],[.25,.117,.214,.018,.095],[.381,.119,.154,.025,.064]],
  siegeplat:[[-.354,.099,.149,-.046,.071],[-.093,.084,.311,-.021,.095],[.009,.11,.426,-.002,.125],[.107,.088,.458,.002,.139],[.207,.143,.279,.014,.136],[.227,.162,.222,.019,.097]],
  lance:[[-.565,.142,.25,-.068,.054],[-.281,.098,.371,-.022,.114],[-.012,.102,.394,.002,.147],[.185,.084,.257,.025,.095],[.453,.123,.184,.028,.083],[.57,.113,.154,.029,.05]],
  leviathan:[[-.503,.108,.162,-.11,.031],[-.303,.079,.279,-.091,.113],[-.078,.098,.357,-.014,.203],[.093,.083,.461,.006,.164],[.286,.069,.271,.016,.113],[.361,.096,.144,.022,.054]],
  citadel:[[-.34,.096,.21,-.154,.067],[-.125,.072,.273,-.08,.145],[.065,.049,.387,-.007,.218],[.181,.079,.357,.007,.193],[.337,.123,.184,.042,.144]],
  monolith:[[-.384,.121,.349,-.11,.053],[-.216,.116,.418,-.03,.139],[.044,.124,.383,.018,.162],[.192,.078,.248,.021,.17],[.241,.118,.173,.034,.093]],
}
export function fieldMount(id:string,far:boolean,gap:number,axis:number,feed:string,{skin,shaft,strut,hose,drive,optic}:Jigs){
  const ribs=sides[id]
  if(!ribs)return false
  const rear=ribs[0][0]
  const axle=ribs.findIndex(r=>r[0]>.046)
  const width=gap+ribs[axle][4]
  for(const side of [-1,1]){
    const z=side*width
    const rows=ribs.map(([x,b,t,i,o])=>[x,b,t+(axis-.312)*.54,Math.max(.018,gap+i),gap+o])
    // Internal torque box remains dark under individually jointed panels.
    skin(rows.map(([x,b,t,i,o])=>[x,b-.017,t-.013,Math.max(.002,i-.034),o-.015]),side,'steel')
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],b=rows[j]
      const inset=(v:number[],w:number[])=>v.map((k,i)=>k+(w[i]-k)*.002/(b[0]-a[0]))
      skin([inset(a,b),inset(b,a)],side,j===axle-1&&side<0?'team':'armor')
    }
    // Back the trunnion with a continuous web. The aperture exposes only
    // the rotary end cap, leaving the cross shaft buried in the casting.
    skin([[-.124,.107,axis+.036,gap-.027,width-.033],
      [-.036,.073,axis+.103,gap-.017,width+.01],
      [.079,.086,axis+.121,gap-.013,width+.023],
      [.159,.092,axis+.083,gap+.005,width+.017],
      [.238,.132,axis-.042,gap+.019,width-.019]],side,'armor')
    drive(side,width+.014,.079)
    skin([[-.014,.126,axis+.036,width-.046,width+.031],
      [.074,.117,axis+.101,width-.03,width+.042],
      [.176,.116,axis+.047,width-.039,width+.032],
      [.227,.133,axis-.081,width-.063,width+.008]],side,'steel')
    // Aft drive and a slotted bridge linking both halves of the mantlet.
    skin([[rear-.016,.142,.196,0,gap*.72],[rear+.059,.093,.258,0,gap+.009],[-.165,.124,.19,0,gap+.041]],side,'steel')
    const stop=Math.min(-.18,rear+.129)
    if(feed==='drum'){
      shaft('recess',stop,.242,z,.107,.14)
      shaft('steel',stop,.242,z+side*.066,.091,.024)
      shaft('recess',stop,.242,z+side*.078,.073,.009)
      shaft('brass',stop,.242,z+side*.083,.044,.01)
      shaft('steel',stop,.242,z+side*.09,.031,.014)
      skin([[stop-.137,.146,.248,width-.081,width+.043],[stop-.071,.118,.357,width-.092,width+.061],
        [stop+.028,.113,.371,width-.101,width+.052],[stop+.106,.159,.28,width-.067,width+.047]],side,'armor')
      if(id==='riot'){
        shaft('steel',stop,.364,z,.034,.029,'y')
        shaft('brass',stop,.381,z,.021,.013,'y',6)
      }else if(!far){
        for(let i=0;i<7;i++)shaft('steel',stop-.067+i*.021,.366,z,.012,.094,'z',8)
      }
      hose([[stop,.266,z],[stop+.048,.352,z],[-.136,.328,side*gap],[-.081,.296,side*gap*.69]],.028)
    }else if(feed==='charge'){
      skin([[rear-.023,.111,.303,gap-.062,gap+.071],[rear+.021,.105,.254,gap-.036,gap+.114],[rear+.163,.116,.283,gap-.018,gap+.115],[rear+.193,.105,.296,gap+.01,gap+.09]],side,'armor')
      for(const x of [rear+.041,rear+.133]){
        shaft('steel',x,.216,side*(gap+.048),.046,.221,'y')
        shaft('recess',x,.329,side*(gap+.048),.042,.02,'y')
        shaft('brass',x,.302,side*(gap+.048),.048,.019,'y')
      }
    }else{
      const length=Math.abs(stop-.051)
      shaft('steel',stop+length*.5,.168,z*.923,.033,length,'x')
      shaft('trim',.102,.168,z*.923,.021,.114,'x')
      shaft('recess',.161,.168,z*.923,.036,.059)
    }
    if(side>0){
      const x=rows[axle][0]
      const y=rows[axle][2]-.057
      optic(x,y,z-.056,.047)
      skin([[x-.097,y-.026,y+.052,width-.121,width],[x+.021,y+.013,y+.061,width-.112,width+.017],[x+.084,y+.036,y+.052,width-.086,width-.017]],1,'armor')
    }
    if(far)continue
    // Return lines, sliding seal and the bolts on the web below the pin.
    hose([[rear+.082,.165,side*(gap+.02)],[stop,.119,z],[-.022,.11,z],[.048,.19,z*.974]],.009)
    strut('steel',[-.062,.136,z*.93],[.061,axis,z],.022)
    strut('trim',[.069,axis,z],[.192,.132,z*.84],.013)
    for(let j=0;j<6;j++){
      const x=rear+.043+j*.017
      shaft('recess',x,.234,side*(gap*.713),.006,.09,'z',6)
    }
  }
  return true
}
