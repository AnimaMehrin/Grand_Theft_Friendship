const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let W, H, scale, cam;
let viewYaw = 0;
let faces = [];

const characterColors = {
  Sophie: ['#3979aa', '#f3d6bb', '#d8ba73', '#a43d57'],
  Anima: ['#478360', '#b47b50', '#5699d2', '#263b63'],
  Josh: ['#ad7958', '#ecc3a1', '#805333'],
  Nolan: ['#627b9c', '#d7a77d', '#302a2b'],
  Alyssa: ['#bd7796', '#f2cfb2', '#76513a'],
  Aya: ['#5d8d88', '#cb9a77', '#3f3037'],
  Omar: ['#a77c50', '#b98a60', '#3b302e'],
  Nicholas: ['#676b91', '#e1b697', '#5e4735'],
  'Sana Keita': ['#58667c', '#ae805c', '#383333'],
  'Madame Diana': ['#995474', '#e3b899', '#57433a']
};

function resize() {
  const pixelRatio = Math.min(1.5, devicePixelRatio);
  W = canvas.width = innerWidth * pixelRatio;
  H = canvas.height = innerHeight * pixelRatio;
  scale = Math.min(W, H) * .92;
}

addEventListener('resize', resize);
resize();

function project([worldX, worldY, worldZ]) {
  const dx = worldX - cam.x;
  const dy = worldY - cam.y;
  const dz = worldZ - cam.z;
  const x = dx * Math.cos(viewYaw) - dz * Math.sin(viewYaw);
  const z = -(dx * Math.sin(viewYaw) + dz * Math.cos(viewYaw));
  const pitch = .55;
  const y = dy * Math.cos(pitch) + z * Math.sin(pitch);
  const depth = z * Math.cos(pitch) - dy * Math.sin(pitch);
  return [W / 2 + x * scale / depth, H * .49 - y * scale / depth, depth];
}

function shade(hex, brightness) {
  const color = parseInt(hex.slice(1), 16);
  const red = Math.min(255, ((color >> 16) & 255) * brightness | 0);
  const green = Math.min(255, ((color >> 8) & 255) * brightness | 0);
  const blue = Math.min(255, (color & 255) * brightness | 0);
  return `rgb(${red},${green},${blue})`;
}

function poly(vertices, col) {
  const p = vertices.map(project);
  if (p.some(point => point[2] < .15)) return;
  const z = p.reduce((sum, point) => sum + point[2], 0) / p.length;
  faces.push({ p, col, z });
}

function box(x, y, z, w, h, d, color, transform) {
  const a = x - w / 2, b = x + w / 2, l = z - d / 2, r = z + d / 2, t = y + h;
  const face = (points, brightness) => poly(transform ? points.map(transform) : points, shade(color, brightness));
  face([[a,y,l],[b,y,l],[b,t,l],[a,t,l]], .72);
  face([[a,y,r],[a,t,r],[b,t,r],[b,y,r]], .92);
  face([[a,y,l],[a,t,l],[a,t,r],[a,y,r]], .78);
  face([[b,y,l],[b,y,r],[b,t,r],[b,t,l]], .83);
  face([[a,t,l],[b,t,l],[b,t,r],[a,t,r]], 1.12);
}

function ell(x, y, z, rx, ry, rz, color, transform) {
  const n = 8, m = 5;
  const vertex = (p, q) => {
    const point = [x + rx * Math.cos(p) * Math.cos(q), y + ry * Math.sin(p), z + rz * Math.cos(p) * Math.sin(q)];
    return transform ? transform(point) : point;
  };
  for (let j = 0; j < m; j++) {
    const a = -Math.PI / 2 + j * Math.PI / m, b = a + Math.PI / m;
    for (let i = 0; i < n; i++) {
      const t = i * 2 * Math.PI / n, u = t + 2 * Math.PI / n;
      poly([vertex(a,t), vertex(a,u), vertex(b,u), vertex(b,t)],
        shade(color, .77 + .23 * Math.sin((j + 1) / m * Math.PI) + .13 * Math.sin(t)));
    }
  }
}

const mix = (from, to, share) => from + (to - from) * share;

