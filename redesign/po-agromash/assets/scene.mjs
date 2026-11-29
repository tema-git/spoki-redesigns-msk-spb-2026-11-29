// Dimensions are in model space. X is the common axis of the pulper and drive.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sat = x => clamp(x, 0, 1);
const TAU = Math.PI * 2;

const finishes = [
  // name, sRGB, metal, roughness, brushing, self-illumination
  ["case",    0x575e5c, .83, .39, .86, 0],
  ["door",    0x64675f, .84, .36, 1,   0],
  ["fold",    0x89928f, .89, .31, .86, 0],
  ["frame",   0x909c9e, .88, .32, .83, 0],
  ["shell",   0xc4cbcb, .92, .27, 1,   0],
  ["chute",   0x9da7a7, .87, .36, .91, 0],
  ["edge",    0xcbd3d2, .95, .19, .63, 0],
  ["turned",  0xa5b0b1, .91, .25, .66, 0],
  ["washer",  0x697578, .86, .33, .35, 0],
  ["seal",    0x252d30, .08, .79, 0,   0],
  ["recess",  0x111c20, .13, .65, 0,   0],
  ["gear",    0x384748, .55, .48, .05, 0],
  ["fin",     0x405253, .59, .42, .08, 0],
  ["endbell", 0x829092, .78, .36, .55, 0],
  ["panel",   0xb2bab7, .81, .35, .87, 0],
  ["bezel",   0x293335, .27, .48, 0,   0],
  ["lcd",     0x416468, .28, .22, 0,   .09],
  ["digit",   0xa6c6b3, .12, .46, 0,   .23],
  ["red",     0xc42f28, .13, .31, 0,   0],
  ["redbase", 0x842823, .15, .40, 0,   0],
  ["collar",  0xb59b59, .55, .38, .22, 0],
  ["green",   0x529c77, .13, .22, 0,   .24],
  ["amber",   0xc0944d, .16, .25, 0,   .17]
].map(([name, hex, metal, rough, brush, glow]) => {
  const rgb = [16, 8, 0].map(s => {
    const v = ((hex >> s) & 255) / 255;
    return v < .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  });
  return { name, rgb, metal, rough, brush, glow,
    f0: rgb.map(v => .042 * (1 - metal) + v * metal) };
});
const matId = Object.create(null);
finishes.forEach((m, i) => { matId[m.name] = i; });

