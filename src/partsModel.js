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
    { key: 'width', label: 'عرض', min: 0.08, max: 1.2, step: 0.01, unit: 'متر' },
    { key: 'height', label: 'ارتفاع', min: 0.08, max: 1.6, step: 0.01, unit: 'متر' },
    { key: 'depth', label: 'عمق', min: 0.02, max: 0.4, step: 0.01, unit: 'متر' },
    { key: 'screen', label: 'نمایشگر', type: 'bool' },
    { key: 'plain', label: 'صفحهٔ ساده (بدون دکمه)', type: 'bool' },
  ],
  rail: [
    { key: 'length', label: 'طول ریل', min: 0.3, max: 5.2, step: 0.1, unit: 'متر' },
    { key: 'width', label: 'عرض مقطع', min: 0.05, max: 0.16, step: 0.005, unit: 'متر' },
    { key: 'thickness', label: 'ضخامت', min: 0.008, max: 0.03, step: 0.002, unit: 'متر' },
  ],
  buffer: [
    { key: 'height', label: 'ارتفاع', min: 0.5, max: 1.2, step: 0.01, unit: 'متر' },
    { key: 'diameter', label: 'قطر بدنه', min: 0.1, max: 0.28, step: 0.005, unit: 'متر' },
  ],
  tools: [{ key: 'length', label: 'طول ابزار', min: 0.12, max: 0.6, step: 0.01, unit: 'متر' }],
  gearbox: [
    { key: 'bodyW', label: 'عرض بدنه', min: 0.2, max: 0.5, step: 0.01, unit: 'متر' },
    { key: 'bodyH', label: 'ارتفاع بدنه', min: 0.2, max: 0.55, step: 0.01, unit: 'متر' },
  ],
  hydraulic: [
    { key: 'tankL', label: 'حجم مخزن', min: 30, max: 120, step: 5, unit: 'لیتر' },
  ],
  cable: [
    { key: 'cableD', label: 'قطر کابل', min: 0.004, max: 0.03, step: 0.001, unit: 'متر' },
    { key: 'coilR', label: 'شعاع قرقره', min: 0.08, max: 0.3, step: 0.01, unit: 'متر' },
    { key: 'turns', label: 'تعداد دور', min: 4, max: 14, step: 1, unit: 'دور' },
  ],
  cabin: [
    { key: 'width', label: 'عرض کابین', min: 0.9, max: 2.2, step: 0.02, unit: 'متر' },
    { key: 'depth', label: 'عمق کابین', min: 1, max: 2.6, step: 0.02, unit: 'متر' },
    { key: 'height', label: 'ارتفاع کابین', min: 2, max: 2.8, step: 0.02, unit: 'متر' },
  ],
  device: [
    { key: 'width', label: 'عرض', min: 0.04, max: 0.5, step: 0.005, unit: 'متر' },
    { key: 'height', label: 'ارتفاع', min: 0.04, max: 0.6, step: 0.005, unit: 'متر' },
    { key: 'depth', label: 'عمق', min: 0.02, max: 0.3, step: 0.005, unit: 'متر' },
  ],
  fastener: [
    { key: 'size', label: 'قطر پیچ', min: 0.006, max: 0.03, step: 0.001, unit: 'متر' },
    { key: 'length', label: 'طول', min: 0.02, max: 0.3, step: 0.005, unit: 'متر' },
  ],
  bearing: [
    { key: 'outerD', label: 'قطر خارجی', min: 0.04, max: 0.25, step: 0.005, unit: 'متر' },
    { key: 'innerD', label: 'قطر داخلی', min: 0.015, max: 0.15, step: 0.005, unit: 'متر' },
    { key: 'width', label: 'عرض', min: 0.01, max: 0.08, step: 0.002, unit: 'متر' },
  ],
  safety: [
    { key: 'width', label: 'عرض بدنه', min: 0.12, max: 0.35, step: 0.005, unit: 'متر' },
    { key: 'height', label: 'ارتفاع بدنه', min: 0.15, max: 0.5, step: 0.005, unit: 'متر' },
  ],
  fluid: [
    { key: 'volume', label: 'حجم', min: 0.2, max: 60, step: 0.1, unit: 'لیتر' },
  ],
  disc: [
    { key: 'diameter', label: 'قطر', min: 0.06, max: 0.5, step: 0.005, unit: 'متر' },
    { key: 'thickness', label: 'ضخامت', min: 0.006, max: 0.05, step: 0.002, unit: 'متر' },
    { key: 'teeth', label: 'دندانه', type: 'bool' },
    { key: 'blades', label: 'پره (فن)', type: 'bool' },
    { key: 'caliper', label: 'کالیپر ترمز', type: 'bool' },
    { key: 'pair', label: 'دو چرخ (آویز درب)', type: 'bool' },
  ],
  cylinder: [
    { key: 'diameter', label: 'قطر', min: 0.03, max: 0.3, step: 0.005, unit: 'متر' },
    { key: 'length', label: 'طول', min: 0.1, max: 1.2, step: 0.01, unit: 'متر' },
    { key: 'stages', label: 'تعداد مرحله', min: 1, max: 3, step: 1, unit: 'مرحله' },
    { key: 'lying', label: 'افقی (نرده و دستگیره)', type: 'bool' },
  ],
};

