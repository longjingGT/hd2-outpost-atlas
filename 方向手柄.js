'use strict';
// 手柄固定在视口层。标注层会随计算重绘，拖动期间不销毁捕获指针的节点。
window.HD2Heading=function attachHeading(port,handlers){
 const group=document.createElement('div');
 group.id='dsBearing';group.hidden=true;
 group.innerHTML='<div class="ds-bearing-line"></div><button type="button" id="dsArrow" role="slider" aria-valuemin="0" aria-valuemax="359"><svg viewBox="-22 -22 44 44" aria-hidden="true"><circle r="17" fill="#141b1eef" stroke="#ffe371" stroke-width="1.8"/><path d="M0 -12 L10 10 0 5 -10 10Z" fill="#ffe371"/></svg></button><span></span>';
 port.appendChild(group);
 const tip=group.querySelector('button'),caption=group.querySelector('span');
 const line=group.firstElementChild;
 let active=null,last=null;
 const norm=a=>(Math.round(a)%360+360)%360;
 function hide(){
  if(active){const id=active.id;active=null;if(tip.hasPointerCapture(id))tip.releasePointerCapture(id)}
  group.classList.remove('turning');group.hidden=true;last=null
 }
 function update(x,y,angle,label){
  const w=port.clientWidth,h=port.clientHeight;
  if(x<0||y<0||x>w||y>h){hide();return}
  const rad=angle*Math.PI/180,dx=Math.sin(rad),dy=-Math.cos(rad);
  const room=(d,p,n)=>Math.abs(d)<1e-6?Infinity:(d>0?n-p-22:p-22)/Math.abs(d);
  const reach=k=>Math.min(room(k*dx,x,w),room(k*dy,y,h),w<500?68:83);
  const sign=active?.sign??(reach(1)<47&&reach(-1)>reach(1)?-1:1);
  const length=Math.max(45,reach(sign)),r=length*sign;
  last={x,y,angle,sign};group.hidden=false;
  group.style.transform='translate('+x+'px,'+y+'px) rotate('+angle+'deg)';
  line.style.top=(sign===1?-length+14:15)+'px';
  line.style.height=Math.max(1,length-29)+'px';
  tip.style.top=(-r-22)+'px';tip.title='拖动调整'+label+' · '+angle+'°';
  tip.setAttribute('aria-label','拖动调整'+label);
  tip.setAttribute('aria-valuenow',String(angle));tip.setAttribute('aria-valuetext',angle+'°');
  const shift=x+dx*r>w-58?-1:1;
  caption.style.transform='translateY('+(-r)+'px) rotate('+(-angle)+'deg) translateX('+(shift*38)+'px)';
  caption.textContent=angle+'°'
 }
 function begin(e){
  if(!last||active||!e.isPrimary||e.button!==0)return;
  e.stopPropagation();e.preventDefault();active={...last,id:e.pointerId};
  tip.setPointerCapture(e.pointerId);group.classList.add('turning')
 }
 function move(e){
  if(e.pointerId!==active?.id)return;
  e.stopPropagation();e.preventDefault();
  const b=port.getBoundingClientRect(),dx=e.clientX-b.left-active.x,dy=e.clientY-b.top-active.y;
  if(Math.hypot(dx,dy)<10)return;
  const a=norm(Math.atan2(dx*active.sign,-dy*active.sign)*180/Math.PI);
  if(last&&a!==last.angle)handlers.set(a)
 }
 function end(e){
  if(e.pointerId!==active?.id)return;
  e.stopPropagation();active=null;group.classList.remove('turning');
  if(tip.hasPointerCapture(e.pointerId))tip.releasePointerCapture(e.pointerId);
  handlers.refresh()
 }
 tip.addEventListener('pointerdown',begin);
 tip.addEventListener('pointermove',move);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])tip.addEventListener(name,end);
 tip.addEventListener('dblclick',e=>e.stopPropagation());
 tip.addEventListener('keydown',e=>{
  if(!last)return;
  e.stopPropagation();
  const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];
  if(d||e.key==='Home'||e.key==='End'){
   e.preventDefault();handlers.set(d?norm(last.angle+d*(e.shiftKey?15:1)):e.key==='Home'?0:359)
  }
 });
 return {update,hide,busy:()=>!!active}
};
