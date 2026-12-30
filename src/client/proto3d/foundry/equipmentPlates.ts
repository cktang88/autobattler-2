import { bench,type Bench,X,Y,Z } from './equipmentWorks.ts'

// Arched armor cassettes use captive shoes underneath. A solid rolled
// plate, separate ceramic strike faces and a complete cheek all need
// different backings, even before adding the reinforcement package.
function shoes(f:Bench,span:number,length:number,y:number){
  for(const s of [-1,1]){
    const z=s*span
    f.cast('steel',[-length,y-36,y+25,32,z],[-length+51,y-29,y+53,39,z],
      [length-38,y-29,y+53,39,z],[length,y-36,y+25,32,z])
    for(const x of [-length+52,length-52]){
      f.disc('recess',[x,y-41,z],Y,51,42,8)
      f.disc('trim',[x,y-49,z],Y,38,19,8)
    }
  }
}

function plateL(f:Bench){
  shoes(f,178,282,47)
  f.cast('steel',[-303,53,82,205],[-166,66,109,266],[138,66,102,273],[313,33,63,185])
  f.cast('armor',[-327,83,137,179],[-221,102,189,238],[-146,107,195,256],
    [116,96,186,247],[276,73,111,220],[330,50,74,165])
  for(const s of [-1,1]){
    const z=249*s
    f.cast('steel',[-221,79,149,19,z*.93],[-135,82,164,19,z],[135,72,151,19,z*.98],[236,58,103,14,z*.88])
    f.hose('steel',13,[-161,172,s*175],[-151,219,s*196],[-6,220,s*196],[4,167,s*177])
    for(const x of [-112,77])f.bolt(x,191-Math.round((x+146)*.034),s*129,12)
  }
  f.cast('team',[49,174,191,136],[95,173,190,136])
  f.cap(-68,117,253,34)
}

function plateM(f:Bench){
  shoes(f,223,303,49)
  f.cast('steel',[-347,52,87,268],[-247,68,113,324],[181,74,119,344],[342,56,94,287])
  for(let i=0;i<3;i++){
    const y=i*33
    f.cast(i===1?'brass':'recess',[-309-i*9,84+y,108+y,263],[-225,111+y,140+y,314],
      [149,119+y,149+y,338],[328+i*16,90+y,114+y,288])
  }
  for(const s of [-1,1]){
    const z=s*161
    f.cast('armor',[-342,169,220,129,z*.88],[-224,201,281,151,z],[151,212,270,156,z],[266,184,212,126,z])
    f.cast('steel',[206,171,216,151,z],[241,163,201,149,z],[351,149,179,126,z*.97])
    for(const x of [-190,108])for(const side of [-1,1])
      f.bolt(x,274-x*.031,z+side*92,11)
  }
  // The edge clamps compress the lay-up between the strike face
  // and the back plate, leaving the core visible along the cut edge.
  for(const s of [-1,1])for(const x of [-171,116]){
    const z=s*(x<0?313:330)
    f.casework('steel',x,123,z,73,176,54)
    f.casework('armor',x,161,z,99,87,68)
    f.disc('steel',[x,161,z+s*31],[0,0,s],31,17,8)
    f.disc('trim',[x,161,z+s*47],[0,0,s],16,11,6)
    f.turn('steel',[x,203,z],[x,267,s*255],19,19,12)
  }
  f.casework('team',-44,278,225,140,13,58)
  f.casework('steel',-8,248,0,187,74,41)
  for(const x of [-86,71])f.bolt(x,285,0,12)
}

function plateH(f:Bench){
  shoes(f,271,321,55)
  f.cast('steel',[-431,28,146,166],[-303,31,255,313],[190,67,238,384],[407,58,161,265])
  f.cast('recess',[-417,110,174,182],[-324,173,312,329],[192,168,286,362],[416,123,189,252])
  f.cast('armor',[-425,147,188,167],[-292,230,361,321],[-148,261,415,328],
    [136,243,396,382],[335,172,265,326],[453,145,176,257])
  f.cast('steel',[-243,340,386,149],[-151,384,442,156],[105,372,421,157],[202,329,358,144])
  f.vent(-48,436,0,117,214)
  for(const s of [-1,1]){
    f.cast('armor',[-320,84,176,24,s*281],[-236,104,269,52,s*321],
      [115,105,279,57,s*364],[255,98,204,43,s*339],[366,80,133,32,s*289])
    f.hose('steel',19,[-126,336,s*295],[-124,393,s*352],[37,393,s*371],[69,334,s*337])
    f.cast('team',[91,151,218,18,s*409],[166,141,218,12,s*403])
    f.cast('steel',[168,309,385,71,s*189],[225,263,349,93,s*187],[317,191,279,108,s*166])
    for(let i=0;i<3;i++){
      const x=215+i*32,y=361-i*23
      f.cast('armor',[x-11,y-21,y+6,87,s*182],[x+11,y-38,y-11,93,s*182])
    }
  }
  for(const x of [-174,-51,183])f.cap(x,188,x<0?395+x*.138:396,38)
}

