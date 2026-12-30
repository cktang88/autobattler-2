import { bench,type Bench,X,Y,Z } from './equipmentWorks.ts'

function deflector(f:Bench){
  f.casework('steel',-101,123,0,337,237,377)
  f.vent(-139,244,0,106,194)
  f.cap(-48,129,179,81)
  f.hose('brass',18,[-177,126,144],[-203,229,258],[-65,267,289],[51,224,196])
  const grid=bench()
  grid.casework('recess',-33,0,0,132,411,504)
  for(let i=-3;i<=3;i++){
    const z=78*i,x=41-11*Math.abs(i),h=261-25*Math.abs(i)
    grid.casework('steel',x,0,z,71,h*2,73)
    grid.casework('glass',x+32,0,z,31,h*1.67,62)
    grid.casework('light',x+47,0,z,12,h*1.49,11)
    for(const s of [-1,1]){
      grid.casework('armor',x+11,s*(h-41),z,73,71,74)
      grid.disc('steel',[x+42,s*(h-41),z],X,17,16,8)
      grid.disc('trim',[x+57,s*(h-41),z],X,9,6,6)
    }
  }
  for(const y of [-84,84]){
    grid.turn('steel',[93,y,0],[62,y,246],16,16,8)
    grid.turn('steel',[93,y,0],[62,y,-246],16,16,8)
  }
  f.attach(grid,[103,258,0],[0,0,.627])
}

function overcharge(f:Bench){
  // Offset, paired capacitor banks share two high-current bus bars.
  f.cast('steel',[-314,0,81,166],[-238,9,107,268],[129,9,113,271],[217,0,78,178])
  for(const s of [-1,1]){
    f.casework('armor',-56,78,242*s,341,102,78)
    f.turn('steel',[-166,371,s*232],[-166,107,s*249],24,23,12)
    f.turn('steel',[75,281,s*231],[75,111,s*249],24,23,12)
    for(const x of [-184,78])f.disc('trim',[x,89,s*267],[0,0,s],21,22,8)
  }
  for(const x of [-168,72])for(const z of [-119,119]){
    const h=x<0?378:273
    f.disc('steel',[x,94,z],Y,107,h)
    f.collar('glass',[x,142,z],Y,111,98,h-106)
    f.collar('armor',[x,132,z],Y,118,107,49,18)
    f.collar('trim',[x,h+21,z],Y,114,101,37)
    f.disc('brass',[x,h+83,z],Y,51,37,12)
    f.disc('steel',[x,h+113,z],Y,31,35,8)
    f.disc('light',[x,h+142,z],Y,21,11,8)
    if(z>0){
      f.casework('team',x,h+109,0,43,17,179)
      f.casework('brass',x-34,h+94,0,36,25,217)
    }
  }
  for(const s of [-1,1]){
    f.hose('brass',21,[-187,462,s*157],[-144,518,s*232],[82,427,s*251],[83,345,s*144])
    f.hose('steel',23,[171,71,s*119],[236,157,s*139],[212,274,s*129],[147,331,s*121])
  }
  f.casework('armor',219,116,0,123,156,158)
  f.optic(279,119,0,56,'light')
}

function emppop(f:Bench){
  // A toroidal field former around a single tall insulated post.
  f.foot(251,114)
  f.turn('armor',[0,96,0],[0,231,0],184,121,14)
  f.disc('steel',[0,204,0],Y,79,327)
  for(let j=0;j<7;j++){
    const y=219+41*j
    f.turn('brass',[0,y,0],[0,y+17,0],92,104,25)
    f.turn('steel',[0,y+16,0],[0,y+29,0],107,78,25)
  }
  f.collar('steel',[0,403,0],Y,135,77,54)
  f.profile('trim',[0,561,0],Y,Array.from({length:21},(_,i)=>{
    const a=i*Math.PI/10
    return [74*Math.sin(a),229+74*Math.cos(a)]
  }),48)
  f.collar('team',[0,552,0],Y,307,289,25,48)
  for(let j=0;j<6;j++){
    const strap=bench()
    strap.collar('steel',[229,561,-16],Z,81,68,32,24)
    strap.casework('steel',293,540,0,58,54,41)
    strap.disc('brass',[313,541,0],X,17,18,8)
    f.attach(strap,[0,0,0],[0,j*Math.PI/3,0])
  }
  f.disc('steel',[0,491,0],Y,111,131)
  f.disc('light',[0,606,0],Y,85,29)
  f.disc('glass',[0,624,0],Y,64,19)
  for(let j=0;j<4;j++){
    const arm=bench()
    arm.turn('steel',[56,483,0],[211,558,0],27,24,12)
    arm.hose('steel',15,[128,111,0],[181,203,0],[116,352,0],[94,443,0])
    arm.hose('brass',12,[154,111,41],[202,231,51],[152,352,41],[93,443,14])
    f.attach(arm,[0,0,0],[0,j*Math.PI*.5,0])
  }
}

