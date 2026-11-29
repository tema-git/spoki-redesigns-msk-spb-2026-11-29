const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const XYZ = [X, UP, Z];
const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const mul = (a, k) => [a[0]*k, a[1]*k, a[2]*k];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a, b) => [
  a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]
];
const unit = a => mul(a, 1/(Math.hypot(...a) || 1));
const along = (p, d, t) => add(p, mul(d, t));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = Math.PI*2;

function basis(normal) {
  const w = unit(normal);
  const u = unit(cross(Math.abs(w[1]) > .98 ? Z : UP, w));
  return [u, cross(w, u), w];
}

const BOX = 0, CYL = 1, OVAL = 2, HEX = 3, WEB = 4, EYE = 5;
const GRILLE = 1, DIAL = 2, GLASS = 3;

function finish(hex, gloss = .55, metal = .04) {
  return [
    ((hex >> 16) & 255)/255, ((hex >> 8) & 255)/255, (hex & 255)/255,
    gloss, metal
  ];
}

function buildChiller() {
  const parts = [];
  const shell = finish(0x34699f), enamel = finish(0x285991);
  const marine = finish(0x204d81), edge = finish(0x386b9f);
  const cast = finish(0x254f80, .35), rib = finish(0x305f96, .48);
  const frame = finish(0x1c385e, .4), rolled = finish(0x284971, .47);
  const joint = finish(0x213447, .2), rubber = finish(0x232e36, .16);
  const zinc = finish(0x9eaab1, .81, .81), steel = finish(0x7e919e, .74, .72);
  const brass = finish(0xae915b, .7, .56), red = finish(0xb53830, .56);
  const casework = finish(0xd5d3c9, .25), door = finish(0xe0dfd5, .3);
  const inset = finish(0x555d60, .3, .22), dialWhite = finish(0xece9da, .32);
  const fanPlate = finish(0x375d86, .43, .22);
  let group = 0;

  function solid(k, p, s, axes, mat, fx = 0, arg = 0) {
    parts.push({k, p, s, axes, mat, fx, arg, group});
  }
  function box(p, size, mat, axes = XYZ, kind = BOX) {
    solid(kind, p, mul(size, .5), axes, mat);
  }
  function oval(p, radii, mat, axes = XYZ) {
    solid(OVAL, p, radii, axes, mat);
  }
  function collar(p, n, r, length, mat, kind = CYL, fx = 0, arg = 0) {
    solid(kind, p, [r, r, length*.5], basis(n), mat, fx, arg);
  }
  function tube(a, b, r, mat) {
    const v = sub(b, a), len = Math.hypot(...v);
    if (len > .0001) collar(mul(add(a,b),.5), mul(v,1/len), r, len, mat);
  }
  function strut(a, b, width, height, mat) {
    const d = sub(b,a);
    box(mul(add(a,b),.5), [width,height,Math.hypot(...d)], mat, basis(d));
  }
  function pipe(points, r, mat, bend = .13) {
    const path = [points[0]];
    for (let i=1; i<points.length-1; i++) {
      const p = points[i], l = sub(points[i-1],p), h = sub(points[i+1],p);
      const dl = Math.hypot(...l), dh = Math.hypot(...h);
      if (!dl || !dh) continue;
      const t = Math.min(bend, dl*.43, dh*.43);
      const a = along(p,l,t/dl), b = along(p,h,t/dh);
      path.push(a);
      for (let j=1; j<=3; j++) {
        const u = j/3, v = 1-u;
        path.push(add(add(mul(a,v*v),mul(p,2*u*v)),mul(b,u*u)));
      }
    }
    path.push(points[points.length-1]);
    for (let i=1; i<path.length; i++) {
      tube(path[i-1],path[i],r,mat);
      if (i<path.length-1) oval(path[i],[r,r,r],mat);
    }
  }
  function flange(p, n, r, count = 0, mat = marine) {
    const [u,v,w] = basis(n), t = Math.max(.027, r*.14);
    collar(along(p,w,-t*.62),w,r,t,mat);
    collar(p,w,r*.982,t*.31,joint);
    collar(along(p,w,t*.62),w,r,t,mat);
    for (let i=0; i<count; i++) {
      const a = TAU*(i+.5)/count;
      const c = add(along(p,w,1.26*t), add(mul(u,Math.cos(a)*r*.81),mul(v,Math.sin(a)*r*.81)));
      collar(c,w,clamp(r*.105,.016,.043),t*.66, r>.3 ? rib : steel, HEX);
    }
  }
  function drum(a,b,r,d,mat) {
    const n = unit(sub(b,a)), ax = basis(n);
    tube(a,b,r,mat);
    oval(a,[r,r,d],mat,ax);
    oval(b,[r,r,d],mat,ax);
    collar(a,n,r+.009,.031,mat);
    collar(b,n,r+.009,.031,mat);
  }
  function lever(p, direction = X, length = .24) {
    collar(along(p,UP,.043),UP,.071,.095,marine);
    collar(along(p,UP,.105),UP,.038,.045,brass,HEX);
    const a = along(p,UP,.145), b = along(a,direction,length);
    strut(along(a,direction,-.042),b,.051,.032,steel);
    strut(along(a,direction,length*.34),along(b,direction,.021),.078,.049,red);
    collar(along(a,UP,.02),UP,.026,.025,zinc,HEX);
  }
  function gauge(p,n,r,angle) {
    const w = unit(n);
    collar(p,w,r,.095,steel);
    collar(along(p,w,.047),w,r*.962,.028,zinc);
    collar(along(p,w,.062),w,r*.874,.013,rubber);
    collar(along(p,w,.071),w,r*.816,.012,dialWhite,CYL,DIAL,angle);
    collar([p[0],p[1]-r-.052,p[2]],UP,.035,.15,brass,HEX);
  }
  function liftEye(x,y,z) {
    box([x,y-.074,z],[.18,.11,.062],shell);
    collar([x,y,z],Z,.101,.064,edge,EYE,0,.48);
  }

  // Rolled channels: the flanges face inward; the outer webs remain visible.
  for (const side of [-1,1]) {
    const z = side*1.46;
    box([0,.205,z],[7.05,.268,.071],frame);
    for (const y of [.087,.337])
      box([0,y,z-side*.073],[7.09,.052,.222],rolled);
    for (const x of [-3.01,2.98]) {
      box([x,.041,z+side*.05],[.43,.076,.37],frame);
      collar([x+.12,.093,z+side*.152],UP,.041,.036,steel,HEX);
      box([x-.047,.147,z+side*.093],[.19,.194,.077],rolled,
          [mul(Z,side),UP,mul(X,-side)],WEB);
    }
  }
  for (const x of [-3.43,-1.98,-.03,1.46,3.43]) {
    const end = Math.abs(x)>3;
    box([x,.211,0],[end?.145:.098,.238,2.85],frame);
    box([x,.339,0],[end?.196:.172,.041,2.91],rolled);
    box([x,.092,0],[.177,.039,2.88],frame);
  }

  group = 1;
  // Low liquid receiver, saddle feet and the line out of its dished head.
  const ly=1.015, lz=.66;
  for (const x of [-1.36,.82]) {
    box([x,.39,lz],[.36,.062,.94],rolled);
    box([x,.491,lz],[.205,.194,.72],marine);
    for (const side of [-1,1])
      strut([x,.48,lz+side*.29],[x,.78,lz+side*.423],.195,.09,enamel);
  }
  drum([-1.78,ly,lz],[1.18,ly,lz],.514,.254,enamel);
  for (const x of [-1.36,.82]) collar([x,ly,lz],X,.526,.058,marine);
  tube([1.36,ly,lz],[1.64,ly,lz],.123,enamel);
  flange([1.51,ly,lz],X,.187,6);
  pipe([[1.63,ly,lz],[1.63,.555,lz],[1.63,.555,1.42],[-1.99,.555,1.42],
        [-1.99,.678,1.24]],.065,marine,.135);
  collar([.47,.555,1.42],X,.087,.155,enamel,HEX);
  lever([.47,.605,1.42],mul(X,-1),.214);
  collar([-1.02,.555,1.42],X,.087,.084,steel,HEX);

  // Load-bearing bridge over the receiver.
  for (const x of [-2.77,.31]) {
    for (const z of [-1.19,1.244]) {
      box([x,.908,z],[.123,1.095,.12],rolled);
      box([x,.388,z],[.26,.051,.248],marine);
    }
    box([x,1.44,.025],[.164,.149,2.59],rolled);
  }
  for (const z of [-.966,.383])
    box([-1.24,1.47,z],[3.29,.124,.141],marine);

  // Short compressor casting, rear coupling and bolted suction chest.
  drum([-2.422,2.043,-.853],[-.83,2.043,-.853],.37,.137,cast);
  flange([-2.409,2.043,-.853],mul(X,-1),.402,8,marine);
  for (const x of [-2.215,-1.265]) {
    box([x,1.678,-.853],[.19,.32,.484],cast);
    box([x,1.535,-.853],[.31,.078,.65],marine);
    tube([x,2.262,-.866],[x,2.476,-.866],.199,cast);
    collar([x,2.466,-.866],UP,.237,.07,marine);
  }
  box([-.632,2.129,-.979],[.565,.604,.488],cast);
  collar([-.585,2.141,-.852],Z,.357,.264,cast);
  flange([-.585,2.141,-.78],Z,.383,0);
  pipe([[-2.22,2.48,-.866],[-2.22,2.66,-.866],[-2.52,2.66,-.866],
        [-2.52,3.14,-.72]],.117,enamel);
  flange([-2.52,2.853,-.8],UP,.17,6);

  // Ribbed induction motor. The ribs are radial blades, not painted lines.
  const mx=-.585, my=2.157;
  for (const side of [-1,1]) {
    box([mx+side*.339,1.651,-.159],[.151,.247,1.056],cast);
    box([mx+side*.38,1.551,-.166],[.275,.087,1.27],enamel);
    for (const z of [-.672,.352])
      collar([mx+side*.443,1.61,z],UP,.039,.034,zinc,HEX);
  }
  tube([mx,my,-.749],[mx,my,.507],.508,cast);
  for (let i=0; i<22; i++) {
    const a=(i+.5)*TAU/22, n=[Math.cos(a),Math.sin(a),0], t=[-n[1],n[0],0];
    box([mx+n[0]*.546,my+n[1]*.546,-.115],[.123,.032,1.145],rib,[n,t,Z]);
  }
  collar([mx,my,-.712],Z,.574,.099,marine);
  collar([mx,my,.439],Z,.593,.091,marine);
  box([mx-.41,my+.305,-.454],[.376,.261,.506],cast);
  box([mx-.425,my+.45,-.454],[.418,.054,.545],enamel);
  tube([mx,my,.478],[mx,my,.833],.647,enamel);
  collar([mx,my,.49],Z,.653,.042,edge);
  oval([mx,my,.829],[.647,.647,.269],enamel);
  collar([mx,my,1.043],Z,.492,.142,enamel);
  collar([mx,my,1.116],Z,.464,.019,joint);
  collar([mx,my,1.127],Z,.447,.015,fanPlate,CYL,GRILLE);
  collar([mx,my,1.14],Z,.081,.016,marine);
  for (let i=0;i<4;i++) {
    const a=TAU*(i+.5)/4;
    collar([mx+.476*Math.cos(a),my+.476*Math.sin(a),1.119],Z,.015,.013,steel);
  }

  // Oil pot, removable covers, low pump body and service manifold at the left.
  const px=-2.101;
  drum([px,.707,.108],[px,.707,1.038],.239,.123,enamel);
  box([px,.692,1.155],[.51,.445,.251],marine);
  collar([px,.699,1.291],Z,.146,.072,enamel);
  for (const z of [.25,.973]) {
    box([px,.444,z],[.391,.152,.131],cast);
    collar([px,.707,z],Z,.253,.048,edge);
    tube([px,.887,z],[px,1.066,z],.103,enamel);
    flange([px,1.025,z],UP,.148,4);
  }
  for (const [x,z,h] of [[-2.91,.13,1.65],[-2.56,.795,1.726]]) {
    drum([x,.738,z],[x,h-.155,z],.147,.087,enamel);
    collar([x,h-.124,z],UP,.179,.089,marine);
    collar([x,h-.044,z],UP,.092,.104,enamel,HEX);
    tube([x,h,z],[x,h+.183,z],.064,marine);
  }
  pipe([[-2.91,.819,.13],[-2.91,.819,-.237],[-2.3,.819,-.237],
        [-2.3,.683,.295],[px,.683,.295]],.078,enamel);
  pipe([[-2.56,.775,.795],[-2.56,.775,1.02],[px,.999,1.02]],.077,enamel);
  pipe([[-3.12,1.405,-.48],[-3.12,1.405,.79],[-2.55,1.405,.79],
        [-2.55,1.405,.4],[-2.101,1.405,.4],[-2.101,1.047,.25]],.068,enamel);
  flange([-3.12,1.405,-.21],Z,.121,4);
  collar([-3.12,1.53,-.324],UP,.09,.199,cast);
  collar([-3.12,1.675,-.324],UP,.05,.133,red);
  pipe([[-2.91,1.821,.13],[-2.91,1.989,.13],[-2.56,1.989,.13],
        [-2.56,1.893,.795]],.048,steel,.085);

  // Impulse lines are deliberately finer than the refrigerant piping.
  for (const [x,z,gy,a] of [[-3.135,.177,2.501,2.49],[-2.81,.274,2.54,.98]]) {
    tube([x,1.414,z],[x,gy-.146,z],.023,zinc);
    collar([x,1.847,z],UP,.051,.166,brass,HEX);
    collar([x,2.114,z],UP,.041,.057,steel,HEX);
    pipe([[x,1.847,z],[x,1.847,z-.263],[x,1.98,z-.263],
          [-2.32,1.98,z-.263],[-2.32,2.039,-.53]],.019,steel,.081);
    gauge([x,gy,z],[-.32,.085,.944],.124,a);
  }
  pipe([[-3.12,1.402,.685],[-3.28,1.402,.685],[-3.28,2.302,.685],
        [-3.28,2.302,-.126],[-2.85,2.302,-.126]],.034,steel);

  // Uprights support the high exchanger. The enclosure sits beside the skid.
  group = 0;
  for (const x of [-1.7, 1.52, 2.82]) {
    for (const z of [-1.12, -.32]) {
      box([x,1.68,z],[.1,2.68,.11],rolled);
      box([x,.385,z],[.22,.048,.22],marine);
    }
    box([x,2.95,-.72],[.15,.13,1.06],edge);
  }
  group = 2;
  const tankY=3.42,tankZ=-.74;
  drum([-2.50,tankY,tankZ],[1.81,tankY,tankZ],.57,.22,shell);
  for(const x of [-1.68,1.51]){
    collar([x,tankY,tankZ],X,.58,.073,edge);
    liftEye(x,4.035,tankZ);
  }
  collar([-2.65,tankY,tankZ],X,.31,.26,marine);
  flange([-2.75,tankY,tankZ],X,.34,8);
  tube([-2.83,tankY,tankZ],[-3.12,tankY,tankZ],.115,enamel);
  collar([-3.18,tankY,tankZ],X,.073,.18,red);
  pipe([[-2.42,3.46,-.44],[-2.42,3.46,.03],[-1.85,3.46,.03],[-1.85,3.1,.03]],.135,enamel);
  flange([-2.13,3.46,.03],X,.167,6);
  drum([2.03,3.61,-.46],[3.02,3.61,-.46],.425,.233,shell);
  for (const x of [2.02,2.87]){
    tube([x,2.43,-.45],[x,3.3,-.45],.142,marine);
    collar([x,2.53,-.45],UP,.201,.09,edge);
  }
  pipe([[2.85,3.62,-.47],[3.17,3.62,-.47],[3.17,2.64,-.47],[2.91,2.64,-.47]],.087,marine);
  collar([2.62,4.07,-.47],UP,.076,.15,enamel);
  gauge([2.62,4.29,-.47],[.22,.07,.975],.115,2.1);
  for(const x of [-1.55,-1.34,.79]){
    collar([x,4.025,tankZ],UP,.065,.133,enamel);
    collar([x,4.127,tankZ],UP,.038,.10,x>.5?red:marine);
  }
  for(const x of [1.96,2.80]) {
    tube([x,1.98,-.72],[x,2.62,-.72],.058,marine);
    lever([x,2.59,-.72],X,.21);
  }
  pipe([[2.02,2.42,-.45],[2.02,1.97,-.45],[1.54,1.97,-.45],[1.54,1.63,-.05],[1.36,1.63,.33],[1.36,1.1,.58]],.092,enamel,.14);
  flange([1.54,1.78,-.25],UP,.137,6);
  pipe([[2.87,2.43,-.45],[2.87,2.18,-.45],[2.56,2.18,-.83],[2.56,1.01,-.83],[2.20,.68,-.83],[.95,.68,-.83]],.075,marine,.16);
  pipe([[-1.8,2.92,-.72],[-1.8,2.90,-.50],[-1.83,2.66,-.50],[-1.83,2.52,-.87]],.12,enamel);
  strut([.9,.36,-1.02],[1.53,1.5,-1.02],.085,.085,rolled);
  group = 3;
  for(const x of [1.87,2.93])box([x,.70,.94],[.089,.68,.1],frame);
  box([2.39,1.66,.922],[1.43,1.81,.67],casework);
  box([2.39,1.66,1.271],[1.37,1.747,.04],door);
  box([2.72,1.99,1.305],[.60,.422,.05],inset);
  box([2.72,2.025,1.336],[.436,.231,.019],finish(0x253d4b,.82,.25));
  box([2.7,2.052,1.348],[.237,.021,.009],finish(0x83b2bc));
  for (let j=0;j<2;j++)for(let i=0;i<4;i++){
    const pt=[2.48+i*.128,1.68-j*.133,1.316];
    collar(pt,Z,.043,.043,inset);
    collar(along(pt,Z,.025),Z,.033,.019,[finish(0x5b9a7b),red,finish(0xd5ae4c),finish(0x607582)][(i+j)%4]);
  }
  collar([2.69,1.274,1.319],Z,.098,.038,finish(0xceb041));
  collar([2.69,1.274,1.36],Z,.057,.065,red);
  box([1.84,1.63,1.31],[.035,.157,.049],inset);
  return parts;
}

