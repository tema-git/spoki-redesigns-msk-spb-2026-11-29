const PI = Math.PI;
const TAU = PI * 2;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const PW = 1.035;                 // Half-width of the paper web.
const NIP = 2.056;                // Common impression line of the two units.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const unit = a => {
  const d = Math.hypot(...a) || 1;
  return a.map(v => v / d);
};
const rgb = (r, g, b) =>
  `rgb(${clamp(r, 0, 255) | 0},${clamp(g, 0, 255) | 0},${clamp(b, 0, 255) | 0})`;

const METAL = {
  bed: [47, 55, 63],
  iron: [57, 66, 75],
  frame: [67, 78, 89],
  hood: [77, 90, 104],
  inset: [36, 43, 50],
  black: [28, 34, 40],
  edge: [111, 125, 135],
  zinc: [152, 163, 167],
  yellow: [244, 183, 37]
};

const FINISH = {
  chrome: {
    stops: [[0, '#54616b'], [.11, '#9ca9ae'], [.24, '#586770'],
      [.36, '#36434f'], [.52, '#91a3ad'], [.63, '#eaf0ed'],
      [.69, '#f4f4e9'], [.73, '#bbc8cd'], [.88, '#9aadb8'], [1, '#647480']],
    end: '#9ca9af'
  },
  turned: {
    stops: [[0, '#444d53'], [.19, '#63717a'], [.42, '#414b55'],
      [.64, '#a9b7bd'], [.76, '#d3dbd9'], [1, '#697780']],
    end: '#7c8991'
  },
  rubber: {
    stops: [[0, '#1b2229'], [.34, '#2a333c'], [.7, '#49535e'],
      [.81, '#505963'], [1, '#303943']], end: '#353f48'
  },
  cyan: {
    stops: [[0, '#213e49'], [.4, '#28515f'], [.73, '#598797'],
      [.85, '#4b7788'], [1, '#2b4d5d']], end: '#375d6a'
  },
  magenta: {
    stops: [[0, '#45303f'], [.42, '#5a3a4c'], [.73, '#8b6477'],
      [.84, '#80576c'], [1, '#4d3645']], end: '#654757'
  },
  yellow: {
    stops: [[0, '#a17216'], [.34, '#dd9f17'], [.72, '#ffda56'],
      [.84, '#ffe782'], [1, '#c99423']], end: '#ebba3e'
  },
  paper: {
    stops: [[0, '#c2b699'], [.15, '#d7cdb3'], [.40, '#ece3c9'],
      [.67, '#fff8de'], [.84, '#fffbe9'], [1, '#ede5ce']], end: '#f4ebce'
  }
};

function path(c, points) {
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; ++i) c.lineTo(points[i][0], points[i][1]);
  c.closePath();
}
function line(c, x0, y0, x1, y1, color, width) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function disc(c, x, y, r, color) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function ring(c, x, y, r, color, width) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function hex(c, x, y, r, color, angle = 0) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = angle + i * PI / 3;
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function screw(c, x, y, r = .032) {
  disc(c, x, y, r, '#20282e');
  disc(c, x - r * .065, y + r * .11, r * .77, '#a3afb4');
  hex(c, x, y + r * .04, r * .36, '#39444c', .23);
}
function bevel(x0, y0, x1, y1, b) {
  b = Math.min((x1 - x0) / 2, (y1 - y0) / 2, b);
  return [[x0 + b, y0], [x1 - b, y0], [x1, y0 + b], [x1, y1 - b],
    [x1 - b, y1], [x0 + b, y1], [x0, y1 - b], [x0, y0 + b]];
}
function linkOutline(x0, y0, x1, y1, r0, r1) {
  const dx = x1 - x0, dy = y1 - y0;
  const a = Math.atan2(dy, dx);
  const b = Math.acos(clamp((r0 - r1) / Math.hypot(dx, dy), -1, 1));
  const p = [];
  for (let i = 0; i <= 14; i++) {
    const q = a - b + 2 * b * i / 14;
    p.push([x1 + Math.cos(q) * r1, y1 + Math.sin(q) * r1]);
  }
  for (let i = 0; i <= 14; i++) {
    const q = a + b + (TAU - 2 * b) * i / 14;
    p.push([x0 + Math.cos(q) * r0, y0 + Math.sin(q) * r0]);
  }
  return p;
}