function createActor(name, x, z, heading = 0) {
  return { name, x, z, heading, stride: 0, gait: 0, seat: 0 };
}

function person(actor, t, speaking, action) {
  const { name, x, z, heading, stride, gait, seat } = actor;
  const [shirt, skin, hair, glasses] = characterColors[name];
  const cos = Math.cos(heading), sin = Math.sin(heading);
  const world = ([px, py, pz]) => [x + px * cos + pz * sin, py, z - px * sin + pz * cos];
  const block = (x, y, z, w, h, d, color) => box(x, y, z, w, h, d, color, world);
  const round = (x, y, z, rx, ry, rz, color) => ell(x, y, z, rx, ry, rz, color, world);
  const sway = Math.sin(stride) * gait;
  const breath = reducedMotion.matches ? 0 : Math.sin(t / 360 + x) * .009;
  const dance = action === 'dance' && !reducedMotion.matches ? Math.sin(t / 120 + (name === 'Sophie' ? .9 : 0)) : 0;
  const lift = Math.abs(sway) * .035 - seat * .10 + breath + Math.abs(dance) * .09;
  actor.head = 1.82 + lift;

  function legPart(px, jointY, jointZ, endY, endZ, width, depth) {
    const height = Math.hypot(endY - jointY, endZ - jointZ);
    const yAxis = (endY - jointY) / height, zAxis = (endZ - jointZ) / height;
    box(0, 0, 0, width, height, depth, '#344257', ([a, b, d]) =>
      world([px + a, jointY + b * yAxis - d * zAxis, jointZ + b * zAxis + d * yAxis]));
  }

  for (const side of [-1, 1]) {
    const footSwing = sway * side;
    const ankleY = mix(.08 + Math.max(0, footSwing) * .14, .08, seat);
    const ankleZ = mix(footSwing * .32, .44, seat);
    const kneeY = mix(.31 + Math.max(0, footSwing) * .05, .47, seat);
    const kneeZ = mix(.025 + footSwing * .13, .40, seat);
    const px = side * .135;
    legPart(px, mix(.58, .53, seat), 0, kneeY, kneeZ, .19, .22);
    legPart(px, kneeY, kneeZ, ankleY, ankleZ, .17, .18);
    block(px, ankleY - .08, ankleZ + .065, .22, .10, .31, '#282733');
    let handZ = seat * .23 - footSwing * .13;
    let handY = .54 + lift + seat * .06;
    let handX = side * .35;
    if (side === 1 && action === 'phone') {
      handY = 1.03; handZ = .40; handX = .24;
      block(handX, handY - .022, handZ + .06, .15, .26, .055, '#34253b');
      block(handX, handY + .003, handZ + .093, .11, .19, .015, '#9ac7e0');
    } else if (side === 1 && action === 'taste') {
      handY = 1.28; handZ = .37; handX = .13;
      round(handX, handY + .07, handZ - .025, .057, .040, .045, '#b66348');
    } else if (side === 1 && action === 'write') {
      handY = .88; handZ = .66; handX = .23 + (reducedMotion.matches ? 0 : .065 * Math.sin(t / 105 + x));
      block(handX, handY + .015, handZ + .10, .025, .025, .19, '#b88838');
    } else if (action === 'dance') {
      handY = .86 + (side * dance + 1) * .23;
      handZ = .18 + dance * .08;
      handX = side * (.46 + Math.abs(dance) * .08);
    }
    round(side * .357, (.96 + lift + handY) / 2, handZ / 2, .09, .15 + Math.abs(.96 + lift - handY) / 2, .105, shirt);
    round(handX, handY, handZ, .086, .09, .085, skin);
  }

  round(0, .88 + lift, 0, .32, .39, .22, shirt);
  if (name === 'Anima') {
    round(0, 1.48 + lift, -.025, .32, .37, .29, hair);
    round(0, 1.18 + lift, .12, .32, .12, .20, hair);
  } else {
    round(0, 1.52 + lift, -.07, .28, .32, .24, hair);
    if (name === 'Sophie' || name === 'Alyssa' || name === 'Aya') {
      for (const side of [-1, 1]) round(side * .22, 1.22 + lift, -.10, .10, .37, .16, hair);
    }
    if (name === 'Josh') {
      for (let i = 0; i < 6; i++) round(Math.cos(i) * .18, 1.76 + lift, Math.sin(i) * .12, .105, .095, .10, hair);
    }
  }
  round(0, 1.45 + lift, .075, .235, .275, .22, skin);
  const blink = !reducedMotion.matches && (t + x * 380 + 1000) % 4300 < 110;
  for (const side of [-1, 1]) {
    round(side * .085, 1.49 + lift, .278, .027, blink ? .008 : .035, .018, '#302a34');
    if (glasses) {
      block(side * .09, 1.44 + lift, .29, .15, .025, .025, glasses);
      block(side * .09, 1.55 + lift, .29, .15, .025, .025, glasses);
      block(side * .165, 1.44 + lift, .29, .023, .13, .025, glasses);
    }
    if (name === 'Josh') {
      for (let k = 0; k < 3; k++) round(side * (.10 + k * .025), 1.43 + lift, .273 - k * .01, .009, .009, .009, '#b77657');
    }
  }
  const mouth = speaking && !reducedMotion.matches ? .024 + Math.abs(Math.sin(t / 95)) * .035 : .021;
  block(0, 1.36 + lift - mouth / 2, .276, .10, mouth, .018, '#a34f56');
}