// Each surface stores a single mechanical group so that the exploded view
// uses the same projection, lighting and geometry in both renderers.
function surfaces(parts, lowDetail = false) {
  const data=[],faces=[];
  for(const part of parts) {
    const {k,p,s,axes,mat,group}=part;
    const transform=(v,normal)=>[0,1,2].map(i=>(normal?0:p[i])+axes.reduce((vsum,axis,j)=>vsum+axis[i]*v[j]*(normal?1/s[j]:s[j]),0));
    function face(vs,ns) {
      const coords=vs.map(v=>transform(v,false)), norms=ns.map(n=>unit(transform(n,true)));
      if(lowDetail) {
        faces.push({points:coords,norm:unit(norms.reduce(add,[0,0,0])),mat,group});
        return;
      }
      for(let j=1;j<coords.length-1;j++)for(const i of [0,j,j+1])data.push(...coords[i],...norms[i],...mat,group);
    }
    if(k===BOX || k===WEB) {
      for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
        const n=[0,0,0];n[axis]=side;
        const vs=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
          const v=[0,0,0];v[axis]=side;v[(axis+1)%3]=a;v[(axis+2)%3]=b;return v;
        });
        face(vs,vs.map(()=>n));
      }
    }else if(k===OVAL) {
      const large=Math.max(...s)>.26;
      const columns=large?(lowDetail?14:28):(lowDetail?7:12), rows=large?(lowDetail?6:12):(lowDetail?3:6);
      const vertex=(i,j)=>{const a=i*TAU/columns,b=-Math.PI/2+j*Math.PI/rows;return [Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];};
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
        const v=[vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1)];face(v,v);
      }
    }else {
      const count=k===HEX?6:Math.max(...s.slice(0,2))>.2?(lowDetail?17:40):(lowDetail?8:18);
      const ring=(i,z,f=1)=>[Math.cos(i*TAU/count)*f,Math.sin(i*TAU/count)*f,z];
      for(let i=0;i<count;i++){
        const vs=[ring(i,-1),ring(i+1,-1),ring(i+1,1),ring(i,1)];
        const side=ring(i+.5,0);face(vs,vs.map(v=>k===HEX?side:[v[0],v[1],0]));
        for(const z of [-1,1]){
          const cap=k===EYE?[ring(i,z,.48),ring(i+1,z,.48),ring(i+1,z),ring(i,z)]:[[0,0,z],ring(i,z),ring(i+1,z)];
          face(cap,cap.map(()=>[0,0,z]));
        }
      }
    }
  }
  return lowDetail?faces:new Float32Array(data);
}
function details(parts) {
  const extra=[];
  for(const p of parts){
    const [u,v,n]=p.axes;
    if(p.fx===GRILLE){
      const base=along(p.p,n,p.s[2]+.006),r=p.s[0]*.91;
      for(let i=-7;i<=7;i++){
        const x=r*i/8, h=Math.sqrt(r*r-x*x);
        for(const [a,b] of [[u,v],[v,u]]){
          extra.push({k:BOX,p:add(base,mul(a,x)),s:[.005,h,.005],axes:[a,b,n],mat:finish(0x192f45,.3),fx:0,group:p.group});
        }
      }
    }
    if(p.fx===DIAL) {
      const direction=unit(add(mul(u,Math.cos(p.arg)),mul(v,Math.sin(p.arg))));
      const len=p.s[0]*.69;
      extra.push({k:BOX,p:along(along(p.p,n,p.s[2]+.004),direction,len*.34),
        s:[len*.6,.005,.003],axes:[direction,cross(n,direction),n],mat:finish(0x392e27),fx:0,group:p.group});
    }
  }
  return parts.concat(extra);
}