// A rigid local frame in an orthographic camera. All decals, including the
// printed matter, live on the same projected planes as their parent solids.
class Frame {
  constructor(c, o, bx, by, bz, eye, light) {
    Object.assign(this, { c, o, bx, by, bz, eye, light });
  }
  vector(v) {
    return [
      this.bx[0] * v[0] + this.by[0] * v[1] + this.bz[0] * v[2],
      this.bx[1] * v[0] + this.by[1] * v[1] + this.bz[1] * v[2]
    ];
  }
  at(x, y, z) {
    return [
      this.o[0] + this.bx[0] * x + this.by[0] * y + this.bz[0] * z,
      this.o[1] + this.bx[1] * x + this.by[1] * y + this.bz[1] * z
    ];
  }
  sub(x, y, z, a = 0) {
    const co = Math.cos(a), si = Math.sin(a);
    const turn = v => [v[0] * co + v[1] * si, -v[0] * si + v[1] * co, v[2]];
    return new Frame(this.c, this.at(x, y, z), this.vector([co, si, 0]),
      this.vector([-si, co, 0]), this.bz, turn(this.eye), turn(this.light));
  }
  plane(origin, u, v, paint) {
    const a = this.at(...origin), b = this.vector(u), d = this.vector(v);
    const c = this.c;
    c.save();
    c.transform(b[0], b[1], d[0], d[1], a[0], a[1]);
    paint(c);
    c.restore();
  }
  tint(m, n, value = 1) {
    const l = Math.max(0, dot(this.light, n));
    const k = (.70 + .47 * l + .095 * Math.max(0, n[1])) * value;
    return rgb(m[0] * k + 2, m[1] * k + 2.5, m[2] * k + 3.5);
  }
}

function prism(f, p, z0, z1, mat, art) {
  const depth = z1 - z0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]);
    y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (!len || dy * f.eye[0] - dx * f.eye[1] < .000001) continue;
    const n = [dy / len, -dx / len, 0];
    f.plane([a[0], a[1], z0], [dx / len, dy / len, 0], Z, c => {
      c.fillStyle = f.tint(mat, n);
      c.fillRect(-.001, 0, len + .002, depth + .0005);
      if (art && art.side) art.side(i, c, len, depth);
    });
  }
  f.plane([0, 0, z1], X, Y, c => {
    path(c, p);
    if (x1 - x0 + y1 - y0 > .8) {
      const grad = c.createLinearGradient(x0, y1, x1, y0);
      grad.addColorStop(0, f.tint(mat, Z, 1.13));
      grad.addColorStop(.66, f.tint(mat, Z));
      grad.addColorStop(1, f.tint(mat, Z, .92));
      c.fillStyle = grad;
    } else c.fillStyle = f.tint(mat, Z);
    c.fill();
    c.strokeStyle = 'rgba(15,23,31,.52)';
    c.lineWidth = .009;
    c.stroke();
    if (art && art.front) {
      c.clip();
      art.front(c);
    }
  });
}
function block(f, x0, y0, z0, x1, y1, z1, mat, art) {
  prism(f, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, mat, art);
}
function slab(f, p, y0, y1, mat, top, side) {
  const faces = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (!len || dz * f.eye[0] - dx * f.eye[2] <= 0) continue;
    faces.push({ a, dx, dz, len, i,
      d: (a[0] + b[0]) * f.eye[0] + (a[1] + b[1]) * f.eye[2] });
  }
  faces.sort((a, b) => a.d - b.d);
  for (const { a, dx, dz, len, i } of faces) {
    f.plane([a[0], y0, a[1]], [dx / len, 0, dz / len], Y, c => {
      c.fillStyle = f.tint(mat, [dz / len, 0, -dx / len]);
      c.fillRect(-.001, 0, len + .002, y1 - y0);
      if (side) side(c, len, y1 - y0, i);
    });
  }
  f.plane([0, y1, 0], X, Z, c => {
    path(c, p);
    c.fillStyle = f.tint(mat, Y);
    c.fill();
    c.lineWidth = .012;
    c.strokeStyle = 'rgba(193,205,207,.28)';
    c.stroke();
    if (top) { c.clip(); top(c); }
  });
}

