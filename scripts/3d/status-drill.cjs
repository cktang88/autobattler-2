// Real weapons and levels, fixed starting lineups. No status, health,
// animation or rendering override is needed to reproduce an effect.
const titan = (gun=null, shield=null) => ({side:1,chassis:'titan',mounts:[null,null,gun,'reactive',shield],x:49,y:40});
const giant = {side:1,chassis:'goliath',mounts:['skyfortress','heavyflak','reactive'],x:49,y:40};
const shock = {side:0,chassis:'raider',mounts:['stungun','stungun'],level:3,x:46,y:52,count:3,spacing:2};
const mg = {side:0,chassis:'scout',mounts:['mg'],level:3,x:46,y:52};
const beam = id => ({side:0,chassis:'aegis',mounts:[id],level:3,x:46,y:52,count:4});
const repair = {side:1,chassis:'aegis',mounts:[null,'repair'],x:53,y:34};
const attacker = {side:0,chassis:'mastiff',mounts:['gauss'],level:3,x:46,y:53};
const cases = {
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

module.exports = function statusDrill(name='overlap') {
  if(!Object.hasOwn(cases,name)) throw Error('Choose a status drill from '+Object.keys(cases).join(', '));
  return {name,target:1,height:6.15,...cases[name],top:process.env.TOP==='1'};
};