function camera(width,height,yaw,pitch,exploded) {
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp],toward=[sy*cp,sp,cy*cp];
  const scale=Math.min(width/8.85,height/5.84);
  return {right,up,toward,scale,cx:width*.505,cy:height*.513,center:[0,2.11,0],exploded};
}
function displacement(group,t) {
  if(group===2)return [-.07*t,.58*t,-.11*t];
  if(group===3)return [.36*t,.11*t,.06*t];
  return [0,group===1?.065*t:0,0];
}
function makeGL(canvas,parts) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return null;
  const vsrc='precision highp float;attribute vec3 pos,nrm,col;attribute float gloss,metal,grp;uniform vec3 rightV,upV,toV;uniform vec2 screen,mid;uniform float scale,stage;varying vec3 N,C;varying float shine,metalness,alt;void main(){vec3 d=grp>2.5?vec3(.36,.11,.06):(grp>1.5?vec3(-.07,.58,-.11):(grp>.5?vec3(0.,.065,0.):vec3(0.)));vec3 p=pos+d*stage-vec3(0.,2.11,0.);gl_Position=vec4(dot(p,rightV)*scale*2./screen.x+mid.x,dot(p,upV)*scale*2./screen.y+mid.y,-dot(p,toV)/16.,1.);N=nrm;C=col;shine=gloss;metalness=metal;alt=pos.y;}';
  const fsrc='precision highp float;varying vec3 N,C;varying float shine,metalness,alt;uniform vec3 toV;void main(){vec3 n=normalize(N);vec3 l=normalize(vec3(-.51,.90,.72));vec3 h=normalize(l+toV);float lam=max(dot(n,l),0.);float fill=max(dot(n,normalize(vec3(.75,.24,-.6))),0.);float ao=mix(.84,1.,smoothstep(.0,1.9,alt));float spec=pow(max(dot(n,h),0.),mix(18.,58.,shine))*(.22+metalness*.35);vec3 c=C*(.61+.55*lam+.19*fill+.12*max(n.y,0.))*ao+vec3(.83,.91,1.)*spec;gl_FragColor=vec4(c,1.);}';
  const shaders=[];
  function compile(type,source){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error('Shader compilation failed');
    shaders.push(sh);return sh;
  }
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vsrc));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Scene initialization failed');
  gl.useProgram(program);
  const data=surfaces(parts),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const total=data.length/12;
  for(const [key,size,offset] of [['pos',3,0],['nrm',3,3],['col',3,6],['gloss',1,9],['metal',1,10],['grp',1,11]]){
    const index=gl.getAttribLocation(program,key);gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,48,offset*4);
  }
  const loc={};for(const k of ['rightV','upV','toV','screen','mid','scale','stage'])loc[k]=gl.getUniformLocation(program,k);
  gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  return {
    draw(c,w,h){
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(loc.rightV,c.right);gl.uniform3fv(loc.upV,c.up);gl.uniform3fv(loc.toV,c.toward);
      gl.uniform2f(loc.screen,w,h);gl.uniform2f(loc.mid,2*c.cx/w-1,1-2*c.cy/h);
      gl.uniform1f(loc.scale,c.scale);gl.uniform1f(loc.stage,c.exploded);gl.drawArrays(gl.TRIANGLES,0,total);
    },
    release(){gl.deleteBuffer(buffer);gl.deleteProgram(program);shaders.forEach(s=>gl.deleteShader(s));}
  };
}
function makeCanvas(canvas,parts){
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const light=unit([-.51,.90,.72]),faces=surfaces(parts,true);
  return {draw(c,w,h){
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);ctx.clearRect(0,0,w,h);
    const frame=[],offsets=[0,1,2,3].map(g=>sub(displacement(g,c.exploded),c.center));
    for(const face of faces){
      if(dot(face.norm,c.toward)<-.02)continue;
      const pts=face.points.map(p=>add(p,offsets[face.group]));
      const z=pts.reduce((a,p)=>a+dot(p,c.toward),0)/pts.length;
      const half=unit(add(light,c.toward));
      const shade=.61+.55*Math.max(0,dot(face.norm,light))+.1*Math.max(face.norm[1],0);
      const spec=Math.pow(Math.max(0,dot(half,face.norm)),28)*.2;
      const color=face.mat.slice(0,3).map(v=>Math.min(255,Math.round((v*shade+spec)*255)));
      frame.push({z,fill:'rgb('+color.join(',')+')',pts:pts.map(p=>[c.cx+dot(p,c.right)*c.scale,c.cy-dot(p,c.up)*c.scale])});
    }
    frame.sort((a,b)=>a.z-b.z);
    for(const f of frame){ctx.beginPath();f.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();ctx.lineWidth=.38;ctx.strokeStyle=f.fill;ctx.stroke();}
  },release(){}};
}

