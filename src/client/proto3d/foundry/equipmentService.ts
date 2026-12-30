import {bench,type Bench,X,Y,Z} from './equipmentWorks.ts'
import type {Point} from './hulls.ts'

function torch(f:Bench){
  f.disc('steel',[-117,0,0],X,87,293)
  f.collar('armor',[-86,0,0],X,99,81,142,16)
  f.collar('team',[29,0,0],X,102,94,33,16)
  for(let i=0;i<4;i++)f.collar('steel',[76+i*23,0,0],X,96,79,13,22)
  f.turn('brass',[157,0,0],[234,0,0],83,42,24)
  f.optic(246,0,0,40,'light')
  for(const s of [-1,1]){
    f.turn('steel',[53,-38,s*72],[231,-44,s*72],23,20,12)
    f.turn('trim',[217,-44,s*72],[291,-21,s*43],24,11,12)
    f.turn('heat',[291,-21,s*43],[301,-15,s*36],11,6,8)
  }
}

function repair(f:Bench){
  // Folding beam head. The external loop follows the upper elbow and
  // runs into the brass focusing sleeve at the end of the wrist.
  f.foot(215,104)
  f.disc('steel',[0,99,0],Y,126,101,20)
  f.cast('armor',[-223,356,471,67],[-150,193,513,68],[35,96,211,107],[126,98,161,82])
  f.hose('rubber',22,[92,159,77],[23,239,164],[-132,330,149],[-209,417,74])
  f.disc('steel',[-139,447,-121],Z,92,242)
  f.cap(-139,447,116,93)
  f.cap(0,161,88,57)
  f.turn('steel',[133,166,-39],[60,291,-39],33,26,20)
  f.turn('trim',[68,275,-39],[-16,421,-39],21,21,20)
  f.hose('brass',17,[-176,350,-27],[-275,480,-95],[-181,609,-69],[49,635,-44],[163,592,33])
  const head=bench()
  torch(head)
  head.casework('steel',-168,-38,0,258,116,125)
  head.casework('armor',-179,14,0,216,116,147)
  head.vent(-171,73,0,114,92)
  head.hose('brass',11,[-144,10,68],[-25,115,71],[81,111,59],[157,37,65])
  f.attach(head,[132,543,0],[0,0,-.175])
}

function repairM(f:Bench){
  f.foot(356,135)
  f.casework('steel',-35,207,0,408,227,466)
  f.cast('armor',[-322,128,369,92],[-207,140,483,211],[63,173,475,204],[174,277,387,174])
  f.optic(212,326,0,137,'light')
  f.vent(-51,485,0,139,264)
  for(const s of [-1,1]){
    const arm=bench()
    torch(arm)
    arm.casework('armor',-116,0,0,109,162,178)
    arm.cap(-97,-36,67,61)
    f.attach(arm,[265,372,s*421],[0,s*.23,-.34])
    f.disc('steel',[-157,311,167*s],[0,0,s],96,198,24)
    const pivot:Point=[-114,261,324*s]
    f.turn('steel',pivot,[174,388,438*s],61,59,16)
    f.turn('brass',[-48,238,314*s],[131,287,412*s],32,32,16)
    f.turn('trim',[125,285,408*s],[218,311,449*s],22,22,16)
    f.hose('rubber',22,[-201,399,134*s],[-189,500,327*s],[13,504,436*s],[161,446,452*s])
    f.disc('brass',[-257,134,s*243],Y,70,372,22)
    f.disc('steel',[-257,469,s*243],Y,75,72,22)
    f.hose('steel',17,[-257,522,s*243],[-211,586,s*243],[-157,556,s*170],[-87,468,s*105])
    for(const y of [179,373])f.collar('steel',[-257,y,s*243],Y,81,66,42,22)
  }
  f.cap(-132,304,336,92)
}

