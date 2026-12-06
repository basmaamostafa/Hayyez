// HAYYEZ hero — real-time 3D "logo → space". The official symbol is extruded into the room's walls,
// then a furnished room (procedural furniture, PBR materials, soft shadows) is revealed as the camera tilts.
// 1 world unit = 1 cm. Symbol units (806.4 × 554.4) map to the 480 × 330 cm room (k = 0.5952).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const K = 480 / 806.4;
const C = { navy: 0x0b1f3b, slate: 0x3e5f82, steel: 0x7f9db8, ice: 0xd6e6f4, stone: 0xe8e2d8 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const ease = t => 1 - Math.pow(1 - clamp(t), 3);
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (s, a, b) => clamp((s - a) / (b - a));

/* ---------- procedural textures ---------- */
function canvasTex(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function woodTexture() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const planks = 9, ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const base = 186 + rnd() * 14, off = rnd() * 40;
      for (let x = 0; x < w; x += 128) { // plank length segments with different tone
        const tone = base + rnd() * 10 - 5;
        g.fillStyle = `rgb(${tone | 0},${(tone * .84) | 0},${(tone * .66) | 0})`;
        g.fillRect((x + off) % w, i * ph, 128, ph);
        g.fillRect((x + off) % w - w, i * ph, 128, ph);
      }
      for (let k = 0; k < 70; k++) { // grain
        g.strokeStyle = `rgba(120,86,52,${.05 + rnd() * .07})`; g.lineWidth = .6 + rnd();
        const y = i * ph + rnd() * ph; g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(w * .3, y + rnd() * 3 - 1.5, w * .6, y + rnd() * 3 - 1.5, w, y + rnd() * 2 - 1); g.stroke();
      }
      g.fillStyle = 'rgba(70,48,28,.38)'; g.fillRect(0, i * ph, w, 1.6); // plank gap
    }
  }, { repeat: [1.3, 1.1] });
}
function rugTexture() {
  return canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = '#ddd5c6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${150 + rnd() * 60 | 0},${140 + rnd() * 55 | 0},${122 + rnd() * 50 | 0},.16)`; g.fillRect(rnd() * w, rnd() * h, 3, 1.4); }
    g.strokeStyle = '#2f4f78'; g.lineWidth = 7; g.strokeRect(24, 24, w - 48, h - 48);
    g.strokeStyle = '#7f9db8'; g.lineWidth = 3; g.strokeRect(40, 40, w - 80, h - 80);
  });
}
function skyTexture() {
  return canvasTex(256, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfe3f4'); gr.addColorStop(.55, '#eaf3fa'); gr.addColorStop(1, '#f7f4ec');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(${78 + rnd() * 30 | 0},${112 + rnd() * 40 | 0},${84 + rnd() * 20 | 0},${.18 + rnd() * .22})`; g.beginPath(); g.arc(rnd() * w, h * .62 + rnd() * h * .42, 14 + rnd() * 30, 0, 7); g.fill(); }
    g.filter = 'none';
  });
}
function bouclé() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) { const v = 205 + rnd() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 1.8, 0, 7); g.fill(); }
  }, { repeat: [3, 3], srgb: false });
  return t;
}

/* ---------- material + mesh helpers ---------- */
const mats = [];
function mat(color, { r = .7, m = 0, sheen = 0, map, bump, emissive, ei = 0, transparent = false } = {}) {
  const x = new THREE.MeshPhysicalMaterial({ color, roughness: r, metalness: m, map, bumpMap: bump, bumpScale: .6, transparent });
  if (sheen) { x.sheen = sheen; x.sheenRoughness = .55; x.sheenColor = new THREE.Color(0xffffff); }
  if (emissive !== undefined) { x.emissive = new THREE.Color(emissive); x.emissiveIntensity = ei; }
  mats.push(x); return x;
}
function add(parent, geo, material, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
const rb = (w, h, d, r, s = 4) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .01, h / 2 - .01, d / 2 - .01));
const cyl = (rt, rbm, h, s = 28) => new THREE.CylinderGeometry(rt, rbm, h, s);

