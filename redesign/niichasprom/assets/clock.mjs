const TAU = 2 * Math.PI;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const unit = (x, y, z) => {
  const n = Math.hypot(x, y, z) || 1;
  return [x / n, y / n, z / n];
};

const nickel = [178, 177, 163, 0.84];
const lip = [201, 198, 179, 0.93];
const casting = [123, 125, 115, 0.50];
const rebate = [66, 72, 68, 0.34];
const bronze = [146, 127, 88, 0.68];
const brass = [199, 176, 113, 0.91];
const steel = [45, 54, 55, 0.55];

// Radial sections, in the dial's own coordinates: radius, axial station,
// finish of the surface leading to that station.
const CASE = [
  [181, -46], [185.6, -44.5, rebate], [187.8, -41.3, casting],
  [187.8, -38.6, casting], [185.9, -37.2, nickel],
  [185.9, -13.0, casting], [186.7, -12.4, bronze],
  [186.7, -11.2, casting], [185.8, -10.8, rebate],
  [185.8, -8.5, rebate], [189.9, -7.4, casting],
  [192, -5.1, nickel], [192, -2.4, nickel],
  [191.2, -0.9, lip], [187, 1.8, nickel],
  [180.1, 2.65, nickel], [178.8, 2.65, casting]
];
const BEZEL = [
  [176.4, 2.65], [179.0, 3.0, rebate], [179, 4.25, rebate],
  [178.5, 4.8, lip], [178.5, 5.15, bronze],
  [177.55, 6.45, brass], [168.65, 6.94, brass],
  [167.9, 7.22, lip], [167.2, 7.22, bronze]
];
const DIAL_EDGE = [
  [166.4, 6.86], [167.25, 7.04, bronze],
  [167.25, 7.68, nickel], [166.8, 8.0, lip]
];
const INLAY = [
  [72.0, 8.04], [72.8, 8.35, bronze],
  [72.5, 8.95, nickel], [72.05, 9.13, lip]
];
const ANGLES = Array.from({ length: 97 }, (_, i) => {
  const a = (i % 96) * TAU / 96;
  return [Math.cos(a), Math.sin(a)];
});

