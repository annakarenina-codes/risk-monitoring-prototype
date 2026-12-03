// Props, nature and the gate guardhouse (spec sections 5–6). Palette roles only.
import * as THREE from 'three';
import { group, box, quad, discZ, cylY, addGeo, finalize, recenter, PALETTE_ID } from '../lib.mjs';

const put = (t, role, g, x = 0, y = 0, z = 0) => { g.translate(x, y, z); addGeo(t, role, g); };
const meta = (root, category, extra = {}) => {
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = { category, name: root.name, palette: PALETTE_ID, version: '1.0', sizeMeters: [s.x, s.y, s.z].map((v) => +v.toFixed(2)), ...extra };
  return root;
};

// ---------------- props ----------------
export function pallet(t, x = 0, y = 0, z = 0) {
  for (const dx of [-0.5, 0, 0.5]) box(t, 'pallet', 0.14, 0.1, 1.2, x + dx, y, z);
  for (const dz of [-0.52, -0.26, 0, 0.26, 0.52]) box(t, 'pallet', 1.2, 0.04, 0.16, x, y + 0.1, z + dz);
}
export function palletBoxes(t, x = 0, y = 0, z = 0) {
  pallet(t, x, y, z);
  const y1 = y + 0.14;
  for (const [dx, dz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    box(t, 'box', 0.54, 0.42, 0.54, x + dx, y1, z + dz);
    box(t, 'box_top', 0.5, 0.005, 0.5, x + dx, y1 + 0.42, z + dz);
  }
  box(t, 'box', 1.12, 0.38, 0.54, x, y1 + 0.425, z);
  box(t, 'tape', 0.08, 0.005, 0.56, x, y1 + 0.805, z);
  box(t, 'tape', 1.14, 0.06, 0.005, x, y1 + 0.58, z + 0.272);
}
export function crate(t, x = 0, y = 0, z = 0) {
  box(t, 'crate', 0.9, 0.38, 0.6, x, y, z);
  for (const s of [-1, 1]) { quad(t, 'crate_slot', 0.2, 0.06, x, y + 0.3, z + s * 0.301, s > 0 ? '+z' : '-z'); quad(t, 'crate_slot', 0.16, 0.06, x + s * 0.451, y + 0.3, z, s > 0 ? '+x' : '-x'); }
  box(t, 'crate_slot', 0.84, 0.02, 0.54, x, y + 0.38, z);
}
function rack(t, bays) {
  const W = bays * 2.6, D = 1.1, H = 4.2;
  for (let i = 0; i <= bays; i++) {
    const x = -W / 2 + i * 2.6;
    for (const s of [-1, 1]) box(t, 'rack_upright', 0.12, H, 0.12, x, 0, s * (D / 2 - 0.06));
    for (const y of [0.6, 2.2, 3.8]) box(t, 'rack_upright', 0.06, 0.06, D - 0.12, x, y, 0);
  }
  for (let b = 0; b < bays; b++) {
    const cx = -W / 2 + 1.3 + b * 2.6;
    for (const y of [0.1, 1.5, 2.9]) for (const s of [-1, 1]) box(t, 'beam', 2.48, 0.12, 0.08, cx, y, s * (D / 2 - 0.06));
    for (const dx of [-0.62, 0.62]) {
      for (const y of [0.22, 1.62]) { box(t, 'pallet', 1.1, 0.14, 1.0, cx + dx, y, 0); box(t, 'box', 1.0, 0.9, 0.9, cx + dx, y + 0.14, 0); box(t, 'tape', 0.08, 0.005, 0.92, cx + dx, y + 1.04, 0); }
      box(t, 'crate', 0.9, 0.38, 0.6, cx + dx, 3.02, 0); box(t, 'crate', 0.9, 0.38, 0.6, cx + dx, 3.4, 0);
    }
  }
}
function mapPin(root) {
  const solid = group(root, 'Pin');
  put(solid, 'accent', new THREE.IcosahedronGeometry(0.55, 1), 0, 2.4, 0);
  const cone = new THREE.ConeGeometry(0.36, 2.0, 10); cone.rotateX(Math.PI); put(solid, 'accent', cone, 0, 1.0, 0);
  discZ(solid, 'white', 0.2, 0.04, 12, 0, 2.45, 0.5);
  finalize(solid);
  const r1 = group(root, 'RingOuter'), r2 = group(root, 'RingInner');
  cylY(r1, 'accent', 1.1, 1.1, 0.01, 24, 0, 0.002, 0); finalize(r1, { accent: { opacity: 0.15 } });
  cylY(r2, 'accent', 0.55, 0.55, 0.01, 20, 0, 0.012, 0); finalize(r2, { accent: { opacity: 0.3 } });
}
function selectionRing(root) {
  const a = group(root, 'Ring'), b = group(root, 'Disc');
  const ring = new THREE.RingGeometry(0.7, 0.85, 32); ring.rotateX(-Math.PI / 2); put(a, 'accent', ring, 0, 0.012, 0); finalize(a, { accent: { opacity: 0.5 } });
  const disc = new THREE.CircleGeometry(0.62, 32); disc.rotateX(-Math.PI / 2); put(b, 'accent', disc, 0, 0.006, 0); finalize(b, { accent: { opacity: 0.2 } });
}

export const PROPS = {
  pallet: { label: 'Pallet 1.2 × 1.2', build: (r) => pallet(r) },
  pallet_boxes: { label: 'Pallet with boxes', build: (r) => palletBoxes(r) },
  crate: { label: 'Crate 0.9 × 0.6', build: (r) => crate(r) },
  crate_stack: { label: 'Crate stack 3 + 2 + 2', build: (r) => { for (const x of [-0.92, 0, 0.92]) crate(r, x, 0, 0); for (const x of [-0.46, 0.46]) { crate(r, x, 0.4, 0); crate(r, x, 0.8, 0); } } },
  pallet_rack: { label: 'Pallet rack · 2 bays, loaded', build: (r) => rack(r, 2) },
  pallet_rack_single: { label: 'Pallet rack · 1 bay, loaded', build: (r) => rack(r, 1) },
  map_pin: { label: 'Map pin with ground rings', build: mapPin, selfFinal: true },
  selection_ring: { label: 'Selection ring', build: selectionRing, selfFinal: true },
};
export function buildProp(name) {
  const root = new THREE.Group(); root.name = name;
  PROPS[name].build(root);
  if (!PROPS[name].selfFinal) finalize(root);
  return meta(root, 'props');
}

// ---------------- nature ----------------
function gem(t, role, r, hu, hd, x, y, z, seg = 6) {
  const top = new THREE.ConeGeometry(r, hu, seg); top.translate(0, hu / 2, 0);
  const bot = new THREE.ConeGeometry(r, hd, seg); bot.rotateX(Math.PI); bot.translate(0, -hd / 2, 0);
  put(t, role, top, x, y, z); put(t, role, bot, x, y, z);
}
function broadleaf(t, k = 1, roles = ['tree', 'tree_light', 'tree_lighter']) {
  cylY(t, 'trunk', 0.1 * k, 0.13 * k, 1.5 * k + 0.6 * k, 6, 0, 0, 0);
  gem(t, roles[0], 1.35 * k, 1.0 * k, 0.75 * k, 0, 2.5 * k, 0);
  gem(t, roles[1], 0.85 * k, 0.63 * k, 0.47 * k, 0.55 * k, 2.25 * k, 0.45 * k);
  gem(t, roles[2], 0.75 * k, 0.56 * k, 0.42 * k, -0.25 * k, 3.25 * k, -0.2 * k);
}
function kite(t, role, base, dir, len, wid, droop) {
  const [bx, by, bz] = base, [dx, dz] = dir, px = -dz, pz = dx;
  const mid = [bx + dx * len * 0.45, by + 0.15, bz + dz * len * 0.45];
  const tip = [bx + dx * len, by - droop, bz + dz * len];
  const L = [mid[0] + px * wid, mid[1] - 0.05, mid[2] + pz * wid], R = [mid[0] - px * wid, mid[1] - 0.05, mid[2] - pz * wid];
  const tris = [base, L, mid, base, mid, R, mid, L, tip, mid, tip, R];
  const both = [...tris, ...tris.slice().reverse()];          // double-sided
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(both.flat(), 3)); addGeo(t, role, g);
}
export const NATURE = {
  tree_broadleaf: { label: 'Broadleaf tree', build: (r) => broadleaf(r, 1) },
  tree_broadleaf_small: { label: 'Broadleaf tree · small (×0.8)', build: (r) => broadleaf(r, 0.8) },
  tree_broadleaf_large: { label: 'Broadleaf tree · large (×1.2)', build: (r) => broadleaf(r, 1.2) },
  tree_pine: { label: 'Pine tree', build: (r) => {
    cylY(r, 'trunk', 0.1, 0.14, 1.2, 6, 0, 0, 0);
    cylY(r, 'pine', 0, 1.4, 2.0, 8, 0, 0.9, 0); cylY(r, 'pine_mid', 0, 1.1, 1.7, 8, 0, 2.0, 0); cylY(r, 'pine_top', 0, 0.75, 1.4, 8, 0, 3.0, 0);
  } },
  tree_palm: { label: 'Palm tree', build: (r) => {
    let x = 0, y = 0;
    for (let i = 0; i < 7; i++) {
      const rr = 0.17 - i * 0.012, h = 0.62;
      const seg = new THREE.CylinderGeometry(rr * 0.92, rr, h, 7); seg.rotateZ(-0.05 - i * 0.025); put(r, i % 2 ? 'palm_ring' : 'palm_trunk', seg, x, y + h / 2, 0);
      x += Math.sin(0.05 + i * 0.025) * h; y += h * 0.98;
    }
    const top = [x, y + 0.05, 0];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; kite(r, i % 2 ? 'tree' : 'tree_light', top, [Math.cos(a), Math.sin(a)], 2.2, 0.38, 1.1 + (i % 3) * 0.2); }
    for (const [dx, dz] of [[0.14, 0.08], [-0.06, 0.15]]) put(r, 'coconut', new THREE.IcosahedronGeometry(0.11, 0), x + dx, y - 0.12, dz);
  } },
  tree_flowering: { label: 'Flowering tree', build: (r) => {
    broadleaf(r, 1, ['bloom', 'bloom', 'bloom']);
    const pts = [[0.9, 2.8, 0.6], [-0.8, 2.6, 0.7], [0.3, 3.3, 1.0], [-1.0, 2.9, -0.4], [0.7, 2.4, -0.9], [0.1, 3.6, 0.2], [-0.4, 3.8, -0.5], [1.1, 2.9, 0.1], [-0.2, 2.3, 1.2], [0.5, 3.0, -1.1], [1.0, 2.6, 0.9], [-0.9, 2.3, -0.2]];
    for (const [x, y, z] of pts) put(r, 'white', new THREE.IcosahedronGeometry(0.09, 0), x, y, z);
  } },
  hedge_row: { label: 'Hedge row 6.2 × 1.25 × 1.1', build: (r) => {
    box(r, 'tree', 6.2, 0.9, 1.1, 0, 0, 0);
    for (let i = 0; i < 6; i++) gem(r, i % 2 ? 'tree_light' : 'tree', 0.62, 0.35, 0.25, -2.6 + i * 1.04, 0.95, 0, 6);
  } },
  planter: { label: 'Planter 2.6 m with shrubs', build: (r) => {
    box(r, 'concrete', 2.6, 0.6, 1.0, 0, 0, 0); box(r, 'soil', 2.4, 0.02, 0.8, 0, 0.6, 0);
    for (const [x, k, role] of [[-0.8, 0.9, 'tree'], [0, 1.1, 'tree_light'], [0.8, 0.85, 'tree']]) gem(r, role, 0.42 * k, 0.5 * k, 0.15, x, 0.75, 0, 6);
  } },
  grass_patch: { label: 'Grass patch r 2.2', build: (r) => {
    cylY(r, 'lawn', 2.2, 2.2, 0.02, 14, 0, 0, 0);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.5 + (i % 3) * 0.55; cylY(r, i % 2 ? 'tree_lighter' : 'tree_light', 0, 0.12, 0.28, 4, Math.cos(a) * d, 0.02, Math.sin(a) * d); }
  } },
};
export function buildNature(name) {
  const root = new THREE.Group(); root.name = name;
  NATURE[name].build(root); finalize(root);
  root.updateMatrixWorld(true);
  const minY = new THREE.Box3().setFromObject(root).min.y;
  for (const ch of root.children) ch.position.y -= minY;   // trunk base on the ground (origin stays at the trunk)
  return meta(root, 'nature');
}

