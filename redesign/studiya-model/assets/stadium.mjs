const TAU = Math.PI * 2;
const CZ = -0.18;
const XBASE = 7.15, ZBASE = 5.18, CORNER = 0.54;
const AZ = 0.345, EL = 0.805;
const MODULES = 8;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const shift = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A ray-parametrised superellipse keeps the bay spacing regular at the axes.
function oval(t, rx, rz, y, power = 2) {
  const c = Math.cos(t), s = Math.sin(t);
  const k = power === 2 ? 1 :
    Math.pow(Math.pow(Math.abs(c), power) + Math.pow(Math.abs(s), power), -1 / power);
  return [rx * c * k, y, CZ + rz * s * k];
}

function outline(inset = 0) {
  const x = XBASE - inset, z = ZBASE - inset, c = CORNER;
  return [
    [-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c],
    [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]
  ];
}

function lift(k, e) {
  if (k < 0) return [0, 0, 0];
  const t = (k + 0.5) * TAU / MODULES;
  return [
    e * 0.45 * Math.cos(t),
    e * (0.71 + 0.085 * Math.cos(t + 1.1)),
    e * 0.47 * Math.sin(t)
  ];
}

function solid(p, footprint, lo, hi, side, top, topFootprint = footprint) {
  const a = footprint.map(([x, z]) => [x, lo, z]);
  const b = topFootprint.map(([x, z]) => [x, hi, z]);
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    p.face([a[i], b[i], b[j], a[j]], side);
  }
  p.face(b.reverse(), top);
}

function box(p, x, y, z, w, h, d, angle, color, top = color) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const footprint = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [
    x + i * w * c / 2 - j * d * s / 2, z + i * w * s / 2 + j * d * c / 2
  ]);
  solid(p, footprint, y, y + h, color, top);
}

function ribbon(p, a, b, n, color, start = 0, end = TAU) {
  let l = a(start), r = b(start);
  for (let i = 1; i <= n; i++) {
    const t = mix(start, end, i / n), ll = a(t), rr = b(t);
    p.face([l, r, rr, ll], typeof color === 'function' ? color(i) : color);
    l = ll; r = rr;
  }
}

function disc(p, rx, rz, y, col, n, power = 2) {
  const v = [];
  for (let i = n - 1; i >= 0; --i) v.push(oval(i * TAU / n, rx, rz, y, power));
  p.face(v, col);
}

function flatLine(p, a, b, width, color) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const k = width * 0.5 / (Math.hypot(dx, dz) || 1), x = -dz * k, z = dx * k;
  p.face([shift(a, x, 0, z), shift(b, x, 0, z), shift(b, -x, 0, -z), shift(a, -x, 0, -z)], color);
}

function arcLine(p, x, z, y, r, start, end, width, color, n) {
  ribbon(p,
    t => [x + (r - width / 2) * Math.cos(t), y, z + (r - width / 2) * Math.sin(t)],
    t => [x + (r + width / 2) * Math.cos(t), y, z + (r + width / 2) * Math.sin(t)],
    n, color, start, end);
}

