/* 空投弹药使用同一套单精度更新。平地触点和三维接触共用轨迹，图面 +Y 为前进方向。 */
(function(){
 'use strict';
 const f=Math.fround,dt=f(1/60),gravity=f(9.82);
 const ballistics={
  eagle:{mass:f(.1),drag:f(.00014726216613780707)},
  vulture:{mass:f(.5),drag:f(.00014726216613780707)},
  strafe:{mass:f(.4),drag:f(.00007478563202312216)}
 };
 function factor(speed,ref){
  const ratio=f(f(speed)/f(ref)),s=f(ratio*ratio);
  return f(s+f(f(1-s)*.25))
 }
 function fly(type,origin,velocity,band){
  let [x,y,z]=origin.map(f),[u,v,w]=velocity.map(f);
  const {mass,drag}=ballistics[type];
  // 只保留同页地物可能命中的高度段。即使遭遇高处遮挡，也要继续求无障碍平地触点。
  const hi=band?Math.max(0,band[1])+.5:0,lo=band?Math.min(0,band[0])-.5:0;
  const track=band?[]:null;
  let hit=null,start=0;
  for(let i=0;i<1080;i++){
   const vv=f(f(f(u*u)+f(v*v))+f(w*w)),speed=f(Math.sqrt(vv)),a=f(f(vv*drag)/mass);
   const du=f(f(-f(u/speed)*a)*dt),dv=f(f(-f(v/speed)*a)*dt),dw=f(f(f(-f(w/speed)*a)-gravity)*dt);
   const nx=f(x+f(f(u+.5*du)*dt)),ny=f(y+f(f(v+.5*dv)*dt)),nz=f(z+f(f(w+.5*dw)*dt));
   if(track&&nz<=hi&&!track.length){start=i;track.push(x,y,z,u,v,w)}
   u=f(u+du);v=f(v+dv);w=f(w+dw);
   if(track&&track.length)track.push(nx,ny,nz,u,v,w);
   if(!hit&&nz<=0){
    const fraction=z/(z-nz),t=(i+fraction)/60,s=Math.hypot(u,v,w);
    hit={speed32:f(Math.sqrt(f(f(f(u*u)+f(v*v))+f(w*w)))),x:x+(nx-x)*fraction,y:y+(ny-y)*fraction,flightTime:t,speed:s,dir:[u/s,v/s,w/s],track,start}
   }
   if(nz<=lo)return hit;
   x=nx;y=ny;z=nz
  }
  throw Error('飞行未到达目标高度')
 }
 function cast(ctx,q,base,states,o,c,s,intersect){
  const path=q.track,alt=base[2];
  const fallback={xyz:base,dir:[c*q.dir[0]-s*q.dir[1],s*q.dir[0]+c*q.dir[1],q.dir[2]],flight:q.flightTime,speed:q.speed,speed32:q.speed32,axis:2,missing:!!path};
  if(!path)return fallback;
  let x=o.x+c*path[0]-s*path[1],y=o.y+s*path[0]+c*path[1],z=alt+path[2];
  const bodies=[];
  if(o.model&&o.direct)for(const st of states){
   if(st.dead)continue;
   if(st.ref.body)bodies.push([st,st.ref.body,false]);
   if(st.ref.shield&&st.shield>0)bodies.push([st,st.ref.shield,true])
  }
  for(let i=6;i<path.length;i+=6){
   const a=o.x+c*path[i]-s*path[i+1],b=o.y+s*path[i]+c*path[i+1],d=alt+path[i+2];
   // 逐步查询取步前位置、步位移长度和步末速度方向。平地对照条仍用前后位置插值。
   const length=Math.hypot(a-x,b-y,d-z),speed=Math.hypot(path[i+3],path[i+4],path[i+5]);
   const dx=length*(c*path[i+3]-s*path[i+4])/speed,dy=length*(s*path[i+3]+c*path[i+4])/speed,dz=length*path[i+5]/speed;
   let best=Infinity,target=null,shield=false,axis=2;
   if(z+dz<=ctx.top+.15&&z>=ctx.bottom-.15){
    const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz))/.18));
    for(let j=0;j<=steps;j++){
     const t=j/steps;
     if(!ctx.occupied(x+dx*t,y+dy*t,z+dz*t,o.obstacles))continue;
     let low=Math.max(0,(j-1)/steps);
     best=t;
     for(let n=0;n<14;n++){
      const m=(low+best)/2;
      if(ctx.occupied(x+dx*m,y+dy*m,z+dz*m,o.obstacles))best=m;else low=m
     }
     break
    }
   }
   for(const [st,shape,isShield] of bodies){
    const bounds=shape.b;
    if(bounds[5]<z+dz||bounds[2]>z||bounds[0]>Math.max(x,x+dx)||bounds[3]<Math.min(x,x+dx)||bounds[1]>Math.max(y,y+dy)||bounds[4]<Math.min(y,y+dy))continue;
    const r=intersect(shape,[x,y,z],[dx,dy,dz],Math.min(1,best)+1e-8);
    if(r&&r.t>=-1e-8&&r.t<=1&&r.t<best){best=Math.max(0,r.t);target=st;shield=isShield;axis=r.axis}
   }
   if(best!==Infinity){
    const dir=[(c*path[i+3]-s*path[i+4])/speed,(s*path[i+3]+c*path[i+4])/speed,path[i+5]/speed];
    return {xyz:[x+dx*best,y+dy*best,z+dz*best],target,axis,shield,missing:false,
     flight:(q.start+i/6-1+best)/60,dir,speed,
     speed32:f(Math.sqrt(f(f(f(path[i+3]**2)+f(path[i+4]**2))+f(path[i+5]**2))))}
   }
   x=a;y=b;z=d
  }
  return fallback
 }
 window.HD2Air={ballistics,fly,cast,factor}
})();
