import * as THREE from 'three';

/* =========================================================
   ساخت مدل سه‌بعدی قطعات آسانسور به صورت پارامتریک
   ========================================================= */

export const FINISHES = {
  steel: { label: 'استیل', metalness: 1, roughness: 0.22 },
  paint: { label: 'رنگ کوره‌ای', metalness: 0.35, roughness: 0.45 },
  black: { label: 'مشکی', metalness: 0.65, roughness: 0.4 },
  gold: { label: 'طلایی', metalness: 1, roughness: 0.25 },
  plastic: { label: 'پلیمری', metalness: 0.05, roughness: 0.7 },
};

export const KIND_FIELDS = {
  motor: [
    { key: 'bodyD', label: 'قطر بدنه', min: 0.22, max: 0.6, step: 0.01, unit: 'متر' },
    { key: 'bodyL', label: 'طول بدنه', min: 0.32, max: 0.9, step: 0.01, unit: 'متر' },
    { key: 'withSheave', label: 'فلکه روی موتور', type: 'bool' },
  ],
  sheave: [
    { key: 'diameter', label: 'قطر فلکه', min: 0.24, max: 0.7, step: 0.01, unit: 'متر' },
    { key: 'width', label: 'ضخامت', min: 0.05, max: 0.16, step: 0.005, unit: 'متر' },
    { key: 'grooves', label: 'تعداد شیار', min: 2, max: 8, step: 1, unit: 'عدد' },
  ],
  rope: [
    { key: 'ropeD', label: 'قطر سیم', min: 0.006, max: 0.03, step: 0.001, unit: 'متر' },
    { key: 'coilR', label: 'شعاع قرقره', min: 0.12, max: 0.35, step: 0.01, unit: 'متر' },
    { key: 'turns', label: 'تعداد دور', min: 5, max: 14, step: 1, unit: 'دور' },
  ],
  door: [
    { key: 'width', label: 'عرض دهانه', min: 0.8, max: 1.8, step: 0.02, unit: 'متر' },
    { key: 'height', label: 'ارتفاع', min: 1.9, max: 2.5, step: 0.02, unit: 'متر' },
    { key: 'leaves', label: 'تعداد لته', min: 2, max: 4, step: 2, unit: 'لته' },
    { key: 'glass', label: 'لته شیشه‌ای', type: 'bool' },
  ],
  panel: [
    { key: 'width', label: 'عرض', min: 0.3, max: 0.8, step: 0.01, unit: 'متر' },
    { key: 'height', label: 'ارتفاع', min: 0.4, max: 1.2, step: 0.01, unit: 'متر' },
    { key: 'depth', label: 'عمق', min: 0.12, max: 0.4, step: 0.01, unit: 'متر' },
    { key: 'screen', label: 'نمایشگر', type: 'bool' },
  ],
  rail: [
    { key: 'length', label: 'طول ریل', min: 1.2, max: 4, step: 0.1, unit: 'متر' },
    { key: 'width', label: 'عرض مقطع', min: 0.05, max: 0.16, step: 0.005, unit: 'متر' },
    { key: 'thickness', label: 'ضخامت', min: 0.008, max: 0.03, step: 0.002, unit: 'متر' },
  ],
  buffer: [
    { key: 'height', label: 'ارتفاع', min: 0.5, max: 1.2, step: 0.01, unit: 'متر' },
    { key: 'diameter', label: 'قطر بدنه', min: 0.1, max: 0.28, step: 0.005, unit: 'متر' },
  ],
  tools: [],
};

export function defaultParams(kind) {
  const params = {};
  (KIND_FIELDS[kind] || []).forEach((field) => {
    if (field.type === 'bool') params[field.key] = field.key === 'withSheave' || field.key === 'glass';
    else params[field.key] = Number(((field.min + field.max) / 2).toFixed(3));
  });
  return params;
}

/* ---------------- materials ---------------- */