function estate(kit) {
  const low = kit.vector;
  const layers = [
    [-0.348, -0.302, 0.115, 0.038, 0x403739, 0x514448],
    [-0.302, -0.234, 0.038, 0.015, 0x4b4142, 0x756369],
    [-0.234, -0.205, 0.012, 0.012, 0xd5bd95, 0xeadcc3],
    [-0.205, -0.073, 0.016, 0, 0x454044, 0x5c5151],
    [-0.073, -0.038, 0, 0, 0xb4a18a, 0xddcdb2],
    [-0.038, 0.006, 0.01, 0.025, 0xc7c1b4, 0xc4c1b7]
  ];
  layers.forEach(([a, b, i, j, c, d], k) => {
    solid(kit.pen(-1, 'body', -30 + k), outline(i), a, b, c, d, outline(j));
  });

  const site = kit.pen(-1, 'body', -19);
  const beds = kit.pen(-1, 'body', -18);
  const details = kit.pen(-1, 'body', 0);
  const rnd = randomSource(312650);
  const n = low ? 72 : 120;
  const gateDistance = t => Math.min(
    Math.abs(Math.atan2(Math.sin(t - 1.265), Math.cos(t - 1.265))),
    Math.abs(Math.atan2(Math.sin(t - 1.265 - Math.PI), Math.cos(t - 1.265 - Math.PI)))
  );

  function garden(t, r, y, atGate) {
    const a = oval(t, 5.99, 4.29, y, 2.12);
    const dx = a[0], dz = a[2] - CZ;
    const bx = XBASE - 0.26, bz = ZBASE - 0.27;
    const zs = bz - Math.sign(dz) * CZ;
    const m = Math.min(bx / (Math.abs(dx) || 1e-9), zs / (Math.abs(dz) || 1e-9),
      (bx + zs - CORNER) / (Math.abs(dx) + Math.abs(dz)));
    const b = atGate ? oval(t, 6.45, Math.sin(t) > 0 ? 4.44 : 4.27, y) :
      [dx * m, y, CZ + dz * m];
    return between(a, b, r);
  }

  // Raised cut-felt lawn panels. The unplanted gaps are the radial walks.
  for (let i = 0; i < 24; i++) {
    const start = 1.265 + (i + 0.095) * TAU / 24;
    const end = 1.265 + (i + 0.91) * TAU / 24;
    const t = (start + end) / 2, gd = gateDistance(t);
    if (gd < 0.15) continue;
    const gate = gd < 0.69;
    const a = s => garden(s, 0.025, 0.041, gate);
    const b = s => garden(s, 0.985, 0.041, gate);
    const col = [0x93965d, 0xa2a16a, 0x91945f, 0x9c9d68, 0x888e5d][i % 5];
    ribbon(beds, a, b, 6, col, start, end);
    ribbon(beds, s => shift(a(s), 0, -0.031, 0), a, 6, 0x85816d, start, end);
    ribbon(beds, b, s => shift(b(s), 0, -0.031, 0), 6, 0x817f68, start, end);
    for (const s of [start, end]) {
      const u = a(s), v = b(s);
      beds.face([u, v, shift(v, 0, -0.031, 0), shift(u, 0, -0.031, 0)], 0x87826b);
    }
    let count = gate ? 1 : 3 + Math.floor(rnd() * 2);
    if (low) count = Math.min(count, 3);
    for (let j = 0; j < count; j++) {
      const v = garden(mix(start, end, (j + 0.22 + 0.53 * rnd()) / count),
        0.21 + 0.62 * rnd(), 0.045, gate);
      if ((v[0] > 5.95 && Math.abs(v[2] + 0.48) < 1.12) ||
          (v[0] < -5.87 && Math.abs(v[2] - 1.12) < 0.98)) continue;
      tree(details, v, (gate ? 0.37 : 0.42) + rnd() * 0.31, rnd, low);
    }
  }

  // Terraced apron, with fine, incised paving joints rather than a road texture.
  const aprons = [
    [5.98, 4.28, 0.038, 0xaaa9a5],
    [5.88, 4.21, 0.066, 0xd1d0c9],
    [5.78, 4.13, 0.095, 0xc6cbd0]
  ];
  aprons.forEach(([rx, rz, y, color], i) => {
    const pen = kit.pen(-1, 'body', -16 + i);
    ribbon(pen, t => oval(t, rx, rz, y - 0.028, 2.12),
      t => oval(t, rx, rz, y, 2.12), n, 0xa8abb0);
    disc(pen, rx, rz, y, color, n, 2.12);
  });
  for (let j = 0; j < 80; j++) {
    const t = j * TAU / 80;
    flatLine(kit.pen(-1, 'body', -12), oval(t, 5.27, 3.76, 0.097, 2.12),
      oval(t, 5.779, 4.129, 0.097, 2.12), 0.009, 0xb3b8bb);
  }

  for (let j = 0; j < 36; j++) {
    const t = TAU * (j + 0.4) / 36;
    const b = oval(t, 5.83, 4.16, 0.07, 2.12);
    details.rod(b, shift(b, 0, 0.12, 0), 0.014, 0x8c8983, 5);
    details.rod(shift(b, 0, 0.12, 0), shift(b, 0, 0.155, 0), 0.019, 0xefecdb, 6, true);
  }

  bus(site, details, 6.4, -0.51, Math.PI * 0.54, 0xad613f);
  bus(site, details, -6.36, 1.11, Math.PI * 0.46, 0x798f92);
  gateway(kit, 1.265, false);
  gateway(kit, 1.265 + Math.PI, true);
}

