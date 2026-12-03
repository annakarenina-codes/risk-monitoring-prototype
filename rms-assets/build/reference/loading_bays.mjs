// Reference sheet: common loading/unloading bay designs, Warehouse blue palette roles only.
// Usage: node reference/loading_bays.mjs
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { group, box, quad, cylY, ribZ, tri, finalize } from '../lib.mjs';
import { renderPNG } from '../lib-node.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '..', '..', 'reference');
const TMP = path.resolve(here, '..', '.render', 'reference');

// ---------- parts ----------
function wheel(p, role, r, w, x, y, z) {
  const g = group(p, 'Wheel'); g.position.set(x, y, z); g.rotation.z = Math.PI / 2;
  cylY(g, role, r, r, w, 10, 0, -w / 2, 0);
  cylY(g, 'hub', r * 0.45, r * 0.45, w + 0.02, 8, 0, -(w + 0.02) / 2, 0);
}
function truck(p, x = 0, y = 0, z = 0, ry = 0) {
  const g = group(p, 'Truck'); g.position.set(x, y, z); g.rotation.y = ry;
  const Z = (r) => r - 5.6; // measured from the rear
  box(g, 'chassis', 1.8, 0.45, 11.2, 0, 0.45, 0);
  box(g, 'trailer', 2.4, 3.0, 8.6, 0, 0.9, Z(4.3));
  for (const s of [-1, 1]) {
    const f = s > 0 ? '+x' : '-x';
    quad(g, 'cab', 8.4, 0.4, s * 1.205, 1.55, Z(4.3), f);
    quad(g, 'cab_light', 2.6, 1.1, s * 1.206, 2.75, Z(4.3), f);
    quad(g, 'glass', 0.9, 0.8, s * 1.205, 2.45, Z(10.5), f);
  }
  quad(g, 'hub', 2.3, 2.9, 0, 2.4, Z(0) - 0.005, '-z');
  quad(g, 'steel', 0.05, 2.9, 0, 2.4, Z(0) - 0.01, '-z');
  box(g, 'cab', 2.4, 2.5, 2.4, 0, 0.55, Z(10.0));
  quad(g, 'glass', 2.1, 0.95, 0, 2.4, Z(11.2) + 0.005, '+z');
  box(g, 'dark', 2.4, 0.3, 0.15, 0, 0.45, Z(11.2) + 0.075);
  for (const s of [-1, 1]) quad(g, 'white', 0.32, 0.18, s * 0.85, 1.0, Z(11.2) + 0.006, '+z');
  for (const r of [1.3, 2.5, 7.3, 10.0]) for (const s of [-1, 1]) wheel(g, 'tyre', 0.48, 0.32, s * 0.95, 0.48, Z(r));
  return g;
}
function palletBoxes(p, x, y, z) {
  box(p, 'pallet', 1.2, 0.14, 1.2, x, y, z);
  box(p, 'box', 1.1, 0.8, 1.1, x, y + 0.14, z);
  quad(p, 'tape', 0.12, 1.1, x, y + 0.945, z, '+y');
}
function forklift(p, x, z, ry = 0) {
  const g = group(p, 'Forklift'); g.position.set(x, 0, z); g.rotation.y = ry;
  box(g, 'fork', 1.2, 0.85, 2.1, 0, 0.2, 0);
  box(g, 'fork_dark', 1.2, 0.7, 0.4, 0, 0.25, -1.2);
  box(g, 'dark', 0.6, 0.15, 0.6, 0, 1.05, -0.3);
  box(g, 'dark', 0.6, 0.6, 0.12, 0, 1.2, -0.6);
  for (const [sx, sz] of [[-0.55, -0.85], [0.55, -0.85], [-0.55, 0.75], [0.55, 0.75]]) box(g, 'dark', 0.07, 1.15, 0.07, sx, 1.05, sz);
  box(g, 'dark', 1.2, 0.07, 1.7, 0, 2.2, -0.05);
  for (const s of [-1, 1]) box(g, 'steel', 0.14, 2.8, 0.12, s * 0.42, 0.15, 1.15);
  box(g, 'steel', 1.0, 0.5, 0.06, 0, 0.12, 1.24);
  for (const s of [-1, 1]) box(g, 'steel', 0.12, 0.05, 1.15, s * 0.3, 0.1, 1.85);
  palletBoxes(g, 0, 0.15, 1.85);
  box(g, 'safety_red', 0.14, 0.12, 0.14, 0, 2.27, -0.6);
  for (const [sz, r] of [[-0.7, 0.32], [0.65, 0.32]]) for (const s of [-1, 1]) wheel(g, 'tyre', r, 0.24, s * 0.55, r, sz);
}

