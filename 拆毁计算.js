/* 图鉴的局部坐标为米，Z 向上。静态栅格只能近似引擎的接触与射线。 */
(function(){
'use strict';
const B=window.HD2Blast,S=window.HD2Strikes,T=window.HD2Targets;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const loaders=new Map();
async function inflate(text){
 const data=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).arrayBuffer()
}
window.HD2Grid=async function(code,w,h,surface,shapes){
 const cb=loaders.get(code);if(!cb)return;
 try{
  const [raw,parts]=await Promise.all([inflate(surface),shapes&&inflate(shapes)]);
  if(raw.byteLength!==6*(w+1)*(h+1))throw Error('高程数据长度错误');
  cb.ok({w,h,field:new Int16Array(raw),shapes:parts?JSON.parse(new TextDecoder().decode(parts)):{}})
 }catch(e){cb.fail(e)}
};
function load(code){
 if(loaders.has(code))return loaders.get(code).promise;
 const entry={};
 entry.promise=new Promise((ok,fail)=>Object.assign(entry,{ok,fail}));
 loaders.set(code,entry);
 const tag=document.createElement('script');tag.src='地形/'+code+'.js';
 tag.onerror=()=>{entry.fail(Error('地形加载失败'));loaders.delete(code);tag.remove()};
 tag.onload=()=>{tag.remove();entry.done=true;for(const [k,q] of loaders)if(q.done&&loaders.size>6)loaders.delete(k)};
 document.head.appendChild(tag);
 return entry.promise
}
// 局部外壳栅格按最长轴二分，分别支持最近距离和来弹首次交点。
function tree(list){
 if(list.length===1)return {b:list[0]};
 const b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(const a of list)for(let i=0;i<3;i++){b[i]=Math.min(b[i],a[i]);b[i+3]=Math.max(b[i+3],a[i+3])}
 const d=b[3]-b[0]>b[4]-b[1]?0:1;
 list.sort((x,y)=>x[d]+x[d+3]-y[d]-y[d+3]);
 const mid=list.length>>1;
 return {b,l:tree(list.slice(0,mid)),r:tree(list.slice(mid))}
}
function solid(p,raw){
 if(!raw?.length)return null;
 const a=[];
 for(let i=0;i<raw.length;i+=6)a.push(raw.slice(i,i+6).map((n,j)=>p[j%3]+n/10));
 return tree(a)
}
function dist2(b,x,y,z){
 const a=x-clamp(x,b[0],b[3]),c=y-clamp(y,b[1],b[4]),d=z===null?0:z-clamp(z,b[2],b[5]);
 return a*a+c*c+d*d
}
function nearest(n,p,flat=false){
 const x=p[0],y=p[1],z=flat?null:p[2];let best=Infinity,hit;
 function step(q,d){
  if(d>=best)return;
  if(!q.l){best=d;hit=q.b;return}
  const a=dist2(q.l.b,x,y,z),b=dist2(q.r.b,x,y,z);
  if(a<b){step(q.l,a);step(q.r,b)}else{step(q.r,b);step(q.l,a)}
 }
 step(n,0);
 return [clamp(x,hit[0],hit[3]),clamp(y,hit[1],hit[4]),flat?p[2]:clamp(z,hit[2],hit[5])]
}
// 从地平面落点沿入射方向前后延伸，保留最早相交的位置和近似法线轴。
function intersect(n,p,u,stop){
 let best=stop,axis=-1;
 function step(q){
  const b=q.b;let enter=-Infinity,exit=best,j=0;
  for(let i=0;i<3;i++){
   if(Math.abs(u[i])<1e-8){if(p[i]<b[i]||p[i]>b[i+3])return;continue}
   const t1=(b[i]-p[i])/u[i],t2=(b[i+3]-p[i])/u[i],f=Math.min(t1,t2);
   if(f>enter){enter=f;j=i}
   exit=Math.min(exit,Math.max(t1,t2));if(exit<enter)return
  }
  if(q.l){step(q.l);step(q.r)}else if(enter<best){best=enter;axis=j}
 }
 step(n);return axis<0?null:{t:best,axis}
}
function prepare(row,data){
 const [cx,cy,ppm]=row.vp,w=data?.w||1,h=data?.h||1,f=data?.field;
 const sx=w*ppm/1776,sy=h*ppm/1408,stride=w+1,n=stride*(h+1);
 let top=-Infinity,bottom=Infinity;
 if(f)for(let i=0;i<n;i++){
   if(f[i]>-32768){top=Math.max(top,f[i]/10);bottom=Math.min(bottom,f[i]/10)}
   if(f[2*n+i]>-32768)top=Math.max(top,f[2*n+i]/10)
 }
 function index(x,y){
  const a=Math.round((x-cx)*sx+w/2),b=Math.round((cy-y)*sy+h/2);
  return !f||a<0||a>w||b<0||b>h?-1:b*stride+a
 }
 function floor(x,y){
  if(!f)return null;
  const a=(x-cx)*sx+w/2,b=(cy-y)*sy+h/2;
  if(a<0||a>w||b<0||b>h)return null;
  const i=Math.min(w-1,Math.floor(a)),j=Math.min(h-1,Math.floor(b)),ix=j*stride+i;
  const l=f[ix],r=f[ix+1],s=f[ix+stride],t=f[ix+stride+1];
  if(Math.min(l,r,s,t)===-32768){const k=index(x,y);return k<0||f[k]===-32768?null:f[k]/10}
  const u=a-i,v=b-j;return ((l*(1-u)+r*u)*(1-v)+(s*(1-u)+t*u)*v)/10
 }
 function surface(x,y,mode){
  const base=floor(x,y),i=index(x,y);
  if(mode==='floor'||i<0||f[i+2*n]===-32768)return base;
  const roof=f[i+2*n]/10;
  if(mode==='top'||base===null||roof<base+3&&f[i+n]/10<=base+.4)return roof;
  return base
 }
 function occupied(x,y,z,obstacles){
  const i=index(x,y);if(i<0)return false;
  if(obstacles&&f[2*n+i]>-32768&&z<=f[2*n+i]/10&&z>=f[n+i]/10-.13)return true;
  const ground=floor(x,y);
  return ground!==null&&z<=ground
 }
 function block(a,b){
  if(!f)return false;
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const len=Math.hypot(dx,dy,dz);
  if(len<=1)return false;
  const steps=Math.ceil(len/.28);
  for(let j=2;j<=steps-2;j++){
   const r=j/steps,z=a[2]+r*dz,i=index(a[0]+dx*r,a[1]+dy*r);
   if(i<0)continue;
   if(f[i]>-32768&&f[i]/10>z+.28)return true;
   if(f[i+2*n]>-32768&&f[i+2*n]/10>z+.12&&f[i+n]/10<z+.12)return true
  }
  return false
 }
 const targets=[];
 for(const p of row.points){
  if(!['producer','gun'].includes(p.category)||!p.tag)continue;
  const spec=T.resolve(row.code,p.tag,p);
  if(!spec)continue;
  const body=solid(p.p,data?.shapes[p.slot]),shield=solid(p.p,data?.shapes['s'+p.slot]);
  targets.push({p,spec,body,shield});
 }
 return {row,targets,index,surface,floor,block,occupied,top,bottom,valid:!!f}
}
function impact(ctx,q,base,dir,states,o){
 const [x,y]=base;let target=null,axis=2,shield=false;
 const terrain=o.terrain&&ctx.valid;
 // 无图外高程时沿用信标平面并在界面计数。可切换回纯平地样本。
 let time=0,missing=false;
 if(terrain){
  const hz=ctx.surface(x,y,o.obstacles?'top':'floor');
  missing=hz===null;
  if(dir[2]<-.99999)time=hz===null?0:(hz-base[2])/dir[2];
  else{
   const first=Math.max(-240,(ctx.top+.5-base[2])/dir[2]);
   const last=Math.min(240,(ctx.bottom-.5-base[2])/dir[2]);
   let previous=first,found=false;
   for(let t=first;t<=last+.36;t+=.36){
    const z=ctx.surface(x+t*dir[0],y+t*dir[1],o.obstacles?'top':'floor');
    if(z===null){previous=t;continue}
    if(base[2]+t*dir[2]<=z){
     time=t;found=true;
     for(let j=0;j<6;j++){
      const m=(previous+time)/2,h=ctx.surface(x+m*dir[0],y+m*dir[1],o.obstacles?'top':'floor');
      if(h!==null&&base[2]+m*dir[2]<=h)time=m;else previous=m
     }
     break
    }
    previous=t
   }
   missing=!found
  }
 }
 if(o.model&&o.terrain&&o.direct){
  for(const st of states){
   if(st.dead)continue;
   for(const shape of [st.ref.body,st.shield>0?st.ref.shield:null]){
    if(!shape)continue;
    const r=intersect(shape,base,dir,time+.00001);
    if(r&&r.t<=time+.000001){time=r.t;axis=r.axis;target=st;shield=shape===st.ref.shield}
   }
  }
 }
 const xyz=base.map((v,i)=>v+dir[i]*time);
 return {xyz,target,axis,shield,missing:missing&&!target}
}
function stateOf(ref,opt){
 const t=ref.spec,hp=t.usesHealth!==false&&t.hp>0?Math.ceil(t.hp*opt.hp/100):null;
 return {ref,hp,initial:hp,dead:false,shield:opt.shield?(t.shield?.hp||0):0,damage:0,best:0,count:0,blocked:0,unknown:false,nearest:Infinity,event:null}
}
function consume(ctx,st,b,pos,no,o,direct=false,phase=direct?'直击':'主爆'){
 if(st.dead)return;
 const {p,spec,body}=st.ref;
 const xyz=o.model&&body?nearest(body,pos,!o.terrain):[p.p[0],p.p[1],o.terrain?p.p[2]:pos[2]];
 const d=direct?0:Math.hypot(pos[0]-xyz[0],pos[1]-xyz[1],pos[2]-xyz[2]);
 st.nearest=Math.min(st.nearest,d);
 if(!direct&&d>b.outer+.011)return;
 const h=B.hit(b,spec,d);
 if(h.factor<=0)return;
 const needs=mode=>mode==='always'||mode==='falloff'&&h.factor<1;
 const testD=h.byDemo&&needs(spec.demoLOS),testH=h.byDemo?testD:needs(spec.hpLOS);
 const blocked=!direct&&o.obstacles&&o.terrain&&(testD||testH)&&ctx.block(pos,xyz);
 const demo=h.byDemo&&!(blocked&&testD);
 const amount=blocked&&testH?0:h.damage;
 if(blocked&&(testD&&h.byDemo||testH&&h.damage>0))st.blocked++;
 st.count++;st.unknown||=h.uncertain;
 st.best=Math.max(st.best,h.demo);
 if(st.hp!==null){
  st.damage+=amount;
  st.hp=Math.max(0,st.hp-amount)
 }
 const kill=st.hp===0;
 st.dead=demo||kill;
 if(st.dead||!st.event||h.demo>st.event.demo||amount>st.event.amount){
  st.event={no,phase,xyz,pos,d,amount,ap:h.ap,demo:h.demo,f:h.factor,blocked,byDemo:demo,kill,direct,reason:blocked?'路径可能被遮挡':kill?'血量归零':h.reason}
 }
}
function run(ctx,o,seed,limit=Infinity){
 const b=o.blast;
 const states=ctx.targets.map(q=>stateOf(q,o));
 const angle=-o.heading*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const rotate=(x,y)=>[c*x-s*y,s*x+c*y];
 const z0=o.terrain?ctx.surface(o.x,o.y,o.surface):0;
 const z=o.absolute&&!o.multi?o.z:(z0??0)+(o.multi?0:o.z);
 const shots=o.multi?S.sample(b,seed,{...o,angle}):[{x:0,y:0,t:0,blast:b,explosive:true}];
 const hits=[],queued=[];
 function burst(blast,pos,no,phase){
  for(const st of states)if(!st.dead)consume(ctx,st,blast,pos,no,o,false,phase)
 }
 function flush(until){
  while(queued.length&&queued[0].at<=until){
   const q=queued.shift();burst(q.blast,q.pos,q.no,'延时主爆')
  }
 }
 for(let i=0;i<Math.min(limit,shots.length);i++){
  if(queued.length)flush(shots[i].t);
  const q=shots[i],a=rotate(q.x,q.y),base=[o.x+a[0],o.y+a[1],o.terrain?z:0];
  const orbital=o.multi&&b.width&&o.ship;
  // 每发先在中心高度上下各 500 米内下探。命中改变瞄点 Z，与后续斜向截获分开。
  let noSurface=false;
  if(orbital&&o.terrain&&ctx.valid){
   const h=ctx.surface(base[0],base[1],o.obstacles?'top':'floor');
   if(h!==null&&Math.abs(h-z)<=500)base[2]=h;else noSurface=true
  }
  const bearing=q.dir?[...rotate(q.dir[0],q.dir[1]),q.dir[2]]:[0,0,-1];
  const imp=orbital?window.HD2Fleet.cast(ctx,base,states,o):o.multi?impact(ctx,q,base,bearing,states,o):{xyz:base,missing:z0===null&&!o.absolute};
  const dir=imp.dir||bearing;
  const pos=imp.xyz;
  let directID=null;
  if(imp.target&&q.direct){
   const u=q.direct,theta=Math.acos(clamp(Math.abs(dir[imp.axis]),0,1))*180/Math.PI;
   const ap=u.ap[theta<=25?0:theta<=60?1:theta<=80?2:3],speed=imp.speed? .25+.75*Math.min(1,imp.speed/u.reference)**2 : (q.speedFactor??1);
   const direct={direct:true,ap,demo:u.demo,damage:u.damage*speed,durable:u.durable*speed};
   directID=imp.target.ref.p.tag;
   if(imp.shield)imp.target.shield=Math.max(0,imp.target.shield-Math.floor(direct.damage));
   else consume(ctx,imp.target,direct,pos,i+1,o,true)
  }
  const blast=q.blast||b;
  // 同一载荷的前段、延时主爆独立验证。引信期间假定触点不动，按平地样本的相对触地时序处理。
  if(q.impactBlast)burst(q.impactBlast,pos,i+1,'撞击小爆');
  const mainAt=q.delay?q.t+49/60:q.t;
  if(q.explosive!==false){
   if(q.delay)queued.push({at:mainAt,blast,pos,no:i+1});
   else burst(blast,pos,i+1,'主爆')
  }
  hits.push({i:i+1,pos,base:imp.plane||base,directID,t:q.t,explosive:q.explosive!==false,missing:imp.missing,
   ...(b.vulture?{mainAt,dir,speed:q.speed,releaseSpeed:q.releaseSpeed,offset:[q.x,q.y]}:{}),
   ...(orbital?{aim:base,dir,flight:imp.flight,speed:imp.speed,noSurface}:{}),...(b.advance?{advance:q.centerY}:{})})
 }
 // 截取前 N 枚时也等到这 N 枚的引信全部到期。
 if(queued.length)flush(Infinity);
 return {hits,states,z,z0,total:shots.length,dead:states.reduce((n,x)=>n+Number(x.dead),0)}
}
// 每个样本从同样的初始血量开始，同一轮中各弹顺序累积。面积图按每轮至少覆盖一次计。
function category(ref){return ref.p.category==='producer'?'producer':ref.p.kind}
function included(ref,o){return o.kinds?o.kinds.includes(category(ref)):true}
function stats(ctx,o,n){
 const w=170,h=135,mask=new Uint16Array(w*h),heat=new Uint16Array(w*h);
 const [cx,cy,ppm]=ctx.row.vp,scale=w*ppm/1776;
 const counts=ctx.targets.map(()=>0),doubt=ctx.targets.map(()=>0);
 const include=ctx.targets.map(r=>included(r,o));
 const eligible=include.filter(Boolean).length;
 const a={w,h,heat,counts,doubt,rounds:0,n,any:0,all:0,total:0,miss:0,shots:0};
 a.add=()=>{
  // 网页以固定奇数步幅遍历种子，让同一组设置可以重放。
  const seed=(o.seed+Math.imul(a.rounds,2654435769))>>>0;
  const r=run(ctx,o,seed);
  const k=r.states.reduce((n,x,i)=>n+Number(include[i]&&x.dead),0);
  a.rounds++;a.total+=k;a.any+=Number(k>0);a.all+=Number(eligible>0&&k===eligible);
  r.states.forEach((st,i)=>{if(st.dead)counts[i]++;else if(st.unknown)doubt[i]++});
  const radius=scale*o.blast.outer;
  for(const v of r.hits){
   a.shots++;if(v.missing||v.noSurface)a.miss++;
   if(!v.explosive)continue;
   const x=w/2+(v.pos[0]-cx)*scale-.5,y=h/2-(v.pos[1]-cy)*scale-.5;
   for(let j=Math.max(0,Math.ceil(y-radius));j<=Math.min(h-1,Math.floor(y+radius));j++){
    const d=Math.sqrt(Math.max(0,radius*radius-(j-y)**2));
    for(let i=Math.max(0,Math.ceil(x-d));i<=Math.min(w-1,Math.floor(x+d));i++){
     const k=j*w+i;if(mask[k]!==a.rounds){heat[k]++;mask[k]=a.rounds}
    }
   }
  }
 };
 return a
}
// 给定主体和当前血量，分别求单爆两条判定刚好能通过的最远接触距离。
function reach(b,st){
 const t={...st.ref.spec,hp:st.initial};
 function boundary(key){
  if(!B.hit(b,t,0)[key])return null;
  let l=0,r=b.outer+.02;
  for(let i=0;i<28;i++){let mid=(l+r)/2;if(B.hit(b,t,mid)[key])l=mid;else r=mid}
  return l
 }
 return {force:boundary('byDemo'),health:boundary('byDamage')}
}
window.HD2Simulation={prepare,load,run,stats,nearest,intersect,reach,category,included};
})();
