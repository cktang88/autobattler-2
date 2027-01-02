// Real weapons and levels, fixed starting lineups. No status, health,
// animation or rendering override is needed to reproduce an effect.
const rigs = require('./heavy-rigs.cjs');
const titan = (gun=null, shield=null) => ({side:1,chassis:'titan',mounts:[null,null,gun,'reactive',shield],x:49,y:40});
const giant = {side:1,chassis:'goliath',mounts:['skyfortress','heavyflak','reactive'],x:49,y:40};
const shock = {side:0,chassis:'raider',mounts:['stungun','stungun'],level:3,x:46,y:52,count:3,spacing:2};
const mg = {side:0,chassis:'scout',mounts:['mg'],level:3,x:46,y:52};
const beam = id => ({side:0,chassis:'aegis',mounts:[id],level:3,x:46,y:52,count:4});
const repair = {side:1,chassis:'aegis',mounts:[null,'repair'],x:53,y:34};
const attacker = {side:0,chassis:'mastiff',mounts:['gauss'],level:3,x:46,y:53};
// Hit a moving walker with four independent streams plus two ballistic
// and two optical bearings. The viewpoints share exactly the same battle.
function converging(chassis){
  const titan=chassis==='titan', scale=titan ? 1 : .83;
  const gun=(frame,id,dx,dy)=>({side:0,chassis:frame,mounts:[id],x:49+dx*scale,y:42+dy*scale});
  return {start:10,target:8,zoom:titan ? 7.85 : 9.5,height:titan ? 2.5 : .66,yaw:[-.6,-.16],groups:[
    gun('scout','flamer',-4.8,9.7),gun('scout','flamer',4.8,9.7),
    gun('scout','flamer',-10,1),gun('scout','flamer',6,-8.6),
    gun('scout','mg',-8.6,-6.4),gun('scout','mg',10,2.5),
    gun('aegis','slowbeam',0,10),gun('arachnid','twinlaser',0,-10.8),
    {side:1,chassis,mounts:[null,null,null,'reactive'],x:49,y:42},
  ]};
}
const cases = {
  // A level-two Jackal has three rounds and each can finish one intact
  // scout. The Bulwark behind them needs a proper firing position.
  'advance-line':{start:18,target:0,zoom:10.15,center:[48,70],panTo:[48,40.5,250,28],height:.72,yaw:[-1.5,-1.5],low:.75,groups:[
    {side:0,chassis:'jackal',mounts:['cannon75'],level:2,x:48,y:81},
    ...[0,1,2].map(i=>({side:1,chassis:'scout',mounts:['mg'],x:i===1?49.5:48,y:66.5-i*12,stance:'holdPos'})),
    {side:1,chassis:'warden',mounts:['hmg','plateL'],x:49.5,y:30.5,stance:'holdPos'},
  ]},
  // A loaded twin turntable and a wheeled gun run the same crossing.
  // Keep the third unit at its post to pull the target across the nose.
  ...Object.fromEntries([
    ['tracks-pass','riot',['minigun','minigun']],
    ['wheels-pass','jackal',['cannon75']],
  ].map(([name,chassis,mounts])=>[name,{
    start:0,target:0,zoom:17.5,height:.67,yaw:[-.17,-1.42],low:.82,groups:[
      {side:0,chassis,mounts,x:40,y:51,stance:'charge'},
      {side:1,chassis:'warden',mounts:['hmg','plateL'],level:3,x:44,y:44,angle:Math.PI,stance:'charge'},
      {side:0,chassis:'warden',mounts:['flak','plateL'],x:37,y:44,stance:'holdPos'},
    ],
  }])),
  'gunship-shift':{start:0,target:0,zoom:24,height:1.86,yaw:[.2,.2],low:.81,groups:[
    {side:0,chassis:'gunship',mounts:['ac40','ac40'],x:48,y:63},
    {side:1,chassis:'scout',mounts:['mg'],x:45,y:56},
    {side:1,chassis:'warden',mounts:['cannon75','plateL'],x:52,y:55},
  ]},
  // The same oblique approach to a moving, unarmed Titan. Capture the
  // rotorcraft's brake and lateral pass or the jet's strike and break.
  ...Object.fromEntries([
    ['gunship-pass','gunship',['ac40','ac40'],100,16,1.87],
    ['jet-pass','strikejet',['guidedrocket','guidedrocket','targeting'],33,13,2.94],
  ].map(([name,chassis,mounts,start,zoom,height])=>[name,{
    start,target:0,zoom,height,yaw:[-.32,-.32],low:.79,groups:[
      {side:0,chassis,mounts,x:48,y:66},
      {side:1,chassis:'titan',mounts:[],x:65,y:38},
    ],
  }])),
  // One fitted weapon against a single squad. Include the shooter and
  // both ends of the traverse. All timing comes from the live match.
  ...Object.fromEntries([
    ['suppress', 'slowbeam'], ['burn-line', 'napalm'], ['focus-line', 'twinlaser'],
    ['rotary-line', 'avenger'], ['ramp-line','annihilator'],
  ].map(([name,id])=>{
    const heavy=id==='avenger' || id==='annihilator';
    const chassis=heavy ? (id==='avenger'?'goliath':'titan') : 'crab';
    const range=heavy?14:8;
    return [name,{start:0,target:0,zoom:heavy?7.24:13.1,height:heavy?2.35:.78,
      yaw:[-.62,-.91],low:.6,range,groups:[
        {side:0,chassis,mounts:[id],level:3,x:48,y:48},
        {side:1,chassis:'scout',mounts:['mg'],x:48,y:48-range,count:heavy?11:7,spacing:heavy?1.7:1.38},
      ]}];
  })),
  // Keep the near scouts in the frame through first contact, secondary
  // fire and the moment the knees touch down. Damage and impulse come
  // from five legal Mass Driver fits. No scripted kill or camera shake.
  collapse: {start:0,target:5,zoom:5.35,height:5.15,low:.74,yaw:[-1.15,-.82],groups:[
    ...[-12,-6,0,6,12].map(dx=>({side:0,chassis:'lance',mounts:['massdriver'],level:3,x:48+dx,y:60})),
    {side:1,chassis:'titan',mounts:['annihilator',null,'cannon'],x:48,y:41},
    ...[-1,1].flatMap(d=>[
      {side:1,chassis:'scout',mounts:['mg'],level:3,x:48+d*3.8,y:38.8},
      {side:1,chassis:'riot',mounts:['shotgun','shotgun'],level:3,x:48+d*5.7,y:34},
      {side:1,chassis:'scout',mounts:['mg'],level:2,x:48+d*3.3,y:35},
    ]),
  ]},
  crossfire:converging('titan'),
  'crossfire-matriarch':converging('broodmother'),
  giant: {start:21, zoom:15, yaw:[-.29,-.64], height:1.35, groups:[shock,giant]},
  stun: {start:6, zoom:5.25, yaw:[-.47,.56], groups:[shock,titan()]},
  slow: {start:72, zoom:5.6, yaw:[.34,-.42], groups:[beam('slowbeam'),titan()]},
  disarm: {start:83, zoom:5.72, yaw:[-.48,.41], groups:[beam('disarm'),titan('cannon')]},
  shield: {start:0, zoom:4.7, yaw:[-.57,-.24], groups:[mg,titan(null,'shieldH')]},
  mg: {start:0, zoom:5.8, yaw:[-.57,-.24], groups:[mg,titan()]},
  critical: {start:121, zoom:5.56, yaw:[2.07,3.25],
    groups:[{...beam('voidlance'),chassis:'monitor',count:3,spacing:2.5},titan()]},
  repair: {start:26, zoom:5.25, yaw:[2.7,2.15], height:8.4, groups:[attacker,titan(),repair]},
  'repair-giant': {start:27, zoom:14.5, yaw:[2.7,2.15], height:1.35, groups:[attacker,giant,{...repair,y:36}]},
  overlap: {start:100, zoom:5.25, yaw:[2.7,3.45], height:5.2, target:4, groups:[
    {...beam('disarm'),side:1,x:45,y:34}, {...beam('slowbeam'),side:1,x:54,y:34},
    {...shock,side:1,x:48,y:37,count:2}, {side:1,chassis:'scout',mounts:['flamer'],x:52,y:37},
    {...titan('cannon'),side:0,y:46},
  ]},
};