export function mountScene(container,options={}) {
  const parts=details(buildChiller());
  let canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');container.append(canvas);
  let renderer;
  try { if(!options.canvasOnly)renderer=makeGL(canvas,parts); } catch {}
  if(!renderer) {
    const next=document.createElement('canvas');next.setAttribute('aria-hidden','true');canvas.replaceWith(next);canvas=next;
    renderer=makeCanvas(canvas,parts);
  }
  if(!renderer){canvas.remove();return ()=>{};}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let x=0,y=0,goalX=0,goalY=0,w=0,h=0,stage=0,visible=true,raf=0,dead=false,lastFrame=0;
  function readScroll(){stage=reduce.matches?0:clamp(window.scrollY/Math.max(340,container.closest('section').offsetHeight*.85),0,1);}
  function frame(){
    raf=0;if(!visible||dead)return;
    const now=performance.now(), blend=1-Math.exp(-Math.min(Math.max(now-lastFrame,8),68)/42);
    lastFrame=now;
    if(reduce.matches){x=0;y=0;}else{
      x+=(goalX-x)*blend;y+=(goalY-y)*blend;
      if(Math.abs(x-goalX)+Math.abs(y-goalY)<.004){x=goalX;y=goalY;}
    }
    const view=camera(w,h,.53+x*.221+stage*.11,.235+y*.115+stage*.08,stage);
    renderer.draw(view,w,h);
    container.classList.add('is-mounted');
    if(!reduce.matches&&(Math.abs(x-goalX)+Math.abs(y-goalY)>.004))schedule();
  }
  function schedule(){if(!raf&&!dead&&visible&&w&&h)raf=requestAnimationFrame(frame);}
  function resize(){const r=container.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);const dpr=Math.min(devicePixelRatio||1,1.8);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);readScroll();schedule();}
  function point(ev){if(reduce.matches||ev.pointerType==='touch')return;const r=container.getBoundingClientRect();goalX=clamp((ev.clientX-r.left)/w*2-1,-1,1);goalY=clamp(1-(ev.clientY-r.top)/h*2,-1,1);schedule();}
  function leave(){goalX=0;goalY=0;schedule();}
  function scroll(){if(!visible)return;readScroll();schedule();}
  function media(){if(reduce.matches){goalX=goalY=x=y=0;}readScroll();schedule();}
  const ro=new ResizeObserver(resize);ro.observe(container);
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){readScroll();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}},{rootMargin:'25px'});
  io.observe(container);container.addEventListener('pointermove',point);container.addEventListener('pointerleave',leave);
  window.addEventListener('scroll',scroll,{passive:true});reduce.addEventListener('change',media);resize();
  return ()=>{dead=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();window.removeEventListener('scroll',scroll);container.removeEventListener('pointermove',point);container.removeEventListener('pointerleave',leave);reduce.removeEventListener('change',media);renderer.release();canvas.remove();container.classList.remove('is-mounted');};
}