// Analytic cylinder silhouette: two projected half-ellipses with common
// tangents. The reflection bands stay in the light frame as the shaft turns.
function cylinder(f, a, b, radius, finish = FINISH.chrome, cap) {
  let axis = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  if (dot(axis, f.eye) < 0) {
    [a, b] = [b, a];
    axis = axis.map(v => -v);
  }
  let q = cross(axis, f.eye);
  if (Math.hypot(...q) < .00001) q = cross(axis, Math.abs(axis[1]) < .8 ? Y : X);
  q = unit(q);
  const t = unit(cross(q, axis));
  const qp = f.vector(q), tp = f.vector(t);
  const qx = qp[0] * radius, qy = qp[1] * radius;
  const tx = tp[0] * radius, ty = tp[1] * radius;
  const far = f.at(...a), near = f.at(...b);
  const c = f.c, k = .55228474983;
  let x = far[0], y = far[1];
  c.beginPath();
  c.moveTo(x + qx, y + qy);
  c.bezierCurveTo(x + qx + k * tx, y + qy + k * ty,
    x + tx + k * qx, y + ty + k * qy, x + tx, y + ty);
  c.bezierCurveTo(x + tx - k * qx, y + ty - k * qy,
    x - qx + k * tx, y - qy + k * ty, x - qx, y - qy);
  x = near[0]; y = near[1];
  c.lineTo(x - qx, y - qy);
  c.bezierCurveTo(x - qx - k * tx, y - qy - k * ty,
    x - tx - k * qx, y - ty - k * qy, x - tx, y - ty);
  c.bezierCurveTo(x - tx + k * qx, y - ty + k * qy,
    x + qx - k * tx, y + qy - k * ty, x + qx, y + qy);
  c.closePath();
  const sign = dot(q, f.light) < 0 ? -1 : 1;
  const grad = c.createLinearGradient(x - qx * sign, y - qy * sign,
    x + qx * sign, y + qy * sign);
  for (const [v, col] of finish.stops) grad.addColorStop(v, col);
  c.fillStyle = grad;
  c.fill();

  if (Math.abs(dot(axis, f.eye)) < .001) return;
  const u = Math.abs(axis[2]) > .99999 ? X :
    unit(cross(Math.abs(axis[1]) > .92 ? Z : Y, axis));
  const v = cross(axis, u);
  f.plane(b, u, v, ctx => {
    disc(ctx, 0, 0, radius, finish.end);
    if (cap) cap(ctx, radius);
    ring(ctx, 0, 0, radius * .993, 'rgba(30,37,42,.36)', Math.min(.009, radius * .06));
  });
}
function cz(f, x, y, z0, z1, r, finish, cap) {
  cylinder(f, [x, y, z0], [x, y, z1], r, finish, cap);
}
function machined(c, r) {
  ring(c, 0, 0, r * .85, 'rgba(234,240,236,.64)', r * .036);
  ring(c, 0, 0, r * .74, 'rgba(46,59,67,.47)', r * .028);
  disc(c, 0, 0, r * .38, '#58656e');
  hex(c, 0, 0, r * .195, '#293139', .16);
}

function paperFace(c, radius) {
  disc(c, 0, 0, radius * .976, '#f6efd5');
  for (let i = 0; i < 48; i++) {
    const r = radius * (.143 + i * .017);
    ring(c, 0, 0, r, i % 5 === 0 ? '#b9b098' : '#d9cfb4', i % 5 === 0 ? .009 : .004);
  }
  disc(c, 0, 0, radius * .175, '#b29b73');
  disc(c, 0, 0, radius * .131, '#242a2c');
  disc(c, .013, -.012, radius * .085, '#626b6c');
}

function bodyPanel(f, width, accent) {
  return {front(c) {
    for (const x of [.14, width - .14]) for (const y of [.43, 1.02]) screw(c,x,y);
    c.fillStyle = '#25313a';
    c.fillRect(.16,.47,width-.32,.34);
    for(let i=0;i<8;i++) line(c,.22+i*(width-.45)/8,.51,.22+i*(width-.45)/8,.75,'#839096',.016);
    c.fillStyle=accent; c.fillRect(.13,.92,.34,.064);
  }};
}