/* ---------- furniture ---------- */
function buildBed(M) {
  const g = new THREE.Group();
  add(g, rb(194, 22, 104, 3), M.walnut, [0, 17, 0]);
  add(g, rb(184, 8, 94, 2), M.dark, [0, 4, 0]);                   // shadow-gap plinth
  add(g, rb(9, 96, 110, 3), M.walnut, [96, 52, 0]);               // headboard frame
  add(g, rb(5, 62, 98, 8), M.linenWarm, [90, 64, 0]);             // upholstered panel
  add(g, rb(186, 20, 98, 6, 6), M.linen, [-2, 38, 0]);            // mattress
  add(g, rb(146, 10, 101, 5, 6), M.duvet, [-24, 49.5, 0]);        // duvet
  add(g, rb(32, 12, 101.5, 5.5, 6), M.duvetLight, [49, 50.5, 0]); // folded cuff
  add(g, rb(42, 3, 100, 1.2), M.navyFabric, [-62, 55.5, 0]);       // throw
  add(g, rb(24, 13, 44, 6, 6), M.white, [78, 55, -24], [0, .05, .02]);
  add(g, rb(24, 13, 44, 6, 6), M.white, [78, 55, 24], [0, -.06, -.02]);
  add(g, rb(17, 11, 34, 5.5, 6), M.slateFabric, [64, 62, 2], [0, .12, .1]);
  return g;
}
function buildWardrobe(M) {
  const g = new THREE.Group();
  add(g, rb(150, 206, 56, 1.2, 2), M.cabinet, [0, 107, 0]);
  add(g, box(144, 6, 50), M.dark, [0, 3, 0]);
  for (let i = 0; i < 3; i++) {
    add(g, rb(48.6, 196, 1.8, .6, 2), M.door, [-49.8 + i * 49.8, 104, 28.4]);
    add(g, cyl(.55, .55, 24, 10), M.brass, [-49.8 + i * 49.8 + (i === 1 ? 0 : (i === 0 ? 20 : -20)), 110, 30.2]);
  }
  add(g, rb(48.6, 4, 1.8, .6, 2), M.cabinet, [0, 207.5, 0]);
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function buildDesk(M) {
  const g = new THREE.Group();
  add(g, rb(112, 3.6, 54, 1, 2), M.oak, [0, 73, 0]);
  add(g, box(3, 71, 50), M.navySolid, [-52, 36, 0]);
  add(g, box(3, 71, 50), M.navySolid, [52, 36, 0]);
  add(g, box(104, 18, 2), M.navySolid, [0, 62, -23]);
  add(g, rb(36, 48, 46, 1.2, 2), M.oak, [34, 47, 1]);
  add(g, rb(34, 14, 1.4, .5, 2), M.cabinet, [34, 62, 24.4]); add(g, rb(34, 14, 1.4, .5, 2), M.cabinet, [34, 46, 24.4]); add(g, rb(34, 14, 1.4, .5, 2), M.cabinet, [34, 30, 24.4]);
  add(g, cyl(.5, .5, 14, 8), M.brass, [34, 62, 25.5], [0, 0, Math.PI / 2]);
  add(g, rb(32, 1.6, 22, .6, 2), M.metal, [-22, 75.6, 2]);         // laptop base
  add(g, rb(32, 21, 1.2, .5, 2), M.metal, [-22, 86, -8.5], [-.22, 0, 0]);
  add(g, rb(18, 5, 13, .8, 2), M.stoneObj, [10, 77, 8]); add(g, rb(16, 3, 12, .8, 2), M.slateFabric, [10, 81, 8]);
  add(g, cyl(3.3, 3, 8.5, 18), M.white, [-52 + 10, 79.5, 14]);
  return g;
}
function buildChair(M) {
  const g = new THREE.Group();
  add(g, rb(44, 7, 44, 3, 5), M.navyFabric, [0, 47, 0]);
  add(g, rb(42, 46, 6, 3, 5), M.navyFabric, [0, 73, 20]);
  add(g, cyl(2, 2, 5, 12), M.dark, [0, 42, 0]);
  add(g, cyl(2.2, 2.2, 38, 12), M.dark, [0, 22, 0]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = add(g, rb(24, 2.4, 3.4, 1, 2), M.dark, [Math.cos(a) * 11, 3.4, Math.sin(a) * 11], [0, -a, 0]); }
  return g;
}
function buildNightstand(M) {
  const g = new THREE.Group();
  add(g, rb(34, 40, 30, 1.6, 3), M.walnut, [0, 24, 0]);
  for (const x of [-13, 13]) for (const z of [-10, 10]) add(g, cyl(1.3, .9, 8, 10), M.dark, [x, 4, z]);
  add(g, rb(30, 15, 1.2, .5, 2), M.cabinet, [0, 36, 15.3]); add(g, rb(30, 15, 1.2, .5, 2), M.cabinet, [0, 19, 15.3]);
  add(g, cyl(.5, .5, 8, 8), M.brass, [0, 36, 16.5], [0, 0, Math.PI / 2]);
  add(g, cyl(4.5, 5, 2, 20), M.brass, [0, 45, 0]); add(g, cyl(.6, .6, 20, 8), M.brass, [0, 55, 0]);
  const shade = add(g, new THREE.CylinderGeometry(7.5, 10, 14, 32, 1, true), M.lampShade, [0, 71, 0], [0, 0, 0], false); shade.material.side = THREE.DoubleSide;
  const l = new THREE.PointLight(0xffc888, 0, 260, 1.6); l.position.set(0, 70, 0); l.userData.lamp = true; g.add(l);
  return g;
}
function buildArmchair(M) {
  const g = new THREE.Group();
  const bm = M.slateBoucle;
  add(g, cyl(30, 31.5, 17, 48), bm, [0, 17, 0]);                         // base drum
  add(g, cyl(27, 27, 9, 48), M.slateCushion, [0, 29.5, 3]);              // seat cushion
  const arc = new THREE.Shape(); const R1 = 33.5, R0 = 24;
  const a0 = Math.PI * .1, a1 = Math.PI * .9;
  arc.absarc(0, 0, R1, a0, a1, false); arc.absarc(0, 0, R0, a1, a0, true);
  const back = new THREE.ExtrudeGeometry(arc, { depth: 34, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 4, curveSegments: 36 });
  back.rotateX(-Math.PI / 2); back.rotateY(Math.PI);
  add(g, back, bm, [0, 20, 0]);
  for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI * 2 + .8; add(g, new THREE.CylinderGeometry(1.4, .9, 12, 10), M.walnut, [Math.cos(t) * 20, 6, Math.sin(t) * 20], [Math.sin(t) * .2, 0, -Math.cos(t) * .2]); }
  return g;
}
function buildPlant(M) {
  const g = new THREE.Group();
  add(g, new THREE.LatheGeometry([[0, 0], [14, 0], [15, 4], [17, 28], [15.5, 30], [0, 28]].map(([r, y]) => new THREE.Vector2(r, y)), 32), M.pot, [0, 0, 0]);
  add(g, cyl(15, 15, 1, 24), M.soil, [0, 28, 0]);
  const stem = add(g, cyl(.9, 1.6, 85, 8), M.stem, [0, 70, 0]);
  const leaf = new THREE.SphereGeometry(1, 14, 10); leaf.scale(6.5, .5, 12);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, h = 38 + rnd() * 70, d = 8 + rnd() * 16 * (h / 100);
    const m = add(g, leaf, i % 3 ? M.leaf : M.leaf2, [Math.cos(a) * d, h + 20, Math.sin(a) * d], [-.35 - rnd() * .5, -a, 0]);
    m.rotateX(-.3); m.scale.setScalar(.8 + rnd() * .55);
  }
  return g;
}
function buildFloorLamp(M) {
  const g = new THREE.Group();
  add(g, cyl(11, 12, 2, 24), M.brass, [0, 1, 0]); add(g, cyl(.7, .7, 120, 8), M.brass, [0, 62, 0]);
  const sh = add(g, new THREE.CylinderGeometry(13, 17, 26, 32, 1, true), M.lampShade, [0, 128, 0], [0, 0, 0], false); sh.material.side = THREE.DoubleSide;
  return g;
}

