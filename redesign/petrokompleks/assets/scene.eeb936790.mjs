const PI = Math.PI;
const sat = x => Math.max(0, Math.min(1, x));
const ease = x => (x = sat(x), x * x * (3 - 2 * x));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const unit = a => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const finish = (r, g, b, metal = 0, kind = "plain") => ({
  rgb: [r, g, b], metal, kind
});

const M = {
  pearl: finish(227, 230, 225, .39, "satin"),
  hood: finish(237, 238, 232, .48, "satin"),
  steel: finish(207, 215, 212, .79, "steel"),
  bright: finish(237, 241, 235, .93, "steel"),
  runner: finish(177, 189, 185, .78, "steel"),
  sheet: finish(194, 202, 197, .73, "satin"),
  pewter: finish(121, 134, 130, .62, "steel"),
  seam: finish(78, 88, 85, .38),
  black: finish(32, 36, 36, .28, "enamel"),
  gasket: finish(43, 44, 39),
  tyre: finish(56, 59, 55),
  hub: finish(103, 112, 108, .4),
  handle: finish(191, 53, 31, .13, "enamel"),
  redEnd: finish(125, 40, 28, .12),
  glass: finish(170, 198, 188, 0, "glass"),
  display: finish(94, 134, 148, .22, "display"),
  ice: finish(177, 210, 211, 0, "lit"),
  pilot: finish(205, 164, 83, 0, "lit"),
  liner: finish(207, 170, 116, .46, "warm"),
  baffle: finish(190, 151, 96, .55, "warm"),
  gold: finish(233, 202, 150, .7, "warm"),
  recess: finish(102, 78, 51, .17),
  lamp: finish(255, 223, 160, 0, "lit"),
  crust: finish(231, 161, 76, 0, "bread"),
  toasted: finish(219, 146, 64, 0, "bread"),
  split: finish(153, 92, 43, 0, "bread"),
  crumb: finish(248, 202, 131, 0, "bread"),
  ear: finish(244, 181, 96, 0, "bread"),
  pore: finish(186, 122, 56, 0, "bread")
};

// A mesh retains its own coordinate system. Its static partition is built once,
// including for the door and carriage: moving a part never rebuilds its geometry.
class Mesh {
  constructor() {
    this.v = [];
    this.map = new Map();
    this.surfaces = [];
    this.polys = [];
  }