function plateG(f:Bench){
  // Two independent leaves pinned across a protected transverse seam.
  f.disc('steel',[0,162,-402],Z,106,804,32)
  for(const s of [-1,1]){
    const leaf=bench()
    for(const j of [-1,1]){
      const z=245*j
      leaf.cast('steel',[0,56,199,72,z],[368,28,148,65,z],[536,31,105,55,z*.86])
      leaf.casework('recess',302,38,z,269,76,185)
      leaf.hose('steel',17,[68,249,z],[168,310,z*1.23],[283,255,z*1.39],[398,167,z])
    }
    leaf.cast('steel',[61,69,211,384],[194,72,229,405],[499,74,158,318],[564,51,110,265])
    leaf.cast('armor',[89,181,292,354],[148,166,312,391],[279,168,286,363],
      [486,117,225,311],[594,95,126,237])
    leaf.cast('armor',[142,290,324,184],[254,273,342,185],[462,211,259,124],[514,187,211,74])
    leaf.cast('team',[347,286,312,118],[399,247,287,115])
    for(const side of [-1,1]){
      for(const x of [152,292])leaf.bolt(x,338-x*.19,side*275,14)
      leaf.cast('steel',[149,110,211,26,side*389],[202,101,239,37,side*379],[382,101,193,29,side*336])
    }
    f.attach(leaf,[0,0,0],[0,s<0?Math.PI:0,0])
  }
  for(const z of [-365,-115,176]){
    f.collar('armor',[0,162,z],Z,144,98,184,12)
    f.collar('trim',[0,162,z-21],Z,116,99,22,24)
  }
  f.cap(0,162,392,109)
}

function plateT(f:Bench){
  // Stepped carapace. The tall center rib protects a field-replaceable
  // load pin. Each lapped outer shoe hangs from its own suspension beam.
  f.cast('steel',[-609,143,221,117],[-481,91,339,191],[224,70,365,188],[645,96,183,107])
  f.cast('armor',[-593,199,288,112],[-374,265,434,144],[-166,311,491,148],
    [285,319,456,145],[617,156,258,83],[697,137,178,69])
  f.cast('steel',[-271,418,474,98],[-164,442,532,91],[191,434,511,83],[318,371,438,65])
  f.vent(-81,530,0,126,134)
  for(const s of [-1,1]){
    for(const x of [-341,0,341]){
      const station=bench()
      station.disc('steel',[0,164,106],Z,94,314,18)
      station.casework('recess',-41,95,341,236,137,149)
      station.sheet('steel',69,[-171,158,451,338,201],[-74,131,489,367,224],[148,154,461,322,205])
      station.sheet('armor',103,[-171,171,437,372,235],[-91,144,521,404,229],[101,158,491,394,218],[163,211,427,323,186])
      station.sheet(x===0?'team':'steel',29,[-72,173,504,408,245],[-22,172,501,406,242])
      station.sheet('steel',75,[-141,434,513,199,104],[-62,459,552,204,93],[89,446,527,176,89])
      station.cap(-35,121,512,54)
      station.hose('steel',14,[-111,327,207],[-112,374,277],[-119,316,392],[-113,240,429])
      station.sheet('steel',35,[54,209,423,368,257],[126,226,398,341,254])
      for(let i=0;i<4;i++){
        const y=357-i*24,z=239+i*41
        station.sheet('trim',18,[74,z,z+22,y,y-11],[113,z,z+22,y-22,y-28])
      }
      for(const d of [-97,77])station.bolt(d,352,256,14)
      f.attach(station,[x,x===0?11:-26,0],[0,s<0?Math.PI:0,0])
    }
    f.hose('steel',20,[-62,443,s*99],[24,498,s*156],[173,482,s*145],[225,412,s*88])
    f.disc('trim',[461,213,s*92],X,29,145,24)
  }
}

