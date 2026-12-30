import {projectorWorks,type Projector} from './projectorWorks.ts'
import {arcHead,voidHead,tankSwitchgear} from './lanceHeads.ts'
import {clamps,cradle,guides,iris,radial,tau,type MediumEnergy} from './energyWorks.ts'

// The outer winding, circulating water jacket and anode form one moving
// chamber. Three armoured heat shields uncover the winding as the current
// rises. Their guideways run back to the cold end, clear of the throat.
function plasmaHead(rig:Projector){
  const {section,far,slide}=rig
  const m=section(slide)
  rig.gun.userData.boreDiameter=.146
  m.turn('steel',0,0,[[137,121],[228,158],[348,169],[453,134],
    [618,133],[691,154],[811,118],[930,105]],far?24:41)
  m.turn('copper',0,0,[[386,127],[428,151],[629,143],[666,133]],far?21:34)
  m.turn('blued',0,0,[[694,121],[733,148],[778,147],[849,128],[919,97]],far?21:38)
  m.turn('machined',0,0,[[831,116],[861,133],[873,128],[891,115]],far?18:31)
  iris(m,73,far,'plasma')
  if(!far){
    m.band('steel',0,0,262,302,175,5,34)
    m.band('recess',0,0,305,343,176,4,35)
    m.band('trim',0,0,328,341,178,3,38)
    m.band('steel',0,0,366,408,168,6,36)
    m.turn('steel',0,0,[[441,134],[453,147],[603,140],[632,133]],34)
    // Dark clamping strips separate the wide copper cooling braids.
    for(let i=0;i<4;i++){
      const x=429+i*51,r=150-i*2
      m.band('steel',0,0,x,x+17,r+4,3,32)
      m.band('copper',0,0,x+22,x+42,r+2,2,32)
    }
    m.band('steel',0,0,638,693,162,6,36)
    m.band('trim',0,0,646,662,165,3,34)
    m.turn('glass',0,0,[[704,146],[707,152],[714,152],[716,147]],34).userData.excited=0x9237b3
    m.band('recess',0,0,807,836,141,4,36)
    m.band('brass',0,0,896,914,118,3,33)
    m.band('steel',0,0,908,923,117,3,34)
    // Cooling pipes fan around the ceramic throat. The two feed rails
    // meet the separate clamping shoes on the front casting.
    for(let j=0;j<9;j++){
      const a=j*tau/9,f=radial(a)
      m.casing('titanium',0,0,a,.525,[[704,125],[792,115],[859,109],[829,145],
        [768,161],[718,155]],7,5)
      m.casing('blued',0,0,a,.193,[[794,123],[893,96],[929,101],
        [907,119],[818,143]],3,4)
      m.rod('trim',f(731,149),f(818,142),6,5,11)
      m.rod('steel',f(743,133),f(742,163),9,9,10)
      m.rod('recess',f(741,161),f(741,167),6,5,8)
    }
  }
  for(let i=0;i<3;i++){
    const a=i*tau/3,f=radial(a),c=Math.cos(a),s=Math.sin(a)
    const shield=far?m:section(slide,[5,-.05,.033*c,.033*s])
    m.casing('steel',0,0,a,1.34,[[235,119],[435,131],[468,160],
      [386,185],[296,191],[241,163]],19,7)
    shield.casing('steel',0,0,a,1.48,[[322,167],[612,148],[776,132],
      [701,163],[499,197],[368,201]],32,8)
    shield.casing('armor',0,0,a,1.13,[[345,178],[539,165],[698,151],
      [592,184],[446,212],[382,209]],37,8)
    if(far)continue
    shield.casing('composite',0,0,a,.74,[[373,192],[568,181],[585,193],
      [424,216],[391,211]],21,7)
    shield.casing('armor',0,0,a,.48,[[381,208],[491,193],[538,202],
      [456,217],[408,219]],17,6)
    for(let j=0;j<5;j++){
      const x=464+22*j,h=216-4*j
      shield.rod('steel',f(x-8,h,-51),f(x+7,h-3,51),5,6,9)
    }
    guides(m,shield,f,481,164,89,-57,37)
    clamps(shield,f,415,196,67)
    clamps(shield,f,612,170,54)
    for(const sign of [-1,1]){
      const u=sign*124
      m.conduit('rubber',10,[f(258,91,u*.72),f(318,116,u),
        f(396,143,u*1.07),f(627,105,u*1.11),f(687,95,u*.88)])
      m.conduit('trim',5,[f(334,121,u*.79),f(361,143,u*.92),
        f(462,131,u*1.05),f(567,117,u*1.09),f(674,97,u*.86)])
      m.rod('steel',f(344,96,u*.91),f(395,151,u*1.08),12,14,12)
      m.rod('steel',f(584,96,u*.91),f(605,126,u*1.09),11,13,12)
      shield.rod('steel',f(418,145,u*.88),f(716,117,u*.73),18,13,14)
      shield.rod('machined',f(587,134,u*.86),f(692,126,u*.73),8,7,12)
    }
    shield.seal()
  }
  m.seal()
}

