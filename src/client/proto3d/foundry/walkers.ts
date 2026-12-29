// A station locates the slew bearing and specifies one articulated outrigger.
// Mirroring a row along the centre line preserves the order used by the gait.
type Station = [x:number,span:number,yaw:number,kneeHeight:number,kneeSpan:number,footSpan:number,width:number]
interface Spider {
  clearance:number
  stations:Station[]
}
export const walkers:Record<string,Spider>={
  // Four short pylons leave a wide exhaust corridor behind the missile rack.
  striker:{clearance:.233,stations:[
    [-.302,.335,-.54,.135,.351,.525,.133],
    [ .305,.335, .54,.135,.351,.525,.133],
  ]},
  // Narrow waist with long low back legs and a high leading pair.
  arachnid:{clearance:.198,stations:[
    [-.235,.293,-.868,.112,.256,.511,.093],
    [ .216,.278, .916,.149,.245,.481,.104],
  ]},
  // Short, widely separated anchor legs brace the heavy jaw assembly.
  crab:{clearance:.225,stations:[
    [-.313,.337,-.576,.091,.191,.337,.105],
    [-.114,.372,-.193,.117,.218,.36,.083],
    [ .084,.372,.133,.111,.228,.368,.085],
    [ .254,.371,.64,.108,.259,.377,.115],
  ]},
  // Wide recoil stance behind the breech, compact outriggers under the muzzle.
  scorpion:{clearance:.193,stations:[
    [-.334,.298,-.459,.225,.369,.582,.116],
    [-.068,.364, .211,.168,.269,.489,.097],
    [ .264,.328, .85,.132,.212,.353,.086],
  ]},
  // Six radial legs. Splay the end pairs past the hangar corners,
  // leaving a clear path for the central pair during the stride.
  broodmother:{clearance:.219,stations:[
    [-.281,.399,-.787,.119,.237,.423,.077],
    [ .012,.449,.039,.149,.255,.367,.085],
    [ .284,.397,.799,.137,.264,.429,.079],
  ]},
  // The mid-hip pair straddles the main gun bearing, clear of the radiators.
  arachne:{clearance:.306,stations:[
    [-.264,.302,-.82,.231,.338,.509,.109],
    [ .016,.346, .02,.267,.373,.569,.119],
    [ .282,.283, .79,.231,.338,.509,.109],
  ]},
  centipede:{clearance:.234,stations:Array.from({length:5},(_,i)=>[(i-2)*.193,.356,(i-2)*.214,.143,.243,.471,.091])},
}

type Biped=[width:number,height:number,stance:number,step:number,kneeX:number,kneeY:number,spread:number,toeOut:number]
export const bipeds:Record<string,Biped>={
  raider:[.113,.536,.163,.163,.169,.365,.119,.14],
  mantis:[.114,.564,.215,.088,-.133,.425,.119,.215],
  hunter:[.068,.424,.111,.188,-.153,.379,.113,.072],
  strider:[.171,.439,.235,.102,.161,.49,.164,.109],
  warlord:[.171,.609,.223,.058,.135,.426,.168,.135],
  titan:[.223,.672,.282,.043,.071,.483,.109,.057],
  // The long fork rides high over a raked pair of knees. The bunker
  // squats lower on wide, almost vertical load columns.
  lance:[.164,.571,.249,.058,.126,.437,.093,.066],
  monolith:[.221,.493,.284,.036,.073,.515,.064,.082],
}