function makeArtwork(Path) {
  const p = s => new Path(s);
  const track = new Path();
  const divisions = new Path();

  for (let i = 0; i < 60; i++) {
    const a = TAU * i / 60, s = Math.sin(a), c = Math.cos(a);
    const point = (r, w) => [s * r + c * w, -c * r + s * w];
    if (i % 5) {
      track.moveTo(...point(152.3, -0.83));
      track.lineTo(...point(162.25, -1.02));
      track.lineTo(...point(162.25, 1.02));
      track.lineTo(...point(152.3, 0.83));
      track.closePath();
    } else {
      const end = i % 15 ? 156.8 : 113.1;
      divisions.moveTo(...point(71.8, -0.42));
      divisions.lineTo(...point(end, -0.71));
      divisions.lineTo(...point(end, 0.71));
      divisions.lineTo(...point(71.8, 0.42));
      divisions.closePath();
    }
  }

  // The four inscriptions are outlines, not font or emoji dependencies.
  const one = p(
    "M-8.9-12.7 Q-2.5-14.2 3.5-18.7 L6.6-18.7 5 12.5 " +
    "Q4.8 15.5 10 15.7 L9.8 18.1 -10.5 18.1 -10.2 15.8 " +
    "Q-4.1 15.4-3.9 12.6 L-2.4-11.5 -8.9-10 Z"
  );
  const two = p(
    "M-11.9-10.5 C-9.8-16.3-5.2-19.2 1-19.2 " +
    "C8.2-19.2 12.2-15.9 12.2-10.1 C12.2-4.5 8.6-1 2.6 4.1 " +
    "L-6.3 11.9 4.6 11.9 Q8.3 11.9 10 8.4 L12 8.9 9.4 18.1 " +
    "-12.8 18.1 -12.5 15.7 Q-4.5 6.7 0.1 1 " +
    "C3.7-3.7 5.6-7.1 5.6-10.8 Q5.6-15.8 1-15.8 " +
    "Q-4.6-15.8-9.9-9.6 Z"
  );
  const three = p(
    "M-11.3-11.9 Q-7.8-19.2 0.5-19.2 C7.6-19.2 12-16.1 11.8-10.8 " +
    "Q11.5-4.7 4-1.4 C9-1.1 12.7 1.9 12.2 7.7 " +
    "C11.7 15.2 5.3 19.8-3.1 19.6 C-8.8 19.5-12.8 17-12.4 13.5 " +
    "C-12.2 11.9-11.1 10.9-9.8 11 C-6.8 11.2-7.8 16.6-2.6 16.7 " +
    "C2.1 16.8 5.1 12.7 5.3 7.9 C5.6 2.4 2.7 0.4-2.4 0.5 " +
    "L-5.8 0.7 -5.3-2.3 C0.7-3.1 4.8-6.2 5.1-11.2 " +
    "Q5.4-16 0.8-16 Q-4.7-16.2-9.7-10.8 Z"
  );
  const six = p(
    "M10.6-20 10.8-17.8 C2.3-16.1-3.4-10.2-5.1-2.8 " +
    "Q-1.6-5.5 2.5-5.4 C8.6-5.4 12.1-1.2 11.8 5.5 " +
    "C11.4 13.8 5.8 19.6-1.5 19.4 C-9.2 19.1-13.1 13.3-12.3 4.4 " +
    "C-11.3-7.6-3.5-17.7 10.6-20 Z " +
    "M-5.3 1.5 C-6.7 7.6-6 16.3-1.4 16.6 C2.9 16.9 5 10.2 5 4.8 " +
    "C5 0.6 3.3-2.4 0.3-2.3 Q-3-2.3-5.3 1.5 Z"
  );

  // Engraved zodiac band, clockwise from the sector just to the right of XII.
  const signs = [
    "M-15-5 Q-10-13-7-5 L-4 6 Q-1-11 2-12 C7-14 3-2 5 4 " +
      "C8-2 16-3 15 4 C14 11 7 12 4 6 Q1 13-6 14",
    "M-16-4 C-9-16-9 4-2-6 S3 3 10-7 Q13-11 16-9 " +
      "M-16 4 C-9-8-9 12-2 2 S3 11 10 1 Q13-3 16-1",
    "M-11-12 C-3-6-3 6-11 12 M11-12 C3-6 3 6 11 12 M-6 0 H6",
    "M0 13 C0 4-2-11-9-11 C-16-11-16-2-11 0 " +
      "M0 13 C0 4 2-11 9-11 C16-11 16-2 11 0",
    "M-13-13 C-11-13-11-2 0-2 C10-2 11-12 13-13 " +
      "M0-2 C12-2 12 14 0 14 C-12 14-12-2 0-2 Z",
    "M-13-12 Q0-7 13-12 M-13 12 Q0 7 13 12 M-6.5-10 V10 M6.5-10 V10",
    "M13-5 C7-13-7-12-11-5 C-15 2-7 7-3 2 C0-2-5-6-9-3 M-13 6 C-7 14 7 12 11 5 C15-2 7-7 3-2 C0 2 5 6 9 3",
    "M-11 4 C-16-3-8-9-3-3 C1 2-5 8-9 5 M-3-3 C-12-17 8-17 7-6 C7 1-.5 9 7 12 Q13 14 15 8",
    "M-13 8V-8 Q-9-14-6-6V9 M-6-6Q0-14 1-6V9 M1-6Q8-16 9-6 C9 2 4 9 5 13 M5 13L15 6",
    "M-15 8H15 M-15 3H-6 C-15-12 14-14 6 3H15",
    "M-14 9V-6 Q-10-13-6-6V9 M-6-6Q-2-14 1-6V9 M1-6Q7-13 8-6V6Q8 13 16 10 M12 7L16 10 13 14",
    "M-12 12L12-12 M2-12H12V-2 M-10-4L3 9"
  ].map(p);
  return { track, divisions, numerals: { one, two, three, six }, signs };
}