function buildMaterials(config) {
  const finish = FINISHES[config.finish] || FINISHES.paint;
  const baseColor = new THREE.Color(config.color || '#c9a45f');
  const body = new THREE.MeshStandardMaterial({
    color: baseColor,
    metalness: finish.metalness,
    roughness: finish.roughness,
    envMapIntensity: 1.15,
  });
  const bodyDark = new THREE.MeshStandardMaterial({
    color: baseColor.clone().multiplyScalar(0.62),
    metalness: Math.min(1, finish.metalness + 0.1),
    roughness: Math.min(1, finish.roughness + 0.12),
    envMapIntensity: 1,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c6ced6'),
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.3,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181d24'),
    metalness: 0.7,
    roughness: 0.42,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#10141a'),
    metalness: 0.1,
    roughness: 0.85,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#a9c8d8'),
    metalness: 0,
    roughness: 0.05,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0a1a22'),
    emissive: new THREE.Color('#45d6f0'),
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  return { body, bodyDark, steel, dark, rubber, glass, screenMat };
}

function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cyl(parent, rTop, rBottom, h, mat, x = 0, y = 0, z = 0, seg = 28) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function torus(parent, radius, tube, mat, x = 0, y = 0, z = 0, seg = 24) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function screenTexture(label = 'ASANSORTO', value = '۱۲۰') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#07161d';
  ctx.fillRect(0, 0, 512, 384);
  const grad = ctx.createLinearGradient(0, 0, 512, 384);
  grad.addColorStop(0, 'rgba(69,214,240,.22)');
  grad.addColorStop(1, 'rgba(69,214,240,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);
  ctx.fillStyle = '#63e5ff';
  ctx.font = 'bold 118px Vazirmatn, Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(value, 256, 180);
  ctx.font = '600 44px Vazirmatn, Tahoma, sans-serif';
  ctx.fillStyle = 'rgba(120,230,255,.75)';
  ctx.fillText(label, 256, 260);
  ctx.strokeStyle = 'rgba(90,220,255,.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(60, 310);
  ctx.lineTo(452, 310);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------------- part builders ---------------- */

function buildMotor(config, m, p) {
  const g = new THREE.Group();
  const d = p.bodyD ?? 0.32;
  const L = p.bodyL ?? 0.5;
  const r = d / 2;
  const withSheave = p.withSheave !== false;

  const body = cyl(g, r, r, L, m.body);
  body.rotation.z = Math.PI / 2;

  /* cooling fins */
  const finCount = 14;
  for (let i = 0; i < finCount; i++) {
    const angle = (i / finCount) * Math.PI * 2;
    const fin = box(g, L * 0.82, 0.012, r * 0.22, m.bodyDark);
    fin.position.set(0, Math.cos(angle) * (r + 0.008), Math.sin(angle) * (r + 0.008));
    fin.rotation.x = -angle;
  }

  /* end caps */
  for (const sign of [-1, 1]) {
    const cap = cyl(g, r * 1.06, r * 1.06, 0.035, m.bodyDark, sign * (L / 2 - 0.02), 0, 0);
    cap.rotation.z = Math.PI / 2;
    const plate = cyl(g, r * 0.86, r * 0.86, 0.04, m.steel, sign * (L / 2 + 0.01), 0, 0);
    plate.rotation.z = Math.PI / 2;
  }

  /* terminal box */
  box(g, 0.15, 0.07, 0.13, m.dark, -L * 0.12, r + 0.03, 0);
  box(g, 0.1, 0.02, 0.09, m.bodyDark, -L * 0.12, r + 0.075, 0);

  /* mounting feet */
  for (const sign of [-1, 1]) {
    box(g, 0.09, 0.03, 0.2, m.steel, sign * L * 0.3, -r - 0.01, 0);
    const hole = cyl(g, 0.014, 0.014, 0.035, m.rubber, sign * L * 0.3, -r - 0.015, 0.06, 12);
    hole.rotation.x = Math.PI / 2;
  }

  /* shaft */
  const shaft = cyl(g, 0.035, 0.035, 0.09, m.steel, L / 2 + 0.06, 0, 0);
  shaft.rotation.z = Math.PI / 2;

  if (withSheave) {
    const sr = Math.max(0.15, r * 1.35);
    const sheave = cyl(g, sr, sr, 0.045, m.steel, L / 2 + 0.13, 0, 0, 40);
    sheave.rotation.z = Math.PI / 2;
    const hub = cyl(g, sr * 0.3, sr * 0.3, 0.07, m.dark, L / 2 + 0.13, 0, 0);
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const groove = torus(g, sr * 0.985, 0.007, m.dark, 0, 0, 0, 48);
      groove.rotation.y = Math.PI / 2;
      groove.position.x = L / 2 + 0.11 + i * 0.019;
    }
  }

  /* encoder */
  const enc = cyl(g, r * 0.35, r * 0.35, 0.07, m.dark, -L / 2 - 0.05, 0, 0);
  enc.rotation.z = Math.PI / 2;

  return g;
}

function buildSheave(config, m, p) {
  const g = new THREE.Group();
  const R = (p.diameter ?? 0.4) / 2;
  const T = p.width ?? 0.09;
  const grooves = Math.max(2, Math.round(p.grooves ?? 5));

  const wheel = cyl(g, R, R, T, m.body, 0, 0, 0, 56);
  wheel.rotation.x = Math.PI / 2;

  const rim = torus(g, R * 0.99, 0.014, m.steel, 0, 0, 0, 56);
  const rim2 = rim.clone();
  rim2.position.z = T / 2 - 0.004;
  g.add(rim2);
  rim.position.z = -T / 2 + 0.004;

  for (let i = 0; i < grooves; i++) {
    const z = -T / 2 + 0.012 + (i * (T - 0.024)) / Math.max(1, grooves - 1);
    const groove = torus(g, R * 0.93, 0.008, m.dark, 0, 0, z, 48);
    groove.scale.set(1, 1, 0.6);
  }

  const hub = cyl(g, R * 0.24, R * 0.24, T * 1.5, m.dark, 0, 0, 0, 28);
  hub.rotation.x = Math.PI / 2;

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const bolt = cyl(g, 0.012, 0.012, T * 1.7, m.steel, Math.cos(angle) * R * 0.16, Math.sin(angle) * R * 0.16, 0, 12);
    bolt.rotation.x = Math.PI / 2;
  }

  return g;
}

function buildRope(config, m, p) {
  const g = new THREE.Group();
  const ropeR = Math.max(0.005, (p.ropeD ?? 0.012) / 2);
  const coilR = p.coilR ?? 0.22;
  const turns = Math.max(4, Math.round(p.turns ?? 9));

  for (let i = 0; i < turns; i++) {
    const ring = torus(g, coilR, ropeR, m.body, 0, i * (ropeR * 2.05), 0, 64);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = (i % 2) * 0.35;
    ring.scale.set(1, 1, 1);
  }
  /* loose tail */
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(coilR, turns * ropeR * 2, 0),
    new THREE.Vector3(coilR + 0.12, turns * ropeR * 2 - 0.01, 0.05),
    new THREE.Vector3(coilR + 0.14, 0.03, 0.14),
    new THREE.Vector3(coilR + 0.05, 0.02, 0.26),
  ]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, ropeR, 10, false), m.body);
  tube.castShadow = true;
  g.add(tube);

  return g;
}