export function defaultParams(kind) {
  const params = {};
  (KIND_FIELDS[kind] || []).forEach((field) => {
    if (field.type === 'bool') params[field.key] = field.key === 'withSheave';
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
    const groove = torus(g, R * 0.97, 0.009, m.steel, 0, 0, z, 56);
    groove.scale.set(1, 1, 0.62);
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

  if (p.plain) {
    /* ورق پوششی: بدون دکمه، فقط خط درز و پیچ گوشه */
    box(g, W - 0.02, H - 0.02, 0.008, m.bodyDark, 0, H / 2, D / 2 + 0.003);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const screw = cyl(g, 0.008, 0.008, 0.01, m.steel, sx * (W / 2 - 0.04), H / 2 + sy * (H / 2 - 0.04), D / 2 + 0.01, 12);
        screw.rotation.x = Math.PI / 2;
      }
    }
    return g;
  }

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

function buildTool(config, m, p) {
  /* آچار دو سر باز: دستهٔ روکش‌دار و سر شیاردار */
  const g = new THREE.Group();
  const scale = Math.max(0.5, Math.min(1.8, (p?.length ?? 0.32) / 0.32));

  box(g, 0.035, 0.32 * scale, 0.012, m.body, 0, 0.2 * scale, 0);
  box(g, 0.044, 0.12 * scale, 0.02, m.rubber, 0, 0.09 * scale, 0);
  box(g, 0.07, 0.05, 0.014, m.steel, 0, 0.36 * scale, 0);
  for (const sign of [-1, 1]) {
    box(g, 0.022, 0.05, 0.014, m.steel, sign * 0.028, 0.4 * scale, 0);
  }
  box(g, 0.05, 0.03, 0.014, m.steel, 0, 0.04, 0);

  return g;
}

function buildGearbox(config, m, p) {
  const g = new THREE.Group();
  const W = p.bodyW ?? 0.3;
  const H = p.bodyH ?? 0.32;
  const D = Math.max(0.16, W * 0.72);

  /* بدنه و درپوش */
  box(g, W, H, D, m.body, 0, H / 2 + 0.02, 0);
  const cover = cyl(g, W * 0.5, W * 0.5, D * 0.96, m.bodyDark, 0, H + 0.02, 0, 36);
  cover.rotation.x = Math.PI / 2;
  /* پایه‌ها */
  for (const sign of [-1, 1]) {
    box(g, 0.1, 0.04, D * 1.1, m.steel, sign * W * 0.32, 0.02, 0);
  }
  /* شفت خروجی و فلنج */
  const shaft = cyl(g, W * 0.09, W * 0.09, 0.16, m.steel, W / 2 + 0.05, H / 2 + 0.02, 0);
  shaft.rotation.z = Math.PI / 2;
  const flange = cyl(g, W * 0.3, W * 0.3, 0.03, m.steel, W / 2 + 0.01, H / 2 + 0.02, 0, 36);
  flange.rotation.z = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bolt = cyl(g, 0.008, 0.008, 0.05, m.dark, W / 2 + 0.03, H / 2 + 0.02 + Math.cos(a) * W * 0.22, Math.sin(a) * W * 0.22, 12);
    bolt.rotation.z = Math.PI / 2;
  }
  /* شفت ورودی (ماردون) */
  const input = cyl(g, 0.03, 0.03, 0.16, m.steel, 0, H / 2 + 0.02, -D / 2 - 0.06);
  input.rotation.x = Math.PI / 2;
  const inputCap = cyl(g, 0.05, 0.05, 0.03, m.dark, 0, H / 2 + 0.02, -D / 2 - 0.01);
  inputCap.rotation.x = Math.PI / 2;
  /* درپوش روغن و پلاک */
  const plug = cyl(g, 0.022, 0.022, 0.03, m.steel, W * 0.3, H + W * 0.24, 0, 18);
  plug.rotation.z = 0.5;
  box(g, W * 0.34, H * 0.2, 0.004, m.steel, -W * 0.2, H * 0.62, D / 2 + 0.002);

  return g;
}