// Building chunk: front face at z = 0, extends to -D.
function shell(t, { W, D, H, floorY = 1.2, front = true, roof = true }) {
  const T = 0.3;
  box(t, 'wall', W, H, T, 0, 0, -D + T / 2);
  for (const s of [-1, 1]) {
    box(t, 'wall', T, H, D - 2 * T, s * (W / 2 - T / 2), 0, -D / 2);
    box(t, 'wall_plinth', 0.04, 0.9, D, s * (W / 2 + 0.02), 0, -D / 2);
    box(t, 'roof_light', T + 0.08, 0.12, D - 2 * T, s * (W / 2 - T / 2), H, -D / 2);
  }
  box(t, 'roof_light', W + 0.08, 0.12, T + 0.08, 0, H, -D + T / 2);
  if (front) {
    box(t, 'wall', W, H, T, 0, 0, -T / 2);
    box(t, 'wall_plinth', W + 0.08, 0.9, 0.04, 0, 0, 0.02);
    box(t, 'roof_light', W + 0.08, 0.12, T + 0.08, 0, H, -T / 2);
  }
  box(t, 'floor', W - 2 * T, Math.max(floorY, 0.15), D - 2 * T, 0, 0, -D / 2);
  if (roof) {
    box(t, 'roof', W - 2 * T, 0.2, D - 2 * T, 0, H - 0.65, -D / 2);
    for (let x = -W / 2 + 1.3; x < W / 2 - 0.8; x += 2) ribZ(t, 'roof_ridge', 0.22, 0.12, D - 0.7, x, H - 0.45, -D / 2);
  }
}
// Dock door in local space: wall face at z = 0, door bottom at y0.
function dockDoor(t, { y0 = 1.2, w = 3, h = 3, canopy = true, seal = false, leveler = true, bumpers = true, light = true } = {}) {
  quad(t, 'wall_plinth', w + 0.3, h + 0.15, 0, y0 + (h + 0.15) / 2, 0.005, '+z');
  box(t, 'door', w, h, 0.06, 0, y0, 0.03);
  for (let k = 1; k <= 4; k++) quad(t, 'door_slat', w - 0.1, 0.05, 0, y0 + (h * k) / 5, 0.062, '+z');
  if (leveler) box(t, 'steel', w - 0.6, 0.06, 0.45, 0, y0 - 0.06, 0.225);
  if (bumpers) for (const s of [-1, 1]) box(t, 'dark', 0.25, 0.45, 0.16, s * (w / 2 - 0.15), y0 - 0.5, 0.1);
  if (light) box(t, 'light_green', 0.16, 0.16, 0.08, w / 2 + (seal ? 0.6 : 0.35), y0 + h - 0.35, 0.04);
  let top = y0 + h;
  if (seal) {
    for (const s of [-1, 1]) box(t, 'dark', 0.3, h + 0.2, 0.35, s * (w / 2 + 0.15), y0 - 0.1, 0.175);
    box(t, 'dark', w + 0.6, 0.5, 0.35, 0, y0 + h + 0.1, 0.175);
    top += 0.6;
  }
  if (canopy) box(t, 'roof_ridge', w + 0.8, 0.16, 1.4, 0, top + 0.3, 0.7);
}
function bayLines(t, x, len, z0 = 0.3, stripe = null) {
  for (const s of [-1, 1]) quad(t, 'parking_line', 0.12, len, x + s * 2, 0.008, z0 + len / 2, '+y');
  if (stripe) quad(t, stripe, 3.76, len, x, 0.007, z0 + len / 2, '+y');
}
function apron(t, W, L, z0 = 0) { box(t, 'road', W, 0.05, L, 0, -0.05, z0 + L / 2); }