function tree(p, base, height, rand, low) {
  const [x, y, z] = base, tall = rand() > 0.79;
  const r = height * (tall ? 0.238 : 0.345);
  const trunkTop = [x + (rand() - 0.5) * 0.04, y + height * 0.71, z];
  p.rod(base, trunkTop, height * 0.034, 0x72604c, 5);
  const schemes = [
    [0x7a8651, 0x939959, 0x687c4e, 0x889058],
    [0x8c894c, 0xa99c5b, 0x7b8049, 0x969452],
    [0x637b55, 0x7b8a5c, 0x5e7352, 0x899764],
    [0x987b48, 0xac9055, 0x88794b, 0x96844e]
  ];
  const colors = schemes[Math.floor(rand() * schemes.length)];
  const clusters = low || tall ? 1 : 3;
  for (let m = 0; m < clusters; m++) {
    const a = m * 2.4 + rand(), radius = r * (m ? 0.64 : 0.91);
    const cx = x + (m ? Math.cos(a) * r * 0.51 : 0);
    const cz = z + (m ? Math.sin(a) * r * 0.51 : 0);
    const cy = y + height * (m ? 0.55 : 0.65), ry = height * (m ? 0.23 : 0.35);
    const n = low ? 6 : 8, rings = [];
    const phase = rand() * 2;
    for (let j = 0; j <= 4; j++) {
      const u = j * Math.PI / 4, ring = [];
      for (let k = 0; k < n; k++) {
        const t = k * TAU / n + phase + (j % 2) * 0.24;
        const rad = Math.sin(u) * radius * (0.86 + 0.25 * rand());
        ring.push([cx + Math.cos(t) * rad, cy - Math.cos(u) * ry +
          (j === 0 || j === 4 ? 0 : (rand() - 0.5) * ry * 0.24), cz + Math.sin(t) * rad]);
      }
      rings.push(ring);
    }
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < n; k++) {
        const l = (k + 1) % n, c = colors[Math.floor(rand() * 4)];
        if (j !== 0) p.face([rings[j][k], rings[j + 1][k], rings[j][l]], c);
        if (j !== 3) p.face([rings[j][l], rings[j + 1][k], rings[j + 1][l]], c);
      }
    }
  }
}

function bus(ground, p, x, z, a, stripe) {
  const c = Math.cos(a), s = Math.sin(a);
  const point = (u, y, v) => [x + c * u - s * v, y, z + s * u + c * v];
  const part = (u, y, v, w, h, d, color, top) => {
    const q = point(u, y, v);
    box(p, q[0], y, q[2], w, h, d, a, color, top);
  };
  box(ground, x, 0.042, z, 1.82, 0.013, 0.48, a, 0xb8b6aa, 0xb9b7ad);
  part(0, 0.104, 0, 0.79, 0.117, 0.202, 0xe3dcbe);
  part(0, 0.154, 0, 0.795, 0.033, 0.207, stripe);
  part(0, 0.221, 0, 0.764, 0.112, 0.196, 0x4d646c);
  part(0, 0.333, 0, 0.777, 0.026, 0.204, 0xdddccc, 0xf3eddb);
  part(-0.08, 0.36, 0, 0.216, 0.022, 0.106, 0xc9c8ba);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++)
      part(-0.362 + j * 0.116, 0.218, side * 0.1, 0.014, 0.116, 0.008, 0xe4deca);
    for (const u of [-0.252, 0.249]) {
      p.rod(point(u, 0.116, side * 0.095), point(u, 0.116, side * 0.114),
        0.066, 0x494847, 10, true);
      p.rod(point(u, 0.116, side * 0.114), point(u, 0.116, side * 0.118),
        0.028, 0xbcbaab, 8, true);
    }
  }
}