function buildHydraulic(config, m, p) {
  const g = new THREE.Group();
  const litres = Math.max(20, Number(p.tankL) || 60);
  const tankW = 0.34 + litres * 0.0016;
  const tankH = 0.26 + litres * 0.0014;
  const tankD = 0.28 + litres * 0.0012;

  /* مخزن */
  box(g, tankW, tankH, tankD, m.body, 0, tankH / 2, 0);
  box(g, tankW * 1.02, 0.02, tankD * 1.02, m.bodyDark, 0, tankH + 0.01, 0);
  /* موتور روی مخزن */
  const motorR = 0.1;
  const motorY = tankH + 0.02 + motorR;
  const motor = cyl(g, motorR, motorR, 0.26, m.bodyDark, -tankW * 0.18, motorY, 0);
  motor.rotation.z = Math.PI / 2;
  const motorCap = cyl(g, motorR * 1.08, motorR * 1.08, 0.03, m.steel, -tankW * 0.18 + 0.14, motorY, 0);
  motorCap.rotation.z = Math.PI / 2;
  /* پمپ و بلوک شیر */
  cyl(g, 0.06, 0.06, 0.14, m.steel, -tankW * 0.18 + 0.24, motorY, 0.02);
  box(g, 0.16, 0.1, 0.12, m.bodyDark, -tankW * 0.18 + 0.28, motorY + 0.1, 0.02);
  const knob = cyl(g, 0.028, 0.028, 0.05, m.dark, -tankW * 0.18 + 0.28, motorY + 0.17, 0.02, 20);
  knob.castShadow = true;
  /* گیج فشار */
  const dial = cyl(g, 0.04, 0.04, 0.03, m.steel, tankW * 0.28, tankH + 0.12, 0.06, 28);
  dial.rotation.x = Math.PI / 2;
  cyl(g, 0.012, 0.012, 0.1, m.steel, tankW * 0.28, tankH + 0.06, 0.06, 14);
  /* شیلنگ */
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(tankW * 0.22, motorY, -0.08),
    new THREE.Vector3(tankW * 0.4, tankH + 0.08, -0.1),
    new THREE.Vector3(tankW * 0.42, 0.1, -0.14),
    new THREE.Vector3(tankW * 0.32, 0.04, -0.2),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.012, 10, false), m.rubber);
  hose.castShadow = true;
  g.add(hose);

  return g;
}

function buildCable(config, m, p) {
  const g = new THREE.Group();
  const cableD = Math.max(0.004, p.cableD ?? 0.012);
  const r = Math.max(0.004, cableD / 2);
  const coilR = p.coilR ?? 0.18;
  const turns = Math.max(3, Math.round(p.turns ?? 9));

  /* هستهٔ وسط قرقره */
  const core = cyl(g, coilR * 0.55, coilR * 0.55, turns * r * 2.2, m.dark, 0, 0, 0, 32);
  core.receiveShadow = true;
  for (let i = 0; i < turns; i++) {
    const ring = torus(g, coilR * 0.86, r, m.body, 0, -turns * r + i * r * 2.1, 0, 56);
    ring.rotation.x = Math.PI / 2;
  }
  const tail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(coilR * 0.86, -turns * r, 0),
    new THREE.Vector3(coilR * 1.55, -turns * r + 0.01, 0.08),
    new THREE.Vector3(coilR * 1.75, -coilR * 0.8 + 0.02, 0.22),
    new THREE.Vector3(coilR * 1.25, -coilR * 0.8 + 0.02, 0.34),
  ]);
  const tip = new THREE.Mesh(new THREE.TubeGeometry(tail, 48, r, 10, false), m.body);
  tip.castShadow = true;
  g.add(tip);

  return g;
}

