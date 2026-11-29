const TAU = Math.PI * 2;
const O = [0, 0, 0], UP = [0, 1, 0], X = [1, 0, 0];
const SATIN = 0, CHROME = 1, TURNED = 2, INOX = 3, BLUE = 4, ICE = 5;
const RUBBER = 6, BELT = 7, GLASS = 8, WATER = 9, SHADOW = 10;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const add = (p, v, k = 1) => [p[0] + k*v[0], p[1] + k*v[1], p[2] + k*v[2]];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = v => {
  const k = 1 / (Math.hypot(...v) || 1);
  return [k*v[0], k*v[1], k*v[2]];
};
const polar = (r, a, y) => [r*Math.cos(a), y, r*Math.sin(a)];
const smooth = (a, b, x) => {
  const t = clamp((x-a)/(b-a));
  return t*t*(3-2*t);
};
const LIGHT = unit([-.53, .85, .38]);

function mesh() { return { v: [], i: [] }; }

function vertex(m, p, n, material) {
  const i = m.v.length / 7;
  m.v.push(...p, ...n, material);
  return i;
}

function face(m, points, material) {
  const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  const first = m.v.length / 7;
  for (const p of points) vertex(m, p, n, material);
  for (let j = 2; j < points.length; j++) m.i.push(first, first+j-1, first+j);
}

function stitch(m, lo, hi, count) {
  for (let j = 0; j < count; j++) {
    const k = (j+1) % count;
    m.i.push(lo+j, hi+j, hi+k, lo+j, hi+k, lo+k);
  }
}

// A section is [radius, axial distance, optional finish of the outgoing face].
// Returning down the inside of a section makes a real bore rather than a painted cap.
function turn(m, origin, profile, material, count = 32, axis = UP, rounded = false) {
  const u = unit(cross(axis, Math.abs(axis[2]) < .9 ? [0,0,1] : X));
  const v = cross(u, axis);
  const rays = Array.from({length: count}, (_, j) =>
    add(add(O, u, Math.cos(j*TAU/count)), v, Math.sin(j*TAU/count)));
  const slopes = profile.slice(1).map(([r,h], k) => {
    const dr = r-profile[k][0], dh = h-profile[k][1], len = Math.hypot(dr, dh) || 1;
    return [dh/len, -dr/len];
  });
  const slope = (a,b) => {
    if (!rounded || !b || a[0]*b[0]+a[1]*b[1] < .55) return a;
    const x = a[0]+b[0], y = a[1]+b[1], d = Math.hypot(x,y);
    return [x/d,y/d];
  };
  for (let k = 0; k < slopes.length; k++) {
    const [r,h,finish = material] = profile[k], [R,H] = profile[k+1];
    const p = add(origin,axis,h), q = add(origin,axis,H);
    if (count === 6) {
      for (let j = 0; j < 6; j++) {
        const a = rays[j], b = rays[(j+1)%6];
        if (!r) face(m,[p,add(q,a,R),add(q,b,R)],finish);
        else if (!R) face(m,[add(p,a,r),q,add(p,b,r)],finish);
        else face(m,[add(p,a,r),add(q,a,R),add(q,b,R),add(p,b,r)],finish);
      }
      continue;
    }
    const n0 = slope(slopes[k],slopes[k-1]), n1 = slope(slopes[k],slopes[k+1]);
    const lo = m.v.length / 7;
    for (const a of rays) vertex(m,add(p,a,r),add(add(O,a,n0[0]),axis,n0[1]),finish);
    for (const a of rays) vertex(m,add(q,a,R),add(add(O,a,n1[0]),axis,n1[1]),finish);
    stitch(m,lo,lo+count,count);
  }
}

function rod(m, p, q, r, material, count = 14) {
  const d = sub(q,p), h = Math.hypot(...d);
  if (h > .00001) turn(m,p,[[0,0],[r,0],[r,h],[0,h]],material,count,unit(d));
}

