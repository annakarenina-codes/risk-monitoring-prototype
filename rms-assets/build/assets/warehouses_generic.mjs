// Generic gable-roof warehouses: one with doors on the long side, one with doors in the gable ends.
// Built in a local frame with the ridge along Z (gable ends at ±Z, eave sides at ±X).
import * as THREE from 'three';
import { group, box, quad, discZ, cylY, ribZ, extrudeXY, finalize, recenter, PALETTE_ID } from '../lib.mjs';
import { buildDoor, DOOR_LIST } from './doors.mjs';
import { officeBlock } from './offices.mjs';

const T = 0.3, PL = 0.9, OV = 0.55, RTH = 0.2;

export const GENERIC_WAREHOUSES = [
  {
    name: 'warehouse_side_doors', label: 'Warehouse · side doors', layout: 'side',
    W: 18, L: 32, He: 6.5, pitch: 0.36,
    // doors on the local +X eave side -> becomes the +Z front after rotation
    bigDoors: [{ face: '+x', at: -9 }, { face: '+x', at: 0 }, { face: '+x', at: 9 }],
    pDoors: [{ face: '+x', at: -13.6 }, { face: '+x', at: 13.6 }, { face: '-z', at: -5 }, { face: '-x', at: 0 }],
    windows: ['-x'], gableLogo: '-z', vent: ['+z', '-z'], rotate: -Math.PI / 2,
  },
  {
    name: 'warehouse_end_doors', label: 'Warehouse · front & back doors', layout: 'end',
    W: 24, L: 36, He: 6.5, pitch: 0.36,
    bigDoors: [{ face: '+z', at: 0 }, { face: '-z', at: 0 }],
    pDoors: [{ face: '+z', at: -7.5 }, { face: '+z', at: 7.5 }, { face: '-z', at: 7.5 }],
    windows: ['+x', '-x'], gableLogo: '+z', vent: ['-z'], rotate: 0,
  },
];

const FACE_ROT = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