function buildCabin(config, m, p) {
  const g = new THREE.Group();
  const W = p.width ?? 1.1;
  const D = p.depth ?? 1.4;
  const H = p.height ?? 2.2;
  const wall = 0.03;
  const doorW = Math.min(0.9, W * 0.7);

  /* کف، سقف و دیوارها */
  box(g, W, 0.05, D, m.bodyDark, 0, 0.025, 0);
  box(g, W, 0.04, D, m.body, 0, H, 0);
  box(g, W, H, wall, m.body, 0, H / 2, -D / 2);
  box(g, wall, H, D, m.body, -W / 2, H / 2, 0);
  box(g, wall, H, D, m.body, W / 2, H / 2, 0);
  /* دیوار جلو با بازشوی درب */
  const side = (W - doorW) / 2;
  for (const sign of [-1, 1]) {
    box(g, side, H, wall, m.body, sign * (W / 2 - side / 2), H / 2, D / 2);
  }
  box(g, doorW, H - 2.1 > 0 ? 0.1 : H - 2.05, wall, m.body, 0, H - 0.02, D / 2);
  /* لته‌های درب با قاب تیره و دستگیره */
  box(g, doorW + 0.04, 2.11, 0.012, m.dark, 0, 1.08, D / 2 + 0.008);
  for (const sign of [-1, 1]) {
    box(g, doorW / 2 - 0.02, 2.04, 0.02, sign < 0 ? m.bodyDark : m.steel, sign * doorW / 4, 1.05, D / 2 + 0.02);
    box(g, 0.02, 0.16, 0.024, m.dark, sign * 0.06, 1.02, D / 2 + 0.04);
  }
  /* نرده و روشنایی سقف */
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, W * 0.7, 18), m.steel);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.9, -D / 2 + 0.06);
  rail.castShadow = true;
  g.add(rail);
  for (const sign of [-1, 1]) {
    const post = cyl(g, 0.012, 0.012, 0.16, m.steel, sign * W * 0.3, 0.98, -D / 2 + 0.06, 12);
    post.castShadow = true;
  }
  const lamp = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.5, D * 0.5),
    new THREE.MeshStandardMaterial({ color: '#f5f1e6', emissive: '#ffe9bf', emissiveIntensity: 0.85, side: THREE.DoubleSide })
  );
  lamp.rotation.x = Math.PI / 2;
  lamp.position.y = H - 0.012;
  g.add(lamp);

  return g;
}

function buildDevice(config, m, p) {
  const g = new THREE.Group();
  const W = p.width ?? 0.09;
  const H = p.height ?? 0.09;
  const D = p.depth ?? 0.06;

  box(g, W, H, D, m.body, 0, H / 2, 0);
  box(g, W * 0.94, H * 0.9, 0.006, m.bodyDark, 0, H / 2, D / 2 + 0.003);
  /* ترمینال‌ها */
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -W * 0.3 + (i * W * 0.6) / 3;
      box(g, W * 0.1, H * 0.08, D * 0.18, m.steel, x, H / 2 + side * H * 0.42, -D * 0.15);
    }
  }
  /* چراغ نشانگر و برچسب */
  for (let i = 0; i < 2; i++) {
    const led = new THREE.Mesh(
      new THREE.CircleGeometry(Math.min(W, H) * 0.06, 12),
      new THREE.MeshStandardMaterial({ color: i ? '#7dffbe' : '#ffd36a', emissive: i ? '#28d78a' : '#ffb020', emissiveIntensity: 1.6 })
    );
    led.position.set(-W * 0.2 + i * W * 0.16, H * 0.78, D / 2 + 0.008);
    g.add(led);
  }
  box(g, W * 0.5, H * 0.16, 0.005, m.steel, W * 0.12, H * 0.3, D / 2 + 0.006);
  /* گیرهٔ ریل */
  box(g, W * 0.4, H * 0.9, 0.012, m.dark, 0, H / 2, -D / 2 - 0.006);

  return g;
}