function tube(m, path, r, material, sides = 12, closed = false) {
  let u, previous, first;
  const len = path.length;
  for (let i = 0; i < len; i++) {
    const a = path[closed ? (i+len-1)%len : Math.max(0,i-1)];
    const b = path[closed ? (i+1)%len : Math.min(len-1,i+1)];
    const t = unit(sub(b,a));
    if (!u) u = Math.abs(t[1]) < .85 ? UP : X;
    u = unit(add(u,t,-dot(u,t)));
    const v = cross(u,t), start = m.v.length/7;
    for (let j = 0; j < sides; j++) {
      const n = add(add(O,u,Math.cos(j*TAU/sides)),v,Math.sin(j*TAU/sides));
      vertex(m,add(path[i],n,r),n,material);
    }
    if (i) stitch(m,previous,start,sides); else first = start;
    previous = start;
  }
  if (closed) stitch(m,previous,first,sides);
}

function rail(m,r,y,gauge,material,from = 0,to = TAU) {
  const closed = Math.abs(to-from-TAU) < .0001;
  const n = Math.ceil(96*(to-from)/TAU);
  tube(m,Array.from({length: n+(closed ? 0 : 1)},(_,i) =>
    polar(r,mix(from,to,i/n),y)),gauge,material,12,closed);
}

function bend(m, p, a, b, q, radius, material) {
  const path = [];
  for (let i = 0; i <= 14; i++) {
    const t = i/14, s = 1-t;
    path.push(p.map((x,k) => s*s*s*x + 3*s*s*t*a[k] + 3*s*t*t*b[k] + t*t*t*q[k]));
  }
  tube(m,path,radius,material);
}

// Folded and milled rectangular parts, with narrow bevels to catch the studio lights.
function block(m,p,dir,length,height,width,material,bevel = .012) {
  const z = [-dir[2],0,dir[0]], b = Math.min(bevel,height*.24,width*.16,length*.16);
  function rim(y,inset) {
    const w = length/2-inset, h = width/2-inset, k = Math.min(w,h,b*1.5);
    return [[w-k,-h],[w,-h+k],[w,h-k],[w-k,h],[-w+k,h],[-w,h-k],[-w,-h+k],[-w+k,-h]]
      .map(([x,s]) => add(add([p[0],p[1]+y,p[2]],dir,x),z,s));
  }
  const rings = [rim(-height/2,b),rim(-height/2+b,0),rim(height/2-b,0),rim(height/2,b)];
  face(m,rings[0],material);
  for (let i = 1; i < 4; i++) for (let j = 0; j < 8; j++) {
    const k = (j+1)%8;
    face(m,[rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]],material);
  }
  face(m,rings[3].slice().reverse(),material);
}

function screw(m,p,axis,r) {
  turn(m,p,[[r*.81,0],[r,.004],[r,.014],[r*.82,.019],
    [r*.39,.019,INOX],[r*.33,.011,RUBBER],[0,.011]],CHROME,6,axis);
}

function penumbra(m,p,dir,rx,rz,strength) {
  const side = [-dir[2],0,dir[0]], count = 32;
  let last;
  for (const [scale,opacity] of [[0,1],[.32,.88],[.64,.46],[.83,.14],[1,0]]) {
    const start = m.v.length/7;
    for (let i = 0; i < count; i++) {
      const a = i*TAU/count;
      vertex(m,add(add(p,dir,rx*scale*Math.cos(a)),side,rz*scale*Math.sin(a)),
        [0,0,strength*opacity],SHADOW);
    }
    if (last !== undefined) {
      for (let i = 0; i < count; i++) {
        const j = (i+1)%count;
        m.i.push(last+i,start+j,start+i,last+i,last+j,start+j);
      }
    }
    last = start;
  }
}

// Compact support cloud for fitting the actual assembly, including its moving parts.
function pack(m, keepOutline = false) {
  const v = new Float32Array(m.v), outline = [];
  if (keepOutline) {
    const bands = new Map();
    const dirs = Array.from({length:20},(_,i) => polar(1,i*TAU/20,0));
    for (let i = 0; i < v.length; i += 7) {
      const h = Math.round(v[i+1]*12);
      if (!bands.has(h)) bands.set(h,{d:new Float64Array(20).fill(-Infinity),p:new Uint32Array(20)});
      const row = bands.get(h);
      for (let j = 0; j < 20; j++) {
        const d = v[i]*dirs[j][0]+v[i+2]*dirs[j][2];
        if (d > row.d[j]) { row.d[j] = d; row.p[j] = i; }
      }
    }
    for (const row of bands.values()) for (const i of new Set(row.p)) outline.push(v[i],v[i+1],v[i+2]);
  }
  const Index = v.length/7 > 65535 ? Uint32Array : Uint16Array;
  return {v,i:new Index(m.i),outline:new Float32Array(outline)};
}