function reactive(f:Bench){
  shoes(f,272,182,45)
  for(const z of [-304,304]){
    f.turn('steel',[-139,74,z],[-119,427,z],48,37,8)
    f.turn('trim',[155,59,z],[-119,414,z],31,31,8)
  }
  const wall=bench()
  wall.casework('steel',-75,0,0,87,497,741)
  for(const z of [-245,0,245])for(const y of [-121,121]){
    wall.casework('recess',-8,y,z,63,236,238)
    wall.casework('armor',39,y,z,77,222,226)
    wall.casework('steel',78,y+72,z,15,29,171)
    for(const d of [-77,77])wall.disc('trim',[89,y+72,z+d],X,12,7,6)
    wall.casework('team',81,y-58,z+57,11,34,71)
    for(const v of [-1,1]){
      wall.disc('steel',[71,y-61,z-41+v*21],X,14,19,6)
      wall.disc('trim',[86,y-61,z-41+v*21],X,8,6,6)
      wall.casework('steel',24,y,z+v*111,79,77,22)
    }
  }
  for(const z of [-378,378])wall.disc('steel',[0,-249,z],Y,21,499,8)
  f.attach(wall,[25,281,0],[0,0,.58])
  f.cap(47,275,371,46)
}

function mirror(f:Bench){
  const panel=bench()
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const k=j+.5*(i&1)
    if(Math.abs(k)>2||Math.abs(k)+Math.abs(i)*.5>2.15)continue
    const y=i*108,z=k*125,x=32-i*i*2-k*k*2
    panel.disc('steel',[-57,y,z],X,74,x+51,6)
    panel.disc('trim',[x-12,y,z],X,71,23,6)
    panel.disc('glass',[x+10,y,z],X,64,9,6)
    panel.disc('trim',[x+18,y,z],X,55,4,6)
    panel.disc((i+j)%4?'glass':'team',[x+22,y,z],X,48,4,6)
  }
  panel.casework('armor',-91,0,0,108,434,433)
  for(const z of [-182,182])panel.disc('steel',[-108,-225,z],Y,39,465,8)
  f.attach(panel,[0,201,0],[0,0,.98])
}

function stealth(f:Bench){
  f.casework('recess',-76,69,0,361,124,432)
  f.cast('steel',[-322,132,184,75],[-201,78,241,181],[278,26,152,102],[437,30,80,28])
  f.cast('glass',[-354,171,203,75],[-227,148,301,154],[227,111,175,92],[451,57,91,32])
  // The black shutter glass needs a visible nickel leading edge and
  // return rod. The fixed spine holds the individual hinge pins.
  f.cast('steel',[-316,187,246,35],[-199,263,327,61],[36,196,252,46],[328,106,139,25])
  f.cast('trim',[-313,231,247,16],[-204,295,329,19],[-77,270,293,15])
  f.vent(-156,313,0,75,84)
  f.disc('trim',[322,119,0],X,36,53,16)
  f.disc('glass',[367,119,0],X,31,24,12)
  f.disc('light',[388,119,0],X,17,8,12)
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const blade=bench()
    blade.cast('steel',[-261,25,78,64],[-150,29,108,81],[95,26,85,71],[263,14,54,28])
    blade.cast('glass',[-294,49,94,59],[-151,69,123,79],[121,52,99,58],[295,18,49,26])
    blade.cast(j===1?'team':'trim',[-261,81,106,47],[-227,91,118,48])
    blade.cast('steel',[-221,75,110,16],[-162,91,138,17],[147,72,97,8])
    blade.cast('trim',[-167,116,127,10,s*55],[96,87,103,9,s*43],[264,48,65,7,s*25])
    blade.disc('steel',[-205,89,-87],Z,34,174,18)
    blade.disc('trim',[-205,89,s*81],[0,0,s],25,19,12)
    blade.disc('brass',[-205,89,s*93],[0,0,s],13,11,6)
    f.attach(blade,[73-j*116,130-j*26,s*(146+j*115)],[-s*.18,s*.24,-.079])
    f.turn('steel',[-180,81,s*93],[-201-j*59,118-j*26,s*(168+j*117)],24,29,12)
  }
}

export const armorKits={plateL,plateM,plateH,plateG,plateT,reactive,mirror,stealth}
