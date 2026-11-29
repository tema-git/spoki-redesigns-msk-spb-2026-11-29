export function mountScene(container, options = {}) {
  if (!container || container.nodeType !== 1) {
    throw new TypeError("mountScene requires a container element");
  }

  const doc = container.ownerDocument;
  const win = doc.defaultView;
  const canvas = doc.createElement("canvas");
  canvas.width = 720;
  canvas.height = 440;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    display: "block",
    width: "100%",
    height: "100%",
    aspectRatio: "720 / 440",
    background: "transparent",
    pointerEvents: "none"
  });

  const g = canvas.getContext("2d", { alpha: true });
  if (!g) throw new Error("Canvas 2D is unavailable");

  const { sin, cos, abs, sqrt, min, max, pow, exp, PI } = Math;
  const TAU = 2 * PI;
  const clamp = (v, a, b) => min(b, max(a, v));
  const sat = v => clamp(v, 0, 1);
  const mix = (a, b, t) => a + (b - a) * t;
  const frac = v => v - Math.floor(v);
  const smooth = (a, b, x) => {
    const t = sat((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const limit = (value, fallback, lo, hi) =>
    Number.isFinite(value) ? clamp(value, lo, hi) : fallback;

  const dprLimit = limit(options.maxDpr, 2, 1, 2);
  const interval = 1000 / limit(options.fps, 30, 12, 60);
  let seed = (Number.isFinite(options.seed) ? options.seed : 0x7c1a5e) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const buffers = [];
  function surface(w, h) {
    const c = doc.createElement("canvas");
    c.width = w;
    c.height = h;
    buffers.push(c);
    return c;
  }

  let W = 0, H = 0, dpr = 1, time = 2.61;
  let px = 0, py = 0, scroll = 0;
  let aimX = 0, aimY = 0, aimScroll = 0;

  // Camera coordinates: x along the keel, y up, +z towards the near quay.
  let sa, ca, se, ce, distance, eyeX, eyeY, eyeZ;
  let scale = 1, ox = 0, oy = 0, lightX = 0, lightY = 0, lightZ = 0;
  const lookY = 1.85;

  function project(x, y, z) {
    const along = sa * x + ca * z;
    const dy = y - lookY;
    const k = scale * distance / (distance - ce * along - se * dy);
    return [ox + (ca * x - sa * z) * k, oy + (se * along - ce * dy) * k, k];
  }

  function line(c, a, b, color, width) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }

  function polygon(c, points) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    c.closePath();
  }

  function gradient(c, a, b, stops) {
    const d = c.createLinearGradient(a[0], a[1], b[0], b[1]);
    for (const [t, color] of stops) d.addColorStop(t, color);
    return d;
  }

  function haloTexture(rgb) {
    const c = surface(96, 96);
    const p = c.getContext("2d");
    const d = p.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [r, a] of [[0, 1], [.23, .74], [.53, .29], [.8, .055], [1, 0]]) {
      d.addColorStop(r, `rgba(${rgb},${a})`);
    }
    p.fillStyle = d;
    p.fillRect(0, 0, 96, 96);
    return c;
  }

  const shadeHalo = haloTexture("0,6,12");
  const blueHalo = haloTexture("52,179,215");
  const mistHalo = haloTexture("177,230,240");

  function halo(texture, x, y, rx, ry, alpha, angle = 0) {
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    g.globalAlpha = alpha;
    g.drawImage(texture, -rx, -ry, 2 * rx, 2 * ry);
    g.restore();
  }

  // A flush-cut wet stone, its slotted strainer and countersunk fasteners.
  // This local engraving is projected onto the ground tangent plane, not
  // billboarded towards the camera. The raised flange and outlet are meshes.
  function makeGrate() {
    const c = surface(288, 288);
    const p = c.getContext("2d");
    p.translate(144, 144);
    const circle = (r, style) => {
      p.beginPath();
      p.arc(0, 0, r, 0, TAU);
      p.fillStyle = style;
      p.fill();
    };
    const circleLine = (r, style, width) => {
      p.beginPath();
      p.arc(0, 0, r, 0, TAU);
      p.strokeStyle = style;
      p.lineWidth = width;
      p.stroke();
    };

    const stone = gradient(p, [-130, -133], [106, 114], [
      [0, "rgba(36,57,66,.81)"], [.48, "rgba(22,44,55,.86)"],
      [.83, "rgba(30,53,63,.76)"], [1, "rgba(19,39,50,.54)"]
    ]);
    polygon(p, [[-124,-123],[116,-123],[129,-111],[129,113],[117,125],
      [-119,125],[-131,112],[-131,-115]]);
    p.fillStyle = stone;
    p.fill();
    p.strokeStyle = "rgba(104,141,150,.20)";
    p.lineWidth = 1.4;
    p.stroke();
    p.save();
    p.clip();
    for (let i = 0; i < 1500; i++) {
      p.fillStyle = i % 3 ? "rgba(163,181,182,.09)" : "rgba(0,10,19,.28)";
      p.fillRect(random() * 266 - 133, random() * 258 - 129, .7 + random() * 1.6, 1);
    }
    p.restore();

    circle(105, "#0a1b26");
    circleLine(103, "#354955", 2);
    const metal = gradient(p, [-87,-67], [86,79], [
      [0,"#47606b"], [.21,"#b1c5c9"], [.33,"#6f8993"], [.52,"#344d5a"],
      [.66,"#7d99a2"], [.81,"#a3b8bd"], [1,"#415e6d"]
    ]);
    circle(99, metal);
    circleLine(97.5, "#9eb5bf", 1.3);
    circleLine(91, "rgba(21,42,53,.72)", 1.5);
    for (let row = 0; row < 3; row++) {
      const r = 51 + row * 16;
      const count = 10 + row * 2;
      for (let i = 0; i < count; i++) {
        const a = (i + row * .44) * TAU / count;
        const b = a + TAU / count - .077;
        p.beginPath();
        p.arc(0, 1.6, r, a, b);
        p.strokeStyle = "#a5bac0";
        p.lineWidth = 8.1;
        p.stroke();
        p.beginPath();
        p.arc(0, 0, r, a, b);
        p.strokeStyle = "#0b202b";
        p.lineWidth = 8.2;
        p.stroke();
        p.beginPath();
        p.arc(0, -.6, r + 2, a, b);
        p.strokeStyle = "#071922";
        p.lineWidth = 2;
        p.stroke();
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (i + .31) * TAU / 6;
      p.save();
      p.translate(93 * cos(a), 93 * sin(a));
      circle(4.4, "#304652");
      circle(3.15, "#b6c9cc");
      p.rotate(a + .3);
      p.fillStyle = "#405660";
      p.fillRect(-2.45, -.72, 4.9, 1.44);
      p.restore();
    }
    circle(42, "#102c36");
    return c;
  }
  const grateMap = makeGrate();

  // Convex faces share projected vertices; painter ordering is in camera
  // space. Large horizontal surfaces are built as profiled shells.
  function mesh() { return { v: [], f: [], visible: [] }; }
  function vertex(m, x, y, z) {
    const v = [x, y, z, 0, 0];
    m.v.push(v);
    return v;
  }
  function face(m, vs, material) {
    const a = vs[0], b = vs[1], c = vs[2];
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-10) return;
    let x = 0, y = 0, z = 0;
    for (const v of vs) { x += v[0]; y += v[1]; z += v[2]; }
    m.f.push({
      vs, nx:nx/len, ny:ny/len, nz:nz/len,
      x:x/vs.length, y:y/vs.length, z:z/vs.length, material, depth:0
    });
  }

  const steel = {
    nickel: [36,53,64, 123,131,132, 1],
    bright: [67,88,98, 148,152,151, 1.14],
    chine:  [17,34,46, 80,92,99, .94],
    satin:  [42,57,66, 94,103,107, .64],
    shadow: [7,19,28, 34,45,51, .48],
    rubber: [5,16,23, 12,17,18, .12],
    blue:   [19,62,78, 78,122,132, .94]
  };
  let sparPaint;
  const lobe = x => 1 / (1 + x*x);
  function facePaint(f) {
    if (f.material === "spar") return sparPaint;
    const m = steel[f.material];
    const nx = f.nx, ny = f.ny, nz = f.nz;
    let vx = eyeX-f.x, vy = eyeY-f.y, vz = eyeZ-f.z;
    const iv = 1 / Math.hypot(vx, vy, vz);
    vx *= iv; vy *= iv; vz *= iv;
    const nv = nx*vx + ny*vy + nz*vz;
    const rx = 2*nv*nx-vx, ry = 2*nv*ny-vy, rz = 2*nv*nz-vz;
    const diffuse = max(0, nx*lightX + ny*lightY + nz*lightZ);
    const box = lobe((rx + .47 - px*.28)*3.9) * (.57 + .43*max(0,rz));
    const horizon = lobe((ry-.065-py*.035)*10);
    const sky = sat(.48 + .74*ry);
    const glint = lobe((f.x-1.85-px*.8)*1.6) * max(0,nz);
    const k = .095 + .29*diffuse + .18*sky +
      m[6]*(.36*box + .28*horizon + .13*glint);
    const ice = m[6]*(lobe((rx-.68+px*.16)*5.5)*.69 + .3*glint);
    return `rgb(${min(255,m[0]+m[3]*k)|0},${min(255,m[1]+m[4]*k+15*ice)|0},${min(255,m[2]+m[5]*k+21*ice)|0})`;
  }

  function drawMesh(m) {
    for (const v of m.v) {
      const along = sa*v[0] + ca*v[2], dy = v[1]-lookY;
      const k = scale*distance/(distance - ce*along - se*dy);
      v[3] = ox + (ca*v[0]-sa*v[2])*k;
      v[4] = oy + (se*along-ce*dy)*k;
    }
    const visible = m.visible;
    visible.length = 0;
    for (const f of m.f) {
      if (f.nx*(eyeX-f.x) + f.ny*(eyeY-f.y) + f.nz*(eyeZ-f.z) <= 0) continue;
      f.depth = (f.x*sa + f.z*ca)*ce + f.y*se;
      visible.push(f);
    }
    visible.sort((a,b) => a.depth-b.depth);
    g.lineWidth = min(.55, max(.25, scale*.006));
    g.lineJoin = "round";
    for (const f of visible) {
      const vs = f.vs;
      g.beginPath();
      g.moveTo(vs[0][3],vs[0][4]);
      for (let i = 1; i < vs.length; i++) g.lineTo(vs[i][3],vs[i][4]);
      g.closePath();
      g.fillStyle = g.strokeStyle = facePaint(f);
      g.fill();
      g.stroke();
    }
  }

  function sheer(c) { return .079 * pow(abs(c), 7) * (1 + .24*c); }
  function rimPoint(x, z, rx, rz, y, t, boat) {
    const c = cos(t), s = sin(t);
    return [x+rx*c, y+(boat?sheer(c):0), z+rz*s*(boat?1-.40*c*c:1)];
  }
  function shell(m, x, z, profile, n, boat = false) {
    let previous;
    for (const [rx,rz,y,mat] of profile) {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const p = rimPoint(x,z,rx,rz,y,TAU*i/n,boat);
        ring.push(vertex(m,...p));
      }
      if (previous) for (let i = 0; i < n; i++) {
        const j = (i+1)%n;
        face(m,[previous[i],ring[i],ring[j],previous[j]],mat);
      }
      previous = ring;
    }
  }

  function tube(m, a, b, ra, rb, n, mat, cap) {
    let dx = b[0]-a[0], dy = b[1]-a[1], dz = b[2]-a[2];
    const len = Math.hypot(dx,dy,dz);
    dx /= len; dy /= len; dz /= len;
    const k = Math.hypot(dx,dy) || 1;
    const ux = dy/k, uy = -dx/k;
    const vx = uy*dz, vy = -ux*dz, vz = ux*dy-uy*dx;
    const lo = [], hi = [];
    for (let i = 0; i < n; i++) {
      const c = cos(TAU*i/n), s = sin(TAU*i/n);
      const x = c*ux+s*vx, y = c*uy+s*vy, z = s*vz;
      lo.push(vertex(m,a[0]+ra*x,a[1]+ra*y,a[2]+ra*z));
      hi.push(vertex(m,b[0]+rb*x,b[1]+rb*y,b[2]+rb*z));
    }
    for (let i = 0; i < n; i++) {
      const j = (i+1)%n;
      face(m,[lo[i],hi[i],hi[j],lo[j]],mat);
    }
    face(m,hi.slice().reverse(),cap);
  }

  function foldedPlate(m, outline, back, front, frontMat, edgeMat) {
    let area = 0;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i], b = outline[(i+1)%outline.length];
      area += a[0]*b[1]-a[1]*b[0];
    }
    if (area < 0) outline = outline.slice().reverse();
    const a = outline.map(p=>vertex(m,p[0],p[1],back));
    const b = outline.map(p=>vertex(m,p[0],p[1],front));
    face(m,b,frontMat);
    face(m,a.slice().reverse(),"chine");
    for (let i=0;i<a.length;i++) {
      const j=(i+1)%a.length;
      face(m,[a[i],a[j],b[j],b[i]],edgeMat);
    }
  }

  const basin = mesh(), hull = mesh(), fittings = mesh(), prow = mesh();
  shell(basin,0,0,[
    [4.00,1.23,.045], [4.084,1.29,.076,"rubber"],
    [4.13,1.33,.134,"chine"], [4.23,1.393,.327,"nickel"],
    [4.242,1.396,.353,"shadow"], [4.26,1.411,.372,"bright"],
    [4.262,1.412,.42,"satin"], [4.244,1.397,.453,"bright"],
    [4.107,1.259,.453,"nickel"], [4.066,1.221,.399,"shadow"]
  ],72);
  shell(hull,-.045,0,[
    [3.03,.48,.405], [3.20,.55,.515,"shadow"],
    [3.32,.60,.549,"chine"]
  ],64,true);

  shell(hull,-.045,0,[
    [3.24,.567,.537], [3.34,.62,.575,"bright"],
    [3.38,.64,.638,"shadow"], [3.45,.697,.66,"rubber"],
    [3.57,.76,.706,"chine"], [3.648,.811,.843,"nickel"],
    [3.671,.822,.876,"bright"], [3.675,.823,.895,"shadow"],
    [3.68,.827,.951,"satin"], [3.65,.803,.986,"bright"],
    [3.468,.643,.986,"nickel"], [3.438,.614,.947,"shadow"]
  ],72,true);

  foldedPlate(fittings,[[-3.29,1.014],[-2.88,1.011],[-3.14,1.586],[-3.49,1.391]],
    -.378,.102,"satin","nickel");
  foldedPlate(fittings,[[-3.29,1.018],[-2.82,1.014],[-2.89,1.085],[-3.33,1.092]],
    -.40,.129,"chine","bright");

  // A slightly raked compression post behind the falling water.
  tube(fittings,[.94,.966,-.39],[.94,1.034,-.39],.166,.167,24,"nickel","bright");
  tube(fittings,[.94,1.018,-.39],[.63,3.903,-.264],.067,.058,20,"nickel","bright");
  tube(fittings,[.651,3.68,-.274],[.633,3.856,-.266],.086,.083,20,"satin","bright");

  foldedPlate(prow,[[2.71,.972],[3.27,1.004],[3.863,1.748],
    [3.847,1.785],[3.195,1.731]],-.294,.234,"satin","nickel");
  foldedPlate(prow,[[3.178,1.702],[3.194,1.742],[3.858,1.797],[3.872,1.754]],
    -.307,.247,"nickel","bright");

  const rail = mesh();
  const ax=-3.46, ay=1.418, az=-.177, bx=2.63, by=4.975;
  const beamLength=Math.hypot(bx-ax,by-ay);
  const nx=-(by-ay)/beamLength, ny=(bx-ax)/beamLength;
  function railPoint(u,n,b) {
    return [mix(ax,bx,u)+nx*n,mix(ay,by,u)+ny*n,az+b];
  }
  function beamSection(a,b,h,w,bevel,cuff) {
    const contour=[[-h+bevel,w],[-h,w-bevel],[-h,-w+bevel],[-h+bevel,-w],
      [h-bevel,-w],[h,-w+bevel],[h,w-bevel],[h-bevel,w]];
    const lo=contour.map(p=>vertex(rail,...railPoint(a,...p)));
    const hi=contour.map(p=>vertex(rail,...railPoint(b,...p)));
    const mats=["nickel","shadow","chine","satin","nickel","nickel","bright",cuff?"nickel":"spar"];
    for (let i=0;i<8;i++) {
      const j=(i+1)%8;
      face(rail,[lo[i],lo[j],hi[j],hi[i]],mats[i]);
    }
    face(rail,lo.slice().reverse(),"nickel");
    face(rail,hi,"bright");
  }
  beamSection(0,1,.158,.169,.023,false);
  beamSection(-.002,.012,.165,.178,.023,true);
  beamSection(.986,1.003,.169,.181,.023,true);

  const brushing = Array.from({length:48},()=>{
    const u=.017+random()*.948;
    return [u,min(.98,u+.018+random()*.19),(random()-.5)*.242,random()];
  });

  // Circuit I: 110 paired underside ports on the inclined stainless header.
  const threads=[];
  for (let row=0;row<2;row++) for (let i=0;i<110;i++) {
    const u=.016+.967*(i+.37*row)/109.37;
    const p=railPoint(u,-.162,row?.098:-.099);
    const h=p[1]-.046-(.956+sheer(clamp((p[0]+.15)/3.5,-1,1)));
    threads.push({
      x:p[0], y:p[1]-.046, z:p[2], h, row, u,
      dx:.038+h*(.133+.028*random()), dz:.039+.066*random(),
      phase:TAU*random(), speed:.89+random()*.22, salt:random(),
      tint:i%9===0?2:(row?1:0)
    });
  }

  function filament(f,t) {
    const t2=t*t, p=f.phase, w=time*f.speed;
    return [
      f.x+f.dx*t + t2*(.011*sin(p+12*t-2.8*w)+.008*sin(19*t+p+w)),
      f.y-f.h*(.27*t+.73*t2),
      f.z+f.dz*t + t2*(.019*sin(p+8*t-1.8*w))
    ];
  }

  // Circuit II: individual pavement outlets, kept clear of the centreline.
  const jets=[
    [-4.35,-.75,1.68],[-3.33,-1.62,1.88],[-1.55,-2.1,1.42],
    [.45,-2.13,1.61],[2.62,-1.82,1.98],[4.10,-1.14,1.64],
    [4.67,.53,2.09],[3.52,1.72,1.49],[1.86,2.15,1.09],
    [-1.46,2.20,1.16],[-2.97,1.78,1.53],[-4.65,.63,1.97]
  ].map(([x,z,height],i)=>{
    const metal=mesh();
    shell(metal,x,z,[
      [.176,.176,.024],[.181,.181,.049,"shadow"],[.178,.178,.076,"bright"],
      [.111,.111,.08,"nickel"],[.091,.091,.098,"chine"],
      [.080,.080,.139,"nickel"],[.094,.094,.150,"bright"],
      [.094,.094,.175,"satin"],[.062,.062,.179,"bright"],[.059,.059,.157,"shadow"]
    ],22);
    return {
      x,z,height,h:height,i,metal,phase:random()*TAU, sections:[],
      bubbles:Array.from({length:57},()=>[random(),random()*2-1,random(),random()]),
      rain:Array.from({length:33},()=>[random(),random()*TAU,random(),random()]),
      spill:Array.from({length:4},(_,k)=>[
        (k+.24*random())*TAU/4+.32, .11+.19*random(), .76+.17*random(), random()*TAU
      ])
    };
  });
  const farJets=jets.filter(j=>j.z<0), nearJets=jets.filter(j=>j.z>=0);
  const outletY=.164;

  const deckRipples=Array.from({length:190},()=>[random(),random(),random(),random()]);
  const groundMarks=Array.from({length:226},()=>[
    (random()*2-1)*5.3,(random()*2-1)*2.8,random(),random()
  ]);
  const fog=Array.from({length:37},()=>[random(),random(),random(),random()]);


  function prepareCamera() {
    const a=.237 + .153*px + .158*scroll;
    const e=.265 + .079*py + .076*scroll;
    sa=sin(a); ca=cos(a); se=sin(e); ce=cos(e);
    distance=21.2-4.15*scroll;
    eyeX=distance*sa*ce; eyeY=lookY+distance*se; eyeZ=distance*ca*ce;
    lightX=-.51+.39*px+.17*scroll;
    lightY=.774+.09*py;
    lightZ=.48-.12*px;
    const il=1/Math.hypot(lightX,lightY,lightZ);
    lightX*=il; lightY*=il; lightZ*=il;

    // Fit hard geometry, not the glow or the reflection. This also protects
    // the high end cap and the two nearest grates during camera travel.
    ox=oy=0; scale=1;
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    const include=(x,y,z)=>{
      const p=project(x,y,z);
      l=min(l,p[0]); r=max(r,p[0]); t=min(t,p[1]); b=max(b,p[1]);
    };
    for (const v of rail.v) include(v[0],v[1],v[2]);
    for (const j of jets) {
      j.h=j.height*(1+scroll*(.235*sin(j.i*2.29+.81)-.051*j.z))*
        (1+.023*sin(.86*time+j.phase)+.012*sin(1.36*time+j.i));
      for (const x of [-.53,.53]) for (const z of [-.51,.51])
        include(j.x+x,0,j.z+z);
      include(j.x-.17,outletY+j.h,j.z);
      include(j.x+.17,outletY+j.h,j.z);
      j.depth=sa*j.x+ca*j.z;
    }
    scale=min(W*.942/(r-l),H*.884/(b-t));
    ox=(W-(r-l)*scale)*.5-l*scale;
    oy=(H-(b-t)*scale)*.385-t*scale;
    farJets.sort((a,b)=>a.depth-b.depth);
    nearJets.sort((a,b)=>a.depth-b.depth);
    const a0=project(ax,ay,az), a1=project(bx,by,az);
    sparPaint=gradient(g,a0,a1,[[0,"#5a7d89"],[.19,"#c1d8d9"],[.33,"#648b9a"],[.52,"#c3dbe0"],[.72,"#6c929e"],[.94,"#e4f5f4"],[1,"#7198a6"]]);
  }

  function planeGrate(j) {
    const p=project(j.x,.011,j.z);
    const right=project(j.x+1,.011,j.z);
    const near=project(j.x,.011,j.z+1);
    g.save();
    g.transform((right[0]-p[0])/240,(right[1]-p[1])/240,(near[0]-p[0])/240,(near[1]-p[1])/240,p[0],p[1]);
    g.drawImage(grateMap,-144,-144);
    g.restore();
  }

  function waterSurface(rx,rz,y,boat) {
    const pts=[];
    for(let i=0;i<76;i++)pts.push(project(...rimPoint(0,0,rx,rz,y,i*TAU/76,boat)));
    polygon(g,pts);
    g.fillStyle=gradient(g,project(0,y,-rz),project(0,y,rz),[[0,"#164958"],[.31,"#36768a"],[.52,"#256776"],[1,"#123f51"]]);
    g.fill();
    g.save();g.clip();
    for(const [u,v,k,s] of deckRipples) {
      const p=project((u*2-1)*rx,y,(v*2-1)*rz);
      const glow=(.5+.5*sin(time*1.65+s*16))*.2;
      line(g,p,[p[0]+scale*(.02+k*.09),p[1]-.24],"rgba(166,242,248,"+(.12+glow)+")",.8);
    }
    g.restore();
  }

  function sail() {
    for(let i=0;i<threads.length;i++){
      const f=threads[i];
      const top=project(f.x,f.y,f.z);
      g.beginPath();g.moveTo(top[0],top[1]);
      for(let seg=1;seg<=5;seg++){
        const p=project(...filament(f,seg/5));g.lineTo(p[0],p[1]);
      }
      const shimmer=.12*sin(1.65*time+f.phase);
      g.lineWidth=max(.45,scale*(f.tint===2?.019:.012));
      g.strokeStyle=f.row?"rgba(178,245,252,"+(.48+shimmer)+")":"rgba(74,202,228,"+(.42+shimmer)+")";
      g.stroke();
      if(i%3===0){
        const at=frac(time*(.56+f.speed*.19)+f.salt);
        const a=project(...filament(f,at)), b=project(...filament(f,min(1,at+.033)));
        line(g,a,b,"rgba(225,254,255,.76)",max(.6,scale*.014));
      }
    }
    for(const [u,v,phase,k] of fog){
      const x=mix(ax,bx,u), p=project(x,.99+v*.16,.16+sin(time*.7+phase*TAU)*.045);
      halo(mistHalo,p[0],p[1],scale*(.08+.16*k),scale*(.04+.09*v),.12+.07*phase);
    }
  }

  function foam(j) {
    const bottom=project(j.x,outletY,j.z), top=project(j.x,outletY+j.h,j.z);
    const k=bottom[2], h=bottom[1]-top[1];
    halo(blueHalo,bottom[0],bottom[1]-h*.44,k*.23,h*.63,.38);
    const left=[],right=[];
    for(let i=0;i<=13;i++){
      const t=i/13;
      const shift=sin(t*9-time*3+j.phase)*t*.03;
      const rad=(.051+.085*sin(t*PI)*t+.055*sin(PI*t*.77))*pow(max(.01,1-t),.22);
      const ripple=.014*sin(t*31-time*3+j.phase)*t;
      const c=project(j.x+shift,outletY+j.h*t,j.z);
      left.push([c[0]-(rad+ripple)*k,c[1]]);
      right.push([c[0]+(rad-ripple)*k,c[1]]);
    }
    polygon(g,[...left,...right.reverse()]);
    g.fillStyle=gradient(g,bottom,top,[[0,"rgba(95,225,245,.65)"],[.3,"rgba(153,236,244,.78)"],[.8,"rgba(209,246,247,.71)"],[1,"rgba(225,251,247,.30)"]]);g.fill();
    for(const [a,side,seed,sp] of j.bubbles){
      const t=frac(a+time*(.48+sp*.18));
      const r=(.022+.14*t)*sqrt(1.03-t);
      const p=project(j.x+side*r,outletY+j.h*t,j.z+sin(a*44+time)*r*.4);
      const size=k*(.006+.013*seed);
      g.fillStyle=seed>.5?"rgba(238,255,255,.9)":"rgba(147,242,251,.66)";
      g.fillRect(p[0],p[1],max(.7,size),max(.9,size*(1.7-t)));
    }
    for(const [seed,a,r,s] of j.rain){
      const t=frac(time*(.61+s*.35)+seed),spread=t*(.065+.22*r);
      const p=project(j.x+cos(a)*spread,outletY+j.h*(1-.88*t*t)+.055*sin(PI*t),j.z+sin(a)*spread);
      g.fillStyle="rgba(207,250,254,"+(.32*(1-t)) +")";
      g.fillRect(p[0],p[1],max(.65,.012*k),max(.9,t*k*.048));
    }
  }

  function ground() {
    const p=project(0,0,0);
    halo(shadeHalo,p[0],p[1]+scale*.13,scale*5.35,scale*1.4,.82);
    halo(blueHalo,p[0],p[1],scale*5.1,scale*1.07,.16);
    for(const [x,z,u,v] of groundMarks) {
      const a=project(x,.013,z);const b=project(x+.05+v*.16,.013,z);
      line(g,a,b,"rgba(125,200,217,"+(.025+.16*u*v)+")",max(.48,scale*.009));
    }
    for(const j of jets){
      const a=project(j.x,.012,j.z);
      halo(blueHalo,a[0],a[1]+scale*.08,scale*.38,scale*.12,.26);
      planeGrate(j);
    }
  }
  function paint() {
    if(!W||!H)return;
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);prepareCamera();ground();
    for(const j of farJets){drawMesh(j.metal);foam(j);}
    drawMesh(basin);waterSurface(4.06,1.22,.399,false);drawMesh(hull);
    waterSurface(3.42,.6,.95,true);drawMesh(fittings);sail();drawMesh(rail);
    for(const [u,v,n,k] of brushing){
      line(g,project(...railPoint(u,n,.17)),project(...railPoint(v,n,.17)),"rgba(226,247,248,"+(.07+.10*k)+")",.58);
    }
    drawMesh(prow);
    for(const j of nearJets){drawMesh(j.metal);foam(j);}
  }
  container.append(canvas);
  const motion=win.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer=win.matchMedia("(hover:hover) and (pointer:fine)");
  let live=true, visible=true, frame=0, previous=0;
  const wrap=container.closest("[data-hero]") || container;
  function updateScroll() {
    if(motion.matches){aimScroll=0;return;}
    const rect=wrap.getBoundingClientRect();
    aimScroll=sat(-rect.top/max(1,rect.height*.78));
  }
  function tick(now){
    frame=0;
    if(!live||!visible||doc.hidden)return;
    if(now-previous>=interval-1 || !previous) {
      const elapsed=previous?min(.09,(now-previous)/1000):.04;
      previous=now;
      const follow=1-exp(-elapsed*9);
      if(!motion.matches){time+=elapsed;px=mix(px,aimX,follow);py=mix(py,aimY,follow);scroll=mix(scroll,aimScroll,follow);}
      paint();
    }
    if(!motion.matches)frame=win.requestAnimationFrame(tick);
  }
  function wake(){
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;previous=0;
    if(live&&visible&&!doc.hidden)frame=win.requestAnimationFrame(tick);
  }
  function resize(){
    const r=container.getBoundingClientRect();
    W=max(1,r.width);H=max(1,r.height);dpr=min(dprLimit,win.devicePixelRatio||1);
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);updateScroll();wake();
  }
  function aim(e){
    if(motion.matches||!pointer.matches||e.pointerType==="touch")return;
    const r=container.getBoundingClientRect();
    aimX=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);
    aimY=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);
  }
  function centre(){aimX=aimY=0;}
  function preference(){if(motion.matches){centre();px=py=scroll=0;}updateScroll();wake();}
  const ro=new ResizeObserver(resize);ro.observe(container);
  const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;wake();});io.observe(container);
  wrap.addEventListener("pointermove",aim,{passive:true});
  wrap.addEventListener("pointerleave",centre);
  win.addEventListener("scroll",updateScroll,{passive:true});
  doc.addEventListener("visibilitychange",wake);
  motion.addEventListener("change",preference);resize();
  return function destroy(){
    live=false;win.cancelAnimationFrame(frame);io.disconnect();ro.disconnect();
    wrap.removeEventListener("pointermove",aim);wrap.removeEventListener("pointerleave",centre);
    win.removeEventListener("scroll",updateScroll);doc.removeEventListener("visibilitychange",wake);
    motion.removeEventListener("change",preference);canvas.remove();
    for(const buffer of buffers){buffer.width=buffer.height=1;}
  };
}