// ---------- dock-type scenes ----------
function flush() {
  const r = new THREE.Group(); shell(r, { W: 14, D: 8, H: 7 });
  apron(r, 14, 15);
  for (const x of [-3.5, 3.5]) { const g = group(r, 'Dock'); g.position.x = x; dockDoor(g, { seal: true }); bayLines(r, x, 13, 0.6); }
  truck(r, -3.5, 0, 0.45 + 5.6);
  return r;
}
function platform() {
  const r = new THREE.Group(); shell(r, { W: 14, D: 8, H: 7 });
  const PD = 3.5;
  apron(r, 16, 15, PD);
  box(r, 'concrete', 14, 1.2, PD, 0, 0, PD / 2);
  box(r, 'safety_yellow', 14, 0.02, 0.15, 0, 1.2, PD - 0.075);
  for (let i = 0; i < 3; i++) box(r, 'concrete', 0.35, 0.9 - i * 0.3, 1.2, 7.175 + i * 0.35, 0, PD - 0.8);
  for (const x of [-3.5, 3.5]) {
    const g = group(r, 'Dock'); g.position.x = x; dockDoor(g, { canopy: false, leveler: false, bumpers: false });
    for (const s of [-1, 1]) box(r, 'dark', 0.25, 0.45, 0.16, x + s * 1.0, 0.7, PD + 0.08);
    bayLines(r, x, 12, PD + 0.4);
  }
  box(r, 'roof_ridge', 14, 0.2, 4.4, 0, 5.2, 2.2);
  box(r, 'roof', 14, 0.45, 0.1, 0, 5.0, 4.4);
  truck(r, -3.5, 0, PD + 0.1 + 5.6);
  return r;
}
function depressed() {
  const r = new THREE.Group(); shell(r, { W: 14, D: 8, H: 7, floorY: 0.15 });
  const g = group(r, 'Dock'); dockDoor(g, { y0: 0.15, canopy: true, leveler: true, bumpers: false });
  const WW = 4.4, FLAT = 13, RAMP = 8, L = FLAT + RAMP;
  // ground on both sides of the well (cut-away shows the depth)
  for (const s of [-1, 1]) {
    const cx = s * (WW / 2 + (7 - WW / 2) / 2);
    box(r, 'concrete', 7 - WW / 2, 1.15, L, cx, -1.2, L / 2);
    box(r, 'road', 7 - WW / 2, 0.05, L, cx, -0.05, L / 2);
    box(r, 'concrete', 0.3, 1.25, L, s * (WW / 2 + 0.15), -1.2, L / 2);
  }
  box(r, 'concrete', WW, 1.2, 0.3, 0, -1.2, -0.15);
  for (const s of [-1, 1]) box(r, 'dark', 0.25, 0.45, 0.16, s * 1.3, -0.65, 0.08);
  box(r, 'road', WW, 0.05, FLAT, 0, -1.25, FLAT / 2);
  const rg = group(r, 'Ramp'); rg.position.set(0, -0.6, FLAT + RAMP / 2); rg.rotation.x = -Math.atan(1.2 / RAMP);
  box(rg, 'road', WW, 0.05, Math.hypot(RAMP, 1.2), 0, -0.05, 0);
  quad(r, 'parking_line', 0.12, FLAT - 1, 0, -1.19, FLAT / 2 + 0.3, '+y');
  truck(r, 0, -1.2, 0.35 + 5.6);
  return r;
}
function gradeLevel() {
  const r = new THREE.Group(); shell(r, { W: 14, D: 8, H: 7, floorY: 0.15 });
  apron(r, 14, 10);
  const g = group(r, 'Dock'); dockDoor(g, { y0: 0, w: 4, h: 4.2, leveler: false, bumpers: false, canopy: true });
  for (const s of [-1, 1]) { cylY(r, 'safety_yellow', 0.12, 0.12, 1.0, 10, s * 2.5, 0, 0.45); cylY(r, 'dark', 0.125, 0.125, 0.08, 10, s * 2.5, 0.75, 0.45); }
  quad(r, 'safety_yellow', 4.6, 0.12, 0, 0.008, 0.9, '+y');
  forklift(r, 0.3, 3.6, 0);
  // second door: a regular flush dock beside it for comparison
  return r;
}
function enclosed() {
  const r = new THREE.Group();
  const W = 16, D = 20, H = 8, OW = 4.6, OH = 4.8;
  shell(r, { W, D, H, floorY: 0.15, front: false, roof: false });
  for (const s of [-1, 1]) {
    const w = W / 2 - OW / 2;
    box(r, 'wall', w, H, 0.3, s * (OW / 2 + w / 2), 0, -0.15);
    box(r, 'wall_plinth', w + 0.04, 0.9, 0.04, s * (OW / 2 + w / 2 + 0.02), 0, 0.02);
    box(r, 'roof_light', w + 0.04, 0.12, 0.38, s * (OW / 2 + w / 2), H, -0.15);
    box(r, 'floor', W / 2 - 0.3 - OW / 2, 1.05, 12.5, s * (OW / 2 + (W / 2 - 0.3 - OW / 2) / 2), 0.15, -6.55);   // side platforms
    box(r, 'safety_yellow', 0.15, 0.02, 12.5, s * (OW / 2 + 0.075), 1.2, -6.55);
  }
  box(r, 'wall', OW, H - OH, 0.3, 0, OH, -0.15);
  box(r, 'roof_light', OW, 0.12, 0.38, 0, H, -0.15);
  box(r, 'door', OW, 0.5, 0.5, 0, OH - 0.5, -0.55); // rolled-up door
  box(r, 'floor', W - 0.6, 1.05, D - 13.1, 0, 0.15, -12.8 - (D - 13.1) / 2 + 0.0); // end platform
  for (const s of [-1, 1]) box(r, 'dark', 0.25, 0.45, 0.16, s * 1.0, 0.7, -12.88);
  apron(r, 14, 8);
  bayLines(r, 0, 7, 0.3);
  truck(r, 0, 0, -12.8 + 0.1 + 5.6);
  return r;
}
function sawtooth() {
  const r = new THREE.Group();
  const th = 0.45, PW = 5, H = 7, D = 9;
  const c = Math.cos(th), s = (PW / 2) * Math.sin(th), pitch = PW * c, half = pitch / 2;
  const xs = [-pitch, 0, pitch];
  const L = xs[0] - half, R = xs[2] + half;
  box(r, 'road', 26, 0.05, 18, 3, -0.05, 8);
  box(r, 'wall', R - L, H, 0.3, 0, 0, -D + 0.15);
  box(r, 'roof_light', R - L + 0.08, 0.12, 0.38, 0, H, -D + 0.15);
  box(r, 'wall', 0.3, H, D + s, L + 0.15, 0, (-D + s) / 2);
  box(r, 'wall', 0.3, H, D - s, R - 0.15, 0, (-D - s) / 2);
  box(r, 'roof_light', 0.38, 0.12, D + s, L + 0.15, H, (-D + s) / 2);
  box(r, 'roof_light', 0.38, 0.12, D - s, R - 0.15, H, (-D - s) / 2);
  box(r, 'roof', R - L - 0.6, 0.2, D - s - 0.3, 0, H - 0.65, (-D - s) / 2);
  for (let x = L + 1.3; x < R - 0.8; x += 2) ribZ(r, 'roof_ridge', 0.22, 0.12, D - s - 0.6, x, H - 0.45, (-D - s) / 2);
  xs.forEach((x, i) => {
    tri(r, 'roof', [x - half, H - 0.45, s], [x + half, H - 0.45, -s], [x - half, H - 0.45, -s]);
    if (i < 2) { box(r, 'wall', 0.3, H, 2 * s, x + half, 0, 0); box(r, 'roof_light', 0.38, 0.12, 2 * s, x + half, H, 0); }
    const g = group(r, 'Tooth'); g.position.set(x, 0, 0); g.rotation.y = th;
    box(g, 'wall', PW, H, 0.3, 0, 0, -0.15);
    box(g, 'wall_plinth', PW, 0.9, 0.04, 0, 0, 0.02);
    box(g, 'roof_light', PW + 0.1, 0.12, 0.38, 0, H, -0.15);
    dockDoor(g, { canopy: true });
    bayLines(g, 0, 12, 0.6);
    if (i !== 1) truck(g, 0, 0, 0.45 + 5.6);
  });
  return r;
}