function head(f, index, lift) {
  const w=1.64;
  const accent=['#48a4af','#c06087','#edc44d'][index];
  const pigments=[FINISH.cyan,FINISH.magenta,FINISH.yellow];
  // Far bearing plate, ink train, then the partially open front service panel.
  prism(f,bevel(.04,.32,w,3.03,.16),-1.34,-1.17,METAL.frame);
  block(f,.14,.33,-1.22,w-.10,.75,1.25,METAL.inset);
  for(const [x,y,rad,finish] of [[.50,1.28,.32,FINISH.chrome],[.86,1.67,.36,FINISH.rubber],
    [.86,2.34,.30,pigments[index]],[1.28,2.60,.16,FINISH.chrome]]) {
    cz(f,x,y,-1.20,1.16,rad,finish,machined);
  }
  const lip=[[.04,.32],[w-.02,.32],[w-.02,2.81],[w-.13,2.97],[1.37,2.97],[1.35,1.74],[1.15,1.13],[.27,1.13],[.21,2.61],[.04,2.57]];
  prism(f,lip,1.12,1.36,METAL.hood,bodyPanel(f,w,accent));
  for(const [x,y] of [[.5,1.28],[.86,1.67],[.86,2.34]]) {
    cz(f,x,y,1.16,1.26,.13,FINISH.turned,machined);
  }
  const hood=f.sub(.06,2.76+lift*.42,0,.07+lift*.35);
  prism(hood,bevel(0,0,w-.10,.22,.06),-1.38,.89,METAL.hood,{front(c) {
    c.fillStyle=accent;c.fillRect(.12,.07,.46,.05);
  }});
  for(const z of [-1.1,1.05]){
    cylinder(f,[.22,2.86,z],[.22,3.06+lift*.34,z],.023,FINISH.chrome);
  }
  block(f,.05,.40,1.36,.17,1.05,1.43,METAL.edge);
}

function printed(c, extend) {
  c.fillStyle='#f7f1dc'; c.fillRect(0, -PW, extend, PW*2);
  c.fillStyle='#27343b'; c.fillRect(.15,-.83,.19,1.66);
  const colors=['#3b96a1','#b15779','#ecbf38','#32393a'];
  colors.forEach((color, i)=>{c.fillStyle=color; c.fillRect(.43,-.83+i*.30,.08,.26);});
  for(let i=0;i<10;i++){
    const x=.68+i*.07;if(x>extend-.10)break;
    for(let j=0;j<3;j++){c.fillStyle='#616560';c.fillRect(x,-.82+j*.57,.024,.46-(i%4)*.025);}
  }
}
function drawMachine(frame,progress) {
  const f=frame;
  const base=[[-4.75,-1.52],[4.72,-1.52],[4.91,-1.30],[4.91,1.31],[4.68,1.53],[-4.75,1.53],[-4.90,1.31],[-4.9,-1.31]];
  for(const x of [-4.32,-1.75,.9,4.33]) for(const z of [-1.12,1.14])
    block(f,x-.2,.01,z-.18,x+.2,.29,z+.18,METAL.black);
  slab(f,base,.20,.35,METAL.bed,null,(c,w)=>line(c,.12,.08,w-.12,.08,'#8e989c',.015));
  // Delivery tray and the sheet emerging from its nip.
  const tray=f.sub(2.88,1.39,0,-.22);
  slab(tray,[[0,-1.16],[1.89,-1.16],[1.89,1.16],[0,1.16]],-.10,0,METAL.frame);
  tray.plane([.04,.025,0],X,Z,c=>printed(c,1.43+progress*.35));
  for(const z of [-1.2,1.2]) block(f,4.45,.33,z-.06,4.56,1.12,z+.06,METAL.frame);
  cz(f,3.02,1.50,-1.18,1.20,.18,FINISH.chrome,machined);
  for(let i=2;i>=0;i--)head(f.sub(-2.09+i*1.73,0,0),i,progress*(i===1?1:.45));
  // A tension roller above the continuous web, then the unwinder cradles.
  cz(f,-2.23,1.78,-1.15,1.15,.16,FINISH.chrome,machined);
  const feed=f.sub(-3.63,2.36,0,-.32);
  feed.plane([0,0,0],X,Z,c=>{
    c.fillStyle='#eee7ce';c.fillRect(0,-PW,1.49,PW*2);
    for(let i=0;i<8;i++)line(c,.04,-.92+i*.26,1.47,-.92+i*.26,'#dbd2b8',.009);
  });
  const support=[[-4.62,.36],[-2.70,.36],[-3.28,1.57],[-3.50,1.73],[-3.77,1.73]];
  prism(f,support,-1.42,-1.22,METAL.edge);
  cz(f,-3.70,1.44,-1.32,1.25,1.00,FINISH.paper,paperFace);
  prism(f,[[-4.54,.35],[-2.90,.35],[-3.53,1.48],[-3.85,1.48]],1.29,1.41,METAL.frame);
  cz(f,-3.7,1.44,1.24,1.54,.158,FINISH.chrome,machined);
  for(const x of [-4.24,-3.18])cz(f,x,.44,1.41,1.44,.07,FINISH.turned,machined);
  const control=f.sub(1.62,.46,1.40);
  block(control,0,0,0,.47,1.1,.14,METAL.frame);
  control.plane([0,0,.143],X,Y,c=>{
    c.fillStyle='#212b2d';c.fillRect(.06,.68,.36,.32);
    c.fillStyle='#98c6ba';c.fillRect(.09,.72,.29,.22);
    for(let i=0;i<3;i++)line(c,.11,.76+i*.06,.28+i*.035,.76+i*.06,'#4f726b',.012);
    disc(c,.14,.47,.045,'#eabe3e');disc(c,.30,.47,.045,'#bb5950');
    for(let y=.12;y<.33;y+=.06)line(c,.10,y,.36,y,'#879197',.015);
  });
}