function buildMachine() {
  const base = mesh(), carrier = mesh(), head = mesh(), floor = mesh();
  const glass = mesh(), water = mesh(), bottles = [];
  const R = 1.505, bed = .918, dock = -.715, stations = 16;
  const n = polar(1,dock,0), d = [-n[2],0,n[0]], length = 3.08;
  const belt = (s,y,l = 0) => add(add([0,y,0],n,R+l),d,s);

  // Levelling shoes, exposed tubular underframe, fixed splash deck.
  function shoe(bottom,top,r) {
    turn(base,bottom,[[0,0],[.124,0,RUBBER],[.135,.019,RUBBER],[.135,.041],
      [.116,.057],[.053,.057],[.047,.064],[.047,.117],[0,.117]],SATIN,28);
    turn(base,bottom,[[.065,.077],[.068,.083],[.068,.106],[.060,.113]],CHROME,6);
    rod(base,add(bottom,UP,.11),top,r, SATIN,20);
    penumbra(floor,add(bottom,UP,-.004),X,.24,.20,.49);
  }
  penumbra(floor,[.09,-.012,-.035],X,1.94,1.73,.46);
  penumbra(floor,belt(length*.55,-.011),d,length*.69,.48,.27);
  for (let i = 0; i < 5; i++) {
    const a = .32+i*TAU/5;
    shoe(polar(1.31,a,0),polar(1.19,a,.495),.078);
    block(base,polar(1.12,a,.464),polar(1,a,0),.68,.096,.205,INOX);
  }
  turn(base,O,[[.47,.475],[1.49,.475],[1.605,.50],[1.658,.526],[1.668,.550],
    [1.668,.637],[1.658,.646,CHROME],[1.67,.654,CHROME],[1.66,.669],
    [1.57,.684,TURNED],[.47,.684],[.47,.475]],SATIN,104);
  turn(base,O,[[.47,.505],[.492,.529],[.492,.715],[.456,.744],[.364,.744],
    [.35,.782],[.35,1.43],[.40,1.48],[.40,1.77],[.34,1.79],[.34,2.03],[0,2.03]],SATIN,56);
  turn(carrier,O,[[.36,.71],[1.53,.71],[1.58,.75],[1.61,.81],[1.61,.88,CHROME],
    [1.58,.915],[.37,.915],[.36,.71]],INOX,88);
  turn(head,O,[[.43,1.75],[1.35,1.75],[1.61,1.81],[1.66,1.85],[1.67,1.89,CHROME],
    [1.65,1.92],[1.65,2.19],[1.67,2.20,CHROME],[1.66,2.235],[1.55,2.26,TURNED],
    [1.30,2.28],[1.26,2.25],[.43,2.25],[.43,1.75]],SATIN,96);
  turn(head,O,[[.29,1.86],[.42,1.90],[.42,2.39],[.38,2.43],[.23,2.43],
    [.23,2.56],[.28,2.57],[.28,2.62],[.205,2.645],[0,2.645]],INOX,48);
  rail(head,1.29,2.35,.025,CHROME);
  const bottle = (p,transit=false) => {
    const outer=transit?base:glass;
    const inside=transit?base:water;
    const count=20;
    turn(outer,p,[[0,0],[.082,0],[.094,.014],[.097,.043],[.096,.29],
      [.091,.323],[.082,.352],[.053,.389],[.042,.412],[.041,.474],
      [.049,.479],[.051,.495],[.046,.508],[.034,.508],[.034,.479]],GLASS,count,UP,true);
    turn(inside,p,[[0,.022],[.084,.022],[.087,.042],[.086,.29],[.083,.302],
      [.077,.305],[0,.302]],WATER,count);
  };
  for (let i=0;i<stations;i++) {
    const a=i*TAU/stations, p=polar(R,a,0);
    turn(carrier,p,[[.070,.866],[.122,.874],[.13,.887],[.123,bed],[.07,bed]],CHROME,20);
    bottle(add(p,UP,bed));
    turn(head,p,[[.032,1.43],[.047,1.43],[.06,1.465],[.061,1.50],[.082,1.51],
      [.082,1.57],[.073,1.58],[.073,1.66],[.091,1.68],[.10,1.71],[.10,1.83],
      [.094,1.85],[0,1.85]],CHROME,22);
    turn(head,p,[[.077,1.568],[.081,1.57],[.082,1.592],[.075,1.594]],BLUE,18);
    bend(head,polar(1.49,a,2.235),polar(1.49,a,2.60),
      polar(.88,a-.06,2.58),polar(.88,a-.06,2.26),.027,CHROME);
    turn(head,polar(1.48,a,0),[[.056,2.22],[.058,2.245],[.055,2.29],[.041,2.302]],ICE,12);
    screw(head,polar(1.62,a+.14,2.23),UP,.034);
    if (i%2===0){
      rod(head,polar(.34,a,2.02),polar(1.41,a,2.02),.08,INOX);
      rod(carrier,polar(.43,a,.75),polar(1.45,a,.75),.04,CHROME);
    }
  }
  for (const h of [1.035,1.145])rail(base,1.72,h,.023,CHROME,-.31,4.26);
  for (const a of [.1,1.09,2.09,3.11,4.06]){
    rod(base,polar(1.71,a,.66),polar(1.71,a,1.17),.026,SATIN,12);
  }
  const mid=length*.49;
  block(base,belt(mid,.78),d,length,.185,.43,SATIN,.016);
  block(base,belt(mid,.889),d,length,.052,.355,BELT,.013);
  for(let j=0;j<17;j++){
    const p=belt(j*length/17,.919);
    rod(base,add(p,n,-.159),add(p,n,.159),.009,INOX,8);
  }
  for(const pos of [length*.53,length*.9]){
    shoe(belt(pos,0),belt(pos,.70),.065);
    block(base,belt(pos,.304),n,.44,.055,.072,INOX);
  }
  for(const lateral of [-.21,.21]){
    rod(base,belt(.31,1.108,lateral),belt(length,1.108,lateral),.024,CHROME);
    for (const t of [.23,.59,.93])rod(base,belt(length*t,.796,lateral),belt(length*t,1.13,lateral),.022,SATIN);
  }
  for(const t of [.39,.54,.69,.84,.97])bottle(belt(length*t,.923),true);
  return {base:pack(base,true),floor:pack(floor),carrier:pack(carrier,true),head:pack(head,true),
    glass:pack(glass),water:pack(water)};
}

