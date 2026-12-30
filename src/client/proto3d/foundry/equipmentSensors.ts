import { bench, type Bench, X,Y,Z } from './equipmentWorks.ts'

// A floating objective sits behind the shade. The outer focus ring has
// individual grip pads, leaving gaps for the locking pin and scale index.
function objective(f:Bench,x:number,y:number,z:number,r:number){
  f.optic(x,y,z,r,'light')
  f.collar('armor',[x-r*.49,y,z],X,r*1.26,r*1.05,r*.42)
  f.collar('steel',[x-r*.04,y,z],X,r*1.16,r*.95,r*.26)
  for(let j=0;j<22;j++){
    const a=j*Math.PI/12
    f.disc('steel',[x-r*.45,y+r*1.25*Math.sin(a),z+r*1.25*Math.cos(a)],X,r*.061,r*.31,8)
  }
  f.collar('brass',[x+r*.16,y,z],X,r*1.14,r*1.05,r*.08)
}

function mast(f:Bench,x:number,y:number,z:number,h:number){
  f.disc('recess',[x,y,z],Y,38,67,8)
  f.disc('brass',[x,y+53,z],Y,32,36,12)
  f.turn('steel',[x,y+73,z],[x,y+h,z],15,8,12)
  for(let n=0;n<4;n++)f.disc('rubber',[x,y+79+n*14,z],Y,22,9,10)
  f.disc('trim',[x,y+h-35,z],Y,10,35)
  f.disc('heat',[x,y+h,z],Y,10,10)
}

function uplink(f:Bench){
  f.foot(257,131)
  f.turn('steel',[0,100,0],[0,377,0],154,110,24)
  f.collar('team',[0,167,0],Y,148,131,24)
  for(const s of [-1,1]){
    f.cast('armor',[-131,107,185,27,s*139],[-120,95,425,39,s*139],
      [42,112,464,36,s*139],[134,135,189,27,s*139])
    f.hose('rubber',16,[42,135,s*181],[-42,244,s*201],[-133,370,s*233],[-74,455,s*251])
  }
  f.disc('steel',[0,399,-190],Z,82,380)
  const dish=bench()
  dish.casework('steel',-25,0,0,129,551,945)
  dish.casework('armor',15,0,0,84,588,985)
  dish.casework('recess',63,0,0,23,495,887)
  for(const z of [-311,-104,104,311])for(const y of [-114,114]){
    dish.casework('steel',78,y,z,18,219,198)
    for(let j=-3;j<=3;j++)dish.pad('glass',89,y+j*29,z,8,22,175)
    dish.disc('brass',[89,y-88,z+77],X,7,7,8)
  }
  for(const s of [-1,1]){
    dish.casework('team',0,139,s*468,112,79,54)
    for(const y of [-191,0,190])dish.disc('steel',[56,y,s*460],X,10,7,6)
    dish.pad('trim',60,262,s*229,13,9,374)
    dish.hose('steel',14,[-62,80,s*459],[-85,98,s*526],[2,202,s*541],[20,224,s*469])
  }
  dish.vent(-23,272,0,86,284)
  mast(dish,-34,278,378,238)
  f.attach(dish,[64,456,0],[0,-.29,.54])
}

function sensor(f:Bench){
  f.casework('armor',-42,63,0,462,126,427)
  f.vent(-204,126,0,81,253)
  const race=bench()
  race.foot(158,91)
  f.attach(race,[24,118,0])
  f.disc('steel',[24,90,0],Y,125,228)
  f.disc('recess',[24,294,0],Y,94,201)
  f.disc('trim',[24,348,0],Y,77,291)
  f.collar('armor',[24,193,0],Y,158,97,108,12)
  f.collar('brass',[24,356,0],Y,106,72,29)
  f.collar('steel',[24,425,0],Y,93,72,66)
  f.disc('steel',[24,579,0],Y,119,108)
  for(const s of [-1,1]){
    f.pipe(24,[98,117,164*s],[76,582,s*114])
    f.hose('rubber',19,[-184,118,s*119],[-177,399,s*183],[-113,559,s*162],[-34,655,s*112])
  }
  f.cast('steel',[-153,665,859,113],[-86,617,882,172],[71,621,899,184],[201,672,846,146])
  f.cast('armor',[-182,773,884,130],[-110,786,959,174],[118,849,947,192],[235,845,914,166])
  f.optic(204,756,57,86)
  f.optic(212,715,-86,51,'light')
  f.optic(215,803,-88,35,'light')
  f.cap(-26,755,161,85)
  f.vent(-10,955,0,105,157)
  f.pad('team',164,931,0,32,13,231)
  mast(f,-94,929,-115,221)
}

