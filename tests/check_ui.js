'use strict';
const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=path.join(__dirname,'..'),read=s=>fs.readFileSync(path.join(base,s),'utf8'),elements={};
class Elem{
 constructor(){this.parentElement={parentElement:{}};this.value='';this.innerHTML='';this.style={};this.hidden=false;this.clientWidth=840;this.clientHeight=575;this.dataset={};this.classList={toggle(){},add(){},remove(){}}}
 querySelectorAll(){return []}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,v){this['handle'+k]=v}
 showModal(){this.open=true}
 close(){this.open=false;this.onclose?.()}
 getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}}
}
for(const t of read('index.html').matchAll(/ id="(.+?)"/g))elements[t[1]]=new Elem()
const context=vm.createContext({document:{querySelectorAll:()=>[],getElementById:k=>elements[k]},window:{scrollTo(){},addEventListener(k,fn){this[k]=fn}},history:{replaceState(){}},location:{href:'',hash:''},ResizeObserver:class{observe(){}},requestAnimationFrame:fn=>fn()});
for(let name of ['pointFilter','deselect','focusSite'])elements[name]=new Elem()
const run=t=>vm.runInContext(t,context);
run(read('索引数据.js'));run(read('设施图层.js'));run(read('炮位.js'));run(read('图鉴.js'));
assert.equal(run('guideLink("图册说明.md")'),'图册说明.md');
assert.equal(run('matches.length'),285);
const webElements=Object.fromEntries(Object.keys(elements).map(id=>[id,new Elem()]));
const web=vm.createContext({...context,window:{...context.window},document:{...context.document,getElementById:id=>webElements[id]},location:{hostname:'longjinggt.github.io',pathname:'/hd2-outpost-atlas/',hash:'#BH02',href:'https://longjinggt.github.io/hd2-outpost-atlas/#BH02'}});
for(const f of ['索引数据.js','设施图层.js','炮位.js','图鉴.js'])vm.runInContext(read(f),web);
assert.equal(vm.runInContext('current.code',web),'BH02');
assert.equal(vm.runInContext('guideLink("图册说明.md")',web),'https://github.com/longjingGT/hd2-outpost-atlas/blob/main/图册说明.md');
assert.equal(webElements.map.src,'底图/BH02.webp?v=gun-2');
assert.equal(run("L.phalanx[0]"),'#E2D199');
const guns=context.window.AtlasGuns;
assert.equal(run("rows.flatMap(r=>r.points).filter(p=>GunRules.rate(p)==='50%').length"),18);
assert.equal(run("rows.flatMap(r=>r.points).filter(p=>GunRules.rate(p)==='100%').length"),28);
for(const [code,expected] of Object.entries({BF00:64,BF01:16,BF02:32,BF03:4})){
 const sets=new Set();
 for(let seed=0;seed<2048;seed++){
  const off=guns.absent(code,seed);
  if(code==='BF03')assert.notEqual(off.has('11'),off.has('12'));
  if(code==='BF01')assert(!off.has('09'));
  for(const n of off)assert(fs.existsSync(path.join(base,'设施',code+'-隐去'+n+'.webp')));
  sets.add([...off].join(','))
 }
 assert.equal(sets.size,expected)
}
assert.equal([...guns.absent('BF02',0)].join(','),'20,22');
assert.equal([...guns.manual('BF03',new Set(),'12',true)].join(','),'11');
assert.equal([...guns.manual('BF03',new Set(),'12',false)].join(','),'12');
vm.runInContext('viewer.close()',web);
for(const [n,m] of Object.entries({'终结族':55,'机器人':59,'光能族':35,'附录':136,'全部':285})){run('nav("'+n+'")');assert.equal(run('matches.length'),m)}
for(let [key,total] of [['cover',63],['ship',26],['boomer',18],['bile_titan',6]]){
 run('jump("'+key+'")');assert.equal(run('matches.length'),total)
}
run("reset();state.section='types';catalogue()");assert.ok(elements.typeList.innerHTML.includes('传送门'))
run("reset();catalogue()");
const data=run('rows'),events={target:{matches:()=>false}};
let pt=0,bugs=0,floor=0;
for(let r of data){
 run('openMap("'+r.code+'")');assert.equal(elements.map.src,'底图/'+r.code+'.webp')
 assert.equal(elements.png.href,'图页/'+r.code+'.png')
 assert.equal(run('current.code'),r.code)
 for(const mode of ['1','2','3','1']){
  context.window.keydown({...events,key:mode})
  const fn=r.cover?{'1':'','2':'-地表','3':'-上层'}[mode]:''
  assert.equal(elements.map.src,'底图/'+r.code+fn+'.webp')
  assert(fs.existsSync(path.join(base,elements.map.src)));assert.equal(elements.bare.href,elements.map.src)
 }
 run('state.tab="mob";panel()')
 run('state.tab="list";panel()')
 assert.equal((elements.panel.innerHTML.match(/data-id=/g)||[]).length,r.points.length)
 run("zoom(2);fit()")
 elements.hideall.onclick();assert.equal(elements.pins.innerHTML,'');elements.hideall.onclick();
 for(let [i,p]of r.points.entries()){
  if(r.faction==='终结族'&&p.kind==='post')bugs++
  if(p.demo)floor++;
  run('choosePoint('+i+',false)');assert.ok(elements.inspector.innerHTML.includes('槽 '+p.slot));assert.ok(elements.pins.innerHTML.includes(' selected'));pt++;
  if(p.demo)assert.ok(elements.inspector.innerHTML.includes(p.demo))
 }
}
assert.equal(pt,6188);assert.equal(bugs,665);assert.equal(floor,3)
run('openMap("IM06")');let a=run('current.code');elements.next.onclick();elements.prev.onclick();assert.equal(run('current.code'),a)
for(let [x,n] of [['IM06',1],['BH08',1],['L02',1],['S18',1],['穿梭舰',26],['飞碟',26],['加农炮台',10],['虫网',163],['摧毁虫卵',21]]){elements.query.oninput({target:{value:x}});assert.equal(run('matches.length'),n,x)}
// 逐页核对原版缩略标志、主图号牌、图例和不同视窗的引线与遮挡。
const icons=read('图标.css'),style=read('图册.css'),markup=read('index.html');
assert.equal((icons.match(/data:image\/png;base64,/g)||[]).length,22);
assert(icons.includes('--atlas-icon-01:url(')&&style.includes('.mini-cut')&&style.includes('transform-origin:50% 100%'));
assert(markup.includes('图标.css')&&!markup.includes('id="term"')&&!markup.includes('id="mark"'));
run("nav('全部')");
assert(!elements.tiles.innerHTML.includes('class="tiny '));
const heads=run('badgePlan'),original=run('isLocator'),thumbs=run('pinPlan'),badge=run('ATLAS.badge');
assert.equal(Object.keys(badge.cut).length,26);
for(const [k,hole] of Object.entries(badge.cut)){
 assert(hole.startsWith('M')&&elements.cutSymbols.innerHTML.includes('id="unit-'+k+'"><path fill-rule="evenodd" d="'+badge.drop+hole+'"'),k);
 assert(elements.tiles.innerHTML.includes('href="#unit-'+k+'"'),k);
}
let marked=0,anchored=0,maxLine=0;
const crowds=[],byWidth={},cross=run('crossesHole');
const sizes=[278,340,425,640,840,1132,1776,3000];
for(let r of data){
 const refs=r.points.filter(original);marked+=refs.length;
 run('openMap("'+r.code+'")');
 const pins=elements.pins.innerHTML;
 assert.equal((pins.match(/class="pin locator/g)||[]).length,refs.length,r.code);
 assert.equal((pins.match(/fill-rule="evenodd"/g)||[]).length,refs.length,r.code);
 assert.equal((elements.panel.innerHTML.match(/aria-pressed="false"/g)||[]).length,refs.length+(r.count.egg||0),r.code);
 assert.equal((pins.match(/class="pin objective/g)||[]).length,r.count.egg||0,r.code);
 for(const p of refs){
  assert(pins.includes('data-tag="'+p.tag+'"')&&pins.includes('d="'+badge.digits[p.tag]+'"'),r.code);
  assert(pins.includes('d="'+badge.body+badge.cut[p.kind]+'"'),p.kind);
  assert(pins.includes('--c:'+run('L')[p.kind][0]),r.code);
 }
 const mini=thumbs(refs,1,86);
 for(let [i,t]of mini.entries()){assert.equal(t.x,refs[i].xy[0]);assert.equal(t.y,refs[i].xy[1]);assert(t.size>0&&Math.abs(t.deg)<=180)}
 for(const width of sizes){
  const s=width/1776,plan=heads(refs,s);
  byWidth[width]??={left:0,leader:0,max:0};
  for(const [i,t]of plan.entries()){
   const p=refs[i],d=Math.hypot(t.tx-t.x,t.ty-t.y);
   assert.equal(t.x,p.xy[0]*s);assert.equal(t.y,p.xy[1]*s);
   assert(Math.abs(t.l+(t.left?45:14)*t.z-t.tx)<1e-6&&Math.abs(t.t+38*t.z-t.ty)<1e-6);
   assert(t.z>.6&&t.l>=0&&t.r<=width+.001&&t.t>=0&&t.b<=1408*s+.001,r.code);
   if(t.left)byWidth[width].left++;
   if(d){byWidth[width].leader++;byWidth[width].max=Math.max(byWidth[width].max,Math.round(d))}
   maxLine=Math.max(maxLine,d);
   anchored++;
   for(const [j,q]of plan.entries()){
    assert(!cross(t,q),r.code+' '+width+' 引线遮挡剪影');
    if(i===j)continue;
    if(t.l<q.r&&q.l<t.r&&t.t<q.b&&q.t<t.b)crowds.push({code:r.code,width,i,j});
    assert(!(q.x>t.l&&q.x<t.r&&q.y>t.t&&q.y<t.b),r.code+' '+width+' 遮挡原点')
   }
  }
 }
}
assert.equal(marked,977);assert.equal(anchored,977*sizes.length);
console.log('主图钉',marked,'锚点比较',anchored,'号牌交叠',crowds.length,crowds.slice(0,4),byWidth);
assert.equal(crowds.length,0);
run("openMap('L02')");assert.equal((elements.pins.innerHTML.match(/class="pin locator/g)||[]).length,14);
assert(elements.detailTitle.innerHTML.includes('--atlas-icon-09'));
const id=run('current.points.findIndex(p=>p.tag==="08")');
elements.panel.onclick({target:{closest:()=>({dataset:{id:String(id)}})}});
assert(elements.inspector.innerHTML.includes('08 · 指挥官')&&elements.pins.innerHTML.includes('locator selected'));
assert(elements.panel.innerHTML.includes('aria-pressed="true">08</button>'));
assert(run('numberBadge("08","boomer",true)').includes('translate(-26 -24)'));
run("openMap('H08')");assert(elements.detailTitle.innerHTML.includes('--atlas-icon-09'));
run("openMap('IM06')");assert(elements.detailTitle.innerHTML.includes('--atlas-icon-15'));
run("openMap('C02')");assert(elements.detailTitle.innerHTML.includes('--atlas-icon-02'));
// 检查全部设施、切层、缩放及单独查看。以下为离线界面逻辑，模型文件另做像素校验。
assert(!markup.includes('三族哨站')&&markup.includes('<strong>哨站图鉴</strong>'));
assert.equal(elements.h1.textContent,'哨站图鉴');
const sites=run('maps3');let facilities=0,openings=0,models=0,doors=0,clipped=0;
assert.equal(Object.keys(sites).length,219);
function flip(id){elements.layers.onclick({target:{closest:()=>({dataset:{id}})}})}
for(const [code,list]of Object.entries(sites)){
 run('openMap("'+code+'")');
 const r=data.find(z=>z.code===code),items=r.points.filter(x=>x.category==='producer');
 assert.equal(list.length,items.length);assert(!elements.siteLayer.hidden);
 const files=list.filter(t=>t.file);
 const before=elements.siteLayer.innerHTML;
 assert.equal((before.match(/class="projection" data-slot=/g)||[]).length,files.length);
 assert(elements.tiles.innerHTML.includes('设施/缩略/'+code+'.webp'));
 for(const o of list){
  const p=items.find(t=>t.slot===o.slot);
  assert(p&&p.kind===o.kind&&o.area.length);facilities++;
  if(o.opening.length)openings++;
  if(o.clip)clipped++;
  if(o.doors.length){doors+=o.doors.length;assert.equal(o.doors.length,p.kind==='bulk'?2:1)}
  if(o.file){assert(before.includes(o.file)&&fs.existsSync(path.join(base,o.file)));models++}
  if(o.terrain)assert(before.includes(o.terrain));
 }
 flip('main');assert(!elements.pins.innerHTML.includes('pin locator')&&!elements.siteLayer.hidden);
 if(files.length)flip('area');
 assert.equal((elements.siteLayer.innerHTML.match(/class="foot"/g)||[]).length,list.length);
 assert.equal((elements.siteLayer.innerHTML.match(/class="mouth"/g)||[]).length,list.filter(o=>o.opening.length).length);
 if(files.length)flip('site');
 assert(!elements.siteLayer.innerHTML.includes('class="projection" data-slot='));
 flip('area');assert(elements.siteLayer.hidden);
 const i=r.points.findIndex(p=>p.slot===list[0].slot);
 run('choosePoint('+i+',false)');
 assert(elements.inspector.innerHTML.includes('放大定位'));elements.focusSite.onclick();
 assert(!elements.siteLayer.hidden);assert(run('box.s>=box.fit&&box.s<=8*box.fit'));
 elements.hideall.onclick();assert(elements.siteLayer.hidden);elements.hideall.onclick();assert(!elements.siteLayer.hidden);
}
assert.equal(facilities,699);assert.equal(models,674);assert.equal(openings,553);assert.equal(doors,153);assert.equal(clipped,8);
run("openMap('BH02')");
assert.equal(sites.BH02.find(t=>t.slot===360).doors[0],91.32);
assert.equal(sites.BH02.find(t=>t.slot===392).doors[0],91.69);
run("openMap('IM06')");assert(elements.siteLayer.hidden&&!elements.layers.innerHTML.includes('投影范围'));
console.log('PASS 投影',facilities,'模型',models,'基准面孔径',openings,'门向',doors,'图边裁切',clipped);
console.log('PASS 静态交互逻辑 285 页，'+pt+' 点，'+bugs+' 虫巢岗位，检索、设施词条、候选、缩放、翻页、图层和地表均通过');