const vertexSource = [
 'attribute vec3 position, normal;', 'attribute float finish;',
 'uniform vec3 right, up; uniform mediump vec3 camera;', 'uniform vec2 scale, center, rotation;',
 'uniform float lift;', 'varying mediump vec3 vNormal,vWorld;', 'varying mediump float vFinish;',
 'vec3 rotateY(vec3 p){return vec3(rotation.x*p.x-rotation.y*p.z,p.y,rotation.y*p.x+rotation.x*p.z);}',
 'void main(){vec3 p=rotateY(position)+vec3(0.,lift,0.);',
 'gl_Position=vec4((vec2(dot(p,right),dot(p,up))-center)*scale,-dot(p,camera)*0.12,1.);',
 'vNormal=rotateY(normal);vWorld=p;vFinish=finish;}'
].join('\n');
const fragmentSource = [
 'precision mediump float;', 'varying mediump vec3 vNormal,vWorld;', 'varying float vFinish;uniform vec3 camera;',
 'void main(){',
 'if(vFinish>9.5){gl_FragColor=vec4(.012,.026,.045,clamp(vNormal.z,0.,.4));return;}',
 'vec3 n=normalize(vNormal); vec3 l=normalize(vec3(-.48,.83,.54));',
 'vec3 r=reflect(-camera,n);float diffuse=clamp(dot(n,l)*.52+.5,0.,1.);',
 'float fres=pow(1.-abs(dot(n,camera)),2.8);',
 'float strip=smoothstep(.48,.77,r.x*.75+r.y*.72);',
 'float small=pow(max(0.,dot(r,normalize(vec3(-.76,.25,.63)))),16.);',
 'float top=smoothstep(-.28,-.04,r.y)-smoothstep(.08,.28,r.y);',
 'vec3 env=mix(vec3(.18,.29,.37),vec3(.80,.89,.92),diffuse);',
 'env=mix(env,vec3(.95,.99,1.),strip*.88+small*.11);',
 'env=mix(env,vec3(.16,.27,.34),top*.38);env+=fres*.11;',
 'if(vFinish>.5&&vFinish<1.5){env=mix(vec3(.31,.43,.53),env,.91);env+=small*.18+strip*.035;}',
 'if(vFinish>1.5&&vFinish<2.5)env*=.94+.035*sin(length(vWorld.xz)*270.);',
 'if(vFinish>2.5&&vFinish<3.5)env*=.80;',
 'if(vFinish>3.5&&vFinish<4.5)env=vec3(.048,.27,.63)*(.63+diffuse*.55)+small*.42;',
 'if(vFinish>4.5&&vFinish<5.5)env=vec3(.22,.69,.81)*(.59+diffuse*.58)+small*.39;',
 'if(vFinish>5.5&&vFinish<6.5)env=vec3(.042,.070,.091)*(.61+diffuse*.72);',
 'if(vFinish>6.5&&vFinish<7.5)env=vec3(.06,.29,.32)*(.70+diffuse*.48);',
 'if(vFinish>7.5&&vFinish<8.5){env=mix(vec3(.055,.48,.55),vec3(.70,.99,1.),clamp(fres*.68+strip*.51+small,.0,1.));env*=.68+diffuse*.34;}',
 'if(vFinish>8.5&&vFinish<9.5)env=vec3(.055,.54,.62)*(.79+diffuse*.23)+vec3(fres*.32);',
 'gl_FragColor=vec4(env,1.);}'
].join('\n');

function makeRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'low-power'});
  if(!gl)return null;
  const compile=(kind,source)=>{
    const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const vs=compile(gl.VERTEX_SHADER,vertexSource);
  const fs=compile(gl.FRAGMENT_SHADER,fragmentSource);
  const program=gl.createProgram();
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const large=gl.getExtension('OES_element_index_uint');
  const data=buildMachine();
  const layers={};
  for (const [name,obj] of Object.entries(data)) {
    const ib=gl.createBuffer(),vb=gl.createBuffer();let elements=obj.i;
    const use32=elements instanceof Uint32Array;
    if(use32&&!large){
      const expanded=new Float32Array(elements.length*7);
      elements.forEach((idx,k)=>expanded.set(obj.v.subarray(idx*7,idx*7+7),k*7));
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,expanded,gl.STATIC_DRAW);
    }else{
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,obj.v,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW);
    }
    layers[name]={vb,ib,n:elements.length,type:use32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,
      arrays:use32&&!large,outline:obj.outline};
  }
  const attrs=['position','normal','finish'].map(s=>gl.getAttribLocation(program,s));
  const u=Object.fromEntries(['right','up','camera','scale','center','rotation','lift'].map(s=>[s,gl.getUniformLocation(program,s)]));
  attrs.forEach(i=>gl.enableVertexAttribArray(i));
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);
  function drawLayer(layer,angle,lift) {
    gl.uniform2f(u.rotation,Math.cos(angle),Math.sin(angle));gl.uniform1f(u.lift,lift);
    gl.bindBuffer(gl.ARRAY_BUFFER,layer.vb);
    gl.vertexAttribPointer(attrs[0],3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(attrs[1],3,gl.FLOAT,false,28,12);
    gl.vertexAttribPointer(attrs[2],1,gl.FLOAT,false,28,24);
    if(layer.arrays)gl.drawArrays(gl.TRIANGLES,0,layer.n);
    else{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,layer.ib);gl.drawElements(gl.TRIANGLES,layer.n,layer.type,0);}
  }
  function draw(w,h,motion) {
    const yaw=-.48+motion.x*.34+motion.p*.10,pitch=.318-motion.y*.094+motion.p*.05;
    const right=[Math.cos(yaw),0,-Math.sin(yaw)],camera=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const up=unit(cross(camera,right));
    const rotorAngle=motion.p*.62+motion.x*.045,lift=motion.p*.29;
    let left=Infinity,bot=Infinity,rt=-Infinity,tp=-Infinity;
    for(const id of ['base','head','carrier']){
      const cloud=layers[id].outline, angle=id==='base'?0:rotorAngle, c=Math.cos(angle), s=Math.sin(angle);
      for(let i=0;i<cloud.length;i+=3){
        const x=c*cloud[i]-s*cloud[i+2],z=s*cloud[i]+c*cloud[i+2],y=cloud[i+1]+(id==='head'?lift:0);
        const a=x*right[0]+z*right[2],b=x*up[0]+y*up[1]+z*up[2];
        left=Math.min(a,left);rt=Math.max(a,rt);bot=Math.min(b,bot);tp=Math.max(b,tp);
      }
    }
    const ratio=w/h, size=Math.min(1.85/(rt-left),1.82/((tp-bot)*ratio));
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.camera,camera);
    gl.uniform2f(u.center,(left+rt)*.5,(tp+bot)*.5);gl.uniform2f(u.scale,size,size*ratio);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);drawLayer(layers.floor,0,0);gl.depthMask(true);gl.disable(gl.BLEND);
    drawLayer(layers.base,0,0);drawLayer(layers.carrier,rotorAngle,0);
    drawLayer(layers.water,rotorAngle,0);drawLayer(layers.glass,rotorAngle,0);drawLayer(layers.head,rotorAngle,lift);
  }
  return {draw,dispose(){
    for(const layer of Object.values(layers)){gl.deleteBuffer(layer.vb);gl.deleteBuffer(layer.ib);}
    gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  }};
}