function buildFastener(config, m, p) {
  const g = new THREE.Group();
  const size = Math.max(0.006, p.size ?? 0.014);
  const L = Math.max(size * 2, p.length ?? 0.06);
  const headH = size * 0.7;
  const head = cyl(g, size * 1.15, size * 1.15, headH, m.steel, 0, L - headH / 2, 0, 6);
  void head;
  cyl(g, size / 2, size / 2, L, m.steel, 0, L / 2, 0, 20);
  const nut = cyl(g, size * 1.05, size * 1.05, headH, m.dark, 0, headH / 2 + 0.002, 0, 6);
  void nut;
  const washer = torus(g, size * 0.95, size * 0.22, m.steel, 0, headH + size * 1.1, 0, 24);
  washer.rotation.x = Math.PI / 2;
  /* رزوه‌های ساده روی بدنه */
  const threads = Math.max(3, Math.round(L / (size * 1.4)));
  for (let i = 0; i < threads; i++) {
    const ring = torus(g, size * 0.55, size * 0.1, m.dark, 0, headH + size * 1.4 + i * (size * 1.2), 0, 18);
    ring.rotation.x = Math.PI / 2;
  }

  return g;
}

function buildBearing(config, m, p) {
  const g = new THREE.Group();
  const outer = Math.max(0.04, p.outerD ?? 0.09);
  const inner = Math.min(outer * 0.85, Math.max(0.015, p.innerD ?? 0.045));
  const W = p.width ?? 0.022;
  const mid = (outer + inner) / 4;
  const band = (outer - inner) / 2;

  const outerRing = torus(g, inner / 2 + band * 0.72, band * 0.3, m.steel, 0, W / 2, 0, 56);
  outerRing.rotation.x = Math.PI / 2;
  const outerRing2 = outerRing.clone();
  outerRing2.position.y = 0.004;
  g.add(outerRing2);
  const innerRing = torus(g, inner / 2 + band * 0.12, band * 0.24, m.steel, 0, W / 2, 0, 48);
  innerRing.rotation.x = Math.PI / 2;
  void mid;
  /* ساچمه‌ها */
  const ballR = band * 0.28;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(ballR, 16, 12), m.steel);
    ball.position.set(Math.cos(a) * (inner / 2 + band * 0.5), W / 2, Math.sin(a) * (inner / 2 + band * 0.5));
    ball.castShadow = true;
    g.add(ball);
  }
  /* حلقهٔ آب‌بند */
  const seal = cyl(g, outer / 2 - 0.001, outer / 2 - 0.001, 0.002, m.rubber, 0, W, 0, 48);
  seal.castShadow = false;

  return g;
}

function buildSafety(config, m, p) {
  const g = new THREE.Group();
  const W = p.width ?? 0.2;
  const H = p.height ?? 0.3;
  const railW = 0.03;

  /* ریل راهنما */
  box(g, railW, H * 1.4, 0.05, m.steel, 0, H * 0.7, 0);
  /* بدنهٔ کفشک ایمنی */
  box(g, W * 1.05, H * 0.7, 0.14, m.body, 0, H * 0.35, 0);
  /* کفشک‌های گوه‌ای که روی ریل می‌نشینند */
  for (const sign of [-1, 1]) {
    const wedge = box(g, W * 0.26, H * 0.5, 0.11, m.bodyDark, sign * (railW / 2 + W * 0.11), H * 0.7, 0);
    wedge.rotation.z = sign * 0.2;
  }
  /* فنر و میلهٔ اتصال */
  for (let i = 0; i < 6; i++) {
    const ring = torus(g, W * 0.1, 0.006, m.steel, 0, H * 0.12 + i * 0.016, 0.06, 22);
    ring.rotation.x = Math.PI / 2;
  }
  const rod = cyl(g, 0.01, 0.01, H * 0.75, m.steel, W * 0.36, H * 0.6, 0.04, 14);
  rod.rotation.z = 0.2;
  box(g, W * 1.1, 0.02, 0.12, m.steel, 0, H * 0.06, 0);

  return g;
}

