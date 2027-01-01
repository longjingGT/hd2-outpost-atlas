/* 离线交互层，与图鉴共用同一相机、局部坐标和翻页。 */
(function(){
'use strict';
const E=window.HD2Simulation,B=window.HD2Blast,S=window.HD2Strikes;
const dock=$('simPanel'),map=$('simMap'),bar=$('simBar'),toggle=$('simToggle');
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const val=n=>Number.isFinite(n)?Number(n.toFixed(2)):'—';
const pct=(n,d)=>d?((100*n/d).toFixed(1).replace(/\.0$/,'')+'%'):'—';
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h));
const hot='#ffe569',cool='#89dec8',partial='#ffb784',off='#bcc8cd';
let rim=null;
let enabled=false,ctx=null,token=0,timer=0,clock=0,drag=null,press=null,choice=-1,view='sample',stepAt=Infinity,last=null,summary=null,texture='',renderedScale=0;
let single=B.presets[0],salvo=S.presets[0],custom={...single,id:'user',name:'自定义爆炸'};
const o={x:0,y:0,z:0,absolute:false,surface:'floor',hp:100,terrain:true,obstacles:true,model:true,shield:true,shieldHp:null,direct:true,heading:0,seed:42,rounds:128,multi:false,dt:1/60,...S.settings(),...window.HD2Fleet.defaults(),city:false,startDelay:0};
let templateTargets=[],absent=new Set();
const scopeDefault=()=>ctx?.row.hatchery?['egg']:['producer'];
const selected=()=>o.multi?S.configure(salvo,o):single;
function plan(){
 const blast=selected(),a=o.heading*Math.PI/180;
 const shift=blast.vulture&&o.midStrip?80:0;
 return {...o,blast,x:o.x-shift*Math.sin(a),y:o.y-shift*Math.cos(a)}
}
const preset=(name,id,yes)=>'<button type="button" data-act="'+id+'" aria-pressed="'+yes+'">'+name+'</button>';
const check=(k,t,disabled=false)=>'<label class="ds-check"><input type="checkbox" data-key="'+k+'" '+(o[k]?'checked ':'')+(disabled?'disabled':'')+'>'+t+'</label>';
const number=(k,t,n,min,max,step=1,attrs='')=>'<label class="ds-field"><span>'+t+'</span><input aria-label="'+t+'" type="number" data-num="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+n+'" '+attrs+'></label>';
const icon='<svg viewBox="0 0 28 28" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="2" fill="none"><circle cx="14" cy="14" r="9"/><path d="M14 0v9m0 10v9M0 14h9m10 0h9"/></g><circle cx="14" cy="14" r="2"/></svg>';
$('simStart').innerHTML=icon+' 拆毁模拟';
toggle.innerHTML=icon+' 拆毁模拟';
function angleKey(){return ['120','380'].includes(salvo.id)?'patternDeg':'heading'}
const handle=window.HD2Heading(port,{refresh:syncHandle,set(value){
 if(!enabled||!ctx||!o.multi)return;
 const k=angleKey();o[k]=value;
 if(k==='heading'){$('dsAngle').value=value;$('dsDegrees').textContent=value+'°'}
 else{$('dsRotation').value=value;dock.querySelector('[data-num=patternDeg]').value=value}
 calculate()
}});
function syncHandle(){
 if(!enabled||!ctx||!o.multi||!last){handle.hide();return}
 const [cx,cy,ppm]=current.vp,k=angleKey();
 handle.update(box.x+(888+(o.x-cx)*ppm)*box.s,box.y+(704-(o.y-cy)*ppm)*box.s,o[k],
  k==='patternDeg'?'弹幕旋转':salvo.advance?'游走方向':'投掷方向')
}
function cancel(){
 clearTimeout(timer);timer=0;clock++;summary=null;texture=''
}
function stop(){
 $('gunLayer').replaceChildren();enabled=false;token++;handle.hide();cancel();press=null;drag=null;ctx=null;last=null;
 viewer.classList.remove('sim-on');map.hidden=dock.hidden=bar.hidden=true;
 toggle.setAttribute('aria-pressed','false');toggle.innerHTML=icon+' 拆毁模拟';map.innerHTML='';
 if(current&&viewer.open){fit();updateTools()}
}
function open(){
 if(!current)return;
 enabled=true;viewer.classList.add('sim-on');dock.hidden=bar.hidden=map.hidden=false;
 toggle.setAttribute('aria-pressed','true');toggle.innerHTML='退出模拟';
 change()
}
async function change(){
 if(!enabled||!current)return;
 $('gunLayer').replaceChildren();const row=current,seq=++token;handle.hide();cancel();ctx=null;last=null;map.innerHTML='';$('dsOddsLegend').hidden=true;choice=-1;stepAt=Infinity;drag=press=null;view='sample';
 dock.innerHTML='<div class="ds-tip">正在读取本页高程与设施…</div>';
 bar.innerHTML='';fit();
 let data=null;
 try{data=await E.load(row.code)}catch(e){console.warn('本页降级为平面点位',e)}
 if(!enabled||seq!==token)return;
 ctx=E.prepare(row,data);templateTargets=ctx.targets;absent=new Set();
 if(row.branchGuns){
  if(o.randomGuns)drawTowers();
  else{absent=window.AtlasGuns.manual(row.code,absent);refreshLayout()}
 }
 const [x,y]=row.vp;
 o.kinds=scopeDefault();o.scopeOpen=false;
 const point=ctx.targets.filter(t=>E.included(t,o)).sort((a,b)=>Math.hypot(a.p.p[0]-x,a.p.p[1]-y)-Math.hypot(b.p.p[0]-x,b.p.p[1]-y))[0];
 const pos=sel?.p||point?.p.p||row.vp;
 o.x=pos[0];o.y=pos[1];o.z=0;o.absolute=false;
 if(!ctx.valid)o.terrain=false;
 ui();fit();calculate();dock.scrollTop=0
}
function stripInfo(){
 const b=selected(),v=$('dsVultureStrip');
 if(!b.vulture||!v)return;
 // 固定比例的平地投射条，纵轴 +Y 沿投掷方向，保留位于图页范围外的触点。
 const x=n=>12+n*1.75,y=n=>31+n*1.08;
 const guides=o.aimMarks?last.hits.map(pt=>{
  const [r,l]=pt.aimOffset,[dr,dl]=pt.offset;
  return '<g class="ds-coordinate"><path d="M'+x(l)+' '+y(r)+'L'+x(dl)+' '+y(dr)+'" fill="none" stroke="#fff2b888" stroke-width=".8"/><path d="M-2.5 -2.5L2.5 2.5M2.5 -2.5L-2.5 2.5" transform="translate('+x(l)+' '+y(r)+')" stroke="#ffe5b0" stroke-width="1.2"/></g>'
 }).join(''):'';
 const points=last.hits.map((pt,i)=>{
  const [right,along]=pt.offset;
  return '<circle class="ds-touch" cx="'+x(along)+'" cy="'+y(right)+'" r="'+(i===last.hits.length-1?3.8:2.6)+'" fill="'+(i===last.hits.length-1?hot:'#a0eae2')+'" stroke="#111d22"><title>第 '+(i+1)+' 枚 · 向前 '+fmt(along)+' m · 向右 '+fmt(right)+' m</title></circle>'
 });
 v.innerHTML='<path d="M12 31H320l-6 -4m6 4l-6 4" fill="none" stroke="#899a9e"/>'+
  [0,40,80,120,160].map(n=>'<path d="M'+x(n)+' 5V54" stroke="#5a6972" stroke-dasharray="3 4"/><text x="'+x(n)+'" y="65" text-anchor="middle" fill="#c8d5d5" font-size="10">'+n+'</text>').join('')+
  '<path d="M7 31l5 -5 5 5 -5 5Z" fill="'+hot+'"/>'+guides+points.join('')+
  '<text x="314" y="65" fill="#c8d5d5" font-size="10">m</text>';
 const h=last.hits.at(-1);
 $('dsFlightProof').textContent='第 '+h.i+' 枚　'+fmt(h.aimOffset[1],2)+' → '+fmt(h.offset[1],2)+' m　·　'+fmt(h.flatTime,2)+' s';
 const offMap=last.hits.filter(t=>Math.abs((t.pos[0]-current.vp[0])*current.vp[2])>888||Math.abs((t.pos[1]-current.vp[1])*current.vp[2])>704).length;
 $('dsOffMap').textContent=offMap?'图外 '+offMap+' 枚':'本次触点均在图内'
}
function vulturePanel(p){
 return '<div class="ds-vulture"><div><strong>预留配置 · '+p.count+' 枚</strong>　'+(p.delay?'撞击小爆 + 约 0.8 秒后巨型主爆':'撞击时触发普通爆炸')+'</div>'+
 (p.delay?'<div>小爆 1 / 3 m，伤害 100，AP 3，拆 40。上方为主爆。</div>':'')+
 '<div class="ds-tabs small">'+preset('准星放信标','signal',!o.midStrip)+preset('准星对准弹带','midStrip',o.midStrip)+'</div>'+
 '<div class="ds-line"><span>平地触点 · 已计重力与阻力</span><span id="dsOffMap"></span></div>'+
 '<svg id="dsVultureStrip" viewBox="0 0 328 70" role="img" aria-label="沿投掷方向的平地触点分布，单位米"></svg>'+
 '<div class="ds-line">'+check('aimMarks','对照瞄点')+'<span>× 瞄点　● 触点　→ 前方</span></div>'+
 '<span id="dsFlightProof" title="当前弹的前向瞄点、平地触点和离架至平地的时间"></span>'+
 (o.midStrip?'<div>信标在准星后方 80 米。拖动箭头时，信标绕准星转动。</div>':'')+'</div>'
}
function upgrades(p){
 if(p.vulture)return vulturePanel(p);
 const mods=p.upgrades,all=mods.every(k=>o[k]),none=mods.every(k=>!o[k]);
 if(!mods.length)return '<div class="ds-caption">舰船升级可增加重装前使用次数，单次扫射弹序不变。</div>';
 const details=mods.map(k=>check(k,S.optionsByKey[k])).join('');
 return '<div class="ds-profile"><div class="ds-line"><div class="ds-tabs small">'+preset('满舰船升级','full',all)+preset('无升级','stock',none)+'</div>'+
 '<button class="ds-link" data-act="mods">'+(!all&&!none?'已自定义':o.mods?'收起明细':'升级明细')+' '+(o.mods?'−':'+')+'</button></div>'+
 (o.mods?'<div class="ds-wrap">'+details+'</div>':'')+
 (p.fixed?'<div class="ds-wrap">'+check('city','城区投弹模式')+'<span>仅调整进场与投弹时序</span></div>':'')+'</div>'
}
function orbitPanel(p){
 const names=['一号','二号','三号','四号'];
 return '<div class="ds-line ds-rotation"><span>弹幕旋转</span><input type="range" aria-label="弹幕旋转" min="0" max="359" id="dsRotation" value="'+o.patternDeg+'"><input type="number" aria-label="弹幕旋转角度" data-num="patternDeg" value="'+o.patternDeg+'" min="0" max="359" step="1"><span>°</span><button data-act="north" class="ds-link">归零</button></div>'+
 '<div class="ds-caption">散布半宽 ±'+val(p.spread)+' m　·　相对图页顺时针旋转</div>'+
 '<div id="dsBridge"><div class="ds-line">'+check('ship','超级驱逐舰位置')+'<span id="dsBridgeInfo"></span></div>'+
 (o.ship?'<div class="ds-line ds-slots">'+names.map((n,j)=>preset(n,'slot'+j,o.fleetSlot===j)).join('')+'<button class="ds-link" data-act="locate">'+(o.bridgeOpen?'收起 ▴':'调舰位 ▾')+'</button></div>'+
 (o.bridgeOpen?'<div class="ds-helm"><div id="dsRadar" role="group" aria-label="拖动炮口位置，中心为任务原点"></div><div class="ds-xyz">'+number('shipX','炮口 X',val(o.shipX),-1550,1550,.1)+number('shipY','炮口 Y',val(o.shipY),-1550,1550,.1)+number('shipZ','炮口 Z',val(o.shipZ),650,2600,.1)+'</div></div>'+
 '<div class="ds-line ds-jog"><button data-act="jogL">逆时针 18°</button><button data-act="jogR">顺时针 18°</button><button data-act="over">信标正上方</button></div>'+
 '<div class="ds-caption">拖动小图调整炮口，或输入局部坐标（米）。预设以据点原点对齐任务中心。整轮固定舰位。</div>'+number('startDelay','假设待换位时间 s',o.startDelay,0,50,.1)+'<div class="ds-caption">设为正数会改变首轮随机序列，游走中心在等待中仍前移。</div>':'')+
 '<div class="ds-line"><span id="dsFlight"></span>'+check('showLines','显示来向')+'</div>':'<div class="ds-caption">垂直入射 · 沿用炮口高度，保留重力增速。</div>')+'</div>'
}
function moveShip(x,y,source){
 const scale=Math.min(1,1550/Math.max(.01,Math.hypot(x,y)));
 o.shipX=x*scale;o.shipY=y*scale;o.fleetSlot=-1;
 dock.querySelectorAll('.ds-slots [aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'));
 for(const k of ['shipX','shipY','shipZ']){
  const el=dock.querySelector('[data-num='+k+']');
  if(el&&el!==source)el.value=val(o[k])
 }
 calculate()
}
function radarEvents(){
 const plot=$('dsRadar');if(!plot)return;
 const track=e=>{
  const b=plot.getBoundingClientRect();
  moveShip(((e.clientX-b.left)/b.width-.5)*3400,(.5-(e.clientY-b.top)/b.height)*3400)
 };
 plot.onpointerdown=e=>{if(e.isPrimary&&e.button===0){plot.setPointerCapture(e.pointerId);track(e)}};
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))track(e)}
}
function updateBridge(){
 if(!$('dsBridgeInfo'))return;
 if(!o.ship){$('dsBridgeInfo').textContent='垂直对照';return}
 const dx=o.shipX-o.x,dy=o.shipY-o.y,d=Math.hypot(dx,dy);
 const az=(Math.atan2(dx,dy)*180/Math.PI+360)%360;
 $('dsBridgeInfo').textContent=(d<.05?'正上方':('方位 '+fmt(az,0)+'° · '+fmt(d,0)+' m'));
 const q=last.hits.at(-1);
 $('dsFlight').textContent='第 '+q.i+' 发 · '+fmt(q.flight,2)+' s · 偏垂直 '+fmt(Math.acos(clamp(-q.dir[2],-1,1))*180/Math.PI)+'°';
 const plot=$('dsRadar');if(!plot)return;
 const px=x=>85+x/20,py=y=>85-y/20;
 const sx=px(o.shipX),sy=py(o.shipY),bx=px(o.x),by=py(o.y);
 plot.innerHTML='<svg viewBox="0 0 170 170" aria-hidden="true"><g fill="none" stroke="#465453"><circle cx="85" cy="85" r="25"/><circle cx="85" cy="85" r="50"/><circle cx="85" cy="85" r="75"/><path d="M85 4V166 M4 85H166"/></g>'+
 '<path d="M'+bx+' '+by+'L'+sx+' '+sy+'" stroke="#83dfd9" stroke-dasharray="4 3"/><circle cx="'+bx+'" cy="'+by+'" r="4" fill="#ffe372"/>'+
 '<g transform="translate('+sx+' '+sy+') rotate('+(az+180)+')"><path d="M0 -12L5 -5V0L9 5V9H4V7H-4V9H-9V5L-5 0V-5Z" fill="#a6f6ee" stroke="#14211e" stroke-width="1.7"/></g>'+
 '<g fill="#b6c3be" font-size="12"><text x="4" y="14">+Y</text><text x="4" y="165">1.5 km</text></g></svg>'
}
function fleetMarks(xy,x0,y0,w,h,labels,dots,path,circle,caption){
 if(!o.ship||!o.showLines)return;
 const [sx,sy]=xy(o.shipX,o.shipY),dx=sx-x0,dy=sy-y0,r=Math.hypot(dx,dy);
 const c='#90e6df',angle=Math.atan2(dy,dx)*180/Math.PI;
 const on=sx>20&&sy>20&&sx<w-20&&sy<h-20;
 if(r>24){
  const up=Math.min(59,h*.22),right=w<520?56:30;
  const n=Math.min(1,dx?(dx>0?w-right-x0:26-x0)/dx:1,dy?(dy>0?h-47-y0:up-y0)/dy:1);
  const f=on?1:Math.max(0,Math.min(1,n));
  const ax=x0+dx*f,ay=y0+dy*f;
  if(f>0){
   dots.push(path('M'+ax+' '+ay+'L'+x0+' '+y0,c,1.6,'7 5'));
   dots.push('<g transform="translate('+ax+' '+ay+') rotate('+(angle-90)+')"><path d="M0 -14L5 -7V0L10 6V10H4V8H-4V10H-10V6L-5 0V-7Z" fill="'+c+'" stroke="#14211e" stroke-width="1.7"/></g>');
   labels.push(caption(clamp(ax,42,w-(ay<150?80:42)),ay<76?ay+30:ay-18,'舰位'+(on?'':'方向'),c,12))
  }
 }else if(on)labels.push(caption(x0,y0-26,'舰位投影',c));
 if(view==='heat')return;
 for(const t of last.hits){
  const [x,y]=xy(...t.pos),[a,b]=xy(...t.aim),dist=Math.hypot(x-a,y-b);
  if(dist>3)dots.push(path('M'+a+' '+b+'L'+x+' '+y,c,1.4),circle(a,b,2.6,c,'#14211e'));
  if(t===last.hits.at(-1)){
   const l=Math.hypot(sx-x,sy-y)||1;
   dots.push(path('M'+x+' '+y+'l'+(sx-x)*Math.min(1,60/l)+' '+(sy-y)*Math.min(1,60/l),c,2.5))
  }
 }
}
function refreshLayout(){
 const Guns=window.AtlasGuns;
 Guns.apply(ctx,templateTargets,absent);
 Guns.paint(ctx.row.code,absent);
 choice=-1
}
function drawTowers(seed){
 if(seed===undefined){
  // 保证「重抽」产生新的样本；相同的随机结果也允许出现。
  seed=Math.floor(Math.random()*4294967296);
  if(seed===o.gunSeed)seed=(seed+1)>>>0
 }
 o.gunSeed=seed>>>0;o.randomGuns=true;
 absent=window.AtlasGuns.absent(ctx.row.code,o.gunSeed);
 refreshLayout()
}
function branchPanel(){
 const choices=templateTargets.filter(t=>t.p.variant);
 if(!choices.length)return '';
 const c=ctx.row.code,gun=window.AtlasGuns;
 const shown=ctx.targets.filter(t=>t.p.kind==='cannon').map(t=>t.p.tag).sort();
 const random=!!o.randomGuns;
 return '<div class="ds-guns"><div class="ds-line"><strong>本局炮位</strong><div class="ds-tabs small">'+
  preset('手动指定','gunManual',!random)+preset('按概率生成','gunRandom',random)+'</div></div>'+
  (random?'<div class="ds-line"><label class="ds-field"><span>炮位种子</span><input id="dsGunSeed" type="number" aria-label="炮位种子" min="0" max="4294967295" step="1" value="'+o.gunSeed+'"></label><button class="ds-alt" data-act="gunRoll">重抽炮位</button></div>':'')+
  '<div class="ds-gun-rule">'+gun.notes[c]+'</div>'+
  '<details id="dsGuns" '+(o.gunsOpen?'open':'')+'><summary>炮位明细 <b>加农炮 '+shown.length+' 座 · '+(shown.join(' / ')||'未出现')+'</b></summary>'+
  '<div class="ds-types">'+templateTargets.filter(t=>t.p.variant||t.p.kind==='cannon').map(({p})=>{
   const radio=gun.linked(c,p.tag),locked=!p.variant||random;
   return '<label class="ds-check"><input '+(radio?'type="radio" name="dsPair"':'type="checkbox"')+' data-present="'+p.tag+'" '+(absent.has(p.tag)?'':'checked ')+(locked?'disabled':'')+'>'+p.tag+' '+p.name+'<span>'+gun.rate(p)+'</span></label>'
  }).join('')+'</div></details></div>'
}
function scopeOptions(){
 if(!ctx.targets.length)return '';
 const types=new Map([['producer',{label:'出兵建筑',n:0}]]);
 for(const r of ctx.targets){
  const k=E.category(r);
  if(!types.has(k))types.set(k,{label:r.spec.name,n:0});
  types.get(k).n++
 }
 const names=[...types].filter(([k,t])=>o.kinds.includes(k)&&t.n).map(([,t])=>t.label);
 const label=!names.length?'未选中目标':names.length===1?names[0]:names.length===types.size?'全部类别':names.length+' 类已选';
 return '<details id="dsScope" '+(o.scopeOpen?'open':'')+'><summary>统计类别 <b>'+label+'</b></summary>'+
 '<div class="ds-types">'+[...types].map(([k,t])=>'<label class="ds-check"><input type="checkbox" data-kind="'+k+'" '+(o.kinds.includes(k)&&t.n?'checked ':'')+(t.n?'':'disabled')+'>'+t.label+' <span>'+t.n+'</span></label>').join('')+'</div>'+
 '<div class="ds-line">'+(ctx.row.hatchery?'<button data-act="eggs" class="ds-link">仅虫卵</button>':'')+'<button data-act="producers" class="ds-link">仅出兵建筑</button><button data-act="allKinds" class="ds-link">全选</button></div></details>'
}
function selectScope(kinds){
 choice=-1;o.kinds=kinds;o.scopeOpen=true;
 const panel=$('dsScope');if(panel)panel.outerHTML=scopeOptions();
 calculate()
}
function ui(){
 const p=selected(),multi=o.multi,customized=p.id==='user',random=multi&&!p.fixed;
 const list=multi?S.presets:[...B.presets,custom],isVertical=['380','120'].includes(p.id);
 const active3=o.terrain&&ctx.valid;
 const cap=ctx.targets.find(t=>t.spec.shield)?.spec.shield.hp;
 const customBox='<div class="ds-custom"><div class="ds-grid">'+
 number('inner','内圈 m',custom.inner,0,300,.1)+number('outer','外圈 m',custom.outer,0,300,.1)+
 number('demo','拆毁值',custom.demo,0,999)+number('ap','穿甲',custom.ap,0,99)+
 number('damage','伤害',custom.damage,0,1000000)+number('durable','耐久伤害',custom.durable,0,1000000)+'</div>'+
 '<div class="ds-tabs small">'+preset('普通衰减','normal',!custom.huge)+preset('巨型衰减','huge',custom.huge)+'</div><label class="ds-check"><input type="checkbox" data-key="sync" '+(o.sync!==false?'checked':'')+'>耐久伤害跟随普通伤害</label></div>';
 const options=multi?'<div class="ds-strike">'+
 upgrades(p)+(p.width?orbitPanel(p):'')+
 (!isVertical?'<div class="ds-line"><span>'+(p.advance?'游走方向':'投掷方向')+'</span><input type="range" id="dsAngle" min="0" max="359" step="1" aria-label="'+(p.advance?'游走方向':'投掷方向')+'" value="'+o.heading+'"><b id="dsDegrees">'+o.heading+'°</b></div>':'')+

 (random?'<div class="ds-line">'+number('seed','种子',o.seed,0,4294967295)+'<button data-act="roll" class="ds-alt">换一轮</button><select aria-label="抽样轮数" id="dsRounds">'+[64,128,256,512].map(n=>'<option '+(n===o.rounds?'selected':'')+' value="'+n+'">'+n+' 轮</option>').join('')+'</select></div>':'')+
 '<div class="ds-line"><span id="dsTime"></span><input id="dsStep" aria-label="累计至第几发" type="range" min="1" value="1" max="1"><button class="ds-link" data-act="end">整轮</button></div></div>':'';
 const top='<div class="ds-head"><div class="ds-tabs">'+preset('单次爆炸','single',!multi)+preset('多弹战备','salvo',multi)+'</div></div>';
 dock.innerHTML=top+'<div class="ds-setup">'+
 '<div class="ds-line"><select id="dsPreset" aria-label="爆炸或战备预设">'+list.map(b=>'<option value="'+b.id+'" '+(b.id===p.id?'selected':'')+'>'+b.name+'</option>').join('')+'</select>'+
 (multi||customized?'':'<button data-act="copy" class="ds-alt">自定义</button>')+'</div>'+
 (customized?customBox:'<div class="ds-params">'+[['内 / 外圈',Number(p.inner.toFixed(3))+' / '+Number(p.outer.toFixed(3))+' m'],['拆毁',p.demo],['穿甲',p.ap],['伤害',p.damage]].map(([a,b])=>'<div><small>'+a+'</small><b>'+b+'</b></div>').join('')+'</div>')+
 options+'<div class="ds-wrap ds-short">'+check('terrain','Z 轴',!ctx.valid)+check('obstacles','静态遮挡',!active3)+check('model','模型测距',!ctx.valid)+'</div>'+
 '<details class="ds-more" '+(o.more?'open':'')+'><summary>位置与判定设置</summary><div class="ds-grid">'+number('x',p.vulture&&o.midStrip?'准星 X':'X / m',val(o.x),-2000,2000,.1)+number('y',p.vulture&&o.midStrip?'准星 Y':'Y / m',val(o.y),-2000,2000,.1)+
 (multi?'':number('z',o.absolute?'绝对 Z / m':'离地高度 m',val(o.z),-250,500,.1,active3?'':'disabled'))+number('hp',cap?'初始本体 %':'初始血量 %',o.hp,1,100)+
 (cap?number('shieldHp','每舰初始盾',o.shieldHp??cap,0,cap):'')+'</div>'+
 '<div class="ds-wrap">'+(!multi?check('absolute','指定绝对 Z',!active3):check('direct','来弹直击估算',!o.model||!active3))+
 (multi&&cap?check('shield','护盾拦截直击',!active3||!o.direct||!o.model):'')+'</div>'+
 '<div class="ds-line"><span>基准面</span><select id="dsSurface" aria-label="高程基准面" '+(!active3||o.absolute&&!multi?'disabled':'')+'>'+[['floor','地表'],['top','最高静态表面']].map(([v,t])=>'<option value="'+v+'" '+(o.surface===v?'selected':'')+'>'+t+'</option>').join('')+'</select><button data-act="reset" class="ds-link">恢复默认</button></div>'+
 (multi&&p.width?'<div class="ds-line"><span>调度步长</span><select id="dsDt" aria-label="调度步长">'+[30,60,100,120].map(v=>'<option value="'+v+'" '+(Math.round(1/o.dt)===v?'selected':'')+'>1 / '+v+' 秒</option>').join('')+'</select></div>':'')+
 '<p>高度采用局部米制坐标。模型测距取近似外壳最近处，关闭后按图钉。初始血量只影响血量判定。</p></details>'+
 '<div id="dsWarning" role="status"></div></div>'+
 '<div id="dsOutcome" aria-live="polite"></div>'+branchPanel()+scopeOptions()+'<div id="dsFocus"></div><details id="dsShots" hidden><summary>逐发落点与接触</summary><div id="dsReport"></div></details><div id="dsList"></div>'+
 '<div class="ds-tip">'+(multi?p.note:'仅计算主爆一次。'+(p.huge?'巨型爆炸按 1 − t² 衰减。':'普通爆炸按 1 − √t 衰减。')+'拆毁逐笔比较，伤害按穿甲和耐久结算。')+
 '<br>设施结论为条件估算。'+(multi?'同轮累计扣血，跨轮重置。':'')+'<a href="'+guideLink('模拟说明.md')+'" target="_blank" rel="noopener">查看计算依据 ↗</a></div>';
 dock.querySelector('.ds-more').ontoggle=e=>{if(e.target.isConnected)o.more=e.target.open};
 radarEvents();
 const durable=dock.querySelector('[data-num=durable]');if(durable)durable.disabled=o.sync!==false;
 bar.innerHTML='<div class="ds-tabs small">'+preset('本轮落点','sample',view==='sample')+(random?preset('覆盖热图','heat',view==='heat'):'')+'</div><span id="dsPosition"></span><button data-act="center">图心</button>';
 if(!multi){bar.firstChild.innerHTML='<span class="ds-key"><i></i>满额　<i></i>衰减　<i></i>可拆</span>'}
}
function uiAgain(){const y=dock.scrollTop;ui();dock.scrollTop=y;calculate()}
function calculate(){
 if(!enabled||!ctx)return;
 cancel();const b=selected();
 if(b.inner>b.outer){$('dsWarning').textContent='内圈不能大于外圈，请调整半径。';map.innerHTML='';last=null;$('dsOddsLegend').hidden=true;
  for(const id of ['dsOutcome','dsFocus','dsList','dsPosition'])$(id).innerHTML='';return}
 const settings=plan();
 last=E.run(ctx,settings,o.seed,stepAt);
 if(o.multi){
  if(b.width)updateBridge();
  if(b.vulture)stripInfo();
  $('dsStep').max=last.total;$('dsStep').value=last.hits.length;
  $('dsTime').textContent='第 '+last.hits.length+' / '+last.total+' 发'
 }
 const miss=last.hits.filter(v=>v.missing||v.noSurface).length;
 $('dsPosition').textContent=(o.multi?'信标':'爆心')+'   X '+fmt(settings.x)+'   Y '+fmt(settings.y)+(o.terrain?'   Z '+fmt(last.z):'   平面')+' m';
 const warn=[];
 if(ctx.row.hatchery)warn.push('模板卵位 '+ctx.row.count.egg+' 枚。按单卵估算，不换算实际任务进度。');
 if(webMaps.has(ctx.row.code)&&o.multi)warn.push('虫网按可穿过处理，未模拟极浅角擦碰后的改向。');
 if(ctx.row.branchGuns)warn.push('整轮使用同一组炮位。炮位生成率与在场后的拆毁率分开计算。');
 if(ctx.row.code==='IH09')warn.push('08 号凝视者与 04 号穿梭舰重叠。按两者在场估算，实际启用情况待确认。');
 $('dsShots').hidden=!o.multi;
 if(o.multi){
  const hasFlight=!!b.width,delayed=!!b.delay,rowClass=hasFlight||delayed?' class="ds-orbrow"':'';
  $('dsReport').innerHTML='<div'+rowClass+'><span>序</span><span>'+(b.width?'发射':'触地')+' s</span>'+(hasFlight?'<span>飞行 s</span>':delayed?'<span>主爆 s</span>':'')+'<span>X</span><span>Y</span><span>Z</span><span>直击</span></div>'+
   last.hits.map(pt=>'<button'+rowClass+' data-act="limit" data-index="'+pt.i+'"><span>'+pt.i+(pt.explosive?'•':'')+'</span><span>'+fmt(pt.t,2)+'</span>'+(hasFlight?'<span>'+fmt(pt.flight,2)+'</span>':delayed?'<span>'+fmt(pt.mainAt,2)+'</span>':'')+pt.pos.map(v=>'<span>'+fmt(v)+'</span>').join('')+'<span>'+(pt.shieldHit?'盾'+pt.directID:pt.directID||'—')+'</span></button>').join('')+
   '<p>相对首发，坐标单位为米。圆点表示带主爆。点行截取到该发，点整轮恢复。'+(hasFlight?'飞行时间从炮口起算，不含呼叫与换位等待。':delayed?'主爆按每秒 60 步、第 49 步到期估计。截取到第 N 枚时，包含前 N 枚的延时主爆。':'')+'</p>'
 }
 if(!ctx.valid)warn.push('地形读取失败，本页仅作平面点位对照。');
 else if(o.terrain&&(miss||last.z0===null&&!o.absolute))warn.push('图外或缺少高程，按参考平面估算。');
 if(o.multi&&ctx.targets.some(t=>t.spec.shield))warn.push(o.shield&&o.model&&o.direct&&o.terrain?'护盾仅估算直击拦截，爆炸直接判舰体。':'未模拟护盾拦截，爆炸直接判舰体。');
 if(o.multi&&b.estimated)warn.push('扫射已计重力和阻力。按 100 发与枪口直瞄估算，实际发数和炮座修正待验证。');
 if(o.multi&&!b.fixed&&stepAt<last.total)warn.push('当前只显示部分弹。概率始终按整轮统计。');
 $('dsWarning').textContent=warn.join(' ');
 const random=o.multi&&!b.fixed;
 if(random)summary=E.stats(ctx,settings,o.rounds);
 show();draw();
 if(random){
  const own=clock;
  function chunk(){
   if(clock!==own||!enabled)return;
   const end=performance.now()+10;
   do{summary.add()}while(summary.rounds<summary.n&&performance.now()<end);
   if(summary.rounds<summary.n){timer=setTimeout(chunk,0);return}
   if(view==='heat')makeTexture();
   show();draw()
  }
  timer=setTimeout(chunk,110)
 }
}
function makeTexture(){
 if(!summary||summary.rounds!==summary.n||texture)return;
 const a=summary,el=document.createElement('canvas');el.width=a.w;el.height=a.h;
 const c=el.getContext('2d'),im=c.createImageData(a.w,a.h);
 a.heat.forEach((v,i)=>{
  if(!v)return;
  const t=v/a.rounds;
  const col=t<.5?[40+t*426,173+t*86,181-t*210]:[255,220-(t-.5)*260,84-(t-.5)*62];
  im.data.set([...col,Math.min(219,42+202*Math.sqrt(t))],4*i)
 });c.putImageData(im,0,0);texture=el.toDataURL()
}
function shipShield(st){
 const spec=st.ref.spec,cap=spec.shield.hp;
 const active=!o.multi||(o.shield&&o.model&&o.direct&&o.terrain&&ctx.valid&&st.ref.shield);
 const left=active?st.shield:st.shieldInitial;
 const title=!active?'初始护盾':st.dead?'舰毁前护盾':'剩余护盾';
 const detail=!active?'未计直击拦截':st.shieldHits?'拦截 '+st.shieldHits+' 发，估计扣盾 '+(st.shieldInitial-left):left?'未扣盾':'初始无盾';
 return '<div class="ds-shield"><div><span>'+title+'</span><b>'+left+' / '+cap+' HP</b><small>'+detail+'</small></div>'+
  '<div class="ds-shield-track"><i style="width:'+pct(left,cap)+'"></i></div>'+
  '<div>爆炸无视护盾，直接判定舰体（爆伤 ×'+spec.explosionMultiplier+'）。</div></div>'
}
function result(st){
 if(st.dead)return st.event.byDemo?(st.event.kill?'两路达标':'拆毁达标'):'血量归零';
 if(st.unknown)return '待核实';
 if(st.damage)return '受损';
 if(st.shieldHits)return st.shield?'护盾受击':'护盾击破';
 if(st.blocked)return '可能遮挡';
 return st.count?'未达标':'范围外'
}
const color=st=>st.dead?hot:st.damage?partial:st.unknown?'#ced0ed':off;
// 设施拆毁率和区域覆盖率各自配色。0 命中保持灰色，非零样本由蓝至玫红。
const oddsStops=['#8a99a5','#6fb5ed','#98a4ed','#c38de0','#ed83ae','#ff717e'];
function oddsColor(p){
 if(p<=0)return oddsStops[0];
 const v=Math.min(4,p*4),i=Math.min(3,Math.floor(v)),t=v-i;
 const a=oddsStops[i+1],b=oddsStops[i+2];
 const mix=k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-t)+parseInt(b.slice(k,k+2),16)*t).toString(16).padStart(2,'0');
 return '#'+mix(1)+mix(3)+mix(5)
}
const outlines=new WeakMap();
function hullPath(ref,geo){
 if(outlines.has(ref))return outlines.get(ref);
 let d=geo?.area?.length?sitePath(geo.area):'';
 // 没有原图鉴外缘的设施，沿已采样的小柱外边界绘制投影，保留孔洞。
 if(!d&&ref.body){
  const [cx,cy,ppm]=ctx.row.vp,[ox,oy]=ref.p.p;
  const boxes=[];
  function leaves(node){if(node.l){leaves(node.l);leaves(node.r)}else boxes.push(node.b)}
  leaves(ref.body);
  const grid=Math.min(...boxes.map(b=>Math.round((b[3]-b[0])*10)),...boxes.map(b=>Math.round((b[4]-b[1])*10)))/10;
  const pitch=grid>=.4?.4:.1;
  const filled=new Set(),pair=(x,y)=>x*4096+y;
  for(const b of boxes){
   const x0=Math.round((b[0]-ox)/pitch),x1=Math.round((b[3]-ox)/pitch);
   const y0=Math.round((b[1]-oy)/pitch),y1=Math.round((b[4]-oy)/pitch);
   for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++)filled.add(pair(x,y))
  }
  const edges=new Map();
  function edge(a,b){if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)}
  for(const q of filled){
   if(!filled.has(q-1))edge(q,q+4096);
   if(!filled.has(q+4096))edge(q+4096,q+4097);
   if(!filled.has(q+1))edge(q+4097,q+1);
   if(!filled.has(q-4096))edge(q+1,q)
  }
  while(edges.size){
   const start=edges.keys().next().value;let id=start,first=true;
   do{
    const x=Math.round(id/4096),y=id-x*4096;
    d+=(first?'M':'L')+(888+(ox+x*pitch-cx)*ppm).toFixed(2)+','+(704-(oy+y*pitch-cy)*ppm).toFixed(2);
    const links=edges.get(id),next=links.pop();if(!links.length)edges.delete(id);
    id=next;first=false
   }while(id!==start);
   d+='Z'
  }
 }
 outlines.set(ref,d);
 return d
}
function show(){
 const a=summary,done=a&&a.n===a.rounds;
 const filtered=last.states.filter(t=>E.included(t.ref,o));
 const caution=done&&a.doubt.some((v,i)=>v&&E.included(ctx.targets[i],o));
 const eggs=ctx.row.hatchery&&o.kinds.includes('egg')?last.states.filter(st=>st.ref.p.kind==='egg'):[];
 const ratios=a&&filtered.length?(done?'<div class="ds-avg"><span>至少一处 <b>'+pct(a.any,a.n)+'</b></span><span>全部 <b>'+pct(a.all,a.n)+'</b></span><span>平均 <b>'+fmt(a.total/a.n,2)+'</b></span></div>':'<small>正在复算 '+a.n+' 轮…</small>'):'';
 $('dsOutcome').innerHTML='<div class="ds-line"><b>'+(eggs.length&&o.kinds.length===1?'预计毁卵':'预计拆毁')+'　<em>'+filtered.filter(x=>x.dead).length+'</em> / '+filtered.length+'</b><small>'+(a?(salvo.estimated?'条件抽样':'整轮抽样')+' · '+a.n+' 轮':o.multi?'固定序列 · '+last.total+' 发':'单次主爆')+'</small></div>'+ratios+
  (eggs.length&&o.kinds.length>1?'<small>其中虫卵 '+eggs.filter(s=>s.dead).length+' / '+eggs.length+'</small>':'')+
  (caution?'<small>部分目标的拆毁门槛待定，统计给出已知条件下的下限。</small>':'')+
  (done&&a.miss?'<small>图外或缺少高程的落点占 '+pct(a.miss,a.shots)+'，沿用参考平面。</small>':'');
 rim=null;
 if(!filtered.length){
  $('dsFocus').innerHTML='';$('dsList').innerHTML='<div class="ds-tip">'+(!last.states.length?'这张图没有已识别的编号设施，可以查看投射范围与地形。':ctx.targets.some(t=>t.p.category==='producer')?'请展开「统计类别」选择目标。':'本图没有出兵建筑，展开「统计类别」可选其他设施。')+'</div>';return
 }
 const order=last.states.map((v,i)=>i).filter(i=>E.included(last.states[i].ref,o)).sort((i,j)=>Number(last.states[j].dead)-Number(last.states[i].dead)||last.states[i].nearest-last.states[j].nearest);
 const idx=order.includes(choice)?choice:order[0],st=last.states[idx],t=st.ref.spec,v=st.event;
 let range='';
 if(!o.multi){
  const rr=E.reach(single,st);
  const dist=Math.max(rr.force??-1,rr.health??-1);
  const z=last.hits[0].pos[2];
  const contact=o.model&&st.ref.body?E.nearest(st.ref.body,last.hits[0].pos):st.ref.p.p;
  const dz=o.terrain?Math.abs(z-contact[2]):0;
  if(dist>=dz)rim=Math.sqrt(Math.max(0,dist*dist-dz*dz));
  const edge=n=>n===null?'不足':fmt(n,2)+' m';
  range='<div id="dsEdge">拆毁可达 '+(t.usesDemo===false?'—':edge(rr.force))+'　血量可达 '+(st.hp===null?'—':edge(rr.health))+'</div>'+
   '<div class="ds-limit">'+(rim===null?'当前条件下无可拆圈':('按接触高差 '+fmt(dz)+' m，水平半径 '+fmt(rim,2)+' m'))+' · 未计遮挡</div>'
 }
 let hp=st.hp===null?'无主体血量':((t.shield?'舰体 HP ':'HP ')+st.hp+' / '+st.initial+'　甲 '+(t.armor??'？')+'　耐久 '+pct(t.durability,1));
 $('dsFocus').innerHTML='<div><strong>'+st.ref.p.tag+'　'+t.name+'</strong><button data-act="snap" data-index="'+idx+'" class="ds-link">移至此处</button></div>'+
 '<span>'+hp+'　拆毁门槛 '+(t.threshold??(t.usesDemo===false?'无':'待核'))+'</span>'+
 (v?'<div class="ds-metric">'+(o.multi?'第 '+v.no+' 发 · ':'')+(v.direct?'直击':(selected().delay?v.phase+' ':'')+fmt(v.d,2)+' m　强度 '+pct(v.f,1))+'　拆 '+v.demo+'　AP '+v.ap+'　'+(st.hp===null?'只判拆毁':'累计伤害 '+st.damage)+'</div>':(st.shieldHits?'<div>弹头被护盾拦截，舰体未受有效伤害。</div>':'<div>最近 '+fmt(st.nearest,2)+' m · 没有有效接触</div>'))+
 range+(st.blocked?'<div>静态遮挡可能拒绝 '+st.blocked+' 笔伤害</div>':'')+
 (t.shield?shipShield(st):'')+
 (t.candidateThresholds?'<div>拆毁候选值 '+t.candidateThresholds.join(' / ')+'，此处只确认血量判定。</div>':'')+
 (o.model&&!st.ref.body?'<div>缺少有效碰撞面，按图钉测距。</div>':'');
 $('dsList').innerHTML='<div class="ds-row ds-label"><span>设施 / 编号</span><span>本轮</span><span>'+(a?'整轮拆毁率':'剩余 HP')+'</span></div>'+
 order.map(i=>{
  const x=last.states[i],r=x.ref;
  return '<button class="ds-row '+(idx===i?'picked':'')+'" data-act="focus" data-index="'+i+'" style="--ds:'+color(x)+';--rate:'+(done?oddsColor(a.counts[i]/a.n):color(x))+'"><span><b>'+r.p.tag+'</b> '+r.spec.name+'</span><span>'+result(x)+'</span><span>'+(a?(done?((a.doubt[i]?'≥':'')+pct(a.counts[i],a.n)):'…'):(x.dead?'—':x.hp??'—'))+'</span></button>'
 }).join('')
}
function draw(){
 if(!enabled||!ctx||!last)return;
 const [cx,cy,ppm]=ctx.row.vp,s=box.s,W=1776*s,H=1408*s,m=ppm*s;
 renderedScale=s;
 const xy=(x,y)=>[(x-cx)*m+W/2,(cy-y)*m+H/2];
 const [x0,y0]=xy(o.x,o.y),multi=o.multi,b=selected(),heat=view==='heat'&&!!texture;
 const path=(d,col,w=1,dash='')=>'<path d="'+d+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>';
 const circle=(x,y,r,line,fill,w=1,dash='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>';
 const caption=(x,y,text,col,size=12)=>'<text x="'+x+'" y="'+y+'" fill="'+col+'" font-size="'+size+'" text-anchor="middle">'+text+'</text>';
 const rings=[],labels=[],dots=[];
 const ready=summary&&summary.rounds===summary.n;
 $('dsOddsLegend').hidden=!ready||!last.states.some(st=>E.included(st.ref,o));
 if(heat)rings.push('<image href="'+texture+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/>');
 if(multi){
  const ang=o.heading*Math.PI/180,dx=Math.sin(ang),dy=-Math.cos(ang);
  if(b.vulture){
   const back=o.midStrip?80*m:0,ax=x0-back*dx,ay=y0-back*dy;
   rings.push(path('M'+ax+' '+ay+'l'+(dx*170*m)+' '+(dy*170*m),'#ffe987',1.35,'5 4'));
   if(o.midStrip)dots.push(circle(ax,ay,6,hot,'#14191b',2),caption(ax,ay-10,'信标',hot))
  }
  if(b.width){
   const r=b.spread*m;
   const boxAt=(x,y)=>'<rect transform="rotate('+o.patternDeg+' '+x+' '+y+')" x="'+(x-r)+'" y="'+(y-r)+'" width="'+(2*r)+'" height="'+(2*r)+'" fill="none" stroke="#f3ead992" stroke-dasharray="5 6"/>';
   const start=(last.hits[0].advance||0)*m;
   rings.push(boxAt(x0+dx*start,y0+dy*start));
   fleetMarks(xy,x0,y0,W,H,labels,dots,path,circle,caption);
   if(b.advance){
    const n=last.hits.at(-1).advance*m;
    rings.push(boxAt(x0+dx*n,y0+dy*n));
    rings.push(path('M'+x0+' '+y0+'l'+dx*n+' '+dy*n,'#ece3c7',1.5,'5 4'))
   }
  }
  syncHandle()
 }
 for(const pt of last.hits){
  const [x,y]=xy(...pt.pos),outer=b.outer*m,inner=b.inner*m;
  if(!heat&&pt.explosive){
   const strafe=b.estimated,alpha=multi?(strafe?.029:.075):.135;
   if(outer>inner)rings.push(circle(x,y,outer,multi?'#ffd68e95':'#ffd68f','rgba(255,164,78,'+alpha+')',multi?1:1.6,'5 4'));
   rings.push(circle(x,y,Math.max(.01,inner),multi?'#ffd080a0':'#ffe26c','rgba(252,206,75,'+(multi?.13:.18)+')',multi?1:1.8));
   if(b.impactBlast)rings.push(circle(x,y,b.impactBlast.outer*m,'#fb9d84','#f37e582a',1.2));
   if(!multi){
    for(const [r,t]of [[outer,b.outer],[inner,b.inner]]){
     if(r<18||r===inner&&outer>inner&&outer-inner<24)continue;
     if(x+r<W-18)labels.push(caption(x+r,y-9,t+' m','#ffe7b4'))
    }
   }
  }
  if(multi&&!heat){
   if(b.id==='vulture200'&&pt.i!==1&&pt.i%5!==0&&pt.i!==last.hits.length)dots.push(circle(x,y,3,'#201c13','#ffdc91'));
   else if(!b.estimated)dots.push(circle(x,y,8,'#f7d29c','#171d20eb')+caption(x,y+3.5,pt.i,'#fff2d7',10));
   else dots.push(circle(x,y,pt.explosive?3:1.6,'#211b18',pt.explosive?'#ffdb92':'#e8e3de'))
  }
 }
 if(!multi&&rim!==null&&rim>0)rings.push(circle(x0,y0,rim*m,'#73f5dc','none',2,'3 4'));
 const geo=maps3[ctx.row.code]||[];
 if(!multi)handle.hide();
 const occupied=[{x:x0,y:y0,r:21}];
 if(multi){
  const rect=$('dsArrow').getBoundingClientRect(),anchor=port.getBoundingClientRect();
  if(rect.width)occupied.push({x:rect.left+22-anchor.left-box.x,y:rect.top+22-anchor.top-box.y,r:19})
 }
 last.states.forEach((st,i)=>{
  const p=st.ref.p,[x,y]=xy(...p.p),a=summary,ratio=ready?a.counts[i]/a.rounds:0;
  if(!E.included(st.ref,o))return;
  const cl=ready?oddsColor(ratio):color(st);
  const shape=geo.find(q=>q.slot===p.slot);
  const outline=o.model?hullPath(st.ref,shape):'';
  if(outline){
   const alpha=ready?(ratio>0?.55:.25):(st.dead?.18:.04);
   rings.push('<path class="ds-body" data-tag="'+p.tag+'" d="'+outline+'" transform="scale('+s+')" stroke="'+cl+'" fill="'+cl+'" fill-opacity="'+alpha+'" stroke-opacity="'+(ready||i===choice?1:.74)+'" stroke-width="'+((i===choice?2.6:ready?1.8:1.25)/s)+'" fill-rule="evenodd"/>')
  }
  if(i===choice){
   rings.push(circle(x,y,17,cl,'none',1.8,'3 3'));
   const v=st.event;
   if(v){
    const [bx,by]=xy(...v.pos),[ex,ey]=xy(...v.xyz);
    labels.push(path('M'+bx+' '+by+'L'+ex+' '+ey,cl,1.6,'4 3'),circle(ex,ey,3,'#18201c',cl))
   }
  }
  if(p.kind==='egg'&&i!==choice){
   const size=clamp(m*.53,3,9);
   labels.push('<g class="ds-marker ds-egg" data-tag="'+p.tag+'" data-rate="'+(ready?pct(a.counts[i],a.n):'')+'"><title>'+p.tag+' 虫卵 · '+result(st)+(ready?' · '+pct(a.counts[i],a.n):'')+'</title><ellipse cx="'+x+'" cy="'+y+'" rx="'+size+'" ry="'+(size*1.23)+'" fill="'+cl+'" stroke="'+(st.dead?'#ffe672':'#0d1418')+'" stroke-width="1.4"/>'+(st.dead?path('M'+(x-size*.5)+' '+y+'l'+size*.4+' '+size*.42+' '+size*.66+' '+(-size*.84),'#111718',1.25):'')+'</g>');
   return
  }
  const r=heat?18:p.kind==='egg'?15:11;
  let dx=x,dy=y;
  for(let j=0;j<66;j++){
   const rad=j===0?0:25+Math.floor((j-1)/13)*15,ang=j*2.4;
   dx=clamp(x+rad*Math.cos(ang),r+2,W-r-2);dy=clamp(y+rad*Math.sin(ang),r+2,H-r-2);
   if(occupied.every(q=>Math.hypot(dx-q.x,dy-q.y)>=r+q.r+2))break
  }
  occupied.push({x:dx,y:dy,r});
  if(Math.hypot(dx-x,dy-y)>2)labels.push(path('M'+x+' '+y+'L'+dx+' '+dy,'#101112',3),path('M'+x+' '+y+'L'+dx+' '+dy,cl,1.35),circle(x,y,2,'#151817',cl));
  const tag=heat?(a.doubt[i]?'≥':'')+(ratio>0&&ratio<.005?'&lt;1':ratio<1&&ratio>=.995?'>99':Math.round(ratio*100))+'%':p.tag;
  const labelFill=ready?cl:st.dead?hot:'#161a1eee',labelInk=ready||st.dead?'#0f151a':cl;
  const rate=ready?(a.doubt[i]?'≥':'')+pct(a.counts[i],a.n):'';
  const checkmark=ready&&st.dead&&!heat?'<circle cx="'+r+'" cy="-9" r="5.8" fill="#f9e77d" stroke="#252116" stroke-width="1.3"/><path d="M'+(r-3)+' -9l2 2 4 -4" fill="none" stroke="#222615" stroke-width="1.65"/>':'';
  labels.push('<g class="ds-marker" data-tag="'+p.tag+'" data-rate="'+rate+'" transform="translate('+dx+' '+dy+')"><title>'+p.tag+' '+st.ref.spec.name+(rate?' · 整轮拆毁率 '+rate:'')+' · '+result(st)+'</title><path d="M-'+r+' -10H'+(r-4)+'L'+r+' -6V10H-'+(r-4)+'L-'+r+' 6Z" fill="'+labelFill+'" stroke="'+(ready||st.dead?'#161a1e':cl)+'" stroke-width="1.5"/><text x="0" y="4" text-anchor="middle" fill="'+labelInk+'" font-size="'+(heat?11:12)+'">'+tag+'</text>'+checkmark+'</g>')
 });
 const cross='<g transform="translate('+x0+' '+y0+')">'+circle(0,0,12,'#181b1c','#171b20ae',4)+circle(0,0,12,'#fff8c1','none',1.6)+path('M-18 0H-7 M7 0H18 M0 -18V-7 M0 7V18','#161716',4)+path('M-18 0H-7 M7 0H18 M0 -18V-7 M0 7V18','#fff8c1',2)+circle(0,0,3,'#211909',hot)+'</g>';
 map.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="100%" height="100%">'+rings.join('')+dots.join('')+labels.join('')+cross+'</svg>';
 $('dsHint').innerHTML=heat?'<span class="ds-grad"></span> 地面覆盖 0–100%　·　标签为拆毁率':(multi?'拖动黄箭头调方向':'点击放置爆心')+'　·　拖动准星　<b>'+(ready?'✓ 本轮拆毁':'■ 预计拆毁')+'</b>'
}
function move(x,y){
 const [cx,cy,ppm]=current.vp;
 o.x=clamp(x,cx-888/ppm,cx+888/ppm);
 o.y=clamp(y,cy-704/ppm,cy+704/ppm);
 for(const k of ['x','y'])dock.querySelector('[data-num='+k+']').value=val(o[k]);
 calculate()
}
function at(e){
 const [x,y]=local(e),[cx,cy,ppm]=current.vp;
 const a=(x-box.x)/box.s,b=(y-box.y)/box.s;
 return [cx+(a-888)/ppm,cy-(b-704)/ppm,a>=0&&a<=1776&&b>=0&&b<=1408]
}
port.insertAdjacentHTML('beforeend','<div id="dsHint"></div><div id="dsOddsLegend" hidden>设施拆毁率 '+[0,.25,.5,.75,1].map(v=>'<span><i style="background:'+oddsColor(v)+'"></i>'+v*100+'%</span>').join('')+'</div>');
port.addEventListener('pointerdown',e=>{
 if(!enabled||!ctx||e.target.closest('#zoom,#dsArrow')||e.button!==0)return;
 if(handle.busy()){e.stopImmediatePropagation();return}
 if(!e.isPrimary){press=null;return}
 const [x,y,inside]=at(e);if(!inside)return;
 if(Math.hypot(x-o.x,y-o.y)*current.vp[2]*box.s<23){
  e.stopImmediatePropagation();port.setPointerCapture(e.pointerId);drag=e.pointerId;
 }else press={x:e.clientX,y:e.clientY,id:e.pointerId}
},true);
port.addEventListener('pointermove',e=>{
 if(!enabled||!ctx)return;
 if(drag===e.pointerId){
  e.stopImmediatePropagation();const [x,y]=at(e);move(x,y)
 }
 if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)press=null
},true);
window.addEventListener('pointerup',e=>{
 if(!enabled||!ctx)return;
 if(drag===e.pointerId)drag=null;
 if(press?.id===e.pointerId){const [x,y,inside]=at(e);if(inside)move(x,y);press=null}
});
window.addEventListener('pointercancel',()=>{press=drag=null});
function action(e){
 const btn=e.target.closest('[data-act]');if(!ctx||!btn)return;
 const a=btn.dataset.act,i=+btn.dataset.index;
 if(a==='gunManual'||a==='gunRandom'||a==='gunRoll'){
  if(a==='gunManual'){o.randomGuns=false;o.gunsOpen=true}
  else if(a==='gunRoll'||!o.randomGuns)drawTowers();
  uiAgain();return
 }
 if(a==='eggs'){selectScope(['egg']);return}
 if(a==='producers'){selectScope(['producer']);return}
 if(a==='allKinds'){selectScope([...new Set(ctx.targets.map(E.category))]);return}
 if(a==='limit'){stepAt=i;view='sample';bar.querySelectorAll('[data-act]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act==='sample')));calculate();return}
 if(a==='focus'){
  choice=choice===i?-1:i;show();draw();return
 }
 if(a==='snap'){choice=i;const p=ctx.targets[i].p.p;move(p[0],p[1]);return}
 if(a==='center'){move(current.vp[0],current.vp[1]);return}
 if(a==='midStrip'||a==='signal')o.midStrip=a==='midStrip';
 if(a==='full'||a==='stock')Object.assign(o,S.settings(a==='full'));
 if(a==='mods'){o.mods=!o.mods;uiAgain();return}
 if(a==='locate'){o.bridgeOpen=!o.bridgeOpen;uiAgain();return}
 if(/^slot[0-3]$/.test(a))Object.assign(o,window.HD2Fleet.slot(+a.slice(-1)));
 if(a==='north')o.patternDeg=0;
 if(a==='over'){moveShip(o.x,o.y);return}
 if(a==='jogL'||a==='jogR'){
  const t=(a==='jogL'?1:-1)*Math.PI/10,c=Math.cos(t),s=Math.sin(t);
  moveShip(o.shipX*c-o.shipY*s,o.shipX*s+o.shipY*c);return
 }
 if(a==='reset'){
  choice=-1;view='sample';
  o.randomGuns=false;absent=window.AtlasGuns.manual(ctx.row.code,new Set());refreshLayout();
  Object.assign(o,{midStrip:false,kinds:scopeDefault(),scopeOpen:false,gunsOpen:false,terrain:ctx.valid,model:true,obstacles:true,direct:true,shield:true,shieldHp:null,absolute:false,z:0,hp:100,surface:'floor',...S.settings(),...window.HD2Fleet.defaults(),city:false,startDelay:0,dt:1/60,heading:0,seed:42,rounds:128})
 }
 if(a==='copy'){custom={...single,id:'user',name:'自定义爆炸'};o.sync=custom.damage===custom.durable;single=custom}
 if(a==='single'||a==='salvo'){o.multi=a==='salvo';view='sample'}
 if(a==='huge'||a==='normal')custom.huge=a==='huge';
 if(a==='roll'){o.seed=(o.seed+1)>>>0;view='sample'}
 if(a==='heat'||a==='sample'){view=a}
 if(a==='end')view='sample';
 stepAt=Infinity;uiAgain()
}
dock.onclick=bar.onclick=action;
dock.addEventListener('toggle',e=>{if(!e.target.isConnected)return;if(e.target.id==='dsScope')o.scopeOpen=e.target.open;if(e.target.id==='dsGuns')o.gunsOpen=e.target.open},true);
dock.oninput=e=>{
 const el=e.target,k=el.dataset.num;
 if(k){
  if(el.value===''||!Number.isFinite(el.valueAsNumber))return;
  let v=clamp(el.valueAsNumber,+el.min,+el.max);
  if(el.step==='1')v=Math.round(v);
  if(['shipX','shipY','shipZ'].includes(k)){
   if(k==='shipZ')o.shipZ=v;
   moveShip(k==='shipX'?v:o.shipX,k==='shipY'?v:o.shipY,el);return
  }
  if(k==='patternDeg')$('dsRotation').value=v;
  if(['x','y'].includes(k)){
   const [cx,cy,ppm]=current.vp;
   v=k==='x'?clamp(v,cx-888/ppm,cx+888/ppm):clamp(v,cy-704/ppm,cy+704/ppm)
  }
  if(['inner','outer','damage','durable','ap','demo'].includes(k)){
   custom[k]=v;
   if(k==='damage'&&o.sync!==false){custom.durable=v;dock.querySelector('[data-num=durable]').value=v}
  }else o[k]=v;
  calculate()
 }
 if(el.id==='dsRotation'){o.patternDeg=+el.value;dock.querySelector('[data-num=patternDeg]').value=o.patternDeg;calculate()}
 if(el.id==='dsAngle'){o.heading=+el.value;$('dsDegrees').textContent=o.heading+'°';calculate()}
 if(el.id==='dsStep'){
  stepAt=+el.value;
  if(view==='heat'){view='sample';bar.querySelectorAll('[data-act]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.act==='sample')))}
  calculate()
 }
};
dock.onchange=e=>{
 const el=e.target,k=el.dataset.key,n=el.dataset.num;
 if(k==='aimMarks'){o.aimMarks=el.checked;stripInfo();return}
 if(el.id==='dsGunSeed'){
  if(el.value===''||!Number.isFinite(el.valueAsNumber)){el.value=o.gunSeed;return}
  drawTowers(Math.round(clamp(el.valueAsNumber,0,4294967295)));
  uiAgain();return
 }
 if(el.dataset.present&&!o.randomGuns&&!el.disabled){
  absent=window.AtlasGuns.manual(ctx.row.code,absent,el.dataset.present,el.checked);
  refreshLayout();o.gunsOpen=true;uiAgain();return
 }
 if(el.dataset.kind){
  const keys=[...dock.querySelectorAll('#dsScope input:checked')].map(t=>t.dataset.kind);
  selectScope(keys);dock.querySelector('#dsScope [data-kind="'+el.dataset.kind+'"]')?.focus({preventScroll:true});return
 }
 if(n){el.value=val(['inner','outer','damage','durable','ap','demo'].includes(n)?custom[n]:o[n]);return}
 if(el.id==='dsPreset'){
  if(o.multi)salvo=S.presets.find(q=>q.id===el.value);
  else single=[...B.presets,custom].find(q=>q.id===el.value);
  stepAt=Infinity;view='sample'
 }else if(el.id==='dsRounds')o.rounds=+el.value;
 else if(el.id==='dsSurface')o.surface=el.value;
 else if(el.id==='dsDt')o.dt=1/+el.value;
 else if(k){
  o[k]=el.checked;

  if(k==='sync'&&o.sync)custom.durable=custom.damage;
  if(k==='absolute')o.z=val(o.absolute?last?.z??0:(last?.z??0)-(last?.z0??0));
  if(k==='extraBomb'||k==='extraSalvo')stepAt=Infinity
 }else return;
 uiAgain()
};
toggle.onclick=()=>enabled?stop():open();
$('simStart').onclick=()=>{
 const row=matches.find(r=>r.points.some(p=>p.category==='producer'))||matches[0]||rows.find(r=>r.code==='L02');
 openMap(row.code);open()
};
window.OutpostDemo={change,close:stop,redraw(){if(enabled&&renderedScale!==box.s)draw();else syncHandle()}};
const query=new URLSearchParams(location.search);
if(viewer.open&&query.get('sim')==='1'){
 const requested=S.presets.find(q=>q.id===query.get('strike'));
 if(requested){salvo=requested;o.multi=true}
 open()
}
})();