function buildDoor(config, m, p) {
  const g = new THREE.Group();
  const W = p.width ?? 1.1;
  const H = p.height ?? 2.1;
  const leaves = p.leaves === 4 ? 4 : 2;
  const glass = p.glass !== false;
  const frameT = 0.06;

  /* side posts and header */
  box(g, frameT, H + 0.2, 0.16, m.body, -W / 2 - frameT / 2, (H + 0.2) / 2, 0);
  box(g, frameT, H + 0.2, 0.16, m.body, W / 2 + frameT / 2, (H + 0.2) / 2, 0);
  box(g, W + frameT * 2, 0.16, 0.18, m.body, 0, H + 0.12, 0);

  /* operator */
  box(g, W * 0.5, 0.14, 0.12, m.dark, 0, H + 0.08, -0.06);
  box(g, W * 0.22, 0.05, 0.1, m.steel, -W * 0.2, H + 0.16, -0.03);

  /* panels */
  const panelW = W / leaves;
  for (let i = 0; i < leaves; i++) {
    const leftSide = i < leaves / 2;
    const idxInSide = leftSide ? i : i - leaves / 2;
    const slide = panelW * (0.24 + idxInSide * 0.15);
    const x = leftSide
      ? -W / 2 + panelW * (i + 0.5) - slide
      : W / 2 - panelW * (leaves - i - 0.5) + slide;
    const panel = new THREE.Group();

    if (glass) {
      box(panel, panelW - 0.05, H - 0.22, 0.018, m.glass, 0, H / 2 - 0.02, 0);
      box(panel, panelW - 0.01, 0.05, 0.036, m.bodyDark, 0, H - 0.1, 0);
      box(panel, panelW - 0.01, 0.06, 0.036, m.bodyDark, 0, 0.1, 0);
      box(panel, 0.04, H - 0.16, 0.036, m.bodyDark, -panelW / 2 + 0.02, H / 2, 0);
      box(panel, 0.04, H - 0.16, 0.036, m.bodyDark, panelW / 2 - 0.02, H / 2, 0);
      box(panel, panelW * 0.1, H * 0.32, 0.01, m.steel, panelW * 0.32, H * 0.5, 0.014);
    } else {
      box(panel, panelW - 0.012, H - 0.1, 0.04, m.body, 0, H / 2, 0);
      box(panel, panelW * 0.14, H * 0.7, 0.012, m.bodyDark, 0, H / 2, 0.026);
    }
    panel.position.x = x;
    g.add(panel);
  }

  /* floor threshold */
  box(g, W + 0.1, 0.03, 0.2, m.steel, 0, 0.015, 0);

  return g;
}