function buildFluid(config, m, p) {
  const g = new THREE.Group();
  const litres = Math.max(1, Number(p.volume) || 5);
  const s = 0.12 + Math.cbrt(litres) * 0.075;
  const W = s * 0.85;
  const H = s;
  const D = s * 0.6;

  if (litres >= 10) {
    /* بشکهٔ روغن */
    const radius = 0.13 + litres * 0.0006;
    const height = Math.min(0.95, Math.max(0.28, litres / 1000 / (Math.PI * radius * radius)));
    cyl(g, radius, radius, height, m.body, 0, height / 2, 0, 40);
    for (const y of [height * 0.32, height * 0.68]) {
      const rib = torus(g, radius * 0.99, 0.012, m.bodyDark, 0, y, 0, 40);
      rib.rotation.x = Math.PI / 2;
    }
    cyl(g, radius * 0.98, radius * 0.98, 0.02, m.bodyDark, 0, height, 0, 40);
    cyl(g, radius * 0.22, radius * 0.22, 0.035, m.steel, radius * 0.5, height + 0.02, 0, 20);
    box(g, radius * 0.9, height * 0.32, 0.006, m.steel, 0, height * 0.55, radius + 0.002);
  } else {
    box(g, W, H, D, m.body, 0, H / 2, 0);
    box(g, W * 1.03, 0.018, D * 1.03, m.bodyDark, 0, H - 0.009, 0);
    /* درپوش و دسته */
    cyl(g, W * 0.12, W * 0.12, 0.03, m.steel, W * 0.28, H + 0.012, 0, 18);
    box(g, W * 0.16, 0.026, 0.02, m.bodyDark, -W * 0.12, H + 0.012, 0);
    /* برچسب */
    box(g, W * 0.6, H * 0.4, 0.004, m.steel, 0, H * 0.55, D / 2 + 0.002);
    box(g, W * 0.5, 0.012, 0.005, m.dark, 0, H * 0.36, D / 2 + 0.004);
    box(g, W * 0.4, 0.012, 0.005, m.dark, 0, H * 0.3, D / 2 + 0.004);
  }

  return g;
}

