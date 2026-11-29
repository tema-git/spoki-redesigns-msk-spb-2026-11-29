// X runs along the grandstand, Y is up, +Z is the front of the first tread.
// All dimensions below belong to the illustration, not to a product specification.
const PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = x => (x = clamp(x), x * x * (3 - 2 * x));
const phase = (x, a, b) => ease((x - a) / (b - a));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const UP = [0, 1, 0];

function finishMaterial(rgb, roughness, metal = 0) {
  return [(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, roughness, metal];
}

const paint = {
  back: finishMaterial(0x1466dc, .27),
  pan: finishMaterial(0x146bdf, .30),
  blueReverse: finishMaterial(0x1055bc, .37),
  blueEar: finishMaterial(0x1558b5, .41),
  tread: finishMaterial(0x373e46, .86, .03),
  riser: finishMaterial(0x2e363f, .68, .12),
  inset: finishMaterial(0x202932, .83),
  graphite: finishMaterial(0x40505c, .55, .43),
  post: finishMaterial(0x788997, .47, .67),
  brace: finishMaterial(0x99a8b3, .44, .72),
  alu: finishMaterial(0xb8c4cc, .34, .78),
  rail: finishMaterial(0xb6c2ca, .26, .85),
  joint: finishMaterial(0x7e909e, .37, .73),
  bolt: finishMaterial(0xcad3d8, .28, .80),
  tyre: finishMaterial(0x262c31, .83),
  bearing: finishMaterial(0x53616b, .54, .55)
};

const ROWS = 6;
const RUN = .755;
const RISE = .335;
const PITCH = .576;
const AISLE = 1.035;
const MARGIN = .155;
const WIDTH = 11 * PITCH + AISLE + MARGIN * 2;
const HALF = WIDTH / 2;
const AISLE_L = -HALF + MARGIN + 8 * PITCH;
const AISLE_R = AISLE_L + AISLE;
const REAR = -(ROWS - 1) * RUN / 2;
const heightOf = i => .304 + RISE * i;
const halfOf = i => HALF - (ROWS - 1 - i) * .006;
const openZ = i => REAR + (ROWS - 1 - i) * RUN;
const seats = Array.from({ length: 11 }, (_, i) =>
  -HALF + MARGIN + (i + .5) * PITCH + (i >= 8 ? AISLE : 0)
);

// Indexed, closed solids. The GPU and the independent software renderer use
// exactly the same construction and joint transforms.
class MeshBuilder {
  constructor() {
    this.v = [];
    this.i = [];
  }
  vertex(p, n, m) {
    const id = this.v.length / 11;
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], m[0], m[1], m[2], m[3], m[4]);
    return id;
  }
  face(points, m, normal) {
    const n = normal || unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    const a = this.v.length / 11;
    for (const p of points) this.vertex(p, n, m);
    for (let j = 1; j + 1 < points.length; ++j) this.i.push(a, a + j, a + j + 1);
  }
  stripQuad(a, b, c, d) {
    this.i.push(a, b, c, a, c, d);
  }
  finish() {
    return { v: new Float32Array(this.v), i: new Uint16Array(this.i) };
  }
}

function solid(m, centre, a, b, c, mat) {
  const p = [];
  for (const k of [-1, 1]) {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.push([
        centre[0] + i * a[0] + j * b[0] + k * c[0],
        centre[1] + i * a[1] + j * b[1] + k * c[1],
        centre[2] + i * a[2] + j * b[2] + k * c[2]
      ]);
    }
  }
  for (const f of [[4, 5, 6, 7], [0, 3, 2, 1], [0, 4, 7, 3], [1, 2, 6, 5], [3, 7, 6, 2], [0, 1, 5, 4]]) {
    m.face(f.map(i => p[i]), mat);
  }
}

function box(m, x0, y0, z0, x1, y1, z1, mat) {
  solid(m, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    [(x1 - x0) / 2, 0, 0], [0, (y1 - y0) / 2, 0], [0, 0, (z1 - z0) / 2], mat);
}