function buildMachine() {
  const parts = Array.from({ length: 3 }, () => ({
    p: [], n: [], m: [], i: [], bounds: []
  }));
  let g = parts[0];
  const A = 2.59;

  function vertex(x, y, z, nx, ny, nz, m) {
    const i = g.m.length;
    g.p.push(x, y, z);
    g.n.push(nx, ny, nz);
    g.m.push(m);
    return i;
  }
  function endPiece(start) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    const p = g.p;
    for (let i = start * 3; i < p.length; i += 3) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
      z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]);
    }
    g.bounds.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
      (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2);
  }

  // Planar fields with genuinely rounded returns, rather than outlined cubes.
  function box(material, x, y, z, w, h, d, r = 0, tiltX = 0, cuts = 1) {
    const m = matId[material], start = g.m.length;
    const half = [w / 2, h / 2, d / 2];
    r = Math.min(r, Math.min(...half) * .98);
    const inner = half.map(v => v - r);
    const ticks = half.map(v => {
      if (!r) return [-v, v];
      const s = [];
      for (let k = 0; k <= cuts; ++k) s.push(-v + r * k / cuts);
      for (let k = 0; k <= cuts; ++k) s.push(v - r + r * k / cuts);
      return s;
    });
    const co = Math.cos(tiltX), si = Math.sin(tiltX);
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      for (const sign of [-1, 1]) {
        const base = g.m.length, stride = ticks[b].length;
        const p = [0, 0, 0];
        for (const v of ticks[c]) {
          for (const u of ticks[b]) {
            p[a] = sign * half[a]; p[b] = u; p[c] = sign * v;
            let px = p[0], py = p[1], pz = p[2], nx = 0, ny = 0, nz = 0;
            if (r) {
              const qx = clamp(px, -inner[0], inner[0]);
              const qy = clamp(py, -inner[1], inner[1]);
              const qz = clamp(pz, -inner[2], inner[2]);
              nx = px - qx; ny = py - qy; nz = pz - qz;
              const len = 1 / Math.hypot(nx, ny, nz);
              nx *= len; ny *= len; nz *= len;
              px = qx + r * nx; py = qy + r * ny; pz = qz + r * nz;
            } else {
              nx = a === 0 ? sign : 0;
              ny = a === 1 ? sign : 0;
              nz = a === 2 ? sign : 0;
            }
            vertex(x + px, y + py * co - pz * si, z + py * si + pz * co,
              nx, ny * co - nz * si, ny * si + nz * co, m);
          }
        }
        for (let j = 0; j < ticks[c].length - 1; j++) {
          for (let i = 0; i < stride - 1; i++) {
            const k = base + j * stride + i;
            g.i.push(k, k + 1, k + stride + 1, k, k + stride + 1, k + stride);
          }
        }
      }
    }
    endPiece(start);
  }

  // A lathe profile is a list of [axial station, radius]. Signed axes:
  // 1 = X, 2 = Y, 3 = Z. Profiles can also return along an internal bore.
  const circles = new Map();
  function circle(n, flat) {
    const key = n * 2 + Number(flat);
    if (!circles.has(key)) {
      const t = [];
      for (let i = 0; i <= n; i++) {
        const a = TAU * (i + (flat ? .5 : 0)) / n;
        t.push([Math.cos(a), Math.sin(a),
          Math.cos(a + Math.PI / n), Math.sin(a + Math.PI / n)]);
      }
      circles.set(key, t);
    }
    return circles.get(key);
  }
  function turn(material, axis, x, y, z, profile, sides = 40, flat = false, caps = true) {
    const m = matId[material], start = g.m.length;
    const a = Math.abs(axis), s = Math.sign(axis), t = circle(sides, flat);
    function put(u, b, c, nu, nb, nc) {
      u *= s; b *= s; nu *= s; nb *= s;
      if (a === 1) return vertex(x + u, y + b, z + c, nu, nb, nc, m);
      if (a === 2) return vertex(x + c, y + u, z + b, nc, nu, nb, m);
      return vertex(x + b, y + c, z + u, nb, nc, nu, m);
    }
    const ns = [];
    for (let j = 1; j < profile.length; j++) {
      const ds = profile[j][0] - profile[j - 1][0];
      const dr = profile[j][1] - profile[j - 1][1];
      const inv = 1 / (Math.hypot(ds, dr) || 1);
      ns.push([-dr * inv, ds * inv]);
    }
    function blend(n, other) {
      if (!other || n[0] * other[0] + n[1] * other[1] < .64) return n;
      const a0 = n[0] + other[0], b0 = n[1] + other[1], l = Math.hypot(a0, b0);
      return [a0 / l, b0 / l];
    }
    for (let j = 0; j < ns.length; j++) {
      const n0 = blend(ns[j], ns[j - 1]), n1 = blend(ns[j], ns[j + 1]);
      const lo = profile[j], hi = profile[j + 1], base = g.m.length;
      if (!flat) {
        for (let row = 0; row < 2; row++) {
          const point = row ? hi : lo;
          const normal = row ? n1 : n0;
          for (let k = 0; k <= sides; k++) {
            const [cy, sz] = t[k];
            put(point[0], cy * point[1], sz * point[1], normal[0], cy * normal[1], sz * normal[1]);
          }
        }
        for (let k = 0; k < sides; k++) {
          const i = base + k, upper = i + sides + 1;
          g.i.push(i, i + 1, upper + 1, i, upper + 1, upper);
        }
      } else {
        for (let k = 0; k < sides; k++) {
          const b = g.m.length;
          const [ca,sa,cn,sn] = t[k];
          const [cb,sb] = t[k+1];
          for (const [u,r,cc,ss] of [[lo[0],lo[1],ca,sa],[lo[0],lo[1],cb,sb],[hi[0],hi[1],cb,sb],[hi[0],hi[1],ca,sa]]) {
            put(u,cc*r,ss*r,ns[j][0],cn*ns[j][1],sn*ns[j][1]);
          }
          g.i.push(b,b+1,b+2,b,b+2,b+3);
        }
      }
    }
    if (caps) {
      for (const [node,sign] of [[profile[0],-1],[profile[profile.length-1],1]]) {
        const middle=put(node[0],0,0,sign,0,0);
        for (let k=0;k<=sides;k++) put(node[0],t[k][0]*node[1],t[k][1]*node[1],sign,0,0);
        for (let k=0;k<sides;k++) {
          if (sign<0) g.i.push(middle,middle+k+2,middle+k+1);
          else g.i.push(middle,middle+k+1,middle+k+2);
        }
      }
    }
    endPiece(start);
  }

  const shaft = (name,axis,x,y,z,length,radius,sides=36) =>
    turn(name,axis,x,y,z,[[0,radius],[length,radius]],sides);
  const screw = (x,y,z) => turn("turned",3,x,y,z,[[0,.037],[.018,.044],[.034,.036]],6,true);

  // Lower frame: two open bays, square tube, individual levelling feet.
  for (const x of [-.72,.91]) for (const z of [-.68,.68]) {
    shaft("seal",2,x,.035,z,.055,.116,20);
    shaft("turned",2,x,.09,z,.14,.052,16);
    box("frame",x,.47,z,.11,.54,.11,.012);
  }
  for (const y of [.25,.7]) {
    for (const z of [-.68,.68]) box("frame",.095,y,z,1.75,.12,.12,.015);
    for (const x of [-.72,.91]) box("frame",x,y,0,.115,.12,1.36,.014);
  }
  box("recess",.09,.79,0,1.71,.15,1.33,.02);
  box("case",.09,1.94,0,1.83,2.27,1.48,.045,0,2);
  box("seal",.09,1.93,.744,1.66,2.14,.019,.018);
  box("door",.09,1.94,.766,1.60,2.06,.037,.018);
  for (const x of [-.60,.78]) for (const y of [1.00,2.87]) screw(x,y,.789);
  for (const y of [1.25,2.58]) box("edge",-.68,y,.80,.08,.21,.07,.018);
  box("fold",.09,3.095,0,1.91,.10,1.53,.026);
  box("edge",.09,.865,.02,1.88,.065,1.52,.013);
  // Front emergency stop with collar, and a flush metal latch.
  shaft("collar",3,.69,2.67,.795,.043,.135);
  shaft("redbase",3,.69,2.67,.84,.050,.072);
  turn("red",3,.69,2.67,.89,[[0,.070],[.015,.099],[.061,.099],[.075,.087]],28);
  box("washer",.71,1.92,.801,.065,.22,.044,.015);

  // Freestanding electrical control box, LCD and pilot lights.
  for (const x of [-.36,.55]) box("frame",x,3.2,.02,.085,.23,.62,.01);
  box("panel",.10,3.63,.02,1.20,.76,.49,.037,0,2);
  box("fold",.10,3.63,.277,1.13,.69,.031,.015);
  box("bezel",-.18,3.72,.303,.38,.19,.03,.015);
  box("lcd",-.18,3.72,.322,.31,.137,.015,.006);
  for (const x of [-.28,-.21,-.13]) box("digit",x,3.72,.332,.034,.046,.005);
  for (const [x,y,mat] of [[.23,3.78,"green"],[.42,3.78,"amber"],[.23,3.54,"seal"],[.42,3.54,"red"]]) {
    shaft("bezel",3,x,y,.3,.025,.060,20);
    shaft(mat,3,x,y,.322,.038,.043,20);
  }
  for (const x of [-.40,.60]) for (const y of [3.37,3.88]) screw(x,y,.296);

  // Left-hand conical screw housing with a bolted flange and discharge.
  g=parts[1];
  turn("shell",1,0,A,0,[[-3.14,.22],[-3.06,.27],[-2.85,.42],[-2.64,.51],[-1.27,.57],[-.93,.60],[-.83,.60]],64);
  turn("turned",1,0,A,0,[[-3.23,.11],[-3.20,.17],[-3.11,.20],[-3.075,.25]],36);
  for (const x of [-2.69,-1.02]) shaft("edge",1,x,A,0,.049,x< -2?.52:.605,48);
  shaft("fold",1,-.96,A,0,.11,.66,52);
  shaft("seal",1,-.854,A,0,.028,.623,48);
  for (let k=0;k<10;k++) {
    const ang=k*TAU/10;
    shaft("washer",1,-.99,A+Math.cos(ang)*.59,Math.sin(ang)*.59,.060,.048,6);
  }
  turn("chute",2,-1.72,1.64,.18,[[0,.175],[.13,.16],[.33,.18],[.48,.27]],32);
  shaft("edge",2,-1.72,1.64,.18,.045,.191,36);
  // Right-hand reduction gear and ribbed drive motor.
  g=parts[2];
  shaft("washer",1,1.005,A,0,.105,.49);
  turn("gear",1,1.10,A,0,[[0,.43],[.12,.45],[.28,.41],[.39,.35]],48);
  shaft("gear",1,1.46,A,0,.80,.32,44);
  for (let k=0;k<18;k++) {
    const angle=k*TAU/18;
    shaft("fin",1,1.50,A+Math.cos(angle)*.34,Math.sin(angle)*.34,.71,.043,6);
  }
  turn("endbell",1,2.21,A,0,[[0,.36],[.04,.38],[.24,.37],[.30,.32],[.32,.25]],48);
  for(const x of [1.39,2.20])shaft("fold",1,x,A,0,.045,.36,44);
  box("gear",1.74,A+.39,0,.38,.15,.32,.025);
  return parts;
}

