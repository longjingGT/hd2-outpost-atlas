'use strict';
const $=s=>document.getElementById(s), {rows,legend:L,choices}=ATLAS;
const GunRules=window.AtlasGuns;
const webMaps=new Set('S01 S02 S04 S05 S06 S07 S08 S10 S11 S12 S13 S14 S15 S16 S17 S18 S19 M00 M01 M02 M03 M04 M05 M06 M07 M08 M09 M10 M11 M12 M13 M14 M15 M16 M17 M18 H00 H02 H03 H04 H05 H06 H07 H08 H09 L00 L01 L02 L03 L04 L05 C00 C01 C02 C03 C04 C05 C08 C10 C11 C12 C13 C14 C15 C17 C18 C19 C20 C21 C22 C23 C24 C25 C26 C27 C28 C29 T00 T01 T02 T03 T04 T05 T07 T08 T09 F00 F01 F02 F03 F04 F05 F06 F07 F08 F09 F10 P00 P01 P02 P03 P04 P05 P06 P07 P08 P09 P10 P11 P13 P14 P15 P17 P20 P22 P23 P24 P25 P26 P27 P28 P30 P33 P35 P37 P38 P39 P40 P42 P43 P44 P45 P46 P47 P49 P50 P51 P53 P55 P56 P57 P58 P59 P60 D00 D01 D02 D03 D04 D05 D06 D07 D08 D10 D11 D12 D13 D15 D16 D17 D18 D19 D21'.split(' '));
L.ship[2]+=' 舰体 5000 HP，独立护盾 2500 HP。直击可能被护盾拦截，爆炸无视护盾，直接判定舰体。';
// Pages 保留静态资源的原始字节。在线说明使用仓库的 Markdown 阅读页，离线继续使用相对路径。
const onPages=location.hostname==='longjinggt.github.io'&&location.pathname.startsWith('/hd2-outpost-atlas/');
const guideLink=path=>onPages?'https://github.com/longjingGT/hd2-outpost-atlas/blob/main/'+path:path;
if(onPages)document.querySelectorAll('a[href$=".md"]').forEach(link=>{
 link.href=guideLink(link.getAttribute('href'));link.target='_blank';link.rel='noopener noreferrer';
});
const factions=['终结族','机器人','光能族'],full=['全部',...factions,'摧毁虫卵','附录'],hue=['#ffc455','#ff7663','#bf9cff'];
const layers={main:'主图钉',eggs:'虫卵',posts:'守军站位',mine:'地雷',deco:'装饰',aux:'辅助'};
const state={section:'book',fac:'全部',size:'全部规模',term:'',kind:'',only:false,portal:'file',tab:'legend'};
let matches=[],current=null,sel=null,shown=new Set(),noMarks=false,pointKind='',box={s:1,fit:1,x:0,y:0}, pointers=new Map(),moving=false,ignoreClick=false;
const opt=(k,n)=>'<option value="'+k+'">'+n+'</option>';
const btn=(name,k,on=false)=>'<button data-id="'+k+'" class="'+(on?'on':'')+'" aria-pressed="'+on+'">'+name+'</button>';
function kind(p){return p.kind==='egg'?'eggs':p.category==='post'?'posts':p.category==='other'?'aux':p.category==='mine'?'mine':p.category==='deco'?'deco':'main'}
const objective={aa:17,detector:21,stalker:22,shrieker:19,city_mega_shrieker:18,fab:20,bulk:20,assault:20,phalanx:20};
const iconId=n=>'atlas-icon-'+String(n).padStart(2,'0');
function factionMark(f,r=null){
 const i=factions.indexOf(f),useTier=r&&r.main&&r.size>=1&&r.size<=(i===2?3:4);
 const id=iconId(useTier?[5,9,13][i]+r.size:i+2);
 const tip=f+(useTier?' · 规模 '+r.size:'');
 return '<i class="native '+(useTier?'tier':'faction')+'" style="--icon:var(--'+id+');--hue:'+hue[i]+'" title="'+tip+'" aria-hidden="true"></i>'
}
function dot(k,category=false){
 const symbol=category?objective[k]:null;
 if(symbol)return '<i class="native objective" style="--icon:var(--'+iconId(symbol)+');--hue:'+L[k][0]+'" aria-hidden="true"></i>';
 const isMain=!!ATLAS.badge.cut[k];
 return '<i class="dot'+(isMain?' key-pin':k==='shell'||k==='deco'?' crossed':k==='post'||k==='task_aux'?' hollow':'')+'" style="--c:'+L[k][0]+'" aria-hidden="true">'+(isMain?miniDrop(k):'')+'</i>'
}
function groupName(k){return L[k][1]}
const count=(r,k)=>r.points.filter(p=>p.category===k).length;
const mainPts=r=>r.points.filter(z=>kind(z)==='main');
const posts=r=>count(r,'post')+(r.count.mg||0)+(r.count.hmg||0);
const layerVersion=r=>!onPages?'':r.faction==='终结族'||r.branchGuns?'?v=sites-3':r.count.cannon?'?v=gun-2':r.code.startsWith('I')?'?v=il-3':'';
const media=(r,m)=>'底图/'+r.code+({file:'',ground:'-地表',opaque:'-上层'}[m])+'.webp'+layerVersion(r);
function infoText(r){
 let p=count(r,'producer'),g=count(r,'gun'),a=count(r,'deco');
 if(r.hatchery)return '虫卵 '+r.count.egg+' 枚　·　'+p+' 个洞口　·　'+(r.cover?'有盖':'露天');
 return [p?p+(r.code[0]==='E'?' 事件点':r.faction==='终结族'?' 生产点':' 生产设施'):'',g?g+' 武器 / 塔':'',posts(r)?posts(r)+(r.main?' 岗位':' 任务位置'):'',a?a+' 装饰':''].filter(Boolean).join('　·　')||'地形对照';
}
for(const r of rows){
 const extra=Object.keys(r.count).map(k=>[k, groupName(k),...Object.values(choices[k]||{}),...Object.keys(choices[k]||{})].join(' '));
 r.q=[r.code,r.series,r.family,r.theme,r.faction,r.title,r.zone,r.cover_kind,r.cover?'有盖 顶盖':'',webMaps.has(r.code)?'虫网 蛛网':'',r.roof||r.cover_kind==='独立岩顶'?'岩顶':'',r.count.stalker?'潜行虫 追踪虫':'',r.count.ship?'飞碟 落地舰':'',r.hatchery?'摧毁虫卵 破坏虫卵 消灭虫卵 清除孵化场 孵化场 任务 卵群 purge hatcheries':r.count.cannon?'加农炮 加农炮塔 重炮炮台':'',...extra,...r.points.flatMap(p=>[p.task,p.postGroup,p.variation])].filter(Boolean).join(' ').toLowerCase();
}
// 完整旧编号只在浏览器内做精确匹配，不传给服务器或写入地址栏。
const exactTerm=/^[0-9a-f]{16}$/i;
let matchesByTerm=new Map(),revision=0;
async function findKnown(value){
 if(!globalThis.crypto?.subtle)return [];
 const data=new TextEncoder().encode('atlas/lookup/v1/'+value.toLowerCase());
 const bytes=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',data)).subarray(0,16);
 const token=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 return ATLAS.lookup[token]||[];
}
function selectRows(){
 const keywords=state.term.toLowerCase().trim().split(/\s+/);
 return rows.filter(r=>(state.fac==='摧毁虫卵'?r.hatchery:state.fac==='附录'?!r.main:state.fac==='全部'?true:r.faction===state.fac&&(r.main||state.kind==='egg'&&r.hatchery))&&
 (state.size==='全部规模'||r.zone===state.size)&&(!state.kind||r.count[state.kind])&&(!state.only||r.cover)&&keywords.every(t=>exactTerm.test(t)?matchesByTerm.get(t)?.includes(r.code):/^[a-z]{1,2}\d{2}$/.test(t)?r.code.toLowerCase()===t:r.q.includes(t)));
}
// 缩略图与图例复用原版水滴外缘，内部图案与带编号主图相同。
const stamp=ATLAS.badge;
$('cutSymbols').innerHTML=Object.entries(stamp.cut).map(([k,path])=>
 '<g id="unit-'+k+'"><path fill-rule="evenodd" d="'+stamp.drop+path+'"/></g>').join('');