// ---------------- gate guardhouse ----------------
export function buildGateGuardhouse() {
  const root = new THREE.Group(); root.name = 'gate_guardhouse';
  const hut = group(root, 'Guardhouse'); hut.position.set(-2.3, 0, 0);
  const S = 2.6;
  box(hut, 'wall', S, S, S, 0, 0, 0);
  box(hut, 'wall_plinth', S + 0.04, 0.6, S + 0.04, 0, 0, 0);
  for (const [f, x, z] of [['+z', 0, S / 2 + 0.005], ['+x', S / 2 + 0.005, 0], ['-x', -S / 2 - 0.005, 0]]) quad(hut, 'glass', 2.0, 1.0, x, 1.55, z, f);
  for (const [f, x, z] of [['+z', 0, S / 2 + 0.008], ['+x', S / 2 + 0.008, 0], ['-x', -S / 2 - 0.008, 0]]) quad(hut, 'white', 2.05, 0.05, x, 1.03, z, f);
  box(hut, 'door', 0.9, 2.1, 0.05, 0.5, 0, -S / 2 - 0.025);                       // door at the back
  box(hut, 'roof', S + 0.6, 0.2, S + 0.6, 0, S, 0);
  box(hut, 'accent', S + 0.64, 0.12, S + 0.64, 0, S + 0.2, 0);                      // accent trim
  box(hut, 'hvac', 0.6, 0.4, 0.3, -0.7, 2.0, -S / 2 - 0.15);
  // barrier post (with the motor box), the arm and the rest post
  const post = group(root, 'BarrierPost');
  box(post, 'safety_yellow', 0.4, 1.0, 0.4, -0.6, 0, 0);
  box(post, 'dark', 0.42, 0.08, 0.42, -0.6, 0.6, 0);
  const arm = group(root, 'BarrierArm'); arm.position.set(-0.6, 0.95, 0);   // pivot: rotate about Z to open
  for (let i = 0; i < 12; i++) box(arm, i % 2 ? 'white' : 'barrier_red', 0.5, 0.1, 0.08, 0.25 + i * 0.5, -0.05, 0);
  box(arm, 'steel', 0.24, 0.24, 0.2, -0.05, -0.12, 0);
  const rest = group(root, 'RestPost');
  box(rest, 'steel', 0.1, 0.8, 0.1, 5.65, 0, 0);
  box(rest, 'steel', 0.24, 0.05, 0.1, 5.65, 0.8, 0);
  box(rest, 'dark', 0.3, 0.04, 0.3, 5.65, 0, 0);
  finalize(root);
  const pivot = arm.position.clone();
  recenter(root);
  const open = new THREE.AnimationClip('BarrierOpen', 1.2, [new THREE.QuaternionKeyframeTrack('BarrierArm.quaternion', [0, 1.2],
    [...new THREE.Quaternion().toArray(), ...new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.45)).toArray()])]);
  const close = new THREE.AnimationClip('BarrierClose', 1.2, [new THREE.QuaternionKeyframeTrack('BarrierArm.quaternion', [0, 1.2],
    [...new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.45)).toArray(), ...new THREE.Quaternion().toArray()])]);
  meta(root, 'structures', { barrier: { node: 'BarrierArm', axis: 'Z', openAngle: 1.45, length: 6 } });
  return { root, clips: [open, close] };
}