function targeting(f:Bench){
  f.casework('recess',0,71,0,493,142,628)
  f.cast('armor',[-279,57,229,194],[-161,32,323,317],[46,51,332,326],[181,85,217,304])
  f.casework('steel',-78,327,0,121,18,245)
  f.vent(-78,336,0,94,216)
  for(const s of [-1,1]){
    const z=158*s
    objective(f,238,223,z,117)
    f.casework('team',-6,327,z,148,24,112)
    f.hose('steel',15,[-236,175,z*1.39],[-222,226,s*336],[-54,251,s*341],[67,231,s*283])
  }
  f.casework('recess',-84,151,323,181,81,31)
  for(let i=0;i<6;i++)f.pad('trim',-146+i*24,151,342,11,58,9)
  f.pad('heat',151,129,0,77,19,29)
  f.optic(193,133,0,37,'light')
}

function optics(f:Bench){
  f.casework('steel',-41,79,0,597,135,208)
  for(const d of [-224,196]){
    f.casework('recess',d,148,0,130,141,242)
    f.cap(d,144,119,49)
    f.collar('armor',[d-43,293,0],X,178,136,81)
    f.casework('armor',d,456,0,82,56,136)
    f.bolt(d,483,0,14)
  }
  f.disc('steel',[-506,293,0],X,143,817,40)
  f.collar('rubber',[-527,293,0],X,167,111,128)
  f.collar('brass',[-402,293,0],X,152,135,27)
  f.disc('steel',[0,293,78],Z,104,134)
  f.cap(0,293,198,91)
  f.disc('recess',[0,391,0],Y,95,111)
  f.collar('trim',[0,482,0],Y,111,81,26,24)
  f.disc('steel',[0,506,0],Y,113,36,32)
  f.pad('light',0,545,0,127,8,16)
  f.turn('steel',[214,293,0],[392,293,0],146,185,36)
  objective(f,523,293,0,174)
}

function painter(f:Bench){
  f.foot(225,87)
  f.cast('steel',[-390,118,181,97],[-293,71,271,148],[191,85,259,165],[295,172,222,131])
  f.cast('armor',[-353,231,334,72],[-263,211,401,137],[46,255,438,134],[185,230,381,92])
  f.vent(-103,427,0,137,136)
  f.casework('team',-214,301,128,95,91,33)
  f.disc('recess',[118,307,0],X,106,271)
  for(let j=0;j<5;j++)f.collar('steel',[216+j*31,307,0],X,119,95,18,22)
  f.optic(441,307,0,88)
  for(const s of [-1,1]){
    f.disc('trim',[91,151,s*108],X,28,315,18)
    f.optic(404,151,s*108,36,'light')
  }
  f.hose('brass',13,[-205,173,118],[-61,237,199],[83,320,182],[189,327,80])
  f.cap(0,142,147,65)
  f.disc('steel',[-205,173,100],Z,27,72,8)
  f.casework('steel',-219,277,131,45,49,31)
  for(const x of [-122,-71,-20])f.casework('recess',x,277,128,28,52,32)
}