function beam(m, a, b, width, depth, mat) {
  const d = unit(sub(b, a));
  const x = unit(cross(Math.abs(d[1]) > .985 ? [0, 0, 1] : UP, d));
  solid(m, mul(add(a, b), .5), mul(x, width / 2), mul(cross(d, x), depth / 2), mul(sub(b, a), .5), mat);
}

// Extruded chamfered section, used for pressed treads and aluminium nosings.
function section(m, left, right, yz, mat) {
  let area = 0;
  for (let j = 0; j < yz.length; j++) {
    const a = yz[j], b = yz[(j + 1) % yz.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const path = area < 0 ? yz.slice().reverse() : yz;
  const a = path.map(p => [left, p[0], p[1]]);
  const b = path.map(p => [right, p[0], p[1]]);
  m.face(a.slice().reverse(), mat, [-1, 0, 0]);
  m.face(b, mat, [1, 0, 0]);
  for (let j = 0; j < a.length; j++) {
    const k = (j + 1) % a.length;
    m.face([a[j], a[k], b[k], b[j]], mat);
  }
}

function pipe(m, path, radius, material, sides, ref) {
  const rings = [], normals = [], coords = [];
  const first = unit(sub(path[1], path[0]));
  ref = ref || (Math.abs(first[1]) > .92 ? [0, 0, 1] : UP);
  for (let j = 0; j < path.length; j++) {
    const prev = j ? unit(sub(path[j], path[j - 1])) : first;
    const next = j + 1 < path.length ? unit(sub(path[j + 1], path[j])) : prev;
    const t = unit(add(prev, next));
    const a = unit(sub(ref, mul(t, dot(ref, t))));
    const b = cross(t, a);
    const ring = [], points = [];
    for (let k = 0; k < sides; k++) {
      const angle = k * 2 * PI / sides;
      const n = add(mul(a, Math.cos(angle)), mul(b, Math.sin(angle)));
      const p = add(path[j], mul(n, radius));
      ring.push(m.vertex(p, n, material));
      points.push(p);
    }
    if (j) {
      const old = rings[j - 1];
      for (let k = 0; k < sides; k++) {
        const h = (k + 1) % sides;
        m.stripQuad(old[k], old[h], ring[h], ring[k]);
      }
    }
    rings.push(ring);
    coords.push(points);
    normals.push(t);
  }
  m.face(coords[0].slice().reverse(), material, mul(normals[0], -1));
  m.face(coords[coords.length - 1], material, normals[normals.length - 1]);
}

const pin = (m, x, y, z, length, r, mat, n) =>
  pipe(m, [[x - length / 2, y, z], [x + length / 2, y, z]], r, mat, n, UP);

// Two continuous mould faces and a radiused return around their shared outline.
// The rim normals turn through 180 degrees; the highlight isn't a painted stripe.
function mould(m, sample, nx, ny, radius, rounds, frontMat, rearMat) {
  const front = [], back = [], points = [], normals = [];
  const e = .0005;
  for (let j = 0; j <= ny; j++) {
    const v = 2 * j / ny - 1;
    for (let i = 0; i <= nx; i++) {
      const u = 2 * i / nx - 1;
      const p = sample(u, v);
      const n = unit(cross(
        sub(sample(u + e, v), sample(u - e, v)),
        sub(sample(u, v + e), sample(u, v - e))
      ));
      points.push(p);
      normals.push(n);
      front.push(m.vertex(add(p, mul(n, radius)), n, frontMat));
      back.push(m.vertex(sub(p, mul(n, radius)), mul(n, -1), rearMat));
    }
  }
  const stride = nx + 1;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * stride + i, b = a + 1, c = b + stride, d = a + stride;
    m.stripQuad(front[a], front[b], front[c], front[d]);
    m.stripQuad(back[d], back[c], back[b], back[a]);
  }
  const loop = [];
  for (let i = 0; i <= nx; i++) loop.push(i);
  for (let j = 1; j <= ny; j++) loop.push(j * stride + nx);
  for (let i = nx - 1; i >= 0; i--) loop.push(ny * stride + i);
  for (let j = ny - 1; j > 0; j--) loop.push(j * stride);
  const len = loop.length;
  const out = loop.map((id, k) => {
    const t = add(
      unit(sub(points[id], points[loop[(k + len - 1) % len]])),
      unit(sub(points[loop[(k + 1) % len]], points[id]))
    );
    return unit(cross(t, normals[id]));
  });
  let old = loop.map(id => front[id]);
  for (let s = 1; s <= rounds; s++) {
    const angle = PI * s / rounds;
    const ring = loop.map((id, j) => {
      if (s === rounds) return back[id];
      const n = add(mul(normals[id], Math.cos(angle)), mul(out[j], Math.sin(angle)));
      return m.vertex(add(points[id], mul(n, radius)), n, s / rounds < .65 ? frontMat : rearMat);
    });
    for (let k = 0; k < len; k++) {
      const h = (k + 1) % len;
      m.stripQuad(old[k], ring[k], ring[h], old[h]);
    }
    old = ring;
  }
}

function seatTools(fine) {
  const shells = new MeshBuilder(), backs = new MeshBuilder(), links = new MeshBuilder();
  const n = fine ? 12 : 8;
  for (const x of seats) {
    // Waterfall lip, depressed pan, and thicker, upturned side cheeks.
    mould(shells, (u, v) => {
      const uu = u * u, vv = v * v;
      return [
        x + .239 * u * (1 - .154 * vv * vv * vv + .015 * v),
        -.021 + .028 * vv + .019 * uu + .036 * uu * uu * (1 - .58 * vv) + .009 * v,
        -.208 * v * (1 - .137 * uu * uu * uu) + .009
      ];
    }, fine ? 12 : 8, fine ? 10 : 6, .0105, fine ? 5 : 3, paint.pan, paint.blueReverse);

    // The back is a separate, swept shell: narrow heel, rounded shoulders,
    // crowned top, lumbar swell, shallow tooling recess and a concave face.
    mould(backs, (u, v) => {
      const t = (v + 1) / 2, a = Math.abs(u), s = Math.sin(PI * t);
      return [
        x + u * (.204 + .032 * t + .014 * s) * (1 - .133 * Math.pow(Math.abs(v), 7)),
        .018 + .437 * t - .038 * Math.pow(a, 4) * Math.pow(t, 4)
          + .027 * Math.pow(a, 4) * Math.pow(1 - t, 4),
        -.083 * t + .024 * Math.sin(1.57 * PI * t)
          + .050 * Math.pow(a, 2.3) * (.63 + .37 * s)
          - .0055 * Math.exp(-Math.pow((t - .815) / .082, 2)) * (1 - ease((a - .35) / .42))
      ];
    }, fine ? 14 : 8, fine ? 12 : 7, .014, fine ? 6 : 4, paint.back, paint.blueReverse);

    // Stamped saddle, two hinge ears, and parallel links (not a chair pedestal).
    box(shells, x - .146, -.047, -.132, x + .146, -.035, .103, paint.graphite);
    for (const sign of [-1, 1]) {
      const sx = x + sign * .132;
      beam(shells, [sx, -.036, -.117], [sx, .043, -.207], .019, .035, paint.joint);
      box(backs, sx - .017, -.008, -.014, sx + .017, .051, .010, paint.blueEar);
      pin(backs, sx, .003, 0, .043, .021, paint.bearing, n);
      pin(backs, sx + sign * .022, .003, 0, .006, .0105, paint.bolt, fine ? 8 : 6);
      beam(links, [sx, 0, 0], [sx, .121, .041], .018, .031, paint.graphite);
      pin(links, sx, 0, 0, .031, .019, paint.joint, 8);
    }
  }
  return { shells: shells.finish(), backs: backs.finish(), links: links.finish() };
}

function tread(m, left, right, y, rear, front, thick, material) {
  section(m, left, right, [
    [y - thick, rear + .005], [y - thick, front - .012], [y - thick + .010, front],
    [y - .010, front], [y, front - .009], [y, rear], [y - thick + .007, rear]
  ], material);
}

function nosing(m, l, r, y, z) {
  section(m, l, r, [
    [y - .025, z - .003], [y - .024, z + .003], [y - .008, z + .003],
    [y + .003, z - .007], [y + .003, z - .039], [y - .001, z - .040]
  ], paint.alu);
}

function stairGrip(m, l, r, y, z) {
  for (const d of [.053, .075, .097]) {
    box(m, l + .023, y + .0005, z - d - .006, r - .023, y + .003, z - d, paint.inset);
  }
}

function wheel(m, x, z, outer, fine) {
  const n = fine ? 16 : 10;
  pin(m, x, .064, z, .049, .064, paint.tyre, n);
  pin(m, x, .064, z, .053, .039, paint.bearing, n);
  for (const s of [-1, 1]) {
    const sx = x + s * .033;
    box(m, sx - .006, .060, z - .022, sx + .006, .139, z + .023, paint.post);
  }
  if (outer) pin(m, x, .066, z, .083, .016, paint.bolt, 8);
}

function frame(i, fine) {
  const m = new MeshBuilder();
  const x = halfOf(i), y = heightOf(i);
  tread(m, -x, x, y, -.38, .38, .07, paint.tread);
  box(m, -x + .012, y - .18, .30, x - .012, y - .057, .366, paint.riser);
  nosing(m, -x, x, y, .38);
  tread(m, AISLE_L + .013, AISLE_R - .013, y + RISE * .49, -.35, .002, .064, paint.tread);
  box(m, AISLE_L+.025, y, -.055, AISLE_R-.025,y + RISE*.49-.04,-.008,paint.graphite);
  nosing(m,AISLE_L+.013,AISLE_R-.013,y+RISE*.49,.002);
  stairGrip(m,AISLE_L+.013,AISLE_R-.013,y+RISE*.49,.002);
  for (const k of [-1, 1]) {
    const edge=k*(x - .14 - (ROWS-1-i)*.069);
    box(m,edge-.041, .126,-.31,edge+.041,.19,.31,paint.graphite);
    wheel(m,edge,-.235,true,fine); wheel(m,edge,.235,true,fine);
    for (const z of [-.26,.23]) {
      box(m,edge-.038,.17,z-.025,edge+.038,y-.06,z+.025,paint.post);
    }
    beam(m,[edge,.18,-.245],[edge,y-.06,.244],.024,.029,paint.brace);
    beam(m,[edge,.18,.244],[edge,y-.06,-.245],.024,.029,paint.brace);
    box(m,k*x-.015,y-.08,-.37,k*x+.015,y-.034,.365,paint.alu);
  }
  if (i>1) {
    for (const k of [-1,1]) {
      beam(m,[k*(x-.19),.18,-.26],[k*1.24,y-.07,-.26],.035,.035,paint.brace);
      beam(m,[k*1.24,.18,-.26],[k*(x-.19),y-.07,-.26],.035,.035,paint.brace);
      box(m,k*1.24-.025,.16,-.29,k*1.24+.025,y-.065,-.235,paint.post);
    }
  }
  return m.finish();
}

function railing(row) {
  const m=new MeshBuilder();
  const x=halfOf(row)-.035, height=.70;
  for (const k of [-1,1]) {
    const edge=k*x;
    for (const z of [-.285,.268]) pipe(m,[[edge,0,z],[edge,height,z]],.015,paint.rail,8,[1,0,0]);
    for (const h of [height,.37]) pipe(m,[[edge,h,-.31],[edge,h,.29]],.015,paint.rail,8,[1,0,0]);
  }
  if(row===ROWS-1) {
    for(let i=0;i<=8;i++) {
      const pos=mix(-x,x,i/8);
      pipe(m,[[pos,0,-.33],[pos,height+.12,-.33]],.016,paint.rail,8,[0,0,1]);
    }
    for (const h of [.41,height+.12]) pipe(m,[[-x,h,-.33],[x,h,-.33]],.017,paint.rail,8,UP);
  }
  return m.finish();
}

const projectionVertex = `
  vec3 p=vec3(aPos.x, aPos.y*uPose.w*uRot.x-aPos.z*uRot.y, aPos.y*uPose.w*uRot.y+aPos.z*uRot.x)+uPose.xyz;
  vec3 q=p-uCenter;
  gl_Position=vec4(dot(q,uRight)*uScale.x,dot(q,uUp)*uScale.y,-dot(q,uView)*.07,1.);
`;
function program(gl,vertex,fragment) {
  const shaders=[];
  for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    shaders.push(s);
  }
  const result=gl.createProgram();shaders.forEach(s=>gl.attachShader(result,s));gl.linkProgram(result);
  shaders.forEach(s=>gl.deleteShader(s));
  if(!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
  return result;
}

function makeGPU(gl){
  const main=program(gl,`attribute vec3 aPos,aNormal,aColor;attribute vec2 aFinish;
    uniform vec3 uRight,uUp,uView,uCenter;uniform vec2 uScale,uRot;uniform vec4 uPose;
    varying vec3 vNormal,vColor;varying vec2 vFinish;varying float vHeight;
    void main(){${projectionVertex}vNormal=vec3(aNormal.x,aNormal.y*uRot.x-aNormal.z*uRot.y,aNormal.y*uRot.y+aNormal.z*uRot.x);vColor=aColor;vFinish=aFinish;vHeight=p.y;}`,
   `precision highp float; varying vec3 vNormal,vColor; varying vec2 vFinish; varying float vHeight;uniform vec3 uView;
    void main(){vec3 n=normalize(vNormal),l=normalize(vec3(-.45,.83,.57)),rim=normalize(vec3(.60,.65,-.65)),h=normalize(l+uView);
    float diffuse=.63+max(0.,dot(n,l))*.36+max(0.,dot(n,rim))*.15+n.y*.07;
    float shine=pow(max(0.,dot(n,h)),mix(62.,9.,vFinish.x))*(.18+.24*vFinish.y);
    vec3 rgb=vColor*diffuse+vec3(shine)+vec3(.025,.033,.042)*max(0.,dot(n,rim));
    gl_FragColor=vec4(rgb*mix(.79,1.,smoothstep(.0,1.4,vHeight)),1.);}`);
  const shadow=program(gl,`attribute vec3 aPos;uniform vec3 uRight,uUp,uView,uCenter;uniform vec2 uScale;uniform vec4 uShade;varying vec2 uv;
    void main(){uv=aPos.xz;vec3 p=vec3(aPos.x*uShade.x,0.,aPos.z*uShade.y+uShade.z)-uCenter;gl_Position=vec4(dot(p,uRight)*uScale.x,dot(p,uUp)*uScale.y,.85,1.);}`,
   `precision highp float;varying vec2 uv;void main(){vec2 d=max(abs(uv)-vec2(.71,.66),0.);float a=.18*(1.-smoothstep(0.,.32,length(d)));gl_FragColor=vec4(.15,.24,.31,a);}`);
  const buffers=[];
  function upload(mesh){
    const v=gl.createBuffer(),ix=gl.createBuffer();buffers.push(v,ix);
    gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,mesh.v,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ix);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.i,gl.STATIC_DRAW);
    return {v,ix,n:mesh.i.length};
  }
  const seat=seatTools(false);
  for(const k of Object.keys(seat))seat[k]=upload(seat[k]);
  const frames=Array.from({length:ROWS},(_,i)=>upload(frame(i,false)));
  const rails=Array.from({length:ROWS},(_,i)=>upload(railing(i)));
  const ground=gl.createBuffer();buffers.push(ground);
  gl.bindBuffer(gl.ARRAY_BUFFER,ground);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,0,-1,1,0,-1,-1,0,1,1,0,1]),gl.STATIC_DRAW);
  function locations(prog,attrs,uniforms){
    const a={};for (const k of attrs)a[k]=gl.getAttribLocation(prog,k);
    for(const k of uniforms)a[k]=gl.getUniformLocation(prog,k);return a;
  }
  const common=['uRight','uUp','uView','uCenter','uScale'];
  const M=locations(main,['aPos','aNormal','aColor','aFinish'],[...common,'uRot','uPose']);
  const S=locations(shadow,['aPos'],[...common,'uShade']);
  function camera(u,c){gl.uniform3fv(u.uRight,c.right);gl.uniform3fv(u.uUp,c.up);if(u.uView)gl.uniform3fv(u.uView,c.view);gl.uniform3fv(u.uCenter,c.center);gl.uniform2fv(u.uScale,c.scale);}
  function draw(mesh,x,y,z,angle=0,stretch=1){
    gl.uniform4f(M.uPose,x,y,z,stretch);gl.uniform2f(M.uRot,Math.cos(angle),Math.sin(angle));
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.v);
    for(const [at,count,offset] of [[M.aPos,3,0],[M.aNormal,3,12],[M.aColor,3,24],[M.aFinish,2,36]]){
      gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,count,gl.FLOAT,false,44,offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ix);gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_SHORT,0);
  }
  return {
    draw(c,poses,open){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(shadow);camera(S,c);gl.uniform4f(S.uShade,HALF*1.30,mix(.65,2.85,open),mix(REAR+.17,-.05,open),0);
      for(const at of [M.aPos,M.aNormal,M.aColor,M.aFinish])gl.disableVertexAttribArray(at);
      gl.bindBuffer(gl.ARRAY_BUFFER,ground);gl.enableVertexAttribArray(S.aPos);gl.vertexAttribPointer(S.aPos,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.disableVertexAttribArray(S.aPos);gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(main);camera(M,c);
      poses.forEach((p,i)=>{
        draw(frames[i],0,0,p.z);
        draw(rails[i],0,p.y,p.z,0,p.rail);
        draw(seat.links,0,p.y+.018,p.z-.12,0,p.chair);
        draw(seat.shells,0,p.y+.035+.122*p.chair,p.z-.06);
        draw(seat.backs,0,p.y+.064+.122*p.chair,p.z-.25,p.angle);
      });
    },
    release(){buffers.forEach(x=>gl.deleteBuffer(x));[main,shadow].forEach(x=>gl.deleteProgram(x));}
  };
}