function buildPanel(config, m, p) {
  const g = new THREE.Group();
  const W = p.width ?? 0.5;
  const H = p.height ?? 0.72;
  const D = p.depth ?? 0.22;

  box(g, W, H, D, m.body, 0, H / 2, 0);
  /* front door plate + seam */
  box(g, W - 0.03, H - 0.03, 0.012, m.bodyDark, 0, H / 2, D / 2 + 0.004);
  box(g, W - 0.09, 0.012, 0.014, m.rubber, 0, H * 0.62, D / 2 + 0.012);
  box(g, W - 0.09, 0.012, 0.014, m.rubber, 0, H * 0.38, D / 2 + 0.012);

  if (p.screen) {
    box(g, W * 0.62, H * 0.34, 0.014, m.screenMat, 0, H * 0.74, D / 2 + 0.016);
    const tex = screenTexture('ASANSORTO', '۱۲۰');
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.56, H * 0.28),
      new THREE.MeshBasicMaterial({ map: tex, transparent: false })
    );
    plane.position.set(0, H * 0.74, D / 2 + 0.025);
    g.add(plane);
  } else {
    box(g, W * 0.4, H * 0.16, 0.01, m.bodyDark, 0, H * 0.76, D / 2 + 0.012);
  }

  /* buttons */
  const buttons = 6;
  for (let i = 0; i < buttons; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2;
    const b = cyl(g, 0.016, 0.016, 0.014, m.steel, W * 0.1 + col * 0.06, H * 0.52 - row * 0.07, D / 2 + 0.014, 16);
    b.rotation.x = Math.PI / 2;
    const led = new THREE.Mesh(
      new THREE.CircleGeometry(0.008, 12),
      new THREE.MeshStandardMaterial({ color: '#6ad9c8', emissive: '#3fd0bb', emissiveIntensity: 1.8 })
    );
    led.position.set(W * 0.1 + col * 0.06, H * 0.52 - row * 0.07, D / 2 + 0.024);
    g.add(led);
  }

  /* handle */
  box(g, 0.02, 0.16, 0.03, m.steel, -W / 2 + 0.06, H * 0.48, D / 2 + 0.02);

  /* vents */
  for (let i = 0; i < 5; i++) {
    box(g, W * 0.5, 0.008, 0.008, m.dark, 0, 0.07 + i * 0.022, D / 2 + 0.01);
  }

  /* wall mount tabs */
  box(g, W + 0.06, 0.02, 0.05, m.steel, 0, H - 0.02, -D / 2 + 0.01);
  box(g, W + 0.06, 0.02, 0.05, m.steel, 0, 0.02, -D / 2 + 0.01);

  return g;
}