function table(x, z, width = 2, depth = 1) {
  box(x, .73, z, width, .13, depth, '#b98c65');
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      box(x + sideX * (width / 2 - .15), 0, z + sideZ * (depth / 2 - .12), .12, .73, .12, '#5c4c55');
    }
  }
}

function couch(x, z) {
  box(x, .15, z, 3, .23, 1.1, '#8b779b');
  for (const side of [-1, 1]) {
    box(x + side * .62, .38, z + .035, 1.23, .14, 1.01, '#a18aaa');
    box(x + side * .75, .45, z - .43, 1.5, .65, .27, '#a490b2');
    box(x + side * 1.38, .43, z, .25, .35, 1.1, '#a490b2');
  }
}
function plant(x, z) {
  box(x, 0, z, .55, .5, .55, '#ae7051');
  ell(x, .85, z, .42, .48, .40, '#57836b');
}

function chair(x, z) {
  const color = '#6f8094';
  box(x, .35, z, .74, .12, .68, color);
  box(x, .45, z + .28, .74, .55, .12, color);
  for (const dx of [-.28, .28]) {
    for (const dz of [-.24, .24]) box(x + dx, 0, z + dz, .08, .35, .08, '#535b72');
  }
}

function bedroom(type, phoneInHand) {
  const isDorm = type === 'dorm';
  const bedding = isDorm ? '#658da8' : '#91658f';
  box(-4.3, 0, -2.7, 2.2, .38, 3.5, '#574556');
  box(-4.3, .38, -2.7, 2.15, .22, 3.45, '#e9e0dc');
  box(-4.3, .58, -2.25, 2.16, .11, 2.6, bedding);
  box(-4.3, .60, -3.95, 1.34, .18, .67, '#f5e5db');
  box(-4.3, .30, -4.43, 2.2, .83, .16, '#79596d');
  table(.15, -1.6, 2.7, 1);
  if (!phoneInHand) {
    box(.27, .85, -1.45, .29, .035, .52, '#413349');
    box(.27, .885, -1.45, .24, .012, .44, '#9ac7e0');
  }
  box(1.1, .87, -1.83, .28, .04, .26, '#b98976');
  box(1.1, .91, -1.83, .05, .40, .05, '#ad816e');
  ell(1.1, 1.37, -1.83, .22, .18, .20, '#e8bf83');
  if (isDorm) {
    box(4.9, 0, -4, 1.35, 1.1, .55, '#816c8e');
    for (let i = 0; i < 4; i++) box(4.55 + i * .22, 1.1, -4, .13, .34, .28, ['#e4a974', '#7097b0'][i % 2]);
  } else {
    plant(4.35, -3.8);
    box(3.5, .01, -.5, 2.8, .035, 2, '#c493ad');
  }
}