function gateway(kit, mid, rear) {
  const p = kit.pen(-1, 'body', 0);
  const foot = kit.pen(-1, 'body', -8);
  const rx = rear ? 6.48 : 6.67, rz = rear ? 4.47 : 4.73;
  const scale = rear ? 0.82 : 1;
  const loc = t => oval(t, rx, rz, 0);
  function station(t) {
    const c = loc(t), a = Math.atan2(-rz * Math.cos(t), rx * Math.sin(t));
    const co = Math.cos(a), si = Math.sin(a);
    return {
      a,
      pt: (u, y, v) => [c[0] + co * u - si * v, y, c[2] + si * u + co * v]
    };
  }
  const central = station(mid), span = rear ? 0.49 : 0.63;
  const opening = rear ? 0.11 : 0.135;
  const count = rear ? 7 : 9;
  const sandstone = 0xd4b38a, cream = 0xede0be, edge = 0xf5e9ce;
  const piece = (pen, st, x, y, z, w, h, d, col, top) => {
    const q = st.pt(x, y, z);
    box(pen, q[0], y, q[2], w, h, d, st.a, col, top);
  };

  // Two curved, genuinely pierced arcades flanking the old entrance pavilion.
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const t0 = mid + side * mix(opening, span, i / count);
      const t1 = mid + side * mix(opening, span, (i + 1) / count);
      const st = station((t0 + t1) / 2), A = loc(t0), B = loc(t1);
      const w = Math.hypot(A[0] - B[0], A[2] - B[2]) + 0.007;
      const r = (w - 0.1 * scale) / 2, y0 = 0.097, spring = 0.404 * scale;
      const eave = 0.673 * scale;
      piece(p, st, 0, 0.035, 0, w + 0.015, 0.062, 0.202 * scale, 0xc6b18d);
      for (const sign of [-1, 1]) {
        const pw = (w / 2 - r);
        piece(p, st, sign * (w / 2 - pw / 2), y0, 0, pw, spring - y0,
          0.159 * scale, sandstone);
      }
      const steps = kit.vector ? 5 : 8;
      for (let k = 0; k < steps; k++) {
        const a = Math.PI * k / steps, b = Math.PI * (k + 1) / steps;
        const x1 = Math.cos(a) * r, x2 = Math.cos(b) * r;
        const y1 = spring + Math.sin(a) * r, y2 = spring + Math.sin(b) * r;
        const v = 0.0795 * scale;
        for (const f of [-v, v]) {
          p.face([st.pt(x1, y1, f), st.pt(x1, eave, f),
            st.pt(x2, eave, f), st.pt(x2, y2, f)], f > 0 ? sandstone : 0xc2a27f);
        }
        p.face([st.pt(x2, y2, v), st.pt(x1, y1, v),
          st.pt(x1, y1, -v), st.pt(x2, y2, -v)], 0xb69776);
      }
      piece(p, st, -w * 0.5, y0, 0.081 * scale, 0.08 * scale,
        eave - y0, 0.061 * scale, cream);
      piece(p, st, 0, eave - 0.014, 0, w + 0.012, 0.047 * scale, 0.19 * scale, 0xc6a47e);
      piece(p, st, 0, eave + 0.03 * scale, 0, w + 0.018, 0.062 * scale,
        0.231 * scale, cream, edge);
    }
    const st = station(mid + side * span);
    piece(p, st, 0, 0.045, 0, 0.166 * scale, 0.74 * scale, 0.22 * scale, cream);
    piece(p, st, 0, 0.045 + 0.74 * scale, 0, 0.199 * scale, 0.052, 0.24 * scale, edge);
    p.rod(st.pt(0, 0.82 * scale, 0), st.pt(0, 1.16 * scale, 0), 0.021, 0xd3b993, 7, true);
  }

  const w = (rear ? 1.47 : 1.79), h = scale;
  for (let i = 0; i < 4; i++) {
    piece(foot, central, 0, 0.009 + i * 0.035, 0.12 - 0.033 * i,
      w + 0.44 - i * 0.1, 0.035, (rear ? 0.92 : 1.19) - i * 0.108, 0xbfb6a7, 0xd7d0be);
  }
  piece(p, central, 0, 0.145, -0.096, w, 0.77 * h, 0.395 * h, 0xc6a17b, cream);
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * w * 0.177;
    piece(p, central, u, 0.149, 0.109 * h, w * 0.124, 0.467 * h, 0.028, 0x655852);
    piece(p, central, u, 0.16, 0.128 * h, 0.015, 0.452 * h, 0.015, 0xbda385);
    piece(p, central, u, 0.51 * h, 0.128 * h, w * 0.128, 0.021, 0.017, 0xbda385);
    piece(p, central, u, 0.684 * h, 0.118 * h, w * 0.092, 0.124 * h, 0.018, 0x938575);
  }
  for (let i = 0; i < 6; i++) {
    const u = (i - 2.5) * w * 0.176;
    piece(p, central, u, 0.145, 0.202 * h, 0.131 * h, 0.078, 0.133 * h, cream);
    p.rod(central.pt(u, .21, .20), central.pt(u, .93*h, .20), .047*h, cream, 8, true);
  }
  piece(p, central, 0, .91*h, .05, w+.20, .12, .65, 0xdecda9, edge);
  piece(p, central, 0, 1.035*h, .05, w+.08, .06, .52, cream, edge);
}