function berserker(f:Bench){
  f.casework('recess',-76,192,0,448,377,439)
  f.casework('armor',-181,215,0,211,363,503)
  f.disc('steel',[22,211,0],X,196,143)
  f.collar('steel',[94,211,0],X,224,151,93,12)
  f.collar('heat',[165,211,0],X,158,115,35,36)
  f.collar('trim',[166,211,0],X,191,161,44,12)
  f.disc('recess',[165,211,0],X,123,47)
  f.disc('brass',[196,211,0],X,95,27,12)
  f.disc('steel',[219,211,0],X,71,18,8)
  f.disc('heat',[232,211,0],X,41,14,8)
  for(let j=0;j<8;j++){
    const tooth=bench()
    tooth.cast('steel',[123,109,154,32],[191,105,177,28],[223,80,161,23])
    tooth.disc('trim',[214,137,0],X,13,18,6)
    f.attach(tooth,[0,211,0],[j*Math.PI/4,0,0])
  }
  for(const s of [-1,1]){
    f.hose('steel',23,[-212,311,s*212],[-139,467,s*279],[79,343,s*261],[146,264,s*171])
    f.hose('brass',18,[-181,219,s*203],[-97,382,s*289],[44,311,s*235],[159,251,s*152])
    f.casework('steel',-71,109,s*216,287,112,82)
    for(let j=0;j<5;j++){
      const x=-171+j*46
      f.turn('trim',[x,85,s*254],[x+26,149,s*254],11,11,8)
    }
    f.cast('armor',[-141,282,389,74,s*126],[7,337,468,94,s*132],[118,345,507,61,s*119],[139,361,398,41,s*121])
  }
  f.vent(-183,397,0,135,218)
}

function hardened(f:Bench){
  // Screened junction box. A flexible armored loom returns to the
  // rear boss rather than disappearing at the edge of the cutout.
  f.casework('steel',0,176,0,481,328,468)
  f.cast('armor',[-298,35,271,211],[-225,57,397,249],[122,121,356,249],[246,202,306,197])
  f.casework('steel',-44,369,0,226,77,308)
  f.casework('armor',-41,409,0,198,37,297)
  for(const x of [-111,26])for(const z of [-116,116])f.bolt(x,428,z,13)
  f.casework('team',-43,431,0,159,17,39)
  f.casework('recess',230,138,0,71,192,421)
  for(const z of [-121,0,121]){
    f.disc('steel',[237,141,z],X,59,72,12)
    f.collar('brass',[299,141,z],X,56,37,19,18)
    f.disc('rubber',[301,141,z],X,37,42,18)
    f.hose('rubber',20,[337,141,z],[427,73,z],[342,-41,z],[69,-33,z],[26,54,z])
  }
  f.disc('steel',[-149,172,222],Z,91,72,12)
  f.hose('steel',33,[-149,172,281],[-91,201,354],[96,222,309],[134,186,174])
  f.collar('trim',[-149,172,281],Z,76,29,39,22)
}

function phantom(f:Bench){
  f.foot(274,112)
  const globe=bench()
  for(const s of [-1,1]){
    globe.casework('steel',-18,0,s*288,151,161,118)
    globe.disc('trim',[0,0,s*231],[0,0,s],76,133,22)
  }
  globe.collar('steel',[-65,0,0],X,299,251,119,44)
  globe.collar('armor',[31,0,0],X,314,264,43,36)
  globe.collar('light',[59,0,0],X,269,241,26,42)
  globe.disc('steel',[0,0,-258],Z,29,516)
  for(const [r,angle] of [[224,-.79],[148,.92]]){
    const gimbal=bench()
    gimbal.collar('steel',[-31,0,0],X,r,r-43,71,36)
    gimbal.collar('brass',[33,0,0],X,r+5,r-18,18)
    gimbal.collar('light',[26,0,0],X,r-26,r-43,21)
    globe.attach(gimbal,[0,0,0],[0,0,angle])
  }
  globe.disc('glass',[-39,0,0],X,86,92)
  globe.optic(69,0,0,67,'light')
  f.attach(globe,[0,389,0],[0,0,.488])
  for(const s of [-1,1]){
    f.cast('steel',[-149,101,203,54,s*227],[-58,87,481,54,s*302],[47,87,442,48,s*303],[138,112,216,51,s*207])
    f.turn('steel',[32,107,s*147],[36,355,s*312],49,48,12)
    f.hose('brass',15,[145,93,109*s],[151,208,s*248],[62,347,s*311],[7,411,s*311])
  }
  f.cap(0,389,340,89)
}

export const electronicKits={deflector,overcharge,emppop,berserker,hardened,phantom}