// A local projection also keeps the figure interactive on devices without a WebGL context.
function makeDraft(canvas) {
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  function draw(w,h,m) {
    ctx.clearRect(0,0,w,h);
    const scale=Math.min(w/5.75,h/3.55),angle=-.47+m.x*.27+m.p*.09,e=.36-m.y*.08;
    const pos=(x,y,z)=>[w*.425+(x*Math.cos(angle)-z*Math.sin(angle))*scale,h*.87-(y+(x*Math.sin(angle)+z*Math.cos(angle))*-e)*scale];
    const stroke=(a,b,width,color)=>{const p=pos(...a),q=pos(...b);ctx.strokeStyle=color;ctx.lineWidth=scale*width;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();};
    const grad=(x1,x2,colors)=>{const g=ctx.createLinearGradient(x1,0,x2,0);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;};
    const cylinder=(x,y,z,r,height,colors)=>{
      const p=pos(x,y+height,z),q=pos(x,y,z),rx=r*scale,ry=rx*e;
      ctx.fillStyle=grad(p[0]-rx,p[0]+rx,colors);ctx.beginPath();ctx.moveTo(p[0]-rx,p[1]);
      ctx.ellipse(q[0],q[1],rx,ry,0,Math.PI,0,true);ctx.lineTo(p[0]+rx,p[1]);
      ctx.ellipse(p[0],p[1],rx,ry,0,0,Math.PI,true);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.ellipse(p[0],p[1],rx,ry,0,0,TAU);ctx.fillStyle=colors[Math.min(2,colors.length-1)];ctx.fill();
    };
    const steel=['#567485','#e9f2f1','#b6c8d0','#f8ffff','#647f90'];
    const blue=['#106779','#75d3d9','#a7f4ee','#43a8b9','#177b8c'];
    const bottle=(x,z)=>{cylinder(x,.88,z,.095,.34,blue);cylinder(x,1.21,z,.072,.08,blue);cylinder(x,1.28,z,.041,.09,blue);};
    for(const a of [.2,1.65,3.13,4.78]){const p=polar(1.34,a,.05);cylinder(...[p[0],p[1],p[2],.11,.53,steel]);}
    cylinder(0,.48,0,1.65,.21,steel);cylinder(0,.7,0,1.6,.16,steel);cylinder(0,.81,0,.33,1.53,steel);
    const pts=Array.from({length:16},(_,i)=>polar(1.49,i*TAU/16+m.p*.6,0)).sort((a,b)=>(a[0]-b[0])*Math.sin(angle)+(a[2]-b[2])*Math.cos(angle));
    for(const p of pts){bottle(p[0],p[2]);cylinder(p[0],1.39+m.p*.2,p[2],.065,.44,steel);}
    cylinder(0,1.78+m.p*.2,0,1.63,.43,steel);cylinder(0,2.22+m.p*.2,0,.43,.23,steel);
    for(const p of pts){stroke([p[0]*.9,2.24+m.p*.2,p[2]*.9],[p[0]*.68,2.52+m.p*.2,p[2]*.68],.035,'#dae7e9');}
    stroke([.77,.79,-1.18],[3.28,.79,1.18],.24,'#8aa7b4');stroke([.77,.91,-1.18],[3.28,.91,1.18],.08,'#254e58');
    for(let j=1;j<=5;j++)bottle(.94+j*.44,-1.25+j*.41);
  }
  return {draw,dispose(){}};
}