export function mountScene(container) {
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  if(!c)return ()=>{};
  canvas.setAttribute('aria-hidden','true');canvas.style.cssText='display:block;width:100%;height:100%';
  container.append(canvas);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover: hover) and (pointer: fine)');
  let active=true, raf=0, width=0,height=0, px=0,py=0, aimX=0,aimY=0;
  function draw(){
    raf=0;if(!width||!height||!active)return;
    px+=(aimX-px)*.16;py+=(aimY-py)*.16;
    const bounds=container.closest('.hero')?.getBoundingClientRect()||container.getBoundingClientRect();
    const travel=reduce.matches?0:clamp(-bounds.top/(bounds.height*.68));
    const yaw=.55+(reduce.matches?0:px*.22)+travel*.07, elevation=.43+(reduce.matches?0:py*.13)+travel*.075;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),ce=Math.cos(elevation),se=Math.sin(elevation);
    const scale=Math.min(width/(10.1*cy+3.5*sy),height/(3.7*ce+(9.9*sy+3.2*cy)*se))*.955;
    const bx=[cy*scale,-sy*se*scale],by=[0,-ce*scale],bz=[sy*scale,cy*se*scale];
    const eye=[-sy*ce,se,cy*ce];
    const origin=[width*.50,height*.51+1.48*ce*scale];
    const frame=new Frame(c,origin,bx,by,bz,eye,unit([-.38,.84,.40]));
    c.clearRect(0,0,width,height);
    c.save();
    const shadow=frame.at(0,-.02,0);
    c.translate(shadow[0],shadow[1]);c.rotate(-sy*se);
    c.scale(1,.23);const g=c.createRadialGradient(0,0,scale*.65,0,0,scale*5.5);
    g.addColorStop(0,'rgba(61,46,17,.37)');g.addColorStop(.66,'rgba(61,46,17,.18)');g.addColorStop(1,'rgba(61,46,17,0)');
    c.fillStyle=g;c.fillRect(-scale*5.6,-scale*5.6,11.2*scale,11.2*scale);c.restore();
    drawMachine(frame,travel);
    if(Math.abs(aimX-px)+Math.abs(aimY-py)>.004)queue();
  }
  function queue(){if(active&&!raf)raf=requestAnimationFrame(draw);}
  function resize(){width=container.clientWidth;height=container.clientHeight;const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));c.setTransform(dpr,0,0,dpr,0,0);queue();}
  function move(e){if(!fine.matches||reduce.matches)return;const rect=container.getBoundingClientRect();
    aimX=clamp((e.clientX-rect.left)/rect.width)*2-1;aimY=clamp((e.clientY-rect.top)/rect.height)*2-1;queue();}
  function leave(){aimX=0;aimY=0;queue();}
  function change(){if(reduce.matches)px=py=aimX=aimY=0;queue();}
  const ro=new ResizeObserver(resize),io=new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active)queue();});
  ro.observe(container);io.observe(container);
  container.addEventListener('pointermove',move);container.addEventListener('pointerleave',leave);
  window.addEventListener('scroll',queue,{passive:true});reduce.addEventListener('change',change);
  resize();draw();container.classList.add('mounted');
  return ()=>{cancelAnimationFrame(raf);ro.disconnect();io.disconnect();container.removeEventListener('pointermove',move);
    container.removeEventListener('pointerleave',leave);window.removeEventListener('scroll',queue);reduce.removeEventListener('change',change);
    canvas.remove();container.classList.remove('mounted');};
}