function miniDrop(k){
 return '<svg class="mini-cut" viewBox="-13.5 -36 27 36" aria-hidden="true"><path d="'+stamp.drop+'" fill="none" stroke="'+stamp.border+'" stroke-width="2.8"/><use fill="var(--c)" href="#unit-'+k+'"/></svg>'
}
const isLocator=p=>p.category==='producer'||(p.category==='gun'&&!!p.tag);
function pinPlan(points,scale,h){
 const anchors=points.map(p=>[p.xy[0]*scale,p.xy[1]*scale]);
 const width=1776*scale,height=1408*scale;
 const angles=[0,-18,18,-34,34,-49,49,-64,64,-80,80,-105,105,-140,140,180];
 const heads=[],out=[];
 for(let i=0;i<points.length;i++){
  let [x,y]=anchors[i],near=anchors.filter((a,j)=>j!==i&&Math.hypot(a[0]-x,a[1]-y)<h*1.55);
  let previous=heads.filter(t=>Math.hypot(t.x-x,t.y-y)<h*2.3);
  let best,score=Infinity;
  // 用与水滴轮廓相切的小圆检测头部和锥部，优先保持垂直和一致尺寸。
  for(const f of [1,.9,.8,.68,.57]){
   const size=h*f;
   for(const deg of angles){
    const cost=Math.abs(deg)+230*(1-f);
    if(cost>=score)continue;
    const rad=deg*Math.PI/180,dx=Math.sin(rad)*size,dy=-Math.cos(rad)*size;
    const disks=[[.655,.348],[.41,.262],[.22,.166],[.092,.087]].map(([k,r])=>[x+k*dx,y+k*dy,r*size]);
    let penalty=0;
    for(let [cx,cy,r]of disks){
     penalty+=Math.max(0,r+1-Math.min(cx,cy,width-cx,height-cy))*12;
     for(let [a,b]of near)penalty+=Math.max(0,r+1.2-Math.hypot(a-cx,b-cy))*60;
     for(const t of previous)for(let [a,b,s]of t.disks)penalty+=Math.max(0,r+s+1.35-Math.hypot(a-cx,b-cy))*40;
    }
    if(cost+penalty<score){score=cost+penalty;best={x,y,size,deg,disks}}
    if(score===0)break;
   }
   if(score===0)break;
  }
  heads.push(best);out.push(best)
 }
 return out
}
// 整个彩色区域一次填充。单位实心部分挖透，足肢之间的空隙保留底色。
function numberBadge(tag,kind,left=false,rate=''){
 const b=ATLAS.badge,hole=b.cut[kind];
 return '<svg aria-hidden="true" viewBox="'+(left?-45:-14)+' -38 59 40" data-tag="'+tag+'">'+
  '<g transform="scale('+(left?-1:1)+' 1)"><path class="rim" d="'+b.body+'" stroke="'+b.border+'" stroke-width="2.7" stroke-linejoin="round" fill="none"/>'+
  '<path fill="var(--c)" fill-rule="evenodd" d="'+b.body+hole+'"/><path fill="'+b.ink+'" d="'+b.plate+'"/></g>'+
  '<path transform="translate('+(left?-26:26)+' -24)" fill="'+b.paper+'" stroke="'+b.paper+'" stroke-width=".92" stroke-linejoin="round" d="'+b.digits[tag]+'"/>'+
  (rate?'<g class="gun-rate" transform="translate('+(left?-26:26)+' -5.6)"><rect x="-15.5" y="-5.6" width="31" height="11.2" rx="1.5" fill="#10171d"/><text y="3.3" text-anchor="middle" fill="'+(rate==='100%'?'#ffe478':'#f8dcac')+'" font-size="9.8" font-weight="700" font-family="Consolas,monospace">'+rate+'</text></g>':'')+'</svg>'
}
function crossesHole(line,pin){
 const dx=line.tx-line.x,dy=line.ty-line.y;
 if(!dx&&!dy)return false;
 const x=pin.tx-line.x,y=pin.ty-(24-stamp.shift)*pin.z-line.y;
 const k=Math.max(0,Math.min(1,(dx*x+dy*y)/(dx*dx+dy*dy)));
 return Math.hypot(dx*k-x,dy*k-y)<ATLAS.badge.r*pin.z+2.5
}
function badgePlan(points,scale){
 const w=1776*scale,h=1408*scale,size=Math.min(1.42,Math.max(.82,.67+.73*scale));
 const anchors=points.map(p=>[p.xy[0]*scale,p.xy[1]*scale]),placed=[];
 // 优先尖端原位，其次换向、微缩。仍有冲突时向附近空白处移动，并保留坐标引线。
 function find(i){
  const [x,y]=anchors[i],unit=Math.min(1,Math.max(.7,(w-80)/250)),compact=Math.min(1,w/260);
  const sizes=[size,size*.9,size*.8].map(s=>Math.max(.625,s*unit)*compact);
  function tryAt(dx,dy){
   const tx=x+dx,ty=y+dy;
   for(const z of sizes)for(const left of [false,true]){
    const l=tx-(left?45:14)*z,t=ty-38*z,r=l+59*z,b=t+40*z;
    if(l<0||t<0||r>w||b>h)continue;
    if(placed.some(q=>l<q.r+1&&q.l<r+1&&t<q.b+1&&q.t<b+1))continue;
    if(anchors.some(([ax,ay],j)=>(i!==j||dx||dy)&&ax>=l-1&&ax<=r+1&&ay>=t-1&&ay<=b+1))continue;
    const candidate={x,y,tx,ty,z,left,l,t,r,b};
    if(crossesHole(candidate,candidate)||placed.some(q=>crossesHole(q,candidate)||crossesHole(candidate,q)))continue;
    return candidate
   }
  }
  let q=tryAt(0,0);if(q)return q;
  for(let d=5*unit;d<Math.max(w,h);d+=5*unit){
   for(const [a,b]of [[0,-1],[-.7,-.7],[.7,-.7],[-1,0],[1,0],[-.94,-.34],[.94,-.34],[-.94,.34],[.94,.34],[-.7,.7],[.7,.7],[-.38,-.93],[.38,-.93],[-.41,.91],[.41,.91]]){
    q=tryAt(a*d,b*d);if(q)return q
   }
  }
  // 极窄视窗兜底。放大时会重新按原始点位求解。
  const z=sizes[2],tx=Math.min(w-45*z,Math.max(14*z,x)),ty=Math.max(y,38*z);
  return {x,y,tx,ty,z,left:false,l:tx-14*z,t:ty-38*z,r:tx+45*z,b:ty+2*z}
 }
 for(let i=0;i<points.length;i++)placed.push(find(i));
 return placed
}
function compactPins(r){
 const p=mainPts(r).filter(isLocator),plan=pinPlan(p,1,86);
 return p.map((q,i)=>{
  const t=plan[i];
  return '<i aria-hidden="true" class="mini-flag" style="--c:'+L[q.kind][0]+';left:'+t.x/17.76+'%;top:'+t.y/14.08+'%;width:'+t.size*.75/17.76+'%;height:'+t.size/14.08+'%;--tilt:'+t.deg+'deg">'+miniDrop(q.kind)+'</i>'
 }).join('')
}
function tile(r){

 return '<button class="tile" data-map="'+r.code+'" aria-label="'+r.code+' '+r.faction+r.title+'"><span class="inside">'+
 '<span class="view"><img loading="lazy" alt="" src="'+(maps3[r.code]?'设施/':'')+'缩略/'+r.code+'.webp'+layerVersion(r)+'">'+compactPins(r)+
 (r.cover?'<span class="coverflag">'+r.cover_kind+'</span>':'')+'</span>'+
 '<span class="cardline"><code>'+r.code+'</code><strong>'+r.title+'</strong>'+factionMark(r.faction,r)+'</span><span class="brief">'+infoText(r)+'</span></span></button>';
}
const shortlinks=[['cannon','加农炮台'],['ship','落地穿梭舰'],['boomer','指挥官'],['bile_titan','吐酸泰坦'],['bulk','巨型构筑者'],['cover','有盖模板']];
const navname=['全部图页','终结族','机器人','光能族','摧毁虫卵','特殊附录'];
function catalogue(){
 matches=selectRows();
 if(state.fac==='全部'&&!state.term&&!state.kind&&!state.only&&state.size==='全部规模'){
  const first=['L02','BF02','IM06','L05'];const rank=r=>first.includes(r.code)?first.indexOf(r.code):4;
  matches.sort((a,b)=>rank(a)-rank(b))
 }
 for(let name of ['book','types','guide'])$(name).hidden=name!==state.section;
 document.querySelectorAll('#pages button').forEach(b=>b.classList.toggle('on',b.dataset.section===state.section));
 const N=f=>rows.filter(r=>f==='摧毁虫卵'?r.hatchery:f==='附录'?!r.main:f==='全部'||r.main&&r.faction===f).length;
 $('side').innerHTML=full.map((f,i)=>'<button class="cut '+(state.fac===f&&state.section==='book'?'on':'')+'" data-id="'+f+'">'+(i>0&&i<4?factionMark(f):'')+navname[i]+'<em>'+N(f)+'</em></button>').join('');
 $('shortcuts').innerHTML=shortlinks.map(([key,name])=>'<button class="cut '+((key==='cover'?state.only:state.kind===key)?'on':'')+'" data-id="'+key+'">'+name+'<em>›</em></button>').join('');
 $('factions').innerHTML=full.map((f,i)=>btn((i>0&&i<4?factionMark(f):'')+f+' <small>'+N(f)+'</small>',f,state.fac===f)).join('');
 $('sizes').innerHTML=['全部规模','小型','中型','大型','超巨 / 堡垒'].map(s=>btn(s,s,state.size===s)).join('')+btn('有盖','cover',state.only);
 $('sizes').querySelectorAll('button').forEach(b=>b.hidden=['附录','摧毁虫卵'].includes(state.fac)&&b.dataset.id!=='cover');
 $('feature').value=state.kind;
 $('h1').textContent=state.fac==='全部'?'哨站图鉴':state.fac==='摧毁虫卵'?'摧毁虫卵':state.fac==='附录'?'特殊地点与附录':state.fac+(state.fac==='终结族'?'虫巢':'哨站');
 $('stats').innerHTML=[['普通模板',149],['特殊附录',136],['标记总数',rows.reduce((sum,row)=>sum+row.points.length,0).toLocaleString('zh-CN')]].map(([n,v])=>'<span><b>'+v+'</b>'+n+'</span>').join('');
 const eggs=state.fac==='摧毁虫卵'||state.kind==='egg'||(matches.length&&matches.every(r=>r.hatchery));
 $('count').textContent=matches.length+' 张图页　·　'+matches.reduce((n,r)=>n+(eggs?r.count.egg:r.points.length),0).toLocaleString('zh-CN')+(eggs?' 个模板卵位':' 个点位');
 $('tiles').innerHTML=matches.length?matches.map(tile).join(''):'<div class="empty">没有符合当前条件的图页。<button id="emptyreset" class="titleid">清除筛选</button></div>';
 if(state.section==='types')$('typeList').innerHTML=[['生产设施与洞口','producer'],['固定武器与塔','gun'],['任务目标','objective'],['岗位、环境与其他','rest']].map(([title,s])=>'<h2>'+title+'</h2>'+Object.keys(L).filter(k=>rows.some(r=>r.points.some(p=>p.kind===k&&(s==='rest'?!['producer','gun','objective'].includes(p.category):p.category===s)))).map(k=>'<button class="typeRow" data-id="'+k+'"><b>'+dot(k,true)+groupName(k)+'</b><span>'+L[k][2]+'</span><code>'+rows.reduce((n,r)=>n+(r.count[k]||0),0)+' 处 ›</code></button>').join('')).join('');
}
function reset(){Object.assign(state,{section:'book',fac:'全部',size:'全部规模',kind:'',term:'',only:false});$('query').value=''}
function nav(k){reset();state.fac=k;catalogue();window.scrollTo(0,0)}
function jump(k){reset();if(k==='cover')state.only=true;else state.kind=k;catalogue();window.scrollTo(0,0)}
function handler(id,fn){$(id).onclick=e=>{let b=e.target.closest('[data-id]');if(b)fn(b.dataset.id,b)}}
handler('side',nav);handler('factions',nav);handler('shortcuts',jump);handler('typeList',jump);
handler('sizes',k=>{if(k==='cover')state.only=!state.only;else state.size=k;catalogue()});
$('feature').innerHTML=opt('','所有设施与标记')+Object.keys(L).map(k=>opt(k,L[k][1])).join('');
$('feature').onchange=e=>{state.kind=e.target.value;catalogue()};
$('query').oninput=async e=>{
 const term=e.target.value;
 reset();$('query').value=term;state.term=term;
 const tick=++revision,exact=term.trim().toLowerCase().split(/\s+/).filter(t=>exactTerm.test(t));
 matchesByTerm=new Map();
 if(exact.length){
  const lookup=await Promise.all(exact.map(async t=>[t,await findKnown(t)]));
  if(tick!==revision||state.term!==term)return;
  matchesByTerm=new Map(lookup);
 }
 catalogue();window.scrollTo(0,0)
};
$('reset').onclick=()=>nav('全部');$('brand').onclick=e=>{e.preventDefault();nav('全部')};
$('pages').onclick=e=>{let section=e.target.dataset.section;if(section){state.section=section;catalogue();window.scrollTo(0,0)}};
$('tiles').onclick=e=>{if(e.target.id==='emptyreset'){nav('全部');return}let k=e.target.closest('[data-map]')?.dataset.map;if(k)openMap(k)};
const viewer=$('viewer'),port=$('viewport'),stage=$('stage');
// 模型、外缘、孔径和标记都用同一张 1776 × 1408 底图的局部像素坐标。
const maps3=typeof SITES==='undefined'?{}:SITES;
let siteKey='';
function sitePath(contours){
 return contours.map(loop=>'M'+loop.map(a=>a.join(',')).join(' ')+'Z').join('')
}
function siteOverlay(){
 const el=$('siteLayer'),items=maps3[current.code]||[],model=shown.has('site'),area=shown.has('area');
 const key=[current.code,model,area,noMarks,sel?.slot].join('/');
 if(siteKey===key)return;
 siteKey=key;el.hidden=noMarks||!items.length||(!model&&!area);
 if(el.hidden){el.innerHTML='';return}
 const imgs=[],regions=[];
 const ground=items.find(q=>q.terrain);
 if(ground)imgs.push('<img class="projection" draggable="false" alt="" style="inset:0;width:100%;height:100%" src="'+ground.terrain+layerVersion(current)+'">');
 for(const q of items){
  const on=sel?.slot===q.slot;
  if(model&&q.file){
   const [x,y,w,h]=q.box;
   imgs.push('<img class="projection'+(on?' picked':'')+'" data-slot="'+q.slot+'" alt="" draggable="false" src="'+q.file+'" style="left:'+x/17.76+'%;top:'+y/14.08+'%;width:'+w/17.76+'%;height:'+h/14.08+'%">')
  }
  if(area||!q.file){
   regions.push('<g class="bounds'+(on?' picked':'')+'" data-slot="'+q.slot+'" style="--tint:'+L[q.kind][0]+'"><path class="foot" d="'+sitePath(q.area)+'"/>');
   if(q.opening.length)regions.push('<path class="mouth" d="'+sitePath(q.opening)+'"/>');
   q.ports.forEach(([x,y],i)=>{
    const s=Math.max(1,Math.min(3,current.vp[2]/10));
    regions.push('<path class="gate" transform="translate('+x+' '+y+') rotate('+q.doors[i]+') scale('+s+')" d="M-6 4L0 -6 6 4 0 1Z"/>')
   });
   regions.push('</g>')
  }
 }
 el.innerHTML=imgs.join('')+(regions.length?'<svg viewBox="0 0 1776 1408" preserveAspectRatio="none">'+regions.join('')+'</svg>':'')
}
function focusSite(q){
 const [x,y]=sel.xy;
 const [w,h]=q.box?q.box.slice(2):[95,95];
 const s=Math.max(box.s,Math.min(8*box.fit,.42*Math.min(port.clientWidth/w,port.clientHeight/h)));
 box.s=s;box.x=port.clientWidth/2-x*s;box.y=port.clientHeight/2-y*s;
 noMarks=false;shown.add(q.file?'site':'area');applyBox();updateTools();pins()
}
function siteInfo(q){
 const a=q.doors.map(v=>Number(v.toFixed(1))+'°');
 const desc=a.length?(a.length===2?'前门 '+a[0]+'　后门 '+a[1]:'门向 '+a[0])+'（从 +Y 顺时针）':q.name+(q.opening.length?' · 可查看基准面孔径':' · 仅标设施外缘');
 return '<div class="site-info">'+desc+(q.clip?' · 边缘裁切':'')+' <button id="focusSite">放大定位</button></div>'
}
function updateImage(){
 const m=current.cover?state.portal:'file';
 $('map').src=media(current,m);$('bare').href=media(current,m);
 $('roofs').innerHTML=current.cover?'<span>'+current.cover_kind+'</span>'+[['file','半透明'],['ground','隐藏'],['opaque','不透明']].map(([k,n])=>btn(n,k,k===m)).join(''):'';
 try{history.replaceState(null,'','#'+current.code+(m==='file'?'':'/'+m))}catch{}
}
function openMap(code){
 const r=rows.find(r=>r.code===code);if(!r)return;
 current=r;sel=null;state.tab='legend';pointKind='';noMarks=false;shown=new Set(r.hatchery?['main','eggs']:['main']);
 const geometry=maps3[code];
 if(geometry?.length)shown.add(geometry.some(q=>q.file)?'site':'area');
 if(!mainPts(r).length)shown.add('posts');if(count(r,'deco')&&!mainPts(r).length)shown.add('deco');
 $('detailTitle').innerHTML=factionMark(r.faction,r)+'<span class="titleid">'+code+'</span>　'+r.faction+' · '+r.title;$('series').textContent=r.series?'图册组 '+r.series:'';
 $('png').href='图页/'+r.code+'.png'+layerVersion(r);
 $('facts').innerHTML='<div class="tally">'+(r.hatchery?[[r.count.egg,'模板虫卵'],[count(r,'producer'),'洞口'],[r.cover?'有盖':'露天','地形']]:[[count(r,'producer'),'生产 / 事件'],[posts(r),r.main?'岗位':'任务位置'],[r.budget||'—','N10 点数']]).map(([z,n])=>'<span><b>'+z+'</b>'+n+'</span>').join('')+'</div>';
 $('prev').disabled=$('next').disabled=matches.length<2;
 $('tooltip').hidden=true;$('meterPos').textContent='局部坐标 · 米';$('panel').scrollTop=0;
 updateImage();if(!viewer.open)viewer.showModal();port.parentElement.parentElement.scrollTop=0;pointers.clear();updateTools();panel();fit();requestAnimationFrame(fit);window.OutpostDemo?.change()
}
function step(i){if(matches.length)openMap(matches[(matches.indexOf(current)+i+matches.length)%matches.length].code)}
$('back').onclick=()=>viewer.close();$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
viewer.onclose=()=>{window.OutpostDemo?.close();current=null;try{history.replaceState(null,'',location.href.split('#')[0])}catch{}};
function updateTools(){
 const list=Object.keys(layers).filter(l=>current.points.some(p=>kind(p)===l));
 const items=maps3[current.code];
 const extra=items?.length?[...(items.some(q=>q.file)?['site']:[]),'area']:[];
 const labels={...layers,site:current.faction==='机器人'?'构筑者模型':'虫巢模型',area:'投影范围'};
 if(!current.main)labels.posts='任务站位';
 if(extra.length)list.splice(1,0,...extra);
 $('layers').innerHTML=list.map(l=>btn(labels[l],l,shown.has(l)&&!noMarks)).join('');
 siteOverlay();
 $('hideall').classList.toggle('on',noMarks);$('hideall').setAttribute('aria-pressed',String(noMarks));
}
handler('roofs',id=>{state.portal=id;updateImage()});
handler('layers',id=>{if(noMarks){shown.clear();noMarks=false}if(shown.has(id))shown.delete(id);else shown.add(id);if(sel&&!shown.has(kind(sel)))sel=null;updateTools();panel();pins()});
$('hideall').onclick=()=>{noMarks=!noMarks;sel=null;updateTools();panel();pins()};
function fit(){if(!current||!port.clientWidth)return;let s=Math.min(port.clientWidth/1776,port.clientHeight/1408);
 box={s,fit:s,x:(port.clientWidth-1776*s)/2,y:(port.clientHeight-1408*s)/2};applyBox();pins()}