function buildRail(config, m, p) {
  const g = new THREE.Group();
  const L = p.length ?? 2.6;
  const W = p.width ?? 0.09;
  const T = p.thickness ?? 0.014;

  /* flange (guide face) */
  box(g, T, L, W, m.body, 0, L / 2, 0);
  /* web */
  box(g, W * 0.52, L, T * 1.2, m.body, T / 2 + W * 0.25, L / 2, 0);
  /* foot */
  box(g, W * 0.7, L, T, m.bodyDark, T / 2 + W * 0.25, L / 2, 0);
  /* top and bottom caps */
  box(g, W * 0.7, 0.02, W, m.steel, W * 0.25, L - 0.01, 0);
  box(g, W * 0.7, 0.02, W, m.steel, W * 0.25, 0.01, 0);
  /* mounting holes */
  for (let i = 0; i < 5; i++) {
    const y = 0.2 + (i * (L - 0.4)) / 4;
    const bolt = cyl(g, T * 0.55, T * 0.55, T * 2.2, m.steel, W * 0.25, y, 0, 14);
    bolt.rotation.z = Math.PI / 2;
  }

  return g;
}

function buildBuffer(config, m, p) {
  const g = new THREE.Group();
  const H = p.height ?? 0.85;
  const D = p.diameter ?? 0.16;
  const r = D / 2;
  const baseH = 0.04;

  box(g, D * 2.1, baseH, D * 2.1, m.steel, 0, baseH / 2, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bolt = cyl(g, 0.012, 0.012, 0.02, m.dark, sx * D * 0.8, baseH + 0.01, sz * D * 0.8, 12);
      bolt.rotation.x = 0;
    }
  }

  const body = cyl(g, r, r, H * 0.62, m.body, 0, baseH + H * 0.31, 0, 36);
  body.position.y = baseH + (H * 0.62) / 2;
  const collar = cyl(g, r * 1.12, r * 1.12, 0.03, m.bodyDark, 0, baseH + H * 0.62, 0, 36);
  collar.position.y = baseH + H * 0.62;

  const rod = cyl(g, r * 0.32, r * 0.32, H * 0.34, m.steel, 0, baseH + H * 0.62 + H * 0.17, 0, 24);
  const topPlate = cyl(g, r * 1.05, r * 1.05, 0.02, m.steel, 0, baseH + H * 0.96, 0, 32);

  /* spring */
  const coils = 9;
  for (let i = 0; i < coils; i++) {
    const y = baseH + H * 0.64 + (i * (H * 0.3)) / coils;
    const ring = torus(g, r * 0.72, r * 0.07, m.steel, 0, y, 0, 28);
    ring.rotation.x = Math.PI / 2;
  }

  /* oil label */
  box(g, r * 1.3, 0.05, 0.005, m.bodyDark, 0, baseH + H * 0.3, r + 0.002);

  return g;
}

function buildTool(config, m) {
  const g = new THREE.Group();
  const handle = cyl(g, 0.02, 0.024, 0.34, m.body, 0, 0.17, 0, 24);
  handle.rotation.z = 0.12;
  const head = box(g, 0.1, 0.05, 0.035, m.steel, 0.02, 0.36, 0);
  head.rotation.z = 0.12;
  box(g, 0.035, 0.028, 0.05, m.dark, 0.06, 0.36, 0);
  const grip = cyl(g, 0.026, 0.026, 0.1, m.rubber, -0.02, 0.06, 0, 24);
  grip.rotation.z = 0.12;
  return g;
}

const BUILDERS = {
  motor: buildMotor,
  sheave: buildSheave,
  rope: buildRope,
  door: buildDoor,
  panel: buildPanel,
  rail: buildRail,
  buffer: buildBuffer,
  tools: buildTool,
};

export function createPartModel(config = {}) {
  const conf = {
    kind: 'motor',
    color: '#c9a45f',
    finish: 'paint',
    params: {},
    ...config,
  };
  const kind = BUILDERS[conf.kind] ? conf.kind : 'motor';
  const params = { ...defaultParams(kind), ...(conf.params || {}) };
  const materials = buildMaterials(conf);
  const group = BUILDERS[kind](conf, materials, params);
  group.name = `part-${kind}`;

  /* sit on the ground and center horizontally */
  const box3 = new THREE.Box3().setFromObject(group);
  const center = new THREE.Vector3();
  box3.getCenter(center);
  group.position.x -= center.x;
  group.position.z -= center.z;
  group.position.y -= box3.min.y;

  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(group).getSize(size);
  group.userData.bounds = { w: size.x, d: size.z, h: size.y };
  group.userData.kind = kind;

  return group;
}

export function disposeObject(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (mat.map) mat.map.dispose();
        mat.dispose();
      });
    }
  });
}