function drawFace(art, doc) {
  const texture = doc.createElement('canvas');
  texture.width = texture.height = 1000;
  const ctx = texture.getContext('2d');
  ctx.translate(500, 500);
  ctx.scale(2.9, 2.9);
  const disk = (radius, fill) => {
    ctx.beginPath(); ctx.arc(0,0,radius,0,TAU); ctx.fillStyle=fill; ctx.fill();
  };
  const rim = (radius, stroke, width) => {
    ctx.beginPath(); ctx.arc(0,0,radius,0,TAU); ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke();
  };
  const enamel = ctx.createRadialGradient(-38,-63,10,0,0,169);
  enamel.addColorStop(0,'#fffdf2'); enamel.addColorStop(.84,'#f4f1df'); enamel.addColorStop(1,'#d8d1b5');
  disk(166.6,enamel); rim(165.3,'#c7b485',1.25); rim(163.3,'#927f58',.5);
  ctx.fillStyle='#253437'; ctx.fill(art.track);
  ctx.fillStyle='#ccc0a0'; ctx.fill(art.divisions);
  rim(108.6,'#c6be9f',.7); rim(71.1,'#99895f',1);
  const center = ctx.createLinearGradient(-74,-65,70,70);
  center.addColorStop(0,'#c5d2cf'); center.addColorStop(.53,'#a6bfbd'); center.addColorStop(1,'#8ba6a7');
  disk(70.4,center);
  const gilding = ctx.createLinearGradient(-55,-60,50,60);
  gilding.addColorStop(0,'#fbdb79'); gilding.addColorStop(.4,'#daba5a'); gilding.addColorStop(.7,'#b69338'); gilding.addColorStop(1,'#e9ca71');
  for(let i=0;i<16;i++) {
    ctx.save();ctx.rotate(i*TAU/16+.06);ctx.beginPath();
    ctx.moveTo(-10,-24);ctx.bezierCurveTo(-14,-38,1,-48,1,-66);
    ctx.bezierCurveTo(4,-53,10,-47,7,-39);ctx.quadraticCurveTo(3,-31,11,-24);
    ctx.closePath();ctx.fillStyle=gilding;ctx.fill();ctx.strokeStyle='#a7873b';ctx.lineWidth=.46;ctx.stroke();ctx.restore();
  }
  disk(32,gilding);rim(31,'#e6c96b',1.1);
  const {one,two,three,six}=art.numerals;
  const digit=(shape,x,y,rotation=0) => {
    ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(.87,.93);ctx.fillStyle='#263236';ctx.fill(shape,'evenodd');ctx.restore();
  };
  digit(one,-11.7,-135);digit(two,9.3,-135);digit(three,137,0);digit(six,0,135);digit(six,-137,0,Math.PI);
  for(let i=0;i<12;i++) {
    const a=i*TAU/12, s=Math.sin(a), c=Math.cos(a);
    if(i%3) {
      ctx.save();ctx.translate(s*153,-c*153);ctx.beginPath();ctx.arc(0,0,5.5,0,TAU);ctx.fillStyle='#1d2c30';ctx.fill();ctx.restore();
    }
    const inset=i*TAU/12+TAU/24;
    ctx.save();ctx.translate(Math.sin(inset)*94,-Math.cos(inset)*94);
    ctx.rotate(inset*.12);ctx.scale(.74,.74);ctx.strokeStyle='#9a8c67';ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.65;ctx.stroke(art.signs[i]);ctx.restore();
  }
  return texture;
}