export function buildGenericWarehouse(s) {
  const { W, L, He } = s;
  const rise = (W / 2) * s.pitch, Hr = He + rise;
  const root = new THREE.Group(); root.name = s.name;
  const shell = group(root, 'Shell');
  const floor1 = group(root, 'Floor_1');
  const roof = group(root, 'Roof');
  const faceAt = (face) => ({ '+z': [0, L / 2], '-z': [0, -L / 2], '+x': [W / 2, 0], '-x': [-W / 2, 0] }[face]);
  const faceGroup = (name, face, at) => {
    const g = group(root, name); g.rotation.y = FACE_ROT[face];
    const [fx, fz] = faceAt(face);
    if (face[1] === 'z') g.position.set(fx + at * (face === '+z' ? 1 : -1), 0, fz); else g.position.set(fx, 0, fz - at * (face === '+x' ? 1 : -1));
    return g;
  };
  // local "along" coordinate on each face (left to right when looking at the face)
  const occupied = { '+z': [], '-z': [], '+x': [], '-x': [] };
  const WALL = s.cold ? 'cold_wall' : 'wall', SEAM = s.cold ? 'cold_seam' : 'wall_seam';
  s.bigDoors ||= []; s.pDoors ||= []; s.windows ||= []; s.vent ||= [];

  // --- floor & walls ---
  box(floor1, 'floor', W - 2 * T, 0.15, L - 2 * T, 0, 0, 0);
  const gable = [[-W / 2, 0], [W / 2, 0], [W / 2, He], [0, Hr], [-W / 2, He]];
  extrudeXY(shell, WALL, gable, T, L / 2 - T);
  extrudeXY(shell, WALL, gable, T, -L / 2);
  for (const sx of [-1, 1]) box(shell, WALL, T, He, L - 2 * T, sx * (W / 2 - T / 2), 0, 0);
  // plinth band (proud 4 cm)
  box(shell, 'wall_plinth', W + 0.08, PL, 0.04, 0, 0, L / 2 + 0.02);
  box(shell, 'wall_plinth', W + 0.08, PL, 0.04, 0, 0, -L / 2 - 0.02);
  for (const sx of [-1, 1]) box(shell, 'wall_plinth', 0.04, PL, L, sx * (W / 2 + 0.02), 0, 0);
  // corner trims
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(shell, 'wall_plinth', 0.16, He - PL, 0.16, sx * (W / 2 - 0.02), PL, sz * (L / 2 - 0.02));

  // --- big roll-up doors (grade level) ---
  const DW = 5, DH = 5;
  s.bigDoors.forEach((d, i) => {
    const g = faceGroup(`DockDoor_${i + 1}`, d.face, d.at);
    g.userData = { dock: i + 1, doorType: 'roll_up', level: 'grade' };
    occupied[d.face].push([d.at - DW / 2 - 0.9, d.at + DW / 2 + 0.9]);
    quad(g, 'wall_plinth', DW + 0.4, DH + 0.2, 0, (DH + 0.2) / 2, 0.045, '+z');
    box(g, 'door', DW, DH, 0.06, 0, 0, 0.05);
    for (let k = 1; k <= 6; k++) quad(g, 'door_slat', DW - 0.1, 0.05, 0, (DH * k) / 7, 0.112, '+z');
    box(g, 'steel', 0.06, 0.06, 0.09, DW / 2 - 0.4, 0.9, 0.11);
    box(g, 'roof_ridge', DW + 1.0, 0.16, 1.5, 0, DH + 0.35, 0.75);
    box(g, 'light_green', 0.18, 0.18, 0.08, DW / 2 + 0.45, DH - 0.3, 0.08);
    for (const sx of [-1, 1]) {
      cylY(g, 'safety_yellow', 0.13, 0.13, 1.0, 10, sx * (DW / 2 + 0.45), 0, 0.5);
      cylY(g, 'dark', 0.135, 0.135, 0.08, 10, sx * (DW / 2 + 0.45), 0.72, 0.5);
    }
    quad(g, 'safety_yellow', DW, 0.15, 0, 0.006, 0.35, '+y');
    const dp = new THREE.Object3D(); dp.name = `DockPoint_${i + 1}`; dp.position.set(0, 0, 1.5);
    dp.userData = { dock: i + 1, level: 'grade' };
    g.add(dp);
  });

  // --- personnel doors with a sign above (like the reference) ---
  s.pDoors.forEach((d, i) => {
    const g = faceGroup(`PersonnelDoor_${i + 1}`, d.face, d.at);
    occupied[d.face].push([d.at - 1.2, d.at + 1.2]);
    quad(g, 'wall_plinth', 1.25, 2.35, 0, 1.175, 0.045, '+z');
    box(g, 'door', 1.0, 2.2, 0.06, 0, 0, 0.05);
    quad(g, 'glass', 0.45, 0.6, 0, 1.6, 0.112, '+z');
    box(g, 'steel', 0.05, 0.05, 0.08, 0.35, 1.05, 0.11);
    box(g, 'accent', 1.5, 0.1, 0.8, 0, 2.5, 0.4);
    box(g, 'accent', 1.0, 0.32, 0.05, 0, 2.85, 0.07);          // sign
    quad(g, 'white', 0.7, 0.08, 0, 3.01, 0.097, '+z');
  });

  // --- simple door set (door_large / door_medium / door_single / door_double) ---
  (s.doors || []).forEach((d, i) => {
    const g = faceGroup(`Door_${i + 1}`, d.face, d.at);
    const door = buildDoor(d.type); g.add(door);
    g.userData = { door: i + 1, type: d.type, role: d.role || 'general' };
    const dw = DOOR_LIST.find((x) => x.name === d.type).w;
    occupied[d.face].push([d.at - dw / 2 - 0.6, d.at + dw / 2 + 0.6]);
  });
  // --- cold option: band + condenser pad ---
  if (s.cold) {
    const bh = 0.4, by = 2.6;
    box(shell, 'bay_cold', W + 0.04, bh, 0.02, 0, by, L / 2 + 0.01);
    box(shell, 'bay_cold', W + 0.04, bh, 0.02, 0, by, -L / 2 - 0.01);
    for (const sx of [-1, 1]) box(shell, 'bay_cold', 0.02, bh, L, sx * (W / 2 + 0.01), by, 0);
  }
  if (s.condenser) {
    const sx = s.condenser === '+x' ? 1 : -1, n = Math.max(2, Math.floor((L - 8) / 4));
    const pad = group(root, 'Condensers');
    box(pad, 'concrete', 2.2, 0.15, n * 3.2 + 1, sx * (W / 2 + 1.5), 0, 0);
    for (let i = 0; i < n; i++) {
      const z = -((n - 1) * 3.2) / 2 + i * 3.2, x = sx * (W / 2 + 1.5);
      box(pad, 'hvac', 1.4, 1.1, 2.4, x, 0.15, z);
      for (const dz of [-0.6, 0.6]) cylY(pad, 'fan', 0.45, 0.45, 0.06, 12, x, 1.25, z + dz);
      box(pad, 'steel', 0.08, 0.08, 1.6, sx * (W / 2 + 0.5), 1.0, z);
    }
  }
  // --- mezzanine inside (deck, posts, glass railing, stairs, racks below) ---
  if (s.mezzanine) {
    const m = group(root, 'Mezzanine'), mh = s.mezzanine.height, md = s.mezzanine.depth;
    const z0 = -L / 2 + T, z1 = z0 + md, iw = W - 2 * T;
    box(m, 'accent_light', iw, 0.2, md, 0, mh - 0.2, (z0 + z1) / 2);
    for (let x = -iw / 2 + 1; x <= iw / 2 - 0.9; x += (iw - 2) / 4) box(m, 'steel', 0.2, mh - 0.2, 0.2, x, 0.15, z1 - 0.2);
    box(m, 'glass', iw - 4, 1.0, 0.04, 2, mh, z1 - 0.05);
    box(m, 'steel', iw - 4, 0.06, 0.08, 2, mh + 1.0, z1 - 0.05);
    for (let x = -iw / 2 + 4; x <= iw / 2 - 0.1; x += 2) box(m, 'steel', 0.05, 1.0, 0.05, x, mh, z1 - 0.05);
    // stairs along the +x wall, rising toward the back
    const steps = 12, run = 0.3, sw = 1.2, sx = -(iw / 2 - sw / 2 - 0.1);
    for (let k = 0; k < steps; k++) box(m, 'dark', sw, 0.06, run + 0.02, sx, ((k + 1) * mh) / steps - 0.06, z1 + steps * run - (k + 0.5) * run);
    for (const dx of [-sw / 2, sw / 2]) {
      const st = group(m, 'Stringer'); st.position.set(sx + dx, mh / 2, z1 + (steps * run) / 2); st.rotation.x = Math.atan2(mh, steps * run);
      box(st, 'steel', 0.05, 0.06, Math.hypot(mh, steps * run), 0, 0, 0);
    }
    // a rack row in the open floor, plus racks under the deck
    for (const x of [-2, 3.3]) {
      for (const dx of [-2.6, 0, 2.6]) box(m, 'rack_upright', 0.1, 3.4, 0.1, x + dx, 0.15, z1 + 6);
      for (const y of [0.25, 1.5, 2.6]) box(m, 'beam', 5.3, 0.1, 0.08, x, 0.15 + y, z1 + 6.5);
      for (const dx of [-1.3, 1.3]) for (const y of [0.35, 1.6]) { box(m, 'pallet', 1.2, 0.14, 1.0, x + dx, 0.15 + y, z1 + 6); box(m, 'box', 1.0, 0.7, 0.9, x + dx, 0.29 + y, z1 + 6); }
    }
    for (const x of [-iw / 2 + 3, -iw / 2 + 8.4]) {
      for (const dx of [-2.6, 0, 2.6]) box(m, 'rack_upright', 0.1, mh - 0.6, 0.1, x + dx, 0.15, z0 + 1.4);
      for (const y of [0.25, 1.5, 2.6]) box(m, 'beam', 5.3, 0.1, 0.08, x, 0.15 + y, z0 + 1.9);
      for (const dx of [-1.3, 1.3]) for (const y of [0.35, 1.6]) { box(m, 'pallet', 1.2, 0.14, 1.0, x + dx, 0.15 + y, z0 + 1.4); box(m, 'box', 1.0, 0.7, 0.9, x + dx, 0.29 + y, z0 + 1.4); }
    }
  }
  // --- attached office block on a gable end (entrance faces local +x) ---
  if (s.office) {
    const o = s.office, sz = o.face === '+z' ? 1 : -1;
    const og = group(root, 'Office');
    officeBlock(og, { w: o.w, d: o.d, floors: o.floors, cx: 0, cz: sz * (L / 2 + o.d / 2), entrance: '+x', skip: sz > 0 ? '-z' : '+z' });
  }

  // --- high ribbon windows on eave sides ---
  const winH = 0.8, winY = He - 0.65 - winH;
  for (const face of s.windows) {
    const sx = face === '+x' ? 1 : -1, z0 = -L / 2 + 2, z1 = L / 2 - 2, len = z1 - z0;
    box(shell, 'wall_plinth', 0.06, winH + 0.16, len + 0.16, sx * (W / 2 + 0.03), winY - 0.08, 0);
    box(shell, 'glass', 0.05, winH, len, sx * (W / 2 + 0.085), winY, 0);
    for (let z = z0 + 2; z < z1 - 0.5; z += 2) quad(shell, 'white', 0.07, winH, sx * (W / 2 + 0.112), winY + winH / 2, z, face);
  }

  // --- corrugated wall seams ---
  const seamY0 = PL + 0.05;
  const free = (face, a) => !occupied[face].some(([lo, hi]) => a > lo && a < hi);
  for (const face of ['+z', '-z']) {
    const sz = face === '+z' ? 1 : -1;
    for (let x = -W / 2 + 1.5; x < W / 2 - 1; x += 1.5) {
      const along = sz * x;
      if (!free(face, along)) continue;
      const top = Hr - (Math.abs(x) / (W / 2)) * rise - 0.3;
      if (top - seamY0 < 0.5) continue;
      quad(shell, SEAM, 0.07, top - seamY0, x, (top + seamY0) / 2, sz * (L / 2 + 0.006), face);
    }
  }
  for (const face of ['+x', '-x']) {
    const sx = face === '+x' ? 1 : -1;
    const top = s.windows.includes(face) ? winY - 0.15 : He - 0.3;
    for (let z = -L / 2 + 1.5; z < L / 2 - 1; z += 1.5) {
      const along = -sx * z;
      if (!free(face, along)) continue;
      quad(shell, SEAM, 0.07, top - seamY0, sx * (W / 2 + 0.006), (top + seamY0) / 2, z, face);
    }
  }

  // --- gable details: logo disc and louvre vent in the peak ---
  if (s.gableLogo) {
    const sz = s.gableLogo === '+z' ? 1 : -1;
    const g = group(root, 'Logo'); g.rotation.y = FACE_ROT[s.gableLogo]; g.position.set(0, 0, sz * L / 2);
    const r = 0.95, y = He + rise * 0.42;
    discZ(g, 'accent', r, 0.08, 16, 0, y, 0);
    discZ(g, 'white', r * 0.62, 0.03, 16, 0, y, 0.08);
    box(g, 'accent', r * 0.5, r * 0.32, 0.03, 0, y - r * 0.28, 0.09);
    ribZ(g, 'accent', r * 0.7, r * 0.22, 0.03, 0, y + r * 0.04, 0.125);
  }
  for (const face of s.vent) {
    if (face === s.gableLogo) continue;
    const sz = face === '+z' ? 1 : -1;
    const g = group(root, 'GableVent'); g.rotation.y = FACE_ROT[face]; g.position.set(0, 0, sz * L / 2);
    const y = He + rise * 0.45;
    box(g, 'wall_plinth', 1.6, 0.9, 0.06, 0, y - 0.45, 0.03);
    for (let k = 0; k < 4; k++) quad(g, 'door_slat', 1.4, 0.07, 0, y - 0.32 + k * 0.2, 0.062, '+z');
  }

  // --- roof: two slopes with overhang, standing seams, rake trims, gutters, ridge cap ---
  const s0 = Math.hypot(W / 2, rise), sl = s0 + OV, a = Math.atan2(rise, W / 2), RL = L + 2 * 0.4;
  for (const side of [-1, 1]) {
    const dx = (side * W / 2) / s0, dy = -rise / s0, nx = (side * rise) / s0, ny = (W / 2) / s0;
    const g = group(roof, `Roof_${side < 0 ? 'L' : 'R'}`);
    g.position.set(dx * sl / 2 + nx * RTH / 2, Hr + dy * sl / 2 + ny * RTH / 2, 0);
    g.rotation.z = -side * a;
    box(g, 'roof', sl, RTH, RL, 0, -RTH / 2, 0);
    for (let z = -RL / 2 + 1.0; z < RL / 2 - 0.5; z += 2.0) box(g, 'roof_ridge', sl - 0.1, 0.06, 0.09, 0, RTH / 2, z);
    for (const sz of [-1, 1]) box(g, 'roof_ridge', sl, RTH + 0.18, 0.1, 0, -RTH / 2 - 0.09, sz * (RL / 2 + 0.05));
    box(g, 'roof_light', 0.16, 0.22, RL + 0.2, side * (sl / 2 + 0.08), -RTH / 2 - 0.06, 0);  // gutter
  }
  ribZ(roof, 'roof_ridge', 0.9, 0.22, RL + 0.2, 0, Hr + RTH / Math.cos(a) - 0.12, 0);

  finalize(root);
  if (s.rotate) {
    const m = new THREE.Matrix4().makeRotationY(s.rotate);
    for (const ch of [...root.children]) ch.applyMatrix4(m);
  }
  const sizeMeters = recenter(root);
  const footprint = s.rotate ? [L, W] : [W, L];
  root.updateMatrixWorld(true);
  root.userData = {
    category: 'buildings', name: s.name, palette: PALETTE_ID, sizeMeters, version: '1.0',
    floors: s.office ? s.office.floors : 1, doors: (s.doors || []).map((d) => ({ type: d.type, wall: d.face, at: d.at })),
    doorLayout: s.layout, roofType: 'gable', coldStorage: !!s.cold, mezzanine: s.mezzanine || null,
    footprint, eaveHeight: He, ridgeHeight: +Hr.toFixed(2), floorHeight: 0.15,
  };
  if (s.bigDoors.length) root.userData.docks = s.bigDoors.length;
  return root;
}