// Use the same builds as --giants. Leave room for the spread of beams
// at the near edge, deployed wings overhead and tall walking frames.
function crossfire(name,top) {
  const [base,lift,,...mounts]=rigs[name];
  const [near,above,height]=({
    strategic:[17.38,7.2,lift], superfortress:[12.64,7.2,lift],
    monolith:[4.9,4.9,5.8], lance:[5.25,5.04,4.6], titan:[5.4,4.21,5.95],
  })[name] ?? [base*.79,base*.79*.78,lift];
  return {name,top,zoom:top?above:near,height,yaw:[-.45,.24],start:7,target:2,groups:[
    {...beam('slowbeam'),x:47,y:51,count:5,spacing:2.24},
    {...shock,x:48,y:49,count:4,spacing:1.96},
    {side:1,chassis:name,mounts,x:49,y:40},
  ]};
}

module.exports = function statusDrill(name='overlap') {
  const top=process.env.TOP==='1';
  if(Object.hasOwn(rigs,name))return crossfire(name,top);
  if(!Object.hasOwn(cases,name))throw Error('Choose a status drill from '+[...Object.keys(cases),...Object.keys(rigs)].join(', '));
  const drill={name,target:1,height:6.15,...cases[name],top};
  if(name==='gunship-shift' && top) Object.assign(drill,{zoom:8,center:[48,59],yaw:[0,0],height:.8});
  if(name==='tracks-pass' || name==='wheels-pass'){
    if(top)Object.assign(drill,{zoom:8,center:[41,47],yaw:[0,0],height:.5});
  }else if(name.endsWith('-pass')){
    if(top)Object.assign(drill,{yaw:[0,0],height:8.5},name==='jet-pass' ?
      {zoom:2.92,center:[61,44]} : {zoom:4.35,center:[58,47]});
    else if(process.env.AFT==='1')Object.assign(drill,{
      zoom:name==='jet-pass' ? 23 : 29,yaw:[.8,.8],low:.95,
    });
  }
  if(top && drill.range) drill.zoom=drill.range===14 ? 4.65 : 8.1;
  if(!top && name==='collapse')Object.assign(drill,{
    zoom:6.25,height:5.42,low:.83,yaw:[-1.075,-.8],
    fall:{zoom:7.3,height:3.58,slide:[.82,-.65]},
  });
  if(top && name.startsWith('crossfire'))drill.zoom=3.52;
  return drill;
};