function drawFloor(type) {
  const [floor, alternate] = {
    garden: ['#88a67b', '#819e74'],
    party: ['#b59b8a', '#ac9383'],
    dorm: ['#a597a8', '#ad9fac'],
    sophieHome: ['#bd9d9f', '#c4a5a5'],
    hall: ['#a3adb8', '#aeb8c0']
  }[type] || ['#bcb6b5', '#b4aead'];
  for (let x = -10; x < 10; x += 2) {
    for (let z = -10; z < 10; z += 2) {
      const color = (x + z) % 4 === 0 ? floor : alternate;
      poly([[x,-.01,z],[x+2,-.01,z],[x+2,-.01,z+2],[x,-.01,z+2]], shade(color, 1.12));
    }
  }
  paintFaces();
  faces = [];
}

function drawRoom(type, t, phoneInHand, watchingShow) {
  ctx.fillStyle = '#b9ccde';
  ctx.fillRect(0, 0, W, H);
  faces = [];
  drawFloor(type);

  if (type === 'dorm' || type === 'sophieHome') bedroom(type, phoneInHand);
  if (type === 'garden') {
    for (const x of [-8, 8]) {
      for (const z of [-7, -2, 5]) {
        box(x, 0, z, .35, 1.6, .35, '#91694c');
        ell(x, 2, z, 1.2, 1.1, 1.1, '#6f9865');
      }
    }
    const flowerColors = ['#e6a443', '#e4778e', '#f3d65e'];
    for (let i = 0; i < 32; i++) {
      const x = -8 + (i % 8) * 2;
      const z = -8 + Math.floor(i / 8) * 4;
      box(x, 0, z, .04, .3, .04, '#48794a');
      ell(x, .36, z, .14, .13, .14, flowerColors[i % flowerColors.length]);
    }
    box(0, 0, -9, 7, 3, .4, '#c3a28d');
  } else {
    box(0, 0, -10, 20, 3, .25, '#d7c9bf');
    for (const x of [-7, 0, 7]) {
      box(x, 1.2, -9.82, 3, 1.4, .08, '#8fb8d2');
      box(x, 1.85, -9.76, 3, .07, .05, '#ece5dd');
    }
  }
  if (['class', 'lab', 'exam'].includes(type)) {
    box(0, 1, -9.5, 9, 1.7, .15, '#45675f');
    table(0, -7, 3, 1);
    for (const z of [-5, -2, 1, 4]) {
      for (const x of [-6, 6]) {
        table(x, z, 3, 1);
        chair(x, z + 1);
        if (type === 'lab') box(x, .86, z, 1, .55, .12, '#394756');
        else box(x, .87, z, .7, .025, .5, '#f5eadb');
      }
    }
    if (type === 'class') {
      table(0, -1.5, 2.45, 1);
      chair(-.65, -.52);
      chair(.65, -.52);
    }
    if (type === 'exam') {
      for (const x of [-1.3, 1.3]) {
        table(x, -3, 1.42, 1);
        chair(x, -2.02);
        box(x, .87, -2.7, .42, .015, .45, '#fff3df');
      }
    }
  }
  if (type === 'hall') {
    box(-4.5, 0, -6, 2, 2.55, .22, '#978299');
    box(4.5, 0, -6, 2, 2.55, .22, '#978299');
    plant(7, -5);
  }
  if (type === 'study') {
    for (const x of [-6, 6]) {
      table(x, 2, 2, 1.5);
      table(x, -5, 2, 1.5);
    }
    plant(-8, -8);
    plant(8, -8);
  }
  if (type === 'couch') {
    couch(0, -4);
    plant(-7, -6);
    plant(7, -6);
  }
  if (type === 'house') {
    couch(4, -5);
    table(-4, -5, 4, 1.5);
    ell(-4, .89, -4.65, .42, .05, .31, '#f4e4cd');
    ell(-4, .94, -4.65, .28, .075, .19, '#ba6a4d');
    box(4, 0, -2.22, 2.4, .49, .55, '#9b6e63');
    box(4, .49, -2.22, 2.2, 1.2, .15, '#303044');
    const screen = watchingShow && !reducedMotion.matches && Math.sin(t / 480) > 0
      ? '#c598bb'
      : watchingShow ? '#8c9ec6' : '#474561';
    box(4, .59, -2.31, 1.98, .98, .06, screen);
    table(0, 4, 2, 1);
  }
  if (type === 'party') {
    table(0, -7, 3, 1.5);
    ell(0, 1.03, -7, .63, .19, .45, '#ffe5e6');
    ell(0, 1.24, -7, .43, .13, .32, '#c88cae');
    for (let i = -1; i <= 1; i++) {
      box(i * .19, 1.35, -7, .04, .25, .04, '#c6a3ee');
      ell(i * .19, 1.64, -7, .045, .08, .045, '#ffc25f');
    }
    couch(-7, -6);
    couch(7, -6);
    const balloonColors = ['#e9a4c5', '#d8b5f0', '#f5cf78'];
    for (let i = 0; i < 9; i++) {
      const x = -7 + i * 1.75;
      ell(x, 2.35 + Math.sin(i) * .3, -9, .30, .40, .28, balloonColors[i % balloonColors.length]);
    }
    table(6, 3, 2, 1);
  }
}

