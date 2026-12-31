/* 一次弹幕内固定炮口。图页米制坐标，+Y 朝上，Z 为局部高度。 */
(function(){
 'use strict';
 const g=Math.fround(9.82);
 // 普通任务初始化姿态，模型局部炮口偏移随舰身转动。
 const shifts=[[750,57.56339264],[-57.56339264,900],[-1050,-57.56339264],[57.56339264,-1200]];
 function slot(i=0){
  const [shipX,shipY]=shifts[i];
  return {ship:true,fleetSlot:i,shipX,shipY,shipZ:990.64453316}
 }
 function defaults(){return {...slot(0),patternDeg:0,showLines:true}}
 function advance(plane,v,t){return [plane[0]+v[0]*t,plane[1]+v[1]*t,plane[2]+t*(v[2]-.5*g*t)]}
 // 用穿过信标高度的时刻作零点，计算弹道下降段到指定高度的相对时间。
 function whenZ(z,p,v){
  const dz=z-p[2];
  return -2*dz/(Math.sqrt(Math.max(0,v[2]*v[2]-2*g*dz))-v[2])
 }
 function trajectory(o,aim){
  const dx=aim[0]-o.shipX,dy=aim[1]-o.shipY,h=o.shipZ-aim[2],r=Math.hypot(dx,dy);
  const q=window.HD2Orbital.solve(r,h,dx,dy);
  if(!q)throw new RangeError('舰位超出本版的轨道弹道复核范围');
  const x=r?dx/r:1,y=r?dy/r:0;
  const plane=[aim[0]+q.dx*x-(q.dy||0)*y,aim[1]+q.dx*y+(q.dy||0)*x,aim[2]];
  const velocity=[q.vx*x-(q.vy||0)*y,q.vx*y+(q.vy||0)*x,q.vz];
  return {plane,velocity,flight:q.t,range:r,height:h}
 }
 // 各个小柱在 XY 为线性区间，Z 为下降段的二次曲线，按最早的交点排序。
 function sweep(root,p,v,limit){
  let best=limit,axis=-1;
  function visit(n){
   const b=n.b;
   let enter=-Infinity,exit=best,j=0;
   for(let i=0;i<2;i++){
    if(Math.abs(v[i])<1e-9){if(p[i]<b[i]||p[i]>b[i+3])return;continue}
    const a=(b[i]-p[i])/v[i],c=(b[i+3]-p[i])/v[i];
    if(Math.min(a,c)>enter){enter=Math.min(a,c);j=i}
    exit=Math.min(exit,Math.max(a,c));
    if(exit<enter)return
   }
   const t=whenZ(b[5],p,v);
   if(t>enter){enter=t;j=2}
   if(enter>exit||enter>whenZ(b[2],p,v))return;
   if(n.l){visit(n.l);visit(n.r)}
   else if(enter<best){axis=j;best=enter}
  }
  visit(root);return axis<0?null:{t:best,axis}
 }
 function cast(ctx,aim,states,o){
  const {plane:p,velocity:v,flight}=trajectory(o,aim);
  let dt=0,missing=false,target=null,axis=2,shield=false;
  if(o.terrain&&ctx.valid){
   // 地图外没有完整地形。仅在已知的局部高度范围内找交点。
   const first=Math.max(-flight,whenZ(ctx.top+.6,p,v));
   const last=whenZ(ctx.bottom-.6,p,v);
   const step=Math.min(.21/Math.max(1,Math.hypot(v[0],v[1])),.23/Math.max(1,-v[2]));
   let previous=first;
   missing=true;
   if(v[0]===0&&v[1]===0){
    const surface=ctx.surface(p[0],p[1],o.obstacles?'top':'floor');
    if(surface!==null){dt=whenZ(surface,p,v);missing=false}
   }else for(let t=first;t<=last+step;t+=step){
    const x=p[0]+t*v[0],y=p[1]+t*v[1],z=p[2]+t*(v[2]-.5*g*t);
    if(!ctx.occupied(x,y,z,o.obstacles)){previous=t;continue}
    dt=t;missing=false;
    for(let i=0;i<8;i++){
     const mid=(dt+previous)/2,a=advance(p,v,mid);
     if(ctx.occupied(a[0],a[1],a[2],o.obstacles))dt=mid;else previous=mid
    }
    break
   }
  }
  if(o.model&&o.terrain&&o.direct){
   for(const st of states){
    if(st.dead)continue;
    for(const shape of [st.ref.body,st.shield>0?st.ref.shield:null]){
     if(!shape)continue;
     const hit=sweep(shape,p,v,dt+1e-8);
     if(hit&&hit.t<dt+1e-9&&hit.t>=-flight){
      target=st;axis=hit.axis;dt=hit.t;shield=shape===st.ref.shield
     }
    }
   }
  }
  const xyz=advance(p,v,dt),vz=v[2]-g*dt,speed=Math.hypot(v[0],v[1],vz);
  return {xyz,target,axis,shield,missing:missing&&!target,plane:p,
   flight:flight+dt,dir:[v[0]/speed,v[1]/speed,vz/speed],speed}
 }
 window.HD2Fleet={slot,defaults,trajectory,cast,sweep,advance,whenZ};
})();