// The Peregrine carries a short, opposed quadrupole. Magnetic poles are
// aligned on the diagonals and leave the four radial slots open. A pair
// of copper return straps passes behind each thick, chamfered pole shoe.
function gravityHead(rig:Projector){
  const {section,slide,far}=rig
  const m=section(slide)
  rig.gun.userData.boreDiameter=.178
  m.turn('steel',0,0,[[162,116],[255,143],[342,149],[475,122],
    [564,105],[702,113],[771,139],[872,136],[952,118]],far?21:38)
  m.turn('composite',0,0,[[352,137],[456,136],[651,108],[812,123]],far?18:29)
  m.turn('copper',0,0,[[444,128],[478,148],[522,139],[547,119]],far?15:26)
  m.turn('blued',0,0,[[673,107],[732,139],[811,148],[859,146],[927,123]],far?17:35)
  iris(m,89,far,'gravity')
  if(!far){
    m.band('steel',0,0,283,315,164,5,34)
    m.band('trim',0,0,321,333,154,3,31)
    m.band('steel',0,0,381,433,153,6,33)
    m.band('steel',0,0,529,557,138,4,34)
    m.band('trim',0,0,569,582,133,3,30)
    m.turn('glass',0,0,[[571,121],[602,128],[681,124],[741,111]],33)
    m.band('copper',0,0,601,641,136,6,29)
    m.band('recess',0,0,647,675,133,4,29)
    m.band('steel',0,0,688,715,132,4,31)
    m.band('steel',0,0,751,812,152,5,31)
    m.turn('glass',0,0,[[821,146],[823,151],[831,151],[833,146]],32).userData.excited=0x5930bf
    m.band('trim',0,0,854,882,145,4,33)
  }
  for(let i=0;i<4;i++){
    const a=tau*(i+.5)/4,f=radial(a)
    const shoe=far?m:section(slide,[5,.045,-.026*Math.cos(a),-.026*Math.sin(a)])
    // A slender bowed link gives the magnet clearance below the
    // airframe. Each link meets a split pair of charging rails.
    m.casing('steel',0,0,a,.85,[[261,111],[364,128],[639,163],
      [781,175],[712,208],[479,195],[297,164]],26,6)
    m.casing('armor',0,0,a,.67,[[275,147],[504,170],[617,188],
      [561,203],[382,201],[325,188]],-23,6)
    shoe.casing('steel',0,0,a,1.07,[[556,156],[812,175],[943,138],
      [932,189],[787,245],[629,226]],13,8)
    shoe.casing('armor',0,0,a,.81,[[625,197],[901,180],[916,205],
      [822,241],[731,253],[662,232]],-31,8)
    if(far)continue
    m.casing('steel',0,0,a,.42,[[307,175],[443,186],[576,190],
      [524,207],[347,196]],11,5)
    for(const d of [-1,1]){
      const u=d*72
      m.rod('steel',f(362,139,u),f(603,159,u),17,15,13)
      m.rod('machined',f(502,153,u),f(733,169,u),9,10,13)
      m.rod('steel',f(663,132,u*.64),f(685,183,u),21,19,14)
      m.conduit('rubber',9,[f(284,114,u*.61),f(352,132,u),
        f(572,169,u*1.28),f(686,149,u*1.45),f(747,103,u)])
      m.conduit('brass',6,[f(399,129,u),f(509,158,u*1.26),
        f(679,171,u*1.48),f(786,137,u*1.3),f(817,96,u)])
      shoe.rod('copper',f(626,177,u*1.14),f(840,159,u*1.32),13,12,12)
      shoe.rod('steel',f(837,161,u*1.31),f(903,136,u*1.19),15,14,12)
    }
    shoe.casing('composite',0,0,a,.49,[[677,213],[838,208],[846,232],
      [761,253],[714,249]],23,6)
    shoe.casing('steel',0,0,a,.29,[[712,227],[843,213],[839,239],
      [747,256],[706,246]],13,5)
    shoe.casing('titanium',0,0,a,.91,[[838,157],[913,149],[939,147],
      [938,176],[902,196],[875,184]],21,7)
    shoe.casing('copper',0,0,a,.73,[[923,150],[942,146],[950,151],
      [946,169],[932,175],[925,168]],6,7)
    guides(m,shoe,f,692,209,58,52,-31)
    clamps(shoe,f,801,236,51)
    for(let j=0;j<4;j++){
      const x=722+22*j,h=252-Math.max(0,j-1)*3
      shoe.rod('steel',f(x-5,h,-40),f(x+8,h-3,40),6,6,9)
    }
    shoe.seal()
  }
  m.seal()
}

// Bypass the generic trunnion on the dedicated tank bridges, which own
// the rear casting and the feed. Both the shooter and the contact plate
// must keep the same proportions under independent X and YZ scaling.
export function energyProjector(kind:MediumEnergy,far:boolean,tank=false){
  const rig=projectorWorks(far)
  rig.gun.name=kind
  if(!tank)cradle(rig,kind)
  else if(kind==='arclance'||kind==='voidlance')tankSwitchgear(rig,kind==='arclance')
  rig.terminal(0,0)
  if(kind==='arclance')arcHead(rig)
  else if(kind==='voidlance')voidHead(rig)
  else if(kind==='gravity')gravityHead(rig)
  else plasmaHead(rig)
  return rig.gun
}