function drawObjectiveMarker(target, near, time) {
  const pulse = reducedMotion.matches ? 0 : .16 * Math.sin(time / 240);
  box(target.x, .02, target.z, 1.25, .055, 1.25, near ? '#ffe2a4' : '#f4cc72');
  ell(target.x, 2.25 + pulse, target.z, .15, .21, .15, '#f5cd69');
}

function label(x, y, z, text, color = '#fff') {
  const [px, py, depth] = project([x, y, z]);
  if (depth < .2) return;
  const fontSize = Math.max(11, Math.min(22, scale / depth * .22));
  ctx.font = `bold ${fontSize}px system-ui`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 16;
  const height = fontSize + 10;
  ctx.fillStyle = '#211a2eef';
  ctx.beginPath();
  ctx.roundRect(px - width / 2, py - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, px, py);
}

function paintFaces(context = ctx) {
  faces.sort((a, b) => b.z - a.z);
  for (const face of faces) {
    context.fillStyle = face.col;
    context.beginPath();
    for (const [i, point] of face.p.entries()) {
      if (i === 0) context.moveTo(point[0], point[1]);
      else context.lineTo(point[0], point[1]);
    }
    context.closePath();
    context.fill();
  }
}

function drawBirthdayPortrait(canvas) {
  const portrait = canvas.getContext('2d');
  const backdrop = portrait.createLinearGradient(0, 0, canvas.width, canvas.height);
  backdrop.addColorStop(0, '#46315d');
  backdrop.addColorStop(1, '#2f1d3e');
  portrait.fillStyle = backdrop;
  portrait.fillRect(0, 0, canvas.width, canvas.height);

  const colors = ['#f3add0', '#edbf78', '#a4a1e0', '#87c0b1'];
  for (let i = 0; i < 46; i++) {
    const x = (61 + i * 157) % canvas.width, y = (17 + i * 107) % canvas.height;
    portrait.save();
    portrait.translate(x, y);
    portrait.rotate(i * .8);
    portrait.fillStyle = colors[i % colors.length];
    portrait.globalAlpha = .65;
    portrait.fillRect(-3, -5, 6, 10);
    portrait.restore();
  }
  portrait.fillStyle = '#f3add0';
  portrait.font = '38px system-ui';
  portrait.textAlign = 'center';
  portrait.fillText('♥', canvas.width / 2, 86);

  const saved = { W, H, scale, cam, viewYaw, faces };
  W = canvas.width;
  H = canvas.height;
  scale = H * 1.37;
  cam = { x: 0, y: 3.35, z: 3.8 };
  viewYaw = 0;
  faces = [];
  person(createActor('Sophie', -.70, 0, .12), 0, false);
  person(createActor('Anima', .70, 0, -.12), 0, false);
  paintFaces(portrait);
  ({ W, H, scale, cam, viewYaw, faces } = saved);
}