// Lightweight sorted projection for browsers where WebGL is unavailable.
function makeSoftware(ctx,canvas){
  return {release(){},draw(c,poses){
    const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
    function project(p){const q=sub(p,c.center);return [(1+dot(q,c.right)*c.scale[0])*w/2,(1-dot(q,c.up)*c.scale[1])*h/2];}
    const polys=[];
    const shadowO=project([0,0,(poses[0].z+poses[ROWS-1].z)*.5]);
    ctx.save();ctx.translate(shadowO[0],shadowO[1]);ctx.rotate(.155);ctx.scale(w*.40,Math.max(7,h*(.045+.075*poses[0].chair)));
    const shade=ctx.createRadialGradient(0,0,.2,0,0,1);
    shade.addColorStop(0,'rgba(32,58,77,.22)');shade.addColorStop(1,'rgba(32,58,77,0)');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    let layer=0,part=0;
    function face(points,color,stroke,width){polys.push({points:points.map(project),color,stroke,width,layer,part,d:points.reduce((sum,p)=>sum+dot(p,c.view),0)/points.length});}
    function wire(a,b,col,weight=.0025){face([a,b],null,col,Math.max(1,w*weight));}
    for(let i=ROWS-1;i>=0;i--){
      const {y,z,chair,angle,rail}=poses[i],x=halfOf(i);layer=ROWS-i;part=1;
      face([[-x,y,z-.37],[x,y,z-.37],[x,y,z+.37],[-x,y,z+.37]],'#48515c');
      face([[-x,y-.145,z+.37],[x,y-.145,z+.37],[x,y,z+.37],[-x,y,z+.37]],'#2b3744','#a4b8c7',w*.0013);
      face([[AISLE_L,y+.16,z],[AISLE_R,y+.16,z],[AISLE_R,y+.16,z-.34],[AISLE_L,y+.16,z-.34]],'#7c899a');
      part=0;
      for(const sign of [-1,1]){
        const ex=x*sign;
        for(const dz of [-.27,.25])wire([ex,.07,z+dz],[ex,y+.69*rail,z+dz],'#8395a3');
        wire([ex,.1,z-.27],[ex,y-.05,z+.25],'#6d8392');wire([ex,.1,z+.25],[ex,y-.05,z-.27],'#6d8392');
        wire([ex,y+.69*rail,z-.27],[ex,y+.69*rail,z+.25],'#8a9dad');
        wire([ex,y+.34*rail,z-.27],[ex,y+.34*rail,z+.25],'#7a909e');
      }
      part=2;
      for(const sx of seats){
        const sy=y+.035+.122*chair,sz=z-.06,bz=sz-.19;
        face([[sx-.19,sy,sz+.16],[sx+.19,sy,sz+.16],[sx+.226,sy+.025,sz+.1],[sx+.206,sy+.02,bz],[sx-.206,sy+.02,bz],[sx-.226,sy+.025,sz+.1]],'#2479de','#165ba8',w*.0009);
        const pt=(dx,dy,dz)=>[sx+dx,sy+.03+dy*Math.cos(angle)-dz*Math.sin(angle),bz+dy*Math.sin(angle)+dz*Math.cos(angle)];
        face([pt(-.17,.015,0),pt(.17,.015,0),pt(.222,.34,-.04),pt(.19,.422,-.07),pt(-.19,.422,-.07),pt(-.222,.34,-.04)],'#2166cc','#1253ad',w*.0014);
      }
    }
    polys.sort((a,b)=>a.layer-b.layer||a.part-b.part||a.d-b.d).forEach(o=>{
      ctx.beginPath();o.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      if(o.color){ctx.closePath();ctx.fillStyle=o.color;ctx.fill();}
      if(o.stroke){ctx.strokeStyle=o.stroke;ctx.lineWidth=o.width;ctx.lineJoin='round';ctx.stroke();}
    });
  }};
}