export function mountScene(container,options={}) {
  let canvas=document.createElement('canvas'),renderer;
  canvas.setAttribute('aria-hidden','true');container.append(canvas);
  try{renderer=makeRenderer(canvas);}catch{renderer=null;}
  if(!renderer){
    canvas.remove();canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');container.append(canvas);
    renderer=makeDraft(canvas);
  }
  if(!renderer){canvas.remove();return ()=>{};}
  const motion={x:0,y:0,p:0},target={x:0,y:0,p:0};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,frame=0,visible=true,gone=false,last=0;
  function render(now){
    frame=0;if(!visible||gone||!width||!height)return;
    const dt=last?Math.min(100,now-last):16;
    last=now;const a=reduced.matches?1:1-Math.exp(-dt/64);
    let moving=false;
    for(const k of ['x','y','p']){
      const delta=target[k]-motion[k];motion[k]+=a*delta;
      if(Math.abs(delta)<.001)motion[k]=target[k];else moving=true;
    }
    renderer.draw(width,height,motion);
    container.classList.add('scene-ready');
    if(moving)request();
  }
  function request(){if(!frame&&visible&&!gone)frame=requestAnimationFrame(render);}
  function scroll(){
    const section=container.closest('[data-hero]')||container;
    const y=-section.getBoundingClientRect().top;
    target.p=reduced.matches?0:clamp((y+35)/Math.max(300,section.clientHeight*.75));request();
  }
  function resize(){
    const rect=container.getBoundingClientRect(),dpr=Math.min(1.75,window.devicePixelRatio||1);
    width=Math.round(rect.width*dpr);height=Math.round(rect.height*dpr);
    if(width&&height){canvas.width=width;canvas.height=height;}scroll();
  }
  function pointer(e){
    if(reduced.matches||e.pointerType==='touch')return;
    const r=container.getBoundingClientRect();
    target.x=clamp((e.clientX-r.left)/r.width*2-1,-1,1);target.y=clamp((e.clientY-r.top)/r.height*2-1,-1,1);request();
  }
  function reset(){target.x=0;target.y=0;request();}
  function pref(){reset();scroll();}
  const observer=new IntersectionObserver(entries=>{
    visible=entries[0].isIntersecting;if(visible){last=0;scroll();}
    else if(frame){cancelAnimationFrame(frame);frame=0;}
  });
  const sizes=new ResizeObserver(resize);sizes.observe(container);observer.observe(container);
  reduced.addEventListener('change',pref);
  container.addEventListener('pointermove',pointer,{passive:true});container.addEventListener('pointerleave',reset);
  window.addEventListener('scroll',scroll,{passive:true});
  resize();
  return ()=>{gone=true;cancelAnimationFrame(frame);sizes.disconnect();observer.disconnect();
    reduced.removeEventListener('change',pref);window.removeEventListener('scroll',scroll);
    container.removeEventListener('pointermove',pointer);container.removeEventListener('pointerleave',reset);
    renderer.dispose();canvas.remove();container.classList.remove('scene-ready');};
}