// The playing field and terraced seating form a fixed section beneath the removable canopy.
function bowl(kit) {
  const pen=kit.pen(-1);
  disc(pen,5.0,3.50,.13,0x79808b,104,2.24);
  for (let row=0;row<13;row++) {
    const f=row/13, g=(row+1)/13, y=.20+row*.086;
    const edge=t=>oval(t,mix(3.06,5.10,f),mix(1.67,3.57,f),y,2.75);
    const outer=t=>oval(t,mix(3.06,5.10,g),mix(1.67,3.57,g),y,2.75);
    ribbon(pen,edge,outer,96,[0xca8c84,0xd69a88,0xd09990,0xca847f][row%4]);
    ribbon(pen,outer,t=>shift(outer(t),0,.079,0),96,0x9e686e);
    for(let idx=0;idx<22;idx++){
      const t=TAU*idx/22;
      flatLine(pen,shift(edge(t),0,.01,0),shift(outer(t),0,.01,0),.063,0xe1c6ac);
    }
  }
  box(pen,0,.14,CZ,5.55,.07,2.77,0,0x6a895f);
  const w=5.36,h=2.56;
  for(let i=0;i<10;i++)box(pen,-w/2+w*(i+.5)/10,.211,CZ,w/10,.008,h,0,i%2?0x80a36e:0x759b68);
  const line=(a,b)=>flatLine(pen,[a[0],.229,a[1]+CZ],[b[0],.229,b[1]+CZ],.017,0xfff8dd);
  const corners=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
  corners.forEach((p,i)=>line(p,corners[(i+1)%4]));line([0,-h/2],[0,h/2]);
  arcLine(pen,0,CZ,.23,.39,0,TAU,.018,0xf9f0dc,36);
  for(const side of [-1,1]){
    for(const [depth,half] of [[.70,.78],[.27,.40]]) {
      const x=side*w/2, bx=x-side*depth;
      line([x,-half],[bx,-half]);line([bx,-half],[bx,half]);line([bx,half],[x,half]);
    }
    const x=side*(w/2+.015);
    pen.rod([x,.22,CZ-.22],[x,.43,CZ-.22],.018,0xfcf2e3,5);
    pen.rod([x,.22,CZ+.22],[x,.43,CZ+.22],.018,0xfcf2e3,5);
    pen.rod([x,.43,CZ-.22],[x,.43,CZ+.22],.018,0xfcf2e3,5);
  }
}