function buildDisc(config, m, p) {
  const g = new THREE.Group();
  const D = Math.max(0.06, p.diameter ?? 0.2);
  const T = Math.max(0.006, p.thickness ?? 0.02);
  const R = D / 2;

  if (p.pair) {
    /* آویز درب: دو چرخ ایستاده روی یک براکت */
    for (const sign of [-1, 1]) {
      const wheel = cyl(g, R, R, T, m.steel, sign * R * 1.35, R, 0, 36);
      wheel.rotation.z = Math.PI / 2;
      const hub = cyl(g, R * 0.28, R * 0.28, T * 1.8, m.dark, sign * R * 1.35, R, 0, 20);
      hub.rotation.z = Math.PI / 2;
    }
    box(g, R * 4.4, R * 0.7, R * 1.4, m.bodyDark, 0, R * 2.15, 0);
    box(g, R * 1.1, R * 1.1, 0.012, m.steel, 0, R * 2.7, 0);
    for (const sign of [-1, 1]) {
      cyl(g, R * 0.1, R * 0.1, R * 0.7, m.steel, sign * R * 0.4, R * 2.7 + R * 0.5, 0, 14);
    }
    return g;
  }

  const disc = cyl(g, R, R, T, m.body, 0, T / 2 + 0.005, 0, 48);
  void disc;
  cyl(g, R * 0.32, R * 0.32, T * 1.4, m.dark, 0, T / 2 + 0.005, 0, 28);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const hole = cyl(g, R * 0.08, R * 0.08, T * 1.3, m.dark, Math.cos(a) * R * 0.55, T / 2 + 0.005, Math.sin(a) * R * 0.55, 16);
    void hole;
  }
  if (p.teeth) {
    const count = 28;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const tooth = box(g, R * 0.08, T * 0.9, R * 0.1, m.bodyDark, Math.cos(a) * R * 1.02, T / 2 + 0.005, Math.sin(a) * R * 1.02);
      tooth.rotation.y = -a;
    }
  }
  if (p.blades) {
    const hub = cyl(g, R * 0.26, R * 0.26, T * 2.2, m.dark, 0, T + 0.01, 0, 24);
    hub.castShadow = true;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const blade = box(g, R * 0.62, 0.004, R * 0.34, m.bodyDark, Math.cos(a) * R * 0.58, T + 0.014, Math.sin(a) * R * 0.58);
      blade.rotation.y = -a;
      blade.rotation.x = 0.45;
    }
    /* حفاظ سیمی دور فن */
    const guard = torus(g, R * 0.99, 0.008, m.steel, 0, T + 0.02, 0, 48);
    guard.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      box(g, R * 1.9, 0.006, 0.008, m.steel, 0, T + 0.02, 0).rotation.y = a;
    }
  }
  if (p.caliper) {
    const caliper = box(g, R * 0.5, 0.09, R * 0.34, m.bodyDark, R * 0.78, 0.045, 0);
    caliper.castShadow = true;
    box(g, R * 0.26, 0.05, R * 0.22, m.steel, R * 0.82, 0.045, 0);
    cyl(g, 0.012, 0.012, R * 0.5, m.steel, R * 0.5, 0.06, 0, 14).rotation.z = Math.PI / 2;
  }

  return g;
}

function buildCylinder(config, m, p) {
  const g = new THREE.Group();
  const D = Math.max(0.03, p.diameter ?? 0.08);
  const L = Math.max(0.1, p.length ?? 0.5);
  const stages = Math.max(1, Math.min(3, Math.round(p.stages ?? 1)));

  box(g, D * 2.2, 0.03, D * 2.2, m.steel, 0, 0.015, 0);
  const bodyH = L * (stages === 1 ? 0.82 : 0.5);
  cyl(g, D / 2, D / 2, bodyH, m.body, 0, 0.03 + bodyH / 2, 0, 40);
  cyl(g, D / 2 * 1.06, D / 2 * 1.06, 0.025, m.bodyDark, 0, 0.03 + bodyH, 0, 40);
  let y = 0.03 + bodyH;
  let lastR = D / 2;
  if (stages === 1) {
    const rodL = L - bodyH;
    cyl(g, lastR * 0.34, lastR * 0.34, rodL, m.steel, 0, y + rodL / 2, 0, 24);
    y += rodL;
  } else {
    for (let i = 1; i < stages; i++) {
      const r = lastR * (1 - 0.24 * i);
      const segH = (L - bodyH) / (stages - 1);
      cyl(g, r, r, segH, i % 2 ? m.bodyDark : m.steel, 0, y + segH / 2, 0, 36);
      y += segH;
      lastR = r;
    }
  }
  cyl(g, lastR * 1.2, lastR * 1.2, 0.02, m.steel, 0, y + 0.01, 0, 28);
  /* اتصال هیدرولیک */
  const port = cyl(g, D * 0.1, D * 0.1, D * 0.4, m.steel, D * 0.62, 0.08, 0, 16);
  port.rotation.z = Math.PI / 2;

  /* نرده و دستگیره روی زمین دراز می‌کشند */
  if (p.lying) g.rotation.z = Math.PI / 2;

  return g;
}

export const BUILDERS = {
  motor: buildMotor,
  sheave: buildSheave,
  rope: buildRope,
  door: buildDoor,
  panel: buildPanel,
  rail: buildRail,
  buffer: buildBuffer,
  tools: buildTool,
  gearbox: buildGearbox,
  hydraulic: buildHydraulic,
  cable: buildCable,
  cabin: buildCabin,
  device: buildDevice,
  fastener: buildFastener,
  bearing: buildBearing,
  safety: buildSafety,
  fluid: buildFluid,
  disc: buildDisc,
  cylinder: buildCylinder,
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