function studioEnvironment(T, renderer) {
  const c=document.createElement("canvas");
  c.width=512; c.height=256;
  const ctx=c.getContext("2d");
  const sky=ctx.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,"#8eabbc");sky.addColorStop(.30,"#d7e1df");sky.addColorStop(.46,"#677e87");
  sky.addColorStop(.52,"#142b39");sky.addColorStop(.70,"#838b88");sky.addColorStop(1,"#343a38");
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,256);
  ctx.fillStyle="#fff8dd";ctx.fillRect(60,37,122,45);
  ctx.fillStyle="#ebf9ff";ctx.fillRect(311,25,146,39);ctx.fillRect(218,67,11,80);
  ctx.fillStyle="#252c31";ctx.fillRect(6,97,85,27);ctx.fillRect(327,154,99,30);
  const tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;tex.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);
  const env=pmrem.fromEquirectangular(tex);pmrem.dispose();tex.dispose();
  return env;
}

function webglView(container,T,parts) {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.26;
  const scene=new T.Scene(), model=new T.Group(), groups=[], geometries=[];
  scene.add(model);
  const environment=studioEnvironment(T,renderer);scene.environment=environment.texture;
  const materials=finishes.map(f=>{
    const color=new T.Color(...f.rgb);
    return new T.MeshStandardMaterial({color,metalness:f.metal,roughness:f.rough,envMapIntensity:1.35,
      emissive:new T.Color(...f.rgb),emissiveIntensity:f.glow,side:T.DoubleSide});
  });
  for(const part of parts){
    const group=new T.Group(); model.add(group);groups.push(group);
    const buckets=materials.map(()=>[]);
    for(let i=0;i<part.i.length;i+=3){
      const a=part.i[i];buckets[part.m[a]].push(a,part.i[i+1],part.i[i+2]);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(part.p,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(part.n,3));
    const indices=[];buckets.forEach((bucket,material)=>{
      if(bucket.length){geo.addGroup(indices.length,bucket.length,material);for(const j of bucket)indices.push(j);}
    });
    geo.setIndex(indices);geometries.push(geo);group.add(new T.Mesh(geo,materials));
  }
  const camera=new T.OrthographicCamera(-4,4,2.5,-2.5,.01,85);
  const centre=new T.Vector3(-.22,2.04,0), eye=new T.Vector3(3.5,3.15,12);
  camera.position.copy(centre).add(eye);camera.lookAt(centre);
  const hemi=new T.HemisphereLight(0xf3f9ff,0x92948b,1.05);scene.add(hemi);
  const key=new T.DirectionalLight(0xfff4da,2.4);key.position.set(-4,6,5);scene.add(key);
  const rim=new T.DirectionalLight(0xc0e4ff,2.7);rim.position.set(3,5,-4);scene.add(rim);
  const fill=new T.DirectionalLight(0xc4dbea,1.1);fill.position.set(5,2,4);scene.add(fill);
  const canvas=renderer.domElement;canvas.setAttribute("aria-hidden","true");container.append(canvas);
  let dimension="";
  return {
    canvas,
    draw(w,h,x,y,progress){
      if(dimension!==w+"x"+h){
        dimension=w+"x"+h;renderer.setSize(w,h,false);
        const aspect=w/h, halfY=Math.max(2.47,3.35/aspect);
        camera.left=-halfY*aspect;camera.right=halfY*aspect;camera.top=halfY;camera.bottom=-halfY;camera.updateProjectionMatrix();
      }
      model.rotation.y=-.11+x*.23-progress*.16;model.rotation.x=y*.057+progress*.014;
      groups[1].position.x=-progress*.28;groups[2].position.x=progress*.15;
      key.position.x=-4+x*2.4;renderer.render(scene,camera);
    },
    dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();environment.dispose();renderer.dispose();canvas.remove();}
  };
}