function applyBox(){
 const w=1776*box.s,h=1408*box.s;
 box.x=w<=port.clientWidth?(port.clientWidth-w)/2:Math.max(port.clientWidth-w,Math.min(0,box.x));
 box.y=h<=port.clientHeight?(port.clientHeight-h)/2:Math.max(port.clientHeight-h,Math.min(0,box.y));
 stage.style.cssText='width:'+w+'px;height:'+h+'px;transform:translate('+box.x+'px,'+box.y+'px)';
 const mpp=current.vp[2]*box.s;
 const n=[.1,.2,.5,1,2,5,10,20,25,50,100,200,500].filter(q=>q*mpp<=105).pop()||.1;
 $('bar').style.width=(mpp*n)+'px';$('meters').textContent=n+' m';port.style.cursor=box.s>box.fit?'grab':'crosshair';window.OutpostDemo?.redraw()
}
function zoom(f,x=port.clientWidth/2,y=port.clientHeight/2){
 let ns=Math.max(box.fit,Math.min(box.fit*8,box.s*f)),t=ns/box.s;box.x=x+(box.x-x)*t;box.y=y+(box.y-y)*t;box.s=ns;applyBox();pins()
}
$('plus').onclick=()=>zoom(1.45);$('minus').onclick=()=>zoom(1/1.45);$('fit').onclick=fit;
function local(e){const a=port.getBoundingClientRect();return [e.clientX-a.left,e.clientY-a.top]}
port.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),...local(e))},{passive:false});
port.ondblclick=fit;
port.onpointerdown=e=>{if(e.target.closest('#zoom'))return;ignoreClick=false;pointers.set(e.pointerId,local(e));moving=false};
port.onpointermove=e=>{
 if(!current)return;
 const [x,y]=local(e), [cx,cy,p]=current.vp,rx=(x-box.x)/box.s,ry=(y-box.y)/box.s;
 $('meterPos').textContent=(rx>=0&&rx<=1776&&ry>=0&&ry<=1408)?'X '+(cx+(rx-888)/p).toFixed(1)+'　Y '+(cy-(ry-704)/p).toFixed(1)+' m':'局部坐标 · 米';
 if(!pointers.has(e.pointerId))return;
 const a=pointers.get(e.pointerId),dx=x-a[0],dy=y-a[1];
 if(!moving&&Math.hypot(dx,dy)<4)return;moving=ignoreClick=true;port.setPointerCapture(e.pointerId);
 if(pointers.size===2){let b=Array.from(pointers).find(z=>z[0]!==e.pointerId)[1];zoom(Math.hypot(x-b[0],y-b[1])/Math.max(.5,Math.hypot(a[0]-b[0],a[1]-b[1])),(x+b[0])/2,(y+b[1])/2)}
 else{box.x+=dx;box.y+=dy;applyBox()}
 pointers.set(e.pointerId,[x,y]);$('tooltip').hidden=true;
};
function endpointer(e){pointers.delete(e.pointerId);if(!pointers.size)moving=false}
window.addEventListener('pointerup',endpointer);window.addEventListener('pointercancel',endpointer);
new ResizeObserver(()=>{if(viewer.open)fit()}).observe(port);
function dotLabel(p){return (p.tag?p.tag+' · ':'')+p.name+(GunRules.rate(p)?'（生成率 '+GunRules.rate(p)+'）':'')+'　槽 '+p.slot}
function pins(){
 $('tooltip').hidden=true;if(noMarks){$('pins').innerHTML='';return}
 const points=current.points,shapes=[];
 const visible=points.filter(p=>shown.has(kind(p)));
 const main=visible.filter(isLocator);
 const plan=badgePlan(main,box.s);
 let n=0;
 for(const p of visible){
  const [x,y]=p.xy.map(z=>z*box.s),pin=isLocator(p);
  const t=pin?plan[n++]:null;
  const cls=(pin?'locator':p.category+(p.category==='gun'?' minor':''))+(p===sel?' selected':'')+(p.variant?' variant':'');
  const color='--c:'+L[p.kind][0]+';'+(p.kind==='egg'?'--egg:'+Math.max(7,Math.min(21,current.vp[2]*box.s*1.14))+'px;':''),at=(a,b)=>'left:'+a+'px;top:'+b+'px;';
  if(pin&&(x!==t.tx||y!==t.ty)){
   const dx=t.tx-x,dy=t.ty-y;
   shapes.push('<i class="leader" aria-hidden="true" style="'+color+at(x,y)+'width:'+Math.hypot(dx,dy)+'px;transform:rotate('+Math.atan2(dy,dx)+'rad)"></i>')
  }
  const style=pin?at(t.l,t.t)+'width:'+59*t.z+'px;height:'+40*t.z+'px':at(x,y);
  shapes.push('<button class="pin '+cls+'" aria-label="'+dotLabel(p)+'" aria-pressed="'+(sel===p)+'" data-id="'+points.indexOf(p)+'" style="'+color+style+'">'+(pin?numberBadge(p.tag,p.kind,t.left,GunRules.rate(p)):p.kind==='egg'?'<span>'+p.tag+'</span>':'')+'</button>')
 }
 $('pins').innerHTML=shapes.join('');
}
$('pins').onpointerover=e=>{
 const el=e.target.closest('button');if(!el||moving)return;const p=current.points[+el.dataset.id],t=$('tooltip');t.textContent=dotLabel(p);t.hidden=false;
 const [x,y]=local(e);t.style.left=Math.max(3,Math.min(port.clientWidth-t.offsetWidth-3,x+16))+'px';t.style.top=Math.max(4,y-t.offsetHeight-13)+'px';
};
$('pins').onpointerout=()=>$('tooltip').hidden=true;
handler('pins',(id,b)=>{if(!ignoreClick)choosePoint(+id,false);ignoreClick=false});
function choosePoint(i,focus=true){
 const p=current.points[i];if(!p)return;
 if(sel===p){sel=null}else{
  sel=p;noMarks=false;shown.add(kind(p));
  if(p.kind==='egg'&&focus){
   box.s=Math.max(box.s,Math.min(5*box.fit,2.4));box.x=port.clientWidth/2-p.xy[0]*box.s;box.y=port.clientHeight/2-p.xy[1]*box.s;applyBox()
  }else if(focus){
   const x=p.xy[0]*box.s+box.x,y=p.xy[1]*box.s+box.y;
   if(x<35||y<35||x>port.clientWidth-35||y>port.clientHeight-35){
    box.x=port.clientWidth/2-p.xy[0]*box.s;box.y=port.clientHeight/2-p.xy[1]*box.s;applyBox()
   }
  }
 }
 updateTools();panel();pins();
}
const tabnames={legend:'图例',list:'点位',mob:'候选'};
handler('infotabs',id=>{state.tab=id;pointKind='';$('panel').scrollTop=0;panel()});
function panel(){
 const r=current,pts=r.points, typeNames=Object.keys(r.count).sort((a,b)=>{
  const rank=k=>({objective:0,producer:1,gun:2,post:3,mine:4,deco:5,other:6}[pts.find(p=>p.kind===k).category]);
  return rank(a)-rank(b)
 });
 $('infotabs').innerHTML=Object.entries(tabnames).map(([k,n])=>btn(n,k,state.tab===k)).join('');
 let active=sel;
 let text=active?'<button class="close" id="deselect" aria-label="取消选中">×</button><strong>'+dot(active.kind)+dotLabel(active)+'</strong><br><code>XYZ　'+active.p.map(v=>v.toFixed(2)).join(' / ')+' m</code><br>'+L[active.kind][2]+(active.category==='post'?'<br>岗位组 '+active.postGroup+'　岗位属性 '+active.variation:''):'';
 const localSite=active&&maps3[r.code]?.find(q=>q.slot===active.slot);
 if(localSite)text+=siteInfo(localSite);
 if(active&&GunRules.rate(active))text+='<br><b class="titleid">模板生成率 '+GunRules.rate(active)+'</b>　'+(GunRules.linked(r.code,active.tag)?'11、12 号必出其一。':active.variant?'此处单独抽取一次。':'对应模板层加载时固定出现。');
 if(active?.kind==='encounter')text+='<br><a href="'+guideLink('数据/遭遇标记.md')+'" target="_blank" rel="noopener noreferrer">查看选点条件和 M17 示例 ↗</a>';
 if(active?.task)text+='<br><code>'+active.task+'</code>';
 if(active?.demo)text+='<br><b class="titleid">特殊站位</b>　N10 均衡样例在此申请了'+active.demo+'，未确认实际生成。';
 if(active?.unused)text+='<br>该岗位组没有匹配的终结族成员，均衡复放未申请。';
 if(state.tab==='list')text+='<select id="pointFilter" aria-label="点位类别">'+opt('','全部点位 · '+pts.length)+typeNames.map(k=>opt(k,L[k][1]+' · '+r.count[k])).join('')+'</select>';
 if(!text&&state.tab==='legend'&&r.hatchery)text=webMaps.has(r.code)?'模板卵位可点编号定位，进度以实机为准。半透明虫网按可穿过处理。':'卵位按模板统计。点下方编号可放大定位，任务进度以本局为准。';
 if(!text&&state.tab==='legend'&&webMaps.has(r.code))text='浅色半透明薄片是虫网。常规来弹按穿网计算，擦边改向未模拟。';
 if(!text&&state.tab==='legend'&&r.branchGuns)text=GunRules.notes[r.code]+' 模拟器可按概率生成炮位。';
 if(!text)text=state.tab==='mob'?'N10 条件候选。× 后为相对权重，箭头表示替换。':'点选标记可查局部坐标。灰色条目可点击显示。';
 $('inspector').innerHTML=text;
 if(localSite)$('focusSite').onclick=()=>focusSite(localSite);
 if(active)$('deselect').onclick=()=>{sel=null;pins();panel()};
 if(state.tab==='list'){$('pointFilter').value=pointKind;$('pointFilter').onchange=e=>{pointKind=e.target.value;panel();$('panel').scrollTop=0}}
 let content='';
 if(state.tab==='legend'){
  content=typeNames.map(k=>{
   const ps=pts.filter(p=>p.kind===k),l=kind(ps[0]),enabled=!noMarks&&shown.has(l);
   const numbers=ps.filter(p=>isLocator(p)||p.kind==='egg').map(p=>'<button '+(p.variant?'class="candidate" ':'')+'data-id="'+pts.indexOf(p)+'" aria-label="'+dotLabel(p)+'" aria-pressed="'+(p===sel)+'">'+p.tag+(GunRules.rate(p)?'<small> '+GunRules.rate(p)+'</small>':'')+'</button>').join('');
   return '<div class="leg '+(!enabled?'dim':'')+(sel&&sel.kind===k?' focused':'')+'"><button class="row" data-kind="'+k+'">'+dot(k)+groupName(k)+'<code>'+ps.length+' 处 ›</code></button>'+(numbers?'<div class="numbers" style="--c:'+L[k][0]+'">'+numbers+'</div>':'')+'</div>'
  }).join('');
  if(!pts.length)content='<p>该关卡为地形对照，未检出独立标记。</p>';
  if(maps3[r.code])content+='<p>关闭「主图钉」可看清下方设施。'+(r.faction==='机器人'?'「投影范围」标出建筑外缘，箭头表示门向。':'「投影范围」显示设施外缘。浅黄色内圈为模型基准面的孔径，实际可见部分受遮挡影响。')+'</p>';
  if(r.main&&r.faction==='终结族')content+='<p>岗位是供守军选择的位置，并不代表实际兵数。特殊站位和任务标签会影响选兵。</p>';
  if(r.faction==='机器人')content+='<p>岗位数含机枪与重机枪。部分设施共用相近位置，不保证同时启用。</p>';
  if(r.hatchery)content+='<p>编号 E01 起，按卵位逐个模拟，虫洞可另选。<a href="数据/虫卵坐标.csv">虫卵坐标表</a></p>';
  if(r.count.cannon&&!r.branchGuns)content+='<p>本图加农炮台均为固定炮位。<a href="数据/炮位生成概率.csv">查看逐座概率</a></p>';
  if(r.branchGuns)content+='<p>'+GunRules.notes[r.code]+'<br>生成率以当前模板加载为前提。<a href="数据/炮位生成概率.csv">查看逐座概率</a></p>';
  if(r.count.ship)content+='<p>本页有 '+r.count.ship+' 艘落地穿梭舰，已按精细船体碰撞面投影。<a href="数据/光能舰船与凝视者位置.csv">查看位置表</a></p>';
  if(r.code==='IH09')content+='<p>08 号凝视者与 04 号穿梭舰在静态图中重叠，是否同时启用待实机确认。</p>';
  if(!r.main)content+='<p>附录的任务站位未确认属于据点守军。</p>';
  if(r.cover)content+='<p>上层默认 30% 不透明度。隐藏会移除岩顶和高于当地地面 6 米的部分。</p>';
  content+='<p>图鉴编号 <code>'+r.code+'</code>'+(r.series?' · 图册组 '+r.series:'')+' · 分类 '+r.family+(r.theme?'<br>'+r.theme:'')+'</p>'
 }else if(state.tab==='list'){
  content='<div class="entry head"><span>类型</span><span>槽</span><span>X</span><span>Y</span><span>Z</span></div>';
  pts.forEach((p,i)=>{if(!pointKind||p.kind===pointKind)content+='<button data-id="'+i+'" class="entry '+(sel===p?'on':'')+'"><span>'+dot(p.kind)+(p.tag?p.tag+' ':'')+p.name+'</span><span>'+p.slot+'</span>'+p.p.map(n=>'<span>'+n.toFixed(1)+'</span>').join('')+'</button>'});
 }else{
  for(let k of typeNames)if(choices[k]){
   let c=choices[k],z=new Map();
   for(const [key,v] of Object.entries(c))z.set(v,[...(z.get(v)||[]),key]);
   content+='<div class="mob"><strong>'+dot(k)+groupName(k)+'</strong><p>'+L[k][2]+'</p>';
   for(let [s,labels] of z)content+='<details><summary>'+labels[0]+(labels.length>1?' 等 '+labels.length+' 组':'')+'</summary><p>'+s+'</p><code>'+labels.join(' / ')+'</code></details>';
   content+='</div>';
  }
  if(!content)content='<p>本图未识别出有独立生产者选兵表的设施，仍可能有首次驻军。</p>';
 }
 $('panel').innerHTML=content;
}
$('panel').onclick=e=>{
 const t=e.target.closest('button');if(!t)return;
 if(t.dataset.kind){pointKind=t.dataset.kind;state.tab='list';sel=null;noMarks=false;shown.add(kind(current.points.find(p=>p.kind===pointKind)));updateTools();panel();pins();$('panel').scrollTop=0}
 else if(t.dataset.id!==undefined)choosePoint(+t.dataset.id)
};
window.addEventListener('keydown',e=>{
 if(!viewer.open||e.target.matches('input,select,textarea'))return;
 if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);
 if(current.cover&&['1','2','3'].includes(e.key)){state.portal=['file','ground','opaque'][+e.key-1];updateImage()}
 if(e.key==='+'||e.key==='=')zoom(1.35);if(e.key==='-')zoom(1/1.35);if(e.key==='0')fit()
});
catalogue();
const [direct,layer]=location.hash.slice(1).split('/');
if(['ground','opaque'].includes(layer))state.portal=layer;
if(direct==='eggs'||String(location.href).split('?')[1]?.split('#')[0].split('&').includes('task=eggs'))nav('摧毁虫卵');
if(direct&&direct!=='eggs')openMap(direct);
