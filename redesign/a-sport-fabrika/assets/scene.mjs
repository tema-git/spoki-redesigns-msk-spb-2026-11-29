// Dimensions in metres. Y is vertical, Z follows the two projecting feet.
const AX = 0.528;
const TOP = 0.944;
const TRAVEL = 0.122;
const SLEEVE = 0.437;
const TIP = TOP - 0.014;
const FOOT_END = 0.688;
const FOOT_Y = 0.034;
const palette = {
  red:[200,49,38], darkRed:[128,38,34], chrome:[178,201,206], silver:[161,183,195],
  rubber:[39,48,54], white:[248,247,235], blue:[35,65,116], label:[237,233,211]
};
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const plus=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,t)=>a.map(v=>v*t);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const light=norm([-.63,.86,.71]);
const faceIndex=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
function box(mesh,center,dims,color) {
 const [x,y,z]=center,[w,h,d]=dims.map(v=>v/2);
 const points=[[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d],[-w,-h,d],[w,-h,d],[w,h,d],[-w,h,d]].map(p=>plus(p,[x,y,z]));
 for(const idx of faceIndex) mesh.push({v:idx.map(i=>points[i]),color});
}
function pipe(mesh,a,b,r,color,metal=0,endColor=color,segments=22) {
 const axis=norm(minus(b,a)),basis=norm(cross(axis,Math.abs(axis[1])>.8?[1,0,0]:[0,1,0])),second=cross(axis,basis);
 const dirs=Array.from({length:segments},(_,i)=>plus(mul(basis,Math.cos(i*2*Math.PI/segments)),mul(second,Math.sin(i*2*Math.PI/segments))));
 const ring=(c)=>dirs.map(n=>plus(c,mul(n,r)));
 const lo=ring(a),hi=ring(b);
 for(let i=0;i<segments;i++){
  const j=(i+1)%segments;
  mesh.push({v:[lo[i],lo[j],hi[j],hi[i]],normal:norm(plus(dirs[i],dirs[j])),color,metal});
 }
 mesh.push({v:lo.slice().reverse(),normal:mul(axis,-1),color:endColor,metal:metal*.45},{v:hi,normal:axis,color:endColor,metal:metal*.45});
}
function geometry(progress) {
 const mesh=[],rise=progress*TRAVEL;
 box(mesh,[0,.055,-.008],[AX*2,.029,.033],palette.chrome);
 box(mesh,[0,.053,.01],[AX*1.93,.012,.006],palette.silver);
 for(const x of [-AX,AX]){
  pipe(mesh,[x,FOOT_Y,-.027],[x,FOOT_Y,FOOT_END],.031,palette.red,.34);
  for(const z of [.02,FOOT_END-.026])pipe(mesh,[x,FOOT_Y,z],[x,FOOT_Y,z+.027],.032,palette.rubber,.08);
  pipe(mesh,[x,FOOT_Y,.068],[x,FOOT_Y,.082],.0322,palette.chrome,.84);
  for(const z of [.29,.49])box(mesh,[x,FOOT_Y+.031,z],[.027,.002,.061],palette.white);
  box(mesh,[x-.009,FOOT_Y+.034,.476],[.007,.004,.09],palette.silver);
  pipe(mesh,[x,FOOT_Y,-.002],[x,SLEEVE+rise+.03,-.002],.0175,palette.chrome,.94);
  pipe(mesh,[x,.049,-.002],[x,.074,-.002],.026,palette.silver,.65);
  pipe(mesh,[x,SLEEVE+rise-.014,-.002],[x,TIP+rise+.007,-.002],.0205,palette.red,.38);
  pipe(mesh,[x,SLEEVE+rise-.016,-.002],[x,SLEEVE+rise-.010,-.002],.0218,palette.darkRed,.32);
  for(let i=0;i<6;i++){
   const y=SLEEVE+rise+.047+i*.074;
   box(mesh,[x,y,.0185],[.021,.009,.0028],palette.label);
   if(i<5)box(mesh,[x+.003,y,.0203],[.004,.003,.0012],palette.darkRed);
  }
  pipe(mesh,[x,SLEEVE+rise+.021,.016],[x,SLEEVE+rise+.021,.025],.007,palette.chrome,.7);
  pipe(mesh,[x,TIP+rise-.014,.015],[x,TIP+rise-.014,.026],.008,palette.chrome,.7);
 }
 const y=TOP+rise;
 const cuts=[-.59,-.345,-.241,.241,.345,.59];
 // Break the front face at each printed band so the long beam never paints over its far markings.
 for(let i=0;i<cuts.length-1;i++){
  const x=(cuts[i]+cuts[i+1])/2, width=cuts[i+1]-cuts[i], striped=i===1||i===3;
  box(mesh,[x,y,-.016],[width,.064,.024],palette.white);
  if(striped){
   const front=mesh[mesh.length-5];front.color=palette.blue;
  }
 }
 for(const x of [-AX,AX]){
  box(mesh,[x,y-.026,.011],[.023,.057,.007],palette.red);
  pipe(mesh,[x,y-.007,.014],[x,y-.007,.019],.005,palette.silver,.8);
 }
 return mesh;
}
function projection(yaw,pitch) {
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 return v=>{
  const [x,y,z]=minus(v,[0,.49,.2]);
  const side=x*cy-z*sy,front=x*sy+z*cy,depth=front*cp+y*sp,p=3.7/(3.7-depth);
  return [side*p,(-y*cp+front*sp)*p,depth];
 };
}
function rgba(mat,n,view,metal=0) {
 const diffuse=dot(n,light),reflect=norm(plus(light,view));
 const spec=Math.pow(Math.max(0,dot(n,reflect)),metal>.6?14:25)*(metal>.6?.83:.48)*metal;
 const ambient=.75+.27*Math.max(0,diffuse)-.13*Math.max(0,-diffuse);
 return 'rgb('+mat.map(v=>Math.round(Math.min(255,v*ambient+spec*235))).join(',')+')';
}
export function mountScene(container,options={}) {
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)return ()=>{};
 canvas.setAttribute('aria-hidden','true');canvas.style.display='block';container.append(canvas);
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 const section=container.closest('section')||container;
 let w=0,h=0,dpr=1,visible=true,frame=0,disposed=false;
 let tx=0,ty=0,mx=0,my=0,progress=0,lastProgress=-1,mesh;
 const defaultView=projection(-.49,.235);
 const projected=[[-.6,1.10,-.04],[.6,1.10,-.04],[-AX,0,FOOT_END],[AX,0,FOOT_END],[-AX,0,0],[AX,0,0]].map(defaultView);
 const minX=Math.min(...projected.map(p=>p[0])),maxX=Math.max(...projected.map(p=>p[0]));
 const minY=Math.min(...projected.map(p=>p[1])),maxY=Math.max(...projected.map(p=>p[1]));
 function paint(){
  frame=0;if(disposed||!visible||w<1||h<1)return;
  mx+=.17*(tx-mx);my+=.17*(ty-my);
  const yaw=-.49+mx*.23,pitch=.235+my*.095,proj=projection(yaw,pitch);
  const scale=Math.min(w*.88/(maxX-minX),h*.91/(maxY-minY));
  const ox=w/2-(maxX+minX)*.5*scale,oy=h*.50-(maxY+minY)*.5*scale;
  const screen=p=>[ox+p[0]*scale,oy+p[1]*scale];
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  function polygon(points,fill){
   ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  // Flattened silhouettes and foot contact follow the same camera as the hurdle.
  ctx.save();ctx.filter='blur('+Math.max(2,scale*.014)+'px)';
  for(const x of [-AX,AX]){
   polygon([[x-.041,.007,0],[x+.043,.007,0],[x+.064,.007,.71],[x-.018,.007,.71]].map(proj).map(screen),'rgba(0,24,36,.44)');
   polygon([[x-.022,0,0],[x+.024,0,0],[x+.28,0,-.29],[x+.23,0,-.29]].map(proj).map(screen),'rgba(0,31,41,.23)');
  }
  polygon([[-.59+.23,0,-.3],[.59+.23,0,-.3],[.59+.26,0,-.33],[-.59+.26,0,-.33]].map(proj).map(screen),'rgba(0,29,41,.20)');ctx.restore();
  if(lastProgress!==progress){mesh=geometry(progress);lastProgress=progress}
  const eye=norm([Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)]);
  const faces=[];
  for(const f of mesh){
   const n=f.normal||norm(cross(minus(f.v[1],f.v[0]),minus(f.v[2],f.v[0])));
   const c=f.v[0];const sight=norm(minus(plus([0,.49,.2],mul(eye,3.7)),c));
   if(dot(n,sight)<-.01)continue;
   const points=f.v.map(proj);faces.push({p:points.map(screen),z:points.reduce((s,v)=>s+v[2],0)/points.length,color:rgba(f.color,n,eye,f.metal)});
  }
  faces.sort((a,b)=>a.z-b.z);
  ctx.lineWidth=.45;ctx.lineJoin='round';
  for(const f of faces){polygon(f.p,f.color);ctx.strokeStyle=f.color;ctx.stroke()}
  if(Math.abs(tx-mx)+Math.abs(ty-my)>.001)request();
 }
 function request(){if(!frame&&visible&&!disposed)frame=requestAnimationFrame(paint)}
 function scroll(){const r=section.getBoundingClientRect();progress=reduce.matches?0:Math.round(clamp(-r.top/Math.max(1,r.height*.82),0,1)*120)/120;request()}
 function pointer(e){if(reduce.matches||!fine.matches)return;const r=container.getBoundingClientRect();tx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);ty=clamp((e.clientY-r.top)/r.height*2-1,-1,1);request()}
 function leave(){tx=ty=0;if(reduce.matches)mx=my=0;request()}
 function resize(){w=container.clientWidth;h=container.clientHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));scroll()}
 function reduceChanged(){leave();scroll()}
 const ro=new ResizeObserver(resize);ro.observe(container);
 const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)scroll()},{rootMargin:'40px'});io.observe(container);
 container.addEventListener('pointermove',pointer,{passive:true});container.addEventListener('pointerleave',leave);
 window.addEventListener('scroll',scroll,{passive:true});reduce.addEventListener('change',reduceChanged);resize();
 return ()=>{disposed=true;cancelAnimationFrame(frame);ro.disconnect();io.disconnect();container.removeEventListener('pointermove',pointer);container.removeEventListener('pointerleave',leave);window.removeEventListener('scroll',scroll);reduce.removeEventListener('change',reduceChanged);canvas.remove()};
}