// The same silhouette remains legible if WebGL is unavailable.
function canvasView(container,parts){
  const canvas=document.createElement("canvas");canvas.setAttribute("aria-hidden","true");container.append(canvas);
  const ctx=canvas.getContext("2d"), faces=[];
  for (const [group,part] of parts.entries()){
    for(let i=0;i<part.i.length;i+=3){
      const indices=part.i.slice(i,i+3);const pts=indices.map(k=>part.p.slice(k*3,k*3+3));
      const k=indices[0], m=finishes[part.m[k]], norm=part.n.slice(k*3,k*3+3);
      faces.push({pts,group,m,norm});
    }
  }
  return {canvas,draw(w,h,x,y,progress){
    const ratio=Math.min(devicePixelRatio||1,1.5);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const size=Math.min(w/6.8,h/4.85);
    const az=-.34+x*.21-progress*.13, el=.20+y*.05,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
    function project([vx,vy,vz],offset){
      const a=vx+offset+.24,b=vy-2.04;
      const sx=ca*a+sa*vz,sz=-sa*a+ca*vz;
      return [w*.5+sx*size,h*.5-(ce*b-se*sz)*size,se*b+ce*sz];
    }
    const draw=[];
    for(const f of faces){
      const [nx,ny,nz]=f.norm;
      const facing=se*ny+ce*(-sa*nx+ca*nz);
      if(facing<-.01)continue;
      const offset=f.group===1?-progress*.28:f.group===2?progress*.15:0;
      const pts=f.pts.map(v=>project(v,offset));
      const strength=.46+.38*Math.max(0,-nx*.4+ny*.8+nz*.55)+.21*Math.pow(Math.max(0,facing),6);
      const rgb=f.m.rgb.map(ch=>Math.round(Math.min(255,(Math.pow(ch,1/2.2)*221+29)*strength)));
      draw.push({p:pts,z:pts[0][2]+pts[1][2]+pts[2][2],color:"rgb("+rgb.join(",")+")"});
    }
    draw.sort((a,b)=>a.z-b.z);
    for(const f of draw){
      ctx.beginPath();ctx.moveTo(f.p[0][0],f.p[0][1]);ctx.lineTo(f.p[1][0],f.p[1][1]);ctx.lineTo(f.p[2][0],f.p[2][1]);ctx.closePath();
      ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.45;ctx.stroke();
    }
  },dispose(){canvas.remove();}};
}