// ---------- the 10 sample buildings (PNG review set) ----------
const side = (W, L, n, extra = {}) => {
  const span = L - 8, at = (i) => (n === 1 ? 0 : -span / 2 + 2.5 + (i * (span - 5)) / (n - 1));
  return {
    W, L, pitch: 0.36, layout: 'side', rotate: -Math.PI / 2, windows: ['-x'], gableLogo: '-z', vent: ['+z', '-z'],
    doors: [...Array.from({ length: n }, (_, i) => ({ face: '+x', at: at(i), type: extra.bigType || 'door_large' })),
      { face: '+x', at: -L / 2 + 2, type: 'door_single' }, { face: '+x', at: L / 2 - 2, type: 'door_single' }, { face: '-x', at: 0, type: 'door_single' }],
    ...extra,
  };
};
const end = (W, L, extra = {}) => ({
  W, L, pitch: 0.36, layout: 'end', rotate: 0, windows: ['+x', '-x'], gableLogo: '+z', vent: ['-z'],
  doors: [{ face: '+z', at: 0, type: extra.bigType || 'door_large' }, { face: '-z', at: 0, type: extra.bigType || 'door_large' },
    { face: '+z', at: -(W / 2 - 3), type: 'door_single' }, { face: '+z', at: W / 2 - 3, type: 'door_single' }, { face: '-z', at: W / 2 - 3, type: 'door_single' }],
  ...extra,
});
export const SAMPLE_BUILDINGS = [
  { name: 'warehouse_side_doors', label: 'Side doors 32×18 (done, new doors)', He: 6.5, ...side(18, 32, 3) },
  { name: 'warehouse_end_doors', label: 'End doors 24×36 (done, new doors)', He: 6.5, ...end(24, 36) },
  { name: 'warehouse_side_doors_large', label: 'Side doors large 48×30', He: 8, ...side(30, 48, 5) },
  { name: 'warehouse_end_doors_small', label: 'End doors small 18×24', He: 6, ...end(18, 24) },
  { name: 'warehouse_cold_side_doors', label: 'Cold · side doors 32×18', He: 6.5, ...side(18, 32, 3, { bigType: 'door_medium', cold: true, condenser: '-x' }), windows: [] },
  { name: 'warehouse_cold_end_doors', label: 'Cold · end doors 24×36', He: 6.5, ...end(24, 36, { bigType: 'door_medium', cold: true, condenser: '+x' }), windows: [] },
  { name: 'warehouse_with_office', label: 'Side doors + 2-floor office', He: 6.5, ...side(18, 32, 3), office: { face: '-z', w: 11, d: 9, floors: 2 }, gableLogo: '+z', vent: ['+z'] },
  { name: 'warehouse_mezzanine', label: 'End doors + mezzanine 24×36', He: 7, ...end(24, 36), mezzanine: { height: 3.8, depth: 12 } },
];