function canopy(kit) {
  const count=48, pale=[0xf4f1e9,0xe9e8e2,0xf4eeee,0xe1e4e4,0xf5f1e5];
  const outer=(t,y=1.83)=>oval(t,5.56,3.92,y,2.15);
  const inner=(t,y=2.04)=>oval(t,3.37,2.05,y,2.40);
  const foot=t=>oval(t,5.20,3.65,.16,2.15);
  for(let i=0;i<count;i++){
    const group=Math.floor(i*MODULES/count), p=kit.pen(group), fixed=kit.pen(-1);
    const a=i*TAU/count,b=(i+1)*TAU/count,c=(a+b)/2;
    const o=outer(a),ob=outer(b), ia=inner(a),ib=inner(b);
    const ring=(t,f)=>between(outer(t),inner(t),f);
    const frost=pale[i%pale.length], glass=[0x889ead,0x9699b5,0xaac7d1,0x9bacc0][i%4];
    // Pierced shell and exposed diagonal trusses, as on the photographed scale model.
    p.rod(o,ob,.047,0xd9dbd5,6);p.rod(ia,ib,.040,0xf1f0e5,6);
    p.rod(o,ia,.029,0xb4b6b6,5);p.rod(o,ib,.026,glass,5);
    p.rod(shift(o,0,-.16,0),shift(ia,0,-.13,0),.024,0xa4b8c5,5);
    for(const f of [.35,.68])p.rod(ring(a,f),ring(b,f),.021,0xdce2e5,5);
    const roofStyle=i%8;
    if(roofStyle===1||roofStyle===4||roofStyle===5) p.face([o,ob,ib,ia],frost);
    else if(roofStyle===0||roofStyle===6) p.face([o,ob,ring(b,.73),ring(a,.24)],frost);
    else p.face([ring(a,.31),ib,ia],frost);
    const left=foot(a),right=foot(b),top=outer(c,1.78);
    fixed.rod(left,top,.041,0xa4b4c3,6);fixed.rod(right,top,.041,0xc4cbd1,6);
    fixed.rod(shift(left,0,.39,0),shift(right,0,.39,0),.025,0xb0b9ca,5);
    const midL=between(left,o,.50),midR=between(right,ob,.50);
    if(i%7!==2) p.face([o,ob,between(ob,midR,.35+(i%3)*.27),between(o,midL,.85)],frost);
    if(i%4===0||i%4===1) p.face([o,between(o,ob,.70),between(left,right,.38),left],pale[(i+2)%5]);
    else if(i%4===3) p.face([between(o,ob,.68),ob,right,between(left,right,.84)],frost);
    if(i%3===0){
      const c1=oval(a,5.0,3.49,1.13,2.15),c2=oval(b,5.0,3.49,1.13,2.15);
      fixed.face([c1,c2,shift(c2,0,-.45,0),shift(c1,0,-.45,0)],glass);
    }
  }
}

function geometryKit(T, root) {
  const batches=new Map(), colors=new Map();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function colorOf(hex){
    if(!colors.has(hex))colors.set(hex,new T.Color(hex));
    return colors.get(hex);
  }
  function pen(id){
    if(batches.has(id))return batches.get(id).pen;
    const positions=[], values=[];
    function face(points,hex){
      const col=colorOf(hex);
      for(let i=1;i<points.length-1;i++) for(const v of [points[0],points[i],points[i+1]]){
        positions.push(...v);values.push(col.r,col.g,col.b);
      }
    }
    function rod(a,b,r,col,n=6,cap=false){
      const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      if(axis.lengthSq()<1e-10)return;axis.normalize();
      const u=new T.Vector3(Math.abs(axis.y)>.85?1:0,Math.abs(axis.y)>.85?0:1,0).cross(axis).normalize().multiplyScalar(r);
      const v=new T.Vector3().crossVectors(axis,u);
      const aa=[],bb=[];
      for(let i=0;i<n;i++){
        const c=Math.cos(i*TAU/n),s=Math.sin(i*TAU/n);
        aa.push(shift(a,c*u.x+s*v.x,c*u.y+s*v.y,c*u.z+s*v.z));
        bb.push(shift(b,c*u.x+s*v.x,c*u.y+s*v.y,c*u.z+s*v.z));
      }
      for(let i=0;i<n;i++){const j=(i+1)%n;face([aa[i],aa[j],bb[j],bb[i]],col);}
      if(cap){face(aa.slice().reverse(),col);face(bb,col);}
    }
    const api={face,rod};batches.set(id,{pen:api,positions,values});return api;
  }
  const kit={pen,vector:false};estate(kit);bowl(kit);canopy(kit);
  const moving=[];
  for(const [id,b] of batches){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.values,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);root.add(mesh);if(id>=0)moving.push({id,mesh});
  }
  return {moving,material};
}