export function mountScene(container, options={}) {
  const parts=buildMachine();let view;
  try {if(!options.THREE)throw Error();view=webglView(container,options.THREE,parts);}
  catch {view=canvasView(container,parts);}
  const reduced=matchMedia("(prefers-reduced-motion: reduce)"),fine=matchMedia("(hover: hover) and (pointer: fine)");
  let px=0,py=0,raf=0,visible=true;
  const render=()=>{
    raf=0;if(!visible)return;
    const r=container.getBoundingClientRect();if(r.width<1||r.height<1)return;
    const p=reduced.matches?0:sat(scrollY/(innerHeight*.86));
    view.draw(Math.round(r.width),Math.round(r.height),reduced.matches?0:px,reduced.matches?0:py,p);
    container.classList.add("ready");
  };
  const update=()=>{if(!raf && visible)raf=requestAnimationFrame(render);};
  const pointer=e=>{
    if(!fine.matches || reduced.matches)return;const r=container.getBoundingClientRect();
    px=clamp((e.clientX-r.left)/r.width*2-1,-1,1);py=clamp((e.clientY-r.top)/r.height*2-1,-1,1);update();
  };
  const leave=()=>{px=0;py=0;update();};
  const resize=new ResizeObserver(update);resize.observe(container);
  const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;update();});observer.observe(container);
  const loss=e=>{e.preventDefault();view.dispose();view=canvasView(container,parts);update();};
  const initialCanvas=view.canvas;initialCanvas.addEventListener("webglcontextlost",loss);
  container.addEventListener("pointermove",pointer);container.addEventListener("pointerleave",leave);
  window.addEventListener("scroll",update,{passive:true});reduced.addEventListener("change",leave);render();
  return ()=>{cancelAnimationFrame(raf);resize.disconnect();observer.disconnect();view.dispose();
    initialCanvas.removeEventListener("webglcontextlost",loss);
    container.removeEventListener("pointermove",pointer);container.removeEventListener("pointerleave",leave);
    window.removeEventListener("scroll",update);reduced.removeEventListener("change",leave);};
}