function pointdef(f:Bench){
  f.foot(289,149)
  for(const s of [-1,1]){
    f.cast('armor',[-185,143,218,31,s*215],[-107,90,491,46,s*215],
      [48,96,511,47,s*215],[164,146,182,34,s*215])
    f.casework('steel',-32,211,216*s,165,112,98)
  }
  f.cap(-18,408,242,82)
  f.disc('steel',[-18,408,-253],Z,59,506)
  const head=bench()
  head.casework('steel',-41,0,0,443,297,386)
  head.casework('armor',-74,109,0,403,159,388)
  head.vent(-102,188,0,118,243)
  head.casework('team',59,194,0,73,18,283)
  head.disc('recess',[74,-33,-51],X,127,223)
  head.collar('armor',[204,-33,-51],X,141,109,72)
  head.optic(343,-33,-51,111,'light')
  head.optic(224,65,118,57)
  head.optic(222,-65,124,39,'light')
  head.hose('brass',15,[-235,35,134],[-302,101,152],[-218,222,162],[-115,172,163])
  f.attach(head,[-18,408,0],[0,0,.59])
}

function packlink(f:Bench){
  f.casework('steel',-26,88,0,470,177,512)
  f.casework('armor',-8,138,0,511,144,530)
  f.casework('recess',171,201,0,147,91,368)
  for(const z of [-112,-56,0,56,112])f.pad('light',237,211,z,18,17,31)
  f.vent(48,218,0,106,184)
  f.disc('steel',[-90,178,0],Y,104,106)
  f.disc('glass',[-90,277,0],Y,96,70)
  f.collar('light',[-90,292,0],Y,98,89,18)
  f.disc('armor',[-90,336,0],Y,112,31,24)
  for(const s of [-1,1]){
    const fin=bench()
    fin.cast('steel',[-208,379,462,39],[-122,65,505,45],[28,-7,180,61],[98,23,68,51])
    fin.cast('armor',[-203,427,484,43],[-122,165,511,56],[18,39,272,67],[66,34,119,43])
    fin.turn('brass',[44,126,0],[-102,457,0],22,12,8)
    fin.casework('team',-129,457,0,83,64,129)
    fin.turn('recess',[16,118,s*64],[-111,422,s*55],39,26,8)
    fin.turn('trim',[14,117,s*88],[-109,418,s*74],11,11,8)
    fin.disc('steel',[12,91,s*43],[0,0,s],54,58,10)
    fin.disc('brass',[12,91,s*95],[0,0,s],25,16,6)
    fin.hose('steel',13,[34,9,s*49],[-32,113,s*131],[-122,321,s*95],[-129,376,s*14])
    f.attach(fin,[-31,197,s*169],[s*.36,0,0])
  }
  f.cap(25,153,247,65)
}

function jammer(f:Bench){
  f.casework('steel',0,129,0,576,256,664)
  f.casework('armor',-125,209,0,337,288,662)
  f.vent(-156,355,0,137,289)
  for(const s of [-1,1]){
    mast(f,-129,345,s*212,s<0?512:674)
    const horn=bench()
    horn.casework('steel',4,0,0,257,164,112)
    horn.cast('armor',[92,-85,82,61],[261,-170,172,97],[298,-175,177,104])
    horn.cast('recess',[247,-126,127,59],[306,-153,153,82])
    horn.casework('steel',309,0,0,12,39,144)
    horn.casework('brass',318,0,0,12,21,73)
    horn.casework('steel',132,-13,s*81,94,124,38)
    for(const y of [-88,84])horn.turn('trim',[112,y,s*58],[261,y*1.33,s*92],11,10,8)
    for(const y of [-49,-12,25])horn.pad('trim',128,y,s*101,71,14,11)
    horn.casework('recess',279,0,s*98,22,172,19)
    for(const y of [-134,134])horn.disc('trim',[298,y,s*75],X,9,10,6)
    horn.casework('team',221,156,0,37,32,156)
    f.attach(horn,[56,266,s*159],[0,-s*.32,.29])
  }
  f.casework('recess',-102,180,331,268,195,36)
  for(let i=0;i<6;i++)f.casework('steel',-110,101+i*31,351,226,19,32)
  f.hose('rubber',19,[-231,301,298],[-151,399,378],[52,343,386],[105,259,171])
}

export const sensorKits={uplink,sensor,targeting,optics,painter,pointdef,packlink,jammer}