function smoke(f:Bench){
  f.foot(241,114)
  f.cast('steel',[-226,74,174,213],[-101,75,206,326],[121,71,174,334],[216,91,123,271])
  f.disc('steel',[13,142,-242],Z,93,484,20)
  for(const s of [-1,1]){
    const battery=bench()
    battery.casework('steel',0,48,0,431,126,148)
    battery.casework('armor',12,108,0,472,103,175)
    for(const x of [-69,69]){
      battery.bolt(x,159,58,11)
      battery.bolt(x,159,-58,11)
      battery.casework('steel',x,111,0,26,93,192)
    }
    for(const x of [-137,0,137]){
      battery.disc('steel',[x,22,0],Y,64,316,24)
      battery.collar('recess',[x,246,0],Y,65,47,137,26)
      battery.collar('trim',[x,354,0],Y,69,48,38,26)
      battery.collar('team',[x,299,0],Y,66,59,21,26)
      battery.disc('rubber',[x,310,0],Y,51,16)
      battery.disc('brass',[x,325,0],Y,13,5,14)
      battery.hose('rubber',9,[x,173,s*46],[x+18,112,s*106],[x+41,56,s*78],[x+24,31,s*28])
    }
    f.attach(battery,[21,107,s*156],[s*.42,0,-.32])
  }
  f.cap(-18,119,318,62)
}

function reinforced(f:Bench){
  // Load-bearing triangle, through-bolted at the corners. The lighter
  // tie rod braces the open return path between the two main rails.
  for(const s of [-1,1]){
    const z=s*169
    f.cast('steel',[-425,29,112,48,z],[-281,26,146,61,z],[293,26,146,61,z],[423,29,112,48,z])
    f.cast('armor',[-369,109,164,51,z],[-194,149,379,48,z],[-76,339,452,48,z],
      [86,344,452,48,z],[233,137,352,48,z],[369,112,168,51,z])
    for(const sign of [-1,1]){
      f.turn('trim',[0,120,z],[296*sign,186,z],22,22,10)
    }
    f.turn('steel',[0,116,z],[0,372,z],29,29,8)
  }
  for(const [x,y] of [[-341,103],[341,103],[0,392]]){
    f.disc('steel',[x,y,-245],Z,86,490,18)
    f.collar('armor',[x,y,-116],Z,106,81,232,14)
    f.collar('team',[x,y,19],Z,108,101,47,14)
    f.cap(x,y,225,85)
  }
  for(const x of [-168,168])f.cap(x,87,207,42)
}

function lightframe(f:Bench){
  // Open web. Each lightening hole is a through collar, so the mounting
  // fork and the opposite lip stay visible through the spar.
  const arm=bench()
  for(const s of [-1,1]){
    arm.cast('armor',[-399,84*s-18,84*s+21,37],[-186,128*s-14,128*s+17,45],
      [156,129*s-17,129*s+17,44],[404,83*s-18,83*s+22,39])
    arm.turn('trim',[-353,68*s,49],[341,63*s,49],11,11,10)
  }
  for(const i of [-2,-1,0,1,2]){
    const x=i*161,r=101-13*Math.abs(i)
    arm.collar('steel',[x,0,-31],Z,r,r*.69,62,24)
    arm.collar('trim',[x,0,26],Z,r*.86,r*.68,13,28)
    if(Math.abs(i)===2){
      arm.collar('brass',[x,0,-46],Z,r*.66,r*.47,91,24)
      arm.collar('armor',[x,0,-58],Z,r*.96,r*.58,41,14)
    }
  }
  for(const x of [-244,-78,78,244]){
    const h=Math.abs(x)>100?105:115
    for(const s of [-1,1]){
      arm.cast('steel',[x-42,41*s-17,41*s+17,25],[x-14,h*s-22,h*s+14,33],
        [x+14,h*s-22,h*s+14,33],[x+42,41*s-17,41*s+17,25])
      arm.disc('trim',[x,85*s,17],Z,16,21,12)
      arm.disc('recess',[x,85*s,35],Z,8,5,6)
    }
  }
  for(const i of [-1,1]){
    arm.casework('team',90*i,123,0,44,52,96)
    arm.bolt(166*i,146,0,14)
  }
  f.attach(arm,[0,173,0],[-.59,0,.18])
}

export const serviceKits={repair,repairM,smoke,reinforced,lightframe}