  vertex(p) {
    const k = `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
    let i = this.map.get(k);
    if (i === undefined) {
      i = this.v.length;
      this.map.set(k, i);
      this.v.push(p);
    }
    return i;
  }

  face(points, mat, toward) {
    const ids = [];
    for (const p of points) {
      const i = this.vertex(p);
      if (ids[ids.length - 1] !== i) ids.push(i);
    }
    if (ids.length && ids[0] === ids[ids.length - 1]) ids.pop();
    if (ids.length < 3) return;
    let x = 0, y = 0, z = 0, cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < ids.length; j++) {
      const a = this.v[ids[j]], b = this.v[ids[(j + 1) % ids.length]];
      x += (a[1] - b[1]) * (a[2] + b[2]);
      y += (a[2] - b[2]) * (a[0] + b[0]);
      z += (a[0] - b[0]) * (a[1] + b[1]);
      cx += a[0]; cy += a[1]; cz += a[2];
    }
    const length = Math.hypot(x, y, z);
    if (length < .00001) return;
    let n = [x / length, y / length, z / length];
    if (toward && dot(n, toward) < 0) {
      n = [-n[0], -n[1], -n[2]];
      ids.reverse();
    }
    const c = [cx / ids.length, cy / ids.length, cz / ids.length];
    const s = {
      i: ids, n, c, d: dot(n, c), mat, area: length * .5,
      side: 0, stamp: -1, paint: null
    };
    this.surfaces.push(s);
    this.polys.push({ i: ids, s });
  }

  seal() {
    const v = this.v, eps = .002;
    function relation(p, s) {
      if (p.s === s) return 0;
      let mask = 0;
      for (const i of p.i) {
        const d = dot(v[i], s.n) - s.d;
        mask |= d > eps ? 1 : d < -eps ? 2 : 0;
        if (mask === 3) break;
      }
      return mask;
    }
    const divide = (arr, level) => {
      if (!arr.length) return null;
      if (arr.length <= 4 || level >= 44) {
        for (const p of arr) {
          const c = [0, 0, 0];
          for (const id of p.i) {
            const a = v[id];
            c[0] += a[0]; c[1] += a[1]; c[2] += a[2];
          }
          p.center = c.map(x => x / p.i.length);
        }
        return { leaf: arr };
      }
      let plane = arr[0].s, best = Infinity;
      const samples = Math.min(arr.length, arr.length < 45 ? 5 : 11);
      for (let j = 0; j < samples; j++) {
        const s = arr[Math.floor((j + .37) * arr.length / samples)].s;
        let f = 0, b = 0, cuts = 0;
        for (const p of arr) {
          const r = relation(p, s);
          if (r & 1) f++;
          if (r & 2) b++;
          if (r === 3) cuts++;
        }
        const cost = Math.max(f, b) + cuts * 3.5;
        if (cost < best) { best = cost; plane = s; }
      }
      const front = [], back = [], on = [];
      for (const p of arr) {
        const r = relation(p, plane);
        if (!r) on.push(p);
        else if (r === 1) front.push(p);
        else if (r === 2) back.push(p);
        else {
          const a = [], b = [], ids = p.i;
          for (let j = 0; j < ids.length; j++) {
            const i = ids[j], k = ids[(j + 1) % ids.length];
            const u = v[i], w = v[k];
            const d = dot(u, plane.n) - plane.d;
            const e = dot(w, plane.n) - plane.d;
            if (d >= -eps) a.push(i);
            if (d <= eps) b.push(i);
            if ((d > eps && e < -eps) || (d < -eps && e > eps)) {
              const t = d / (d - e);
              const q = this.vertex([
                u[0] + (w[0] - u[0]) * t, u[1] + (w[1] - u[1]) * t,
                u[2] + (w[2] - u[2]) * t
              ]);
              a.push(q); b.push(q);
            }
          }
          if (a.length > 2) front.push({ s: p.s, i: a });
          if (b.length > 2) back.push({ s: p.s, i: b });
        }
      }
      return { plane, on, front: divide(front, level + 1), back: divide(back, level + 1) };
    };
    this.tree = divide(this.polys, 0);
    this.map = this.polys = null;
    this.u = new Float64Array(v.length);
    this.w = new Float64Array(v.length);
    return this;
  }
}

function box(m, x, y, z, X, Y, Z, mat) {
  const a = [x,y,z], b = [X,y,z], c = [X,Y,z], d = [x,Y,z];
  const e = [x,y,Z], f = [X,y,Z], g = [X,Y,Z], h = [x,Y,Z];
  m.face([e,f,g,h], mat); m.face([a,d,c,b], mat);
  m.face([a,e,h,d], mat); m.face([b,c,g,f], mat);
  m.face([d,h,g,c], mat); m.face([a,b,f,e], mat);
}

function contour(x, y, X, Y, radius, steps = 4) {
  const r = Math.min(radius, (X-x)/2, (Y-y)/2);
  const out = [];
  const centers = [[X-r,y+r],[X-r,Y-r],[x+r,Y-r],[x+r,y+r]];
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i <= steps; i++) {
      const a = (k - 1 + i / steps) * PI / 2;
      out.push([centers[k][0] + r * Math.cos(a), centers[k][1] + r * Math.sin(a)]);
    }
  }
  return out;
}
const xy = (x,y,X,Y,r,z,k) => contour(x,y,X,Y,r,k).map(p => [p[0],p[1],z]);
const xz = (x,z,X,Z,r,y,k) => contour(x,z,X,Z,r,k).map(p => [p[0],y,p[1]]).reverse();

function bridge(m, a, b, mat) {
  for (let i = 0; i < a.length; i++) {
    const j = (i+1) % a.length;
    m.face([a[i],a[j],b[j],b[i]], mat);
  }
}

function plate(m, x, y, X, Y, r, z, Z, mat, edge = mat) {
  const a = xy(x,y,X,Y,r,z), b = xy(x,y,X,Y,r,Z);
  m.face(a.slice().reverse(), mat);
  bridge(m,a,b,edge); m.face(b,mat);
}

function turned(m, origin, axis, profile, sides = 14) {
  const t = unit(axis);
  const u = unit(cross(t, Math.abs(t[1]) < .85 ? [0,1,0] : [0,0,1]));
  const w = cross(t,u);
  const rings = profile.map(([h,r]) => Array.from({length:sides}, (_, i) => {
    const a = 2*PI*i/sides, c = r*Math.cos(a), s = r*Math.sin(a);
    return [
      origin[0]+t[0]*h+u[0]*c+w[0]*s,
      origin[1]+t[1]*h+u[1]*c+w[1]*s,
      origin[2]+t[2]*h+u[2]*c+w[2]*s
    ];
  }));
  m.face(rings[0].slice().reverse(), profile[0][2]);
  for (let i=1; i<rings.length; i++) bridge(m,rings[i-1],rings[i],profile[i-1][2]);
  m.face(rings[rings.length-1],profile[profile.length-1][2]);
}

function rod(m, p, q, r, mat, sides = 10) {
  const a = sub(q,p);
  turned(m,p,a,[[0,r,mat],[Math.hypot(...a),r,mat]],sides);
}

function pipe(m, points, r, mat, reference, sides = 10) {
  let old;
  for (let k=0; k<points.length; k++) {
    const p = points[k];
    const t = unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
    const u = unit(cross(t,reference)), w = cross(t,u);
    const ring = Array.from({length:sides}, (_, i) => {
      const a=2*PI*i/sides, c=r*Math.cos(a), s=r*Math.sin(a);
      return [p[0]+u[0]*c+w[0]*s,p[1]+u[1]*c+w[1]*s,p[2]+u[2]*c+w[2]*s];
    });
    if (old) bridge(m,old,ring,mat);
    else m.face(ring.slice().reverse(),mat);
    old=ring;
  }
  m.face(old,mat);
}

function caster(m, x, z, a, r = 3.6) {
  const axis = [Math.cos(a),0,Math.sin(a)];
  const dx = -axis[2]*1.55, dz = axis[0]*1.55;
  const p = [x+dx,r,z+dz];
  turned(m,p,axis,[
    [-1.75,r*.29,M.bright],[-1.55,r*.31,M.hub],[-1.5,r*.62,M.tyre],
    [-1.46,r*.82,M.tyre],[-1.04,r,M.tyre],[1.04,r,M.tyre],
    [1.46,r*.82,M.tyre],[1.5,r*.62,M.hub],[1.55,r*.31,M.bright],
    [1.75,r*.29,M.bright]
  ],14);
  for (const sign of [-1,1]) {
    const s=sign*1.84;
    const f=[p[0]+axis[0]*s,r,p[2]+axis[2]*s];
    rod(m,f,[x+axis[0]*s,7.1,z+axis[2]*s],.83,M.steel,7);
    turned(m,f,axis,[[ -.4,.8,M.pewter],[.4,.8,M.bright]],8);
  }
  turned(m,[x,7.05,z],[0,1,0],[[0,2.55,M.runner],[.75,2.55,M.bright],
    [.76,1.6,M.steel],[2.05,1.6,M.steel]],12);
}

function squareFrame(m, x,z,X,Z,y,h,t,mat) {
  box(m,x,y,z,X,y+h,z+t,mat);
  box(m,x,y,Z-t,X,y+h,Z,mat);
  box(m,x,y,z+t,x+t,y+h,Z-t,mat);
  box(m,X-t,y,z+t,X,y+h,Z-t,mat);
}

function ovenBody() {
  const m = new Mesh();
  for (const x of [-51,51]) for (const z of [-43,34]) {
    caster(m,x,z,x<0 ? -.34 : .56);
    box(m,x-2.35,9,z-2.35,x+2.35,72,z+2.35,M.steel);
  }
  squareFrame(m,-53.5,-45.5,53.5,36.5,9,4.2,4.6,M.steel);
  squareFrame(m,-54.3,-46.4,54.3,37.5,68,4.5,4.6,M.bright);
  for (const z of [-43,34]) box(m,-1.9,12,z-1.9,2.3,69,z+1.9,M.runner);
  box(m,-2,9.2,-41,2.3,13.2,32,M.steel);
  for (let i=0; i<5; i++) {
    const y=20.2+i*9.4;
    for (const [x,s] of [[-51,1],[.2,1],[.2,-1],[51,-1]]) {
      const X=x+s*4.9;
      box(m,Math.min(x,X),y,-40.8,Math.max(x,X),y+.85,30.9,M.runner);
      if (x!==.2 || s===1) box(m,x-.55,y,-41,x+.55,y+2.8,31,M.runner);
    }
  }

  // Folded carcass, with a real opening rather than a picture on the front.
  box(m,-55,72,-47.6,55,189,-44.7,M.pearl);
  box(m,-55,72,-44.7,-50.8,189,38,M.pearl);
  box(m,31.8,72,-44.7,55,189,38,M.pearl);
  box(m,-50.8,72,-44.7,31.8,76.4,38.7,M.steel);
  box(m,-50.8,184.3,-44.7,31.8,189,38.6,M.steel);
  box(m,-55.4,71.4,-47.9,55.4,73.5,39.1,M.bright);

  // Narrow access-panel reveals and flush quarter-turn fasteners on the left.
  box(m,-55.13,74.1,-13.8,-55,187.9,-13.42,M.seam);
  box(m,-55.15,74.1,-13.42,-55,187.9,-12.95,M.bright);
  for (const y of [88.5,143.5,177.5]) {
    turned(m,[-55.1,y,-18],[-1,0,0],[[0,1.36,M.pewter],[.32,1.14,M.bright]],12);
    box(m,-55.46,y-.16,-18.68,-55.42,y+.16,-17.32,M.seam);
  }

  const Y=76.45, H=184.25;
  const wall=[[-50.7,37.6],[-50.7,-35.2],[-42.8,-43.1],[24.1,-43.1],
    [31.7,-35.1],[31.7,37.6]];
  for (let i=1;i<wall.length;i++) {
    const [x,z]=wall[i-1], [X,Z]=wall[i];
    m.face([[x,Y,z],[X,Y,Z],[X,H,Z],[x,H,z]], M.liner,[-(x+X)*.5,0,16-(z+Z)*.5]);
  }
  for(const x of [-48,28]) {
    for(let i=0;i<10;i++) box(m,x-1,84+i*9.3,-37,x+1.3,86+i*9.3,30,M.gold);
  }
  box(m,-45,80,-42.9,26,181,-42.2,M.baffle);
  for(let i=0;i<14;i++) box(m,-39,89+i*6,-42,19,90+i*6,-40,M.recess);
  box(m,-48,81,-25,-46.7,179,-22,M.lamp);
  box(m,-55.5,184,-49,56,193.5,43,M.pearl);
  box(m,-58,191,-49.5,58,205,51,M.hood);
  box(m,-56,190,40,57,192,51.5,M.pewter);
  box(m,-53,204,-46,53,205.5,45,M.bright);
  turned(m,[5,204.8,-27],[0,1,0],[[0,13,M.seam],[5,12.8,M.black],[7,11,M.pewter]],24);
  // Display column, illuminated indicators and panel fasteners.
  plate(m,34,75,53,183,1.6,38,39.7,M.black,M.seam);
  plate(m,36.2,143,51.3,166,.8,39.7,41,M.steel);
  plate(m,37.8,145.5,49.8,163.5,.5,41,41.4,M.display);
  for(let i=0;i<4;i++) box(m,39.2,148+i*3.5,41.45,48.4-i*.55,149+i*3.5,41.65,i===3?M.ice:M.lamp);
  for(const [y,mat] of [[126,M.pilot],[120,M.handle]]) {
    turned(m,[44,y,40],[0,0,1],[[0,1.7,M.seam],[.6,1.5,mat],[.9,1.25,mat]],10);
  }
  return m;
}
function ovenDoor(){
  const m=new Mesh(),x=-52,X=31.5,y=74,Y=185,z=40,Z=44;
  box(m,x,y,z,X,y+6,Z,M.black); box(m,x,Y-7,z,X,Y,Z,M.black);
  box(m,x,y+6,z,x+6,Y-7,Z,M.black); box(m,X-5.8,y+6,z,X,Y-7,Z,M.black);
  plate(m,x+5.5,y+5.5,X-5.5,Y-6.5,3.5,41.1,42,M.glass);
  box(m,x+1.1,y+1.7,44.15,X-1.1,y+2.4,44.35,M.pewter);
  for(const yy of [96,167])box(m,X-1.2,yy,41,X+2.3,yy+8,44.4,M.steel);
  for(const yy of [111,131])box(m,x+.5,yy,44,x+4.6,yy+2.3,48.2,M.seam);
  plate(m,x+.1,110.5,x+4.9,134,1.4,47.2,50.1,M.handle,M.redEnd);
  return m;
}
function loaf(m,x,y,z,length){
  const sides=8,r=3.7,high=4;
  const rings=[[-length/2,.22],[-length*.39,.83],[-length*.22,1],[length*.20,1],[length*.39,.82],[length/2,.22]].map(([v,s])=>
    Array.from({length:sides+1},(_,i)=>{const a=PI*i/sides;return [x+v,y+Math.sin(a)*s*high,z+Math.cos(a)*s*r];}));
  for(let k=1;k<rings.length;k++)for(let j=0;j<sides;j++)
    m.face([rings[k-1][j],rings[k][j],rings[k][j+1],rings[k-1][j+1]],j<2||j>6?M.toasted:M.crust,[0,1,Math.cos(PI*(j+.5)/sides)]);
  for(const off of [-.17,.16]) {
    const a=x+off*length;
    m.face([[a-2,y+3.2,z+2.1],[a,y+4.15,z+.1],[a+2.5,y+3,z-2.2],[a+1,y+4.23,z],[a-.5,y+4.15,z+1]],M.crumb,[0,1,0]);
  }
}
function carriage(){
  const m=new Mesh(), base=new Mesh();
  for(const x of [-28.5,28.5])for(const z of [-23,23]){
    caster(base,x,z,x<0?.3:-.4,3.4);
    box(base,x-1.25,8.8,z-1.3,x+1.25,73.7,z+1.3,M.steel);
    box(m,x-1.1,75,z-1.15,x+1.1,172,z+1.15,M.bright);
  }
  for(const y of [11,70.6])squareFrame(base,-30,-24.5,30,24.5,y,2.4,2.4,M.steel);
  for(let i=0;i<4;i++)for(const x of [-28.5,28.5])box(base,x-1,20+i*10,-22,x+1,21.4+i*10,22,M.runner);
  for(const y of [75,169.8])squareFrame(m,-29.5,-24.3,29.5,24.3,y,2.3,2.1,M.bright);
  for(let i=0;i<8;i++){
    const y=83+i*10.35;
    for(const x of [-27.2,27.2])box(m,x-1,y-.8,-22.9,x+1,y+.8,22.9,M.steel);
    if(i===1||i===4||i===6||i===7){
      box(m,-26.8,y,-22,26.8,y+1.4,22,M.sheet);
      for(const z of [-12.5,0,12.5]) for(const x of [-12.3,12.3])loaf(m,x,y+1.45,z,21);
    }
  }
  for(const z of [-23,23])pipe(m,[[-28.5,169.7,z],[-27.5,173.9,z],[-24.5,176,z],[24.5,176,z],[27.5,173.9,z],[28.5,169.7,z]],1.25,M.bright,[0,0,1],8);
  return [base,m];
}
function sceneGeometry(){
  const meshes=[ovenBody(),ovenDoor(),...carriage()];
  return meshes.map(m=>m.seal());
}
const sun=unit([-.42,.77,.58]);
const highlight=unit([.30,.55,.76]);
function shade(s,n,view,ctx,bounds){
  const mat=s.mat;
  const lambert=Math.max(0,dot(n,sun));
  const glint=Math.pow(Math.max(0,dot(n,unit([sun[0]+view[0],sun[1]+view[1],sun[2]+view[2]]))),16);
  const reflected=Math.max(0,dot(n,highlight));
  const k=mat.kind==="lit"?1.03:.57+.36*lambert+.09*reflected+glint*.18*mat.metal;
  const rgb=(factor,add=0)=>`rgb(${mat.rgb.map(c=>Math.round(Math.min(255,c*factor+add))).join(',')})`;
  if(mat.kind==='glass') return 'rgba(113,159,152,0.21)';
  const width=bounds[2]-bounds[0],height=bounds[3]-bounds[1];
  if(mat.metal>.27 && width+height>44 && height>4 && width>3){
    const g=ctx.createLinearGradient(bounds[0],bounds[3],bounds[2],bounds[1]);
    g.addColorStop(0,rgb(k*.84));g.addColorStop(.29,rgb(k*.98));
    g.addColorStop(.52,rgb(k*1.05,7));g.addColorStop(.70,rgb(k*.94));g.addColorStop(1,rgb(k*1.02,3));return g;
  }
  return rgb(k,mat.kind==='bread'?8:0);
}
export function mountScene(container,options={}){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');canvas.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y';
  container.append(canvas);const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx){canvas.remove();return ()=>{};}
  const meshes=sceneGeometry(), stage=container.closest('.stage-art')||container;
  const section=container.closest('.hero')||container;
  const pref=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(pointer: fine)');
  let width=1,height=1,dpr=1,visible=true,alive=true,raf=0,px=0,py=0,tx=0,ty=0,stagePos=0,scrollPart=0,manual=null;
  let prior=0;
  function frame(now){
    raf=0;if(!alive||!visible||document.hidden||width<1||height<1)return;
    const t=pref.matches?1:1-Math.exp(-Math.min(75,now-prior||20)/75);prior=now;
    px+=(tx-px)*t;py+=(ty-py)*t;
    const target=manual===null?(pref.matches?0:scrollPart):manual;
    stagePos+=(target-stagePos)*t;
    if(Math.abs(target-stagePos)<.0015)stagePos=target;
    if(Math.abs(px-tx)<.0015)px=tx;if(Math.abs(py-ty)<.0015)py=ty;
    const prog=ease(stagePos);
    const yaw=-.45+px*.21+prog*.09,tilt=.205+py*.07;
    const yawC=Math.cos(yaw),yawS=Math.sin(yaw),tiltC=Math.cos(tilt),tiltS=Math.sin(tilt);
    const camera=[yawS*tiltC,tiltS,yawC*tiltC];
    const scale=Math.min(width/279,height/231);
    const centerX=width*.5-48*scale,centerY=height*.51+97*scale;
    const project=p=>[centerX+(p[0]*yawC-p[2]*yawS)*scale,centerY-(p[1]*tiltC-(p[0]*yawS+p[2]*yawC)*tiltS)*scale];
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    function shadow(x,z,rw,rh,alpha){
      const [a,b]=project([x,0,z]);ctx.save();ctx.translate(a,b);ctx.scale(rw*scale,rh*scale);
      const g=ctx.createRadialGradient(0,0,.07,0,0,1);g.addColorStop(0,`rgba(0,11,7,${alpha})`);g.addColorStop(1,'rgba(0,11,7,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    const moved=ease((prog-.16)/.84), cartMoved=Math.min(moved/.55,1);
    const rackX=105-115*cartMoved;
    const rackZ=36+42*Math.sin(moved*PI)-38*moved;
    const baseZ=36+37*cartMoved;
    const angle=(16+90*ease(prog/.70))*PI/180;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const groups=[
      {m:meshes[0],angle:0,trans:p=>p},
      {m:meshes[1],angle,trans:([x,y,z])=>[31.6+(x-31.6)*ca+(z-41)*sa,y,41-(x-31.6)*sa+(z-41)*ca]},
      {m:meshes[2],angle:0,trans:([x,y,z])=>[x+rackX,y,z+baseZ]},
      {m:meshes[3],angle:0,trans:([x,y,z])=>[x+rackX,y+2*moved,z+rackZ]}
    ];
    shadow(-1,2,95,15,.54);shadow(rackX,baseZ,48,8,.43);
    function drawGroup(g){
      const m=g.m, c=Math.cos(g.angle),s=Math.sin(g.angle);
      const eyeLocal=[c*camera[0]-s*camera[2],camera[1],s*camera[0]+c*camera[2]];
      const coords=m.v.map(p=>project(g.trans(p)));
      const paints=new Map();
      function poly(p){
        const f=p.s,n=f.n;
        if(dot(n,eyeLocal)<.0001)return;
        const co=p.i.map(i=>coords[i]);let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
        ctx.beginPath();ctx.moveTo(...co[0]);
        for(let k=0;k<co.length;k++){const [u,v]=co[k];if(k)ctx.lineTo(u,v);x=Math.min(x,u);X=Math.max(X,u);y=Math.min(y,v);Y=Math.max(Y,v);}
        ctx.closePath();
        if(!paints.has(f)){
          const nn=[c*n[0]+s*n[2],n[1],-s*n[0]+c*n[2]];
          let bounds=[x,y,X,Y];
          if(f.i.length===4 && f.area>120){const points=f.i.map(i=>coords[i]);bounds=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];}
          paints.set(f,shade(f,nn,camera,ctx,bounds));
        }
        ctx.fillStyle=paints.get(f);ctx.fill();
        if(f.mat.kind!=='glass' && f.area>5){ctx.strokeStyle=paints.get(f);ctx.lineWidth=.37;ctx.stroke();}
      }
      function traverse(node){
        if(!node)return;
        if(node.leaf){node.leaf.slice().sort((a,b)=>dot(a.center,eyeLocal)-dot(b.center,eyeLocal)).forEach(poly);return;}
        const facing=dot(node.plane.n,eyeLocal)>0;
        traverse(facing?node.back:node.front);node.on.forEach(poly);traverse(facing?node.front:node.back);
      }
      traverse(m.tree);
    }
    drawGroup(groups[0]);
    if(prog>.58){drawGroup(groups[3]);drawGroup(groups[2]);drawGroup(groups[1]);}
    else{drawGroup(groups[1]);drawGroup(groups[2]);drawGroup(groups[3]);}
    if(px!==tx||py!==ty||stagePos!==target)request();
  }
  function request(){if(!raf&&alive&&visible&&!document.hidden)raf=requestAnimationFrame(frame);}
  function resize(){const r=container.getBoundingClientRect();width=r.width;height=r.height;dpr=Math.min(devicePixelRatio||1,1.7);canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));request();}
  function pointer(e){if(!fine.matches||pref.matches)return;const r=container.getBoundingClientRect();tx=Math.max(-1,Math.min(1,2*(e.clientX-r.left)/r.width-1));ty=Math.max(-1,Math.min(1,1-2*(e.clientY-r.top)/r.height));request();}
  function leave(){tx=ty=0;request();}
  function scroll(){const r=section.getBoundingClientRect(),header=document.querySelector('header');const top=header?header.offsetHeight:0;const next=sat((top-r.top)/Math.max(200,r.height*.75));if(Math.abs(next-scrollPart)>.002){manual=null;scrollPart=next;request();}}
  function explicit(e){manual=sat(Number(e.detail)||0);request();}
  function preference(){tx=ty=px=py=0;request();}
  const obs=new ResizeObserver(resize);obs.observe(container);
  const intersection=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible)request();},{rootMargin:'30px'});intersection.observe(container);
  stage.addEventListener('pointermove',pointer);stage.addEventListener('pointerleave',leave);stage.addEventListener('oven-stage',explicit);
  window.addEventListener('scroll',scroll,{passive:true});pref.addEventListener('change',preference);document.addEventListener('visibilitychange',request);
  resize();scroll();
  return ()=>{alive=false;cancelAnimationFrame(raf);obs.disconnect();intersection.disconnect();stage.removeEventListener('pointermove',pointer);stage.removeEventListener('pointerleave',leave);stage.removeEventListener('oven-stage',explicit);window.removeEventListener('scroll',scroll);pref.removeEventListener('change',preference);document.removeEventListener('visibilitychange',request);canvas.remove();};
}