export function mountScene(container, options={}) {
  const T=options.THREE;
  if(!T || !container)return ()=>{};
  let renderer;
  try { renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'}); }
  catch { return ()=>{}; }
  const scene=new T.Scene(),root=new T.Group();scene.add(root);
  const {moving,material}=geometryKit(T,root);
  const camera=new T.OrthographicCamera(-9,9,6,-6,.1,120);
  const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
  scene.add(new T.AmbientLight(0xfff3dd,.72),new T.HemisphereLight(0xe5edf5,0x999182,1.16));
  const key=new T.DirectionalLight(0xfff8e8,1.74);key.position.set(-5,10,7);scene.add(key);
  const fill=new T.DirectionalLight(0xd4ddf3,.49);fill.position.set(8,3,-7);scene.add(fill);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const hero=container.closest('.hero')||container;
  let tx=0,ty=0,px=0,py=0,w=1,h=1,frame=0,visible=true,disposed=false;
  let changedAt=0,lastFrame=performance.now();
  function render(){
    frame=0;if(disposed||!visible)return;
    const now=performance.now(),blend=1-Math.exp(-Math.min(80,now-lastFrame)/53);lastFrame=now;
    const settled=(now-changedAt)>320;
    px=settled||Math.abs(tx-px)<.003?tx:px+(tx-px)*blend;py=settled||Math.abs(ty-py)<.003?ty:py+(ty-py)*blend;
    if(Math.abs(tx-px)+Math.abs(ty-py)<=.004){px=tx;py=ty;}
    if(motion.matches){px=0;py=0;}
    const r=hero.getBoundingClientRect();
    const progress=motion.matches?0:clamp(window.scrollY/Math.max(260,r.height*.82));
    const angle=.49+px*.24+progress*.085, elev=.655+py*.115+progress*.14;
    const radius=29;camera.position.set(Math.sin(angle)*Math.cos(elev)*radius,Math.sin(elev)*radius+ .55,Math.cos(angle)*Math.cos(elev)*radius);
    camera.lookAt(0,.60,0);camera.updateMatrixWorld();
    const aspect=w/h, extent=Math.max(5.75, (XBASE*Math.cos(angle)+ZBASE*Math.sin(angle)+.54)/aspect);
    camera.top=extent;camera.bottom=-extent;camera.left=-extent*aspect;camera.right=extent*aspect;camera.updateProjectionMatrix();
    for(const {id,mesh} of moving)mesh.position.fromArray(lift(id,progress*1.66));
    renderer.render(scene,camera);
    if(Math.abs(px-tx)+Math.abs(py-ty)>.004&&!motion.matches)request();
  }
  function request(){if(!frame&&visible&&!disposed)frame=requestAnimationFrame(render);}
  function resize(){
    const rect=container.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);
    renderer.setSize(w,h,false);request();
  }
  function point(event){
    if(event.pointerType==='touch'||motion.matches)return;
    const r=container.getBoundingClientRect();
    changedAt=performance.now();tx=clamp((event.clientX-r.left)/r.width,0,1)*2-1;
    ty=1-clamp((event.clientY-r.top)/r.height,0,1)*2;request();
  }
  function leave(){changedAt=performance.now();tx=ty=0;request();}
  function keyMove(event){
    if(motion.matches || !['ArrowRight','ArrowLeft','Home'].includes(event.key))return;
    event.preventDefault();changedAt=performance.now();tx=event.key==='Home'?0:clamp(tx+(event.key==='ArrowRight'?.55:-.55),-1,1);request();
  }
  const observer=new ResizeObserver(resize);observer.observe(container);
  const onView=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)request();});onView.observe(container);
  container.addEventListener('pointermove',point);container.addEventListener('pointerleave',leave);container.addEventListener('keydown',keyMove);
  window.addEventListener('scroll',request,{passive:true});motion.addEventListener('change',leave);
  container.append(canvas);resize();render();container.classList.add('has-3d');container.tabIndex=0;
  return ()=>{
    disposed=true;cancelAnimationFrame(frame);observer.disconnect();onView.disconnect();
    container.removeEventListener('pointermove',point);container.removeEventListener('pointerleave',leave);container.removeEventListener('keydown',keyMove);
    window.removeEventListener('scroll',request);motion.removeEventListener('change',leave);
    root.traverse(o=>o.geometry?.dispose());material.dispose();renderer.dispose();canvas.remove();container.classList.remove('has-3d');
  };
}