export function mountScene(container, options = {}) {
  if (!container || !container.ownerDocument) return () => {};
  const doc = container.ownerDocument;
  const canvas = doc.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',pointerEvents:'none'});
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');
  const art = makeArtwork(Path2D);
  const face = drawFace(art,doc);
  container.append(canvas);
  const hourHand=new Path2D('M0 17 C-3.9 12-4.3 3-3.4-5 L-2.7-36 C-8-44-7-50-3.1-55 L-1.5-72 0-89 2-71 3.4-55 C8-50 7-43 2.7-36 L3.5-4 C4.3 5 3.2 13 0 17 Z');
  const minuteHand=new Path2D('M0 23 C-2.4 16-3.2 5-2.5-8 L-1.9-65 C-5.8-72-4.9-78-2.1-83 L0-133 2.1-83 C5.2-77 5.8-71 1.9-65 L2.5-8 C3.2 5 2.5 16 0 23 Z');
  const hourSlot=new Path2D('M0-45 Q-2.7-50 0-54 Q2.8-50 0-45Z');
  const minuteSlot=new Path2D('M0-71 Q-2.7-76 0-80 Q2.7-76 0-71Z');
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine=window.matchMedia('(pointer:fine)');
  let width=0,height=0,ratio=1,visible=true,disposed=false,frame=0,timer=0;
  let px=0,py=0,tx=0,ty=0,scroll=0;
  let stillAt = Date.now();
  const light=unit(-.47,-.61,.75);
  const sections=[CASE,BEZEL,DIAL_EDGE,INLAY];
  const material=(finish, normal, tiltX, tiltY) => {
    const [nx,ny,nz]=normal;
    const ca=Math.cos(tiltX),sa=Math.sin(tiltX),cb=Math.cos(tiltY),sb=Math.sin(tiltY);
    const X=nx*cb+nz*sb, Y=ny*ca-(nz*cb-nx*sb)*sa, Z=ny*sa+(nz*cb-nx*sb)*ca;
    const diffuse=clamp(X*light[0]+Y*light[1]+Z*light[2],-.7,1);
    const shine=Math.pow(Math.max(0,X*(-.28)+Y*(-.34)+Z*.898),13)*finish[3];
    const band=.77+.27*diffuse+.30*shine;
    return 'rgb('+finish.slice(0,3).map(v=>Math.round(clamp(v*band+shine*21,0,255))).join(',')+')';
  };
  function render() {
    frame=0;clearTimeout(timer);
    if(disposed || !visible || doc.hidden || width<1 || height<1) return;
    const calm=reduce.matches;
    px=calm?0:px+(tx-px)*.23;
    py=calm?0:py+(ty-py)*.23;
    const expand=calm?0:scroll;
    const yaw=-.27+px*.25-expand*.17, pitch=-.13+py*.16+expand*.15;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const az=calm?-.015:-.025+px*.018;
    const ca=Math.cos(az),sa=Math.sin(az);
    const ux=cy*ca-sx*sy*sa, uy=cy*sa+sx*sy*ca;
    const vx=-cx*sa,vy=cx*ca;
    const zx=sy*ca+sx*cy*sa,zy=sy*sa-sx*cy*ca;
    const project=(x,y,z) => [ux*x+vx*y+zx*z,uy*x+vy*y+zy*z];
    const scale=Math.min(width/410,height/417) * (1-.055*expand);
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
    ctx.translate(width*.50,height*(width<460?.51:.525));ctx.scale(scale,scale);
    ctx.save();
    ctx.transform(ux,uy,vx,vy,0,0);
    ctx.shadowColor='#031f32ba';ctx.shadowBlur=22*scale;ctx.shadowOffsetX=12*scale;ctx.shadowOffsetY=14*scale;
    ctx.beginPath();ctx.ellipse(0,4,180,180,0,0,TAU);ctx.fillStyle='#24363a';ctx.fill();ctx.restore();

    // Each revolved section has its own bevel, axial depth and finish.
    function surface(profile,lift) {
      for(let n=1;n<profile.length;n++) {
        const [r0,z0]=profile[n-1], [r1,z1,finish]=profile[n];
        const slope=unit(z1-z0,0,r0-r1);
        for(let i=0;i<ANGLES.length-1;i++) {
          const a=ANGLES[i], b=ANGLES[i+1];
          const midX=(a[0]+b[0])*.5, midY=(a[1]+b[1])*.5;
          const normal=[slope[0]*midX,slope[0]*midY,slope[2]];
          const facing=normal[1]*sx+(normal[2]*cy-normal[0]*sy)*cx;
          if(facing<-.02) continue;
          const corners=[project(a[0]*r0,a[1]*r0,z0+lift),project(b[0]*r0,b[1]*r0,z0+lift),project(b[0]*r1,b[1]*r1,z1+lift),project(a[0]*r1,a[1]*r1,z1+lift)];
          const fill=material(finish,normal,pitch,yaw);
          ctx.beginPath();corners.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
          ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=.51;ctx.strokeStyle=fill;ctx.stroke();
        }
      }
    }
    function facePlane(z,fn) {
      const [x,y]=project(0,0,z);
      ctx.save();ctx.transform(ux,uy,vx,vy,x,y);fn();ctx.restore();
    }
    function solid(r,z,color) {
      facePlane(z,()=>{ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fillStyle=color;ctx.fill();});
    }
    solid(183,-43,'#3b484c');
    surface(sections[0],0);
    solid(179,2.2,'#635e51');
    surface(sections[1],expand*23);
    solid(167,7+expand*23,'#776b52');
    surface(sections[2],expand*43);
    facePlane(8+expand*43,()=>ctx.drawImage(face,-500/2.9,-500/2.9,1000/2.9,1000/2.9));
    surface(sections[3],expand*43);
    const now=calm ? new Date(stillAt) : new Date();
    const minutes=now.getUTCMinutes()+now.getUTCSeconds()/60;
    const hours=(now.getUTCHours()+3)%12+minutes/60;
    function hand(shape,slot,angle,z) {
      facePlane(z,()=>{
        ctx.rotate(angle);ctx.shadowColor='#26322e88';ctx.shadowBlur=1.8*scale;ctx.shadowOffsetX=1.8*scale;ctx.shadowOffsetY=2*scale;
        const finish=ctx.createLinearGradient(-6,0,5,0);finish.addColorStop(0,'#111d21');finish.addColorStop(.48,'#344344');finish.addColorStop(.60,'#172429');finish.addColorStop(1,'#10191a');
        ctx.fillStyle=finish;ctx.fill(shape);ctx.shadowColor='transparent';ctx.strokeStyle='#223233';ctx.lineWidth=.6;ctx.stroke(shape);
        ctx.fillStyle='#bba675';ctx.fill(slot);
      });
    }
    hand(hourHand,hourSlot,hours*TAU/12,16+expand*64);
    hand(minuteHand,minuteSlot,minutes*TAU/60,19+expand*75);
    solid(8.5,21+expand*75,'#2f3936');
    facePlane(23+expand*75,()=>{
      const g=ctx.createRadialGradient(-2,-2,.3,0,0,6.3);g.addColorStop(0,'#fff0b5');g.addColorStop(.42,'#c6a76a');g.addColorStop(1,'#70613f');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,6.3,0,TAU);ctx.fill();
    });
    if(!calm && (Math.abs(px-tx)+Math.abs(py-ty)>.006)) frame=requestAnimationFrame(render);
    else if(!calm) timer=setTimeout(request, 2000);
  }
  function request(){if(!frame && !disposed && visible && !doc.hidden)frame=requestAnimationFrame(render);}
  function scrollPosition(){
    if(!visible || reduce.matches) return;
    const hero=container.closest('section') || container;
    const rect=hero.getBoundingClientRect();
    scroll=clamp((-rect.top+16)/Math.max(1,rect.height*.72),0,1);
    request();
  }
  function size(){
    const box=container.getBoundingClientRect();
    width=box.width;height=box.height;ratio=Math.min(window.devicePixelRatio||1,1.8);
    canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
    scrollPosition();request();
  }
  function move(e){
    if(reduce.matches || !fine.matches || e.pointerType==='touch') return;
    const r=container.getBoundingClientRect();
    tx=clamp((e.clientX-r.left)/r.width*2-1,-1,1);ty=clamp((e.clientY-r.top)/r.height*2-1,-1,1);request();
  }
  function leave(){tx=0;ty=0;request();}
  function motionPreference(){stillAt=Date.now();leave();scrollPosition();}
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){scrollPosition();request();}else{clearTimeout(timer);cancelAnimationFrame(frame);frame=0;}});
  const ro=new ResizeObserver(size);
  io.observe(container);ro.observe(container);size();
  window.addEventListener('scroll',scrollPosition,{passive:true});
  container.addEventListener('pointermove',move,{passive:true});container.addEventListener('pointerleave',leave);
  reduce.addEventListener('change',motionPreference);doc.addEventListener('visibilitychange',request);
  return () => {
    disposed=true;io.disconnect();ro.disconnect();clearTimeout(timer);cancelAnimationFrame(frame);
    window.removeEventListener('scroll',scrollPosition);container.removeEventListener('pointermove',move);
    container.removeEventListener('pointerleave',leave);reduce.removeEventListener('change',motionPreference);
    doc.removeEventListener('visibilitychange',request);canvas.remove();face.width=face.height=1;
  };
}