export function mountScene(container) {
  let canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  container.append(canvas);
  let renderer;
  try {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true,preserveDrawingBuffer:false});
    if(!gl)throw Error('software');
    renderer=makeGPU(gl);
  } catch {
    const replacement=document.createElement('canvas');replacement.setAttribute('aria-hidden','true');canvas.replaceWith(replacement);canvas=replacement;
    renderer=makeSoftware(canvas.getContext('2d'),canvas);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), fine=matchMedia('(hover: hover) and (pointer: fine)');
  let width=1,height=1,frameId=0,visible=true,dead=false;
  let goal=container.dataset.open==='false'?0:1, openness=goal, tx=0,ty=0,px=0,py=0,scroll=0,last=0;
  function render(now){
    frameId=0;if(dead||!visible)return;
    const dt=last?Math.min(.075,Math.max(.001,(now-last)/1000)):1/60;last=now;
    const f=reduced.matches?1:1-Math.exp(-dt*7.6);
    openness=mix(openness,goal,f);px=mix(px,tx,f);py=mix(py,ty,f);
    if(Math.abs(openness-goal)<.001)openness=goal;
    const yaw=.52+px*.16+scroll*.08,elev=.415-py*.085+scroll*.055;
    const right=[Math.cos(yaw),0,-Math.sin(yaw)],view=[Math.sin(yaw)*Math.cos(elev),Math.sin(elev),Math.cos(yaw)*Math.cos(elev)];
    const up=cross(view,right);
    const motion=ease(openness);
    const poses=Array.from({length:ROWS},(_,i)=>{
      const slide=i===ROWS-1?1:phase(motion, i*.018,.84+i*.018);
      const chair=phase(motion,.35+i*.017,1);
      return {z:mix(REAR+(ROWS-1-i)*.057,openZ(i),slide),y:heightOf(i),chair,angle:(1-chair)*1.47,rail:i===ROWS-1?1:.09+.91*chair};
    });
    // Fit the actual projected extents, including the upper rail and the feet.
    // A fixed reference scale keeps the change in occupied floor area legible.
    function bounds(reference) {
      let xMin=Infinity,xMax=-Infinity,yMin=Infinity,yMax=-Infinity;
      poses.forEach((pose,i)=>{
        const z=reference?openZ(i):pose.z;
        const top=pose.y+(i===ROWS-1?.87:.72)*(reference?1:pose.rail);
        for(const side of [-HALF-.04,HALF+.04])for(const depth of [z-.42,z+.44])for(const y of [.0,top]){
          const point=[side,y,depth],x2=dot(point,right),y2=dot(point,up);
          xMin=Math.min(xMin,x2);xMax=Math.max(xMax,x2);yMin=Math.min(yMin,y2);yMax=Math.max(yMax,y2);
        }
      });
      return {xMin,xMax,yMin,yMax};
    }
    const ref=bounds(true),cur=openness===1?ref:bounds(false);
    const factor=Math.min(width*.96/(ref.xMax-ref.xMin),height*.925/(ref.yMax-ref.yMin));
    const center=add(mul(right,(cur.xMin+cur.xMax)/2),mul(up,(cur.yMin+cur.yMax)/2));
    const camera={right,view,up,center,scale:[2*factor/width,2*factor/height]};
    renderer.draw(camera,poses,motion);
    if(Math.abs(openness-goal)+Math.abs(tx-px)+Math.abs(ty-py)>.002)wake();
  }
  function wake(){if(!frameId&&!dead&&visible)frameId=requestAnimationFrame(render);}
  function size(){
    width=Math.max(1,container.clientWidth);height=Math.max(1,container.clientHeight);
    const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);wake();
  }
  function pointer(e){
    if(!fine.matches||reduced.matches)return;
    const r=container.getBoundingClientRect();tx=clamp((e.clientX-r.left)/width,0,1)*2-1;ty=clamp((e.clientY-r.top)/height,0,1)*2-1;wake();
  }
  function leave(){tx=ty=0;wake();}
  function scrolled(){scroll=reduced.matches?0:clamp(window.scrollY/Math.max(height,320));if(visible)wake();}
  function preference(){if(reduced.matches){tx=ty=px=py=0;openness=goal;}scrolled();}
  function position(e){if(typeof e.detail?.open==='boolean'){goal=e.detail.open?1:0;wake();}}
  const resize=new ResizeObserver(size);resize.observe(container);
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){last=0;scrolled();wake();}});observer.observe(container);
  container.addEventListener('pointermove',pointer);container.addEventListener('pointerleave',leave);container.addEventListener('stand-position',position);
  window.addEventListener('scroll',scrolled,{passive:true});reduced.addEventListener('change',preference);
  size();scrolled();
  return ()=>{dead=true;cancelAnimationFrame(frameId);resize.disconnect();observer.disconnect();renderer.release();canvas.remove();
    container.removeEventListener('pointermove',pointer);container.removeEventListener('pointerleave',leave);container.removeEventListener('stand-position',position);
    window.removeEventListener('scroll',scrolled);reduced.removeEventListener('change',preference);};
}