// ---------- layout scenes (near top-down) ----------
function layoutShell(r, W, D, H, pad) {
  const g = group(r, 'Building'); g.position.z = D / 2;
  shell(g, { W, D, H });
  const [x0, x1, z0, z1] = pad; // yard extents
  box(r, 'road', x1 - x0, 0.05, z1 - z0, (x0 + x1) / 2, -0.05, (z0 + z1) / 2);
}
const FACES = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
function dock(r, W, D, face, p, stripe, withTruck) {
  const g = group(r, 'Dock'); g.rotation.y = FACES[face];
  if (face === '+z') g.position.set(p, 0, D / 2); else if (face === '-z') g.position.set(p, 0, -D / 2);
  else if (face === '+x') g.position.set(W / 2, 0, p); else g.position.set(-W / 2, 0, p);
  dockDoor(g, { canopy: true });
  bayLines(g, 0, 13, 0.6, stripe);
  if (withTruck) truck(g, 0, 0, 0.45 + 5.6);
}
function arrow(r, pts, y, w = 1.0, head = 2.2) {
  for (let i = 0; i < pts.length - 1; i++) {
    let [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const last = i === pts.length - 2;
    if (last) { const dx = Math.sign(bx - ax), dz = Math.sign(bz - az); bx -= dx * head; bz -= dz * head; }
    const ext = i > 0 ? w / 2 : 0; // overlap the corners
    if (az === bz) quad(r, 'white', Math.abs(bx - ax) + ext, w, (ax + bx) / 2 - Math.sign(bx - ax) * ext / 2, y, az, '+y');
    else quad(r, 'white', w, Math.abs(bz - az) + ext, ax, y, (az + bz) / 2 - Math.sign(bz - az) * ext / 2, '+y');
    if (last) {
      const [ex, ez] = pts[i + 1], dx = Math.sign(ex - bx), dz = Math.sign(ez - bz);
      const px = -dz, pz = dx, hw = w * 1.4;
      tri(r, 'white', [ex, y, ez], [bx + px * hw, y, bz + pz * hw], [bx - px * hw, y, bz - pz * hw]);
    }
  }
}
function uFlow() {
  const r = new THREE.Group(), W = 32, D = 20, H = 7;
  layoutShell(r, W, D, H, [-W / 2 - 3, W / 2 + 3, -D / 2 - 3, D / 2 + 16]);
  [-12, -7.5, -3].forEach((x, i) => dock(r, W, D, '+z', x, 'bay_unloading', i === 1));
  [3, 7.5, 12].forEach((x, i) => dock(r, W, D, '+z', x, 'bay_loading', i !== 1));
  arrow(r, [[-7.5, 7], [-7.5, -5], [7.5, -5], [7.5, 7]], H - 0.2);
  return r;
}
function iFlow() {
  const r = new THREE.Group(), W = 34, D = 20, H = 7;
  layoutShell(r, W, D, H, [-W / 2 - 3, W / 2 + 3, -D / 2 - 16, D / 2 + 16]);
  [-10.5, -3.5, 3.5, 10.5].forEach((x, i) => { dock(r, W, D, '-z', x, 'bay_unloading', i === 1 || i === 3); dock(r, W, D, '+z', x, 'bay_loading', i === 0 || i === 2); });
  for (const x of [-7, 7]) arrow(r, [[x, -7], [x, 7]], H - 0.2);
  return r;
}
function lFlow() {
  const r = new THREE.Group(), W = 30, D = 24, H = 7;
  layoutShell(r, W, D, H, [-W / 2 - 3, W / 2 + 16, -D / 2 - 3, D / 2 + 16]);
  [-8.5, -4, 0.5].forEach((z, i) => dock(r, W, D, '+x', z, 'bay_unloading', i === 0));
  [-9, -4.5, 0].forEach((x, i) => dock(r, W, D, '+z', x, 'bay_loading', i === 1));
  arrow(r, [[11, -4], [-4.5, -4], [-4.5, 9]], H - 0.2);
  return r;
}

const SCENES = [
  ['Flush dock', 'Floor at truck-bed height; seal, leveler, bumpers', flush, {}],
  ['Open platform dock', 'Raised platform outside, under a deep canopy', platform, {}],
  ['Depressed approach', 'Ground-level floor; driveway slopes down to it', depressed, { pitch: 0.55 }],
  ['Grade-level door', 'Ground-level door for forklifts and vans', gradeLevel, {}],
  ['Enclosed dock', 'Truck parks fully inside (roof hidden)', enclosed, { pitch: 0.8 }],
  ['Saw-tooth dock', 'Angled docks where the yard is shallow', sawtooth, { pitch: 0.62 }],
  ['U-flow layout', 'In and out on one face · orange in, yellow out', uFlow, { pitch: 1.0 }],
  ['I-flow (through) layout', 'Unload on one side, load out the other', iFlow, { pitch: 1.0 }],
  ['L-flow layout', 'Unload on one side, load out the next', lFlow, { pitch: 1.0 }],
];

const cards = [];
for (const [label, sub, fn, opt] of SCENES) {
  const root = finalize(fn());
  const png = path.join(TMP, label.replace(/\W+/g, '_') + '.png');
  renderPNG(root, png, { width: 900, height: 560, ...opt });
  cards.push({ png, label, sub });
  console.log('rendered', label);
}
fs.mkdirSync(TMP, { recursive: true });
const spec = path.join(TMP, 'sheet.json');
fs.writeFileSync(spec, JSON.stringify({ title: 'Loading bay designs · Warehouse blue', cols: 3, cards, out: path.join(OUT, 'loading_bay_designs.png') }));
execFileSync('python3', [path.join(here, '..', 'compose.py'), spec], { stdio: 'inherit' });