/* ---------- main ---------- */
export function createRoom(canvas, { onFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = 0;

  const camera = new THREE.PerspectiveCamera(24, 1, 20, 4000);
  const center = new THREE.Vector3(240, 0, 165);

  // lights
  const hemi = new THREE.HemisphereLight(0xeaf3fb, 0xe8dcc8, 0); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1dc, 0);
  key.position.set(-360, 640, 360); key.target.position.set(250, 0, 150);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .8;
  Object.assign(key.shadow.camera, { left: -380, right: 380, top: 380, bottom: -380, near: 100, far: 1800 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xcfe2f5, 0); rim.position.set(700, 400, -200); scene.add(rim);

  // flat symbol polygons (symbol units) – grouped by colour; split for the cut-away
  const navyWalls = {
    top: [[33.6, 0], [655.2, 0], [806.4, 151.2], [806.4, 230], [739.2, 230], [739.2, 179.016], [627.384, 67.2], [33.6, 67.2]],
    right: [[739.2, 230], [806.4, 230], [806.4, 554.4], [739.2, 554.4]],
    bottom: [[302.4, 487.2], [739.2, 487.2], [739.2, 554.4], [302.4, 554.4]],
    part: [[302.4, 201.6], [369.6, 201.6], [369.6, 487.2], [302.4, 487.2]],
  };
  const slateWalls = {
    left: [[0, 201.6], [67.2, 201.6], [67.2, 554.4], [0, 554.4]],
    bar: [[67.2, 319.2], [302.4, 319.2], [302.4, 386.4], [67.2, 386.4]],
  };
  const heights = { top: 205, right: 205, bottom: 10, part: 112, left: 205, bar: 112 };
  const wallMatNavy = mat(C.navy, { r: .85, transparent: true }), wallMatSlate = mat(C.slate, { r: .85, transparent: true });
  const sideNavy = mat(0xeae5db, { r: .95, transparent: true }), sideSlate = mat(0xdce5ec, { r: .95, transparent: true });
  const sideOf = new Map([[wallMatNavy, sideNavy], [wallMatSlate, sideSlate]]);
  const wallGroup = new THREE.Group(); scene.add(wallGroup);
  const wallMeshes = [];
  const mk = (pts, material, name) => {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * K, -y * K)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, [material, sideOf.get(material)]); m.castShadow = m.receiveShadow = true; m.userData.h = heights[name]; m.scale.y = .001;
    wallGroup.add(m); wallMeshes.push(m);
  };
  for (const [n, p] of Object.entries(navyWalls)) mk(p, wallMatNavy, n);
  for (const [n, p] of Object.entries(slateWalls)) mk(p, wallMatSlate, n);

  // exact logo outlines (fat lines) for the "architectural lines" stage
  const outline = (pts, color) => {
    const arr = []; pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; arr.push(x * K, 0.4, y * K, nx * K, 0.4, ny * K); });
    const g = new LineSegmentsGeometry(); g.setPositions(arr);
    const m = new LineMaterial({ color, linewidth: 2.2, transparent: true, opacity: 0, worldUnits: false }); m.resolution.set(1, 1);
    const l = new LineSegments2(g, m); scene.add(l); return l;
  };
  const navyPath = [[33.6, 0], [655.2, 0], [806.4, 151.2], [806.4, 554.4], [302.4, 554.4], [302.4, 201.6], [369.6, 201.6], [369.6, 487.2], [739.2, 487.2], [739.2, 179.016], [627.384, 67.2], [33.6, 67.2]];
  const slatePath = [[0, 201.6], [67.2, 201.6], [67.2, 319.2], [302.4, 319.2], [302.4, 386.4], [67.2, 386.4], [67.2, 554.4], [0, 554.4]];
  const lines = [outline(navyPath, C.navy), outline(slatePath, C.slate)];

  // blueprint grid on the floor (lines) + floor
  const gridMat = new THREE.LineBasicMaterial({ color: C.steel, transparent: true, opacity: 0 });
  const gp = []; for (let x = 0; x <= 480; x += 20) gp.push(x, .2, 0, x, .2, 330); for (let z = 0; z <= 330; z += 20) gp.push(0, .2, z, 480, .2, z);
  const gridGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  const grid = new THREE.LineSegments(gridGeo, gridMat); scene.add(grid);

  const woodMap = woodTexture();
  const floorMat = mat(0xffffff, { r: .62, map: woodMap, transparent: true }); floorMat.side = THREE.DoubleSide; floorMat.specularIntensity = .12; floorMat.roughness = .9;
  const interior = new THREE.Shape([[40, 40], [373.4, 40], [440, 106.6], [440, 330], [40, 330]].map(([x, z]) => new THREE.Vector2(x, z)));
  const floorGeo = new THREE.ShapeGeometry(interior); floorGeo.rotateX(Math.PI / 2);
  const uv = floorGeo.attributes.uv, pos = floorGeo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 400, pos.getZ(i) / 300);
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.position.y = -.1; floor.receiveShadow = true; scene.add(floor);
  const stoneMat = mat(C.stone, { r: .95, transparent: true }); stoneMat.side = THREE.DoubleSide;
  const floorStone = new THREE.Mesh(floorGeo, stoneMat); floorStone.position.y = .05; floorStone.receiveShadow = true; scene.add(floorStone);

  // materials for furniture
  const M = {
    walnut: mat(0x7b5a40, { r: .5 }), dark: mat(0x1b2230, { r: .6 }), oak: mat(0xcdb08a, { r: .55 }),
    cabinet: mat(0xa98762, { r: .5 }), door: mat(0xc7a47c, { r: .45 }), brass: mat(0xb98f55, { r: .32, m: 1 }), metal: mat(0xb9c0c8, { r: .35, m: .8 }),
    linen: mat(0xf6f4ef, { r: .9, sheen: 1 }), linenWarm: mat(0xe3d9c9, { r: .95, sheen: 1 }), duvet: mat(0xdbe7f2, { r: .92, sheen: 1 }), duvetLight: mat(0xeef4f9, { r: .92, sheen: 1 }),
    navyFabric: mat(0x203a5f, { r: .9, sheen: 1 }), slateFabric: mat(0x5f7fa3, { r: .92, sheen: 1 }), white: mat(0xfbfaf7, { r: .92, sheen: 1 }),
    navySolid: mat(0x14294a, { r: .5 }), stoneObj: mat(0xddd3c1, { r: .8 }), slateBoucle: mat(0x27466f, { r: 1, sheen: 1, bump: bouclé() }), slateCushion: mat(0x34577f, { r: 1, sheen: 1, bump: bouclé() }),
    pot: mat(0xd6c9b6, { r: .85 }), soil: mat(0x2c241c, { r: 1 }), stem: mat(0x6c5a45, { r: .8 }), leaf: mat(0x4f7355, { r: .55 }), leaf2: mat(0x668a63, { r: .55 }),
    lampShade: mat(0xfff0d6, { r: .8, emissive: 0xffc27a, ei: 0 }),
    rug: mat(0xffffff, { r: 1, map: rugTexture() }),
  };
  const furn = new THREE.Group(); scene.add(furn);
  const place = (obj, x, z, ry = 0, delay = 0) => { obj.position.set(x, 0, z); obj.rotation.y = ry; obj.userData.delay = delay; furn.add(obj); obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return obj; };
  const rug = new THREE.Mesh(rb(214, 1.6, 152, .6, 2), M.rug); rug.position.set(332, .8, 208); rug.receiveShadow = true; rug.userData.delay = 0; furn.add(rug);
  const bedG = place(buildBed(M), 345, 208, 0, .05);
  const nightG = place(buildNightstand(M), 423, 275, -Math.PI / 2, .22);
  place(buildWardrobe(M), 312, 69, 0, .1);
  place(buildDesk(M), 108, 66, 0, .16);
  place(buildChair(M), 112, 112, Math.PI + .15, .3);
  place(buildArmchair(M), 98, 276, -.5, .34);
  place(buildPlant(M), 244, 268, 0, .4);
  place(buildFloorLamp(M), 58, 318, 0, .46);
  // window (decorative glass, frame, curtains) on the back wall face (z = 40)
  const win = new THREE.Group(); win.userData.delay = .2; furn.add(win);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(116, 126), new THREE.MeshBasicMaterial({ map: skyTexture(), toneMapped: false })); glass.position.set(122, 145, 40.4); win.add(glass);
  const fm = M.dark; const fr = (w, h, x, y) => add(win, box(w, h, 3.2), fm, [x, y, 41.4], [0, 0, 0], false);
  fr(122, 4, 122, 209); fr(122, 4, 122, 82); fr(4, 130, 63, 145); fr(4, 130, 181, 145); fr(2.4, 126, 122, 145); fr(116, 2.4, 122, 145);
  add(win, rb(6, 100, 3, 1.2, 2), M.white, [58, 135, 46], [0, 0, 0]); add(win, rb(6, 100, 3, 1.2, 2), M.white, [186, 135, 46]);
  add(win, cyl(.9, .9, 160, 10), M.brass, [122, 214, 48], [0, 0, Math.PI / 2]);
  // low skirting glow line along wall bases (adds depth)
  const lampLight = [], lampShades = [];
  furn.traverse(o => { if (o.userData.lamp) lampLight.push(o); });

  // clearance zones (flat planes) used by the guided "layout lab"
  const zoneMat = new THREE.MeshBasicMaterial({ color: C.ice, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false });
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(150, 60), zoneMat); zone.rotation.x = -Math.PI / 2; zone.position.set(312, 2.2, 125); zone.renderOrder = 5; scene.add(zone);
  const zoneEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(150, 60)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); zoneEdge.rotation.x = -Math.PI / 2; zoneEdge.position.copy(zone.position); scene.add(zoneEdge);
  const WARN = new THREE.Color(0xc2410c), OK = new THREE.Color(0x4fa3d9);
  const state = { s: 0, w: 1, h: 1, dpr: Math.min(devicePixelRatio || 1, 2) };
  function resize() {
    const r = canvas.getBoundingClientRect(); const w = Math.max(2, r.width), h = Math.max(2, r.height);
    state.w = w; state.h = h; renderer.setPixelRatio(state.dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    for (const l of lines) l.material.resolution.set(w * state.dpr, h * state.dpr);
    render();
  }
  function fitDistance(w, h, fov, aspect) { // distance so a w×h rect fills the frame (top-down)
    const v = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    return Math.max(h / 2 / v, w / 2 / (v * aspect));
  }
  const view = { phi: 0, theta: 0, R: 1000, tx: 240, tz: 165, ty: 0 };
  function render(s = state.s, ov) {
    state.s = s;
    if (!ov) { zoneMat.opacity = 0; zoneEdge.material.opacity = 0; }
    // ----- stage curves (s: 0..5) -----
    const outlineT = seg(s, .55, 1.15), fillBack = seg(s, 1.45, 2.05), floorT = seg(s, 1.25, 1.95);
    const lit = smooth(seg(s, 1.7, 2.7)), furnT = seg(s, 2.45, 3.45), extrude = smooth(seg(s, 3.15, 4.35)), orbit = smooth(seg(s, 3.1, 5));
    const dayT = smooth(seg(s, 4.1, 5)), dusk = 1;
    // wall fill: solid logo → hollow (outline only) → poché fill again as floor plan
    const fillA = s < 1.2 ? 1 - outlineT * .96 : lerp(.04, 1, fillBack);
    wallMatNavy.opacity = wallMatSlate.opacity = sideNavy.opacity = sideSlate.opacity = fillA;
    for (const l of lines) l.material.opacity = outlineT * (1 - fillBack * .85);
    // walls
    for (const m of wallMeshes) m.scale.y = Math.max(.4, m.userData.h * extrude);
    const flat = 1 - lit;
    for (const m of [wallMatNavy, wallMatSlate, sideNavy, sideSlate]) { m.emissive.copy(m.color).multiplyScalar(flat); m.emissiveIntensity = 1 + 1.1 * flat; }
    // floor
    gridMat.opacity = .55 * smooth(seg(s, .7, 1.4)) * (1 - floorT * .9); grid.visible = false;
    floorStone.material.opacity = floorT * (1 - lit); stoneMat.emissive.copy(stoneMat.color); stoneMat.emissiveIntensity = flat;
    floor.material.opacity = floorT * lit; floor.visible = floorT * lit > 0.01; floorStone.visible = floorT * (1 - lit) > .01;
    // lighting
    scene.environmentIntensity = .5 * lit;
    hemi.intensity = .55 * lit; key.intensity = 1.55 * lit; rim.intensity = .6 * lit * extrude;
    for (const l of lampLight) l.intensity = 520 * dayT;
    M.lampShade.emissiveIntensity = 1.25 * dayT;
    renderer.toneMappingExposure = lerp(1, 1.08, lit);
    // furniture rise
    furn.visible = furnT > .001;
    for (const o of furn.children) {
      const t = ease(seg(furnT, o.userData.delay || 0, (o.userData.delay || 0) + .55));
      o.scale.set(1, Math.max(.001, t), 1); o.visible = t > .002;
    }
    // camera: top-down → 3/4 cut-away, slow orbit
    const phi = ov ? THREE.MathUtils.degToRad(ov.phi) : lerp(.0035, THREE.MathUtils.degToRad(40), smooth(seg(s, 3.05, 4.55))) + orbit * .02;
    const theta = ov ? ov.theta : lerp(0, -.32, smooth(seg(s, 3.1, 5)));
    const fitTop = fitDistance(600, 420, camera.fov, camera.aspect);
    const R = ov ? fitTop * ov.R : lerp(fitTop, fitTop * 1.3, smooth(seg(s, 3.05, 4.55))) * (1 - .05 * seg(s, 4.55, 5));
    const ty = 40 * smooth(seg(s, 3.1, 4.5));
    camera.position.set(center.x + R * Math.sin(phi) * Math.sin(theta), ty + R * Math.cos(phi), center.z + R * Math.sin(phi) * Math.cos(theta));
    camera.lookAt(center.x, ty, center.z + lerp(0, 8, smooth(seg(s, 3.1, 4.5))));
    renderer.render(scene, camera);
    onFrame && onFrame(s);
  }
  // Guided layout lab: p 0..1 → the bed slides from blocking the wardrobe to clear of it. Returns real measurements.
  function lab(p, { phi = 34, theta = -.22, R = 1.24 } = {}) {
    const t = smooth(clamp(p));
    const bedZ = lerp(150, 208, t);
    bedG.position.z = bedZ; rug.position.z = bedZ; nightG.position.z = bedZ + 67;
    const gap = Math.max(0, (bedZ - 50) - 97); // free floor between wardrobe front and the bed head side, cm
    const ok = gap >= 60;
    zoneMat.color.copy(WARN).lerp(OK, ok ? 1 : clamp(gap / 60));
    zoneMat.opacity = .34; zoneEdge.material.opacity = .9;
    state.s = 5; render(5, { lab: true, phi, theta, R });
    return { gap: Math.round(gap), ok, moved: Math.round(bedZ - 150) };
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  resize();
  return { render, lab, resize, dispose() { ro.disconnect(); renderer.dispose(); } };
}
