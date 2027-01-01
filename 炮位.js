/* 8.0.1 堡垒模板默认层。炮位种子从本地组合的入口开始，独立于弹幕散布。 */
(function(){
 'use strict';
 // 第几次抽取。正数选第一支，负数选同一次抽取的第二支。直接摆放不消耗随机数。
 const variants={
  BF00:{'13':1,'14':2,'15':3,'16':4,'17':5,'18':6},
  BF01:{'10':5,'11':6,'12':7,'13':8},
  BF02:{'18':1,'19':2,'20':3,'21':4,'22':6},
  BF03:{'11':2,'12':-2,'13':3}
 };
 const notes={
  BF00:'加农炮 13–17 各 50%，可出 0–5 座。碉堡炮 18 另抽 50%。',
  BF01:'加农炮 09 必出，10–13 各 50%，共 1–5 座。',
  BF02:'加农炮 18–21 各 50%，可出 0–4 座。碉堡炮 22 另抽 50%。',
  BF03:'加农炮 11 和 12 必出其一，各 50%。13 另抽 50%，共 1–2 座。'
 };
 const patches={"BF00":{"13":[1153,1015,289,270],"14":[454,904,265,295],"15":[1021,197,168,188],"16":[983,1152,293,256],"17":[1025,862,180,179],"18":[1070,568,124,98]},"BF01":{"10":[1008,898,227,246],"11":[636,1101,140,154],"12":[553,677,192,173],"13":[1072,353,269,246]},"BF02":{"18":[1435,249,234,260],"19":[1316,1146,224,186],"20":[172,841,266,299],"21":[214,481,257,282],"22":[278,532,129,142]},"BF03":{"11":[1320,445,191,168],"12":[1320,577,190,162],"13":[806,1094,239,259]}};
 function rate(p){return p.kind==='cannon'||p.kind==='bunker'?(p.variant?'50%':'100%'):''}
 function linked(code,tag){return code==='BF03'&&(tag==='11'||tag==='12')}
 function absent(code,seed){
  const list=variants[code]||{},max=Math.max(0,...Object.values(list).map(Math.abs));
  let state=BigInt(seed>>>0);
  const first=[],hidden=new Set();
  for(let i=1;i<=max;i++){
   state=BigInt.asUintN(64,state*6364136223846793005n+1442695040888963407n);
   first[i]=Math.fround(Number(state>>32n))/4294967296<=.5
  }
  for(const [tag,at] of Object.entries(list))if(first[Math.abs(at)]!==(at>0))hidden.add(tag);
  return hidden
 }
 // 手动模式仍遵守同组二选一。取消勾选的炮不作为来弹碰撞或拆毁目标。
 function manual(code,before,tag,checked){
  const hidden=new Set(before);
  if(variants[code]?.[tag]){
   if(checked)hidden.delete(tag);else hidden.add(tag);
   if(linked(code,tag)){
    const other=tag==='11'?'12':'11';
    if(checked)hidden.add(other);else hidden.delete(other)
   }
  }
  if(code==='BF03'&&hidden.has('11')===hidden.has('12')){hidden.delete('11');hidden.add('12')}
  return hidden
 }
 function paint(code,hidden){
  const layer=document.getElementById('gunLayer');
  layer.innerHTML=[...hidden].map(tag=>{
   const [x,y,w,h]=patches[code][tag];
   return '<img draggable="false" alt="" src="设施/'+code+'-隐去'+tag+'.webp" style="left:'+x/17.76+'%;top:'+y/14.08+'%;width:'+w/17.76+'%;height:'+h/14.08+'%">'
  }).join('')
 }
 function apply(ctx,all,hidden){
  ctx.targets=all.filter(t=>!t.p.variant||!hidden.has(t.p.tag));
  ctx.airBottom=ctx.bottom;ctx.airTop=ctx.top;
  for(const t of ctx.targets)for(const s of [t.body,t.shield])if(s){
   ctx.airBottom=Math.min(ctx.airBottom,s.b[2]);ctx.airTop=Math.max(ctx.airTop,s.b[5])
  }
 }
 window.AtlasGuns={rate,notes,linked,absent,manual,paint,apply}
})();
