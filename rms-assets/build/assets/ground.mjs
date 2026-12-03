// Ground pieces: road segment, crosswalk, loading / unloading truck bays.
import * as THREE from 'three';
import { box, quad, finalize, PALETTE_ID } from '../lib.mjs';
import { ZONES, chevron } from './zones.mjs';

// Roads are 7 m wide (two 3.5 m lanes) with 0.25 m curbs. Tiles are W × W squares that join the segments.
const RW = 7, CW = 0.25;
const dashX = (g, x0, x1, z = 0) => { for (let x = x0 + 0.4; x + 1.0 <= x1 - 0.3; x += 1.8) box(g, 'white', 1.0, 0.004, 0.12, x + 0.5, 0, z); };
const dashZ = (g, z0, z1, x = 0) => { for (let z = z0 + 0.4; z + 1.0 <= z1 - 0.3; z += 1.8) box(g, 'white', 0.12, 0.004, 1.0, x, 0, z + 0.5); };
const curbX = (g, x0, x1, z) => { box(g, 'curb_stone', x1 - x0, 0.15, CW, (x0 + x1) / 2, -0.05, z); box(g, 'curb', x1 - x0, 0.01, CW, (x0 + x1) / 2, 0.1, z); };
const curbZ = (g, z0, z1, x) => { box(g, 'curb_stone', CW, 0.15, z1 - z0, x, -0.05, (z0 + z1) / 2); box(g, 'curb', CW, 0.01, z1 - z0, x, 0.1, (z0 + z1) / 2); };

// Road along X, origin at the centre of the segment, surface top at y = 0.
export function roadSegment({ L = 10, W = RW, crosswalk = false } = {}) {
  const g = new THREE.Group(); g.name = crosswalk ? 'road_crosswalk' : 'road_segment';
  box(g, 'road', L, 0.05, W, 0, -0.05, 0);
  for (const s of [-1, 1]) { curbX(g, -L / 2, L / 2, s * (W / 2 + CW / 2)); box(g, 'white', L, 0.004, 0.1, 0, 0, s * (W / 2 - 0.2)); }
  if (!crosswalk) dashX(g, -L / 2, L / 2);
  else {
    const n = Math.floor((W - 0.6) / 0.9);
    for (let i = 0; i < n; i++) box(g, 'white', 3.0, 0.004, 0.45, 0, 0, -W / 2 + 0.5 + i * 0.9 + 0.225);
    for (const s of [-1, 1]) box(g, 'white', 0.3, 0.004, W / 2 - 0.3, s * 2.6, 0, s * (W / 4 - 0.05));   // stop line on the approach lane
    dashX(g, -L / 2, -2.8); dashX(g, 2.8, L / 2);
  }
  return g;
}
// 90° corner joining +X and +Z; outer curb on -X and -Z.
export function roadCorner({ W = RW } = {}) {
  const g = new THREE.Group(); g.name = 'road_corner'; const h = W / 2;
  box(g, 'road', W, 0.05, W, 0, -0.05, 0);
  curbX(g, -h - CW, h, -h - CW / 2); curbZ(g, -h, h, -h - CW / 2);
  box(g, 'curb_stone', CW, 0.15, CW, h + CW / 2, -0.05, h + CW / 2);      // inner corner post
  box(g, 'white', W - 0.4, 0.004, 0.1, 0.2, 0, -h + 0.2); box(g, 'white', 0.1, 0.004, W - 0.4, -h + 0.2, 0, 0.2);
  dashX(g, 0, h); dashZ(g, 0, h);
  box(g, 'white', 0.12, 0.004, 0.12, 0, 0, 0);
  return g;
}
// T-junction: through road along X, branch to +Z; curb on -Z.
export function roadTJunction({ W = RW } = {}) {
  const g = new THREE.Group(); g.name = 'road_t_junction'; const h = W / 2;
  box(g, 'road', W, 0.05, W, 0, -0.05, 0);
  curbX(g, -h, h, -h - CW / 2);
  for (const sx of [-1, 1]) box(g, 'curb_stone', CW, 0.15, CW, sx * (h + CW / 2), -0.05, h + CW / 2);
  box(g, 'white', W, 0.004, 0.1, 0, 0, -h + 0.2);
  dashX(g, -h, h);
  for (let x = -h + 0.4; x < h - 0.3; x += 0.9) box(g, 'white', 0.5, 0.004, 0.2, x + 0.25, 0, h - 0.35);   // give-way line across the branch mouth
  return g;
}
// Plain yard / apron tile, 10 × 10 m concrete with joint lines every 5 m.
export function yardTile({ S = 10 } = {}) {
  const g = new THREE.Group(); g.name = 'yard_tile';
  box(g, 'concrete', S, 0.05, S, 0, -0.05, 0);
  for (const t of [-S / 2 + 0.02, 0, S / 2 - 0.02]) { box(g, 'curb_stone', S, 0.003, 0.05, 0, 0, t); box(g, 'curb_stone', 0.05, 0.003, S, t, 0, 0); }
  return g;
}
// General (car) parking: a row of n bays 2.5 × 5 m, white lines, wheel stops, a "P" sign. Origin at the row centre, bays open to +Z.
export function parkingGeneral({ n = 5, BW = 2.5, BL = 5 } = {}) {
  const g = new THREE.Group(); g.name = 'parking_general';
  const W = n * BW;
  box(g, 'road', W + 0.4, 0.02, BL + 0.4, 0, 0, 0);
  for (let i = 0; i <= n; i++) box(g, 'white', 0.12, 0.005, BL, -W / 2 + i * BW, 0.02, 0);
  box(g, 'white', W, 0.005, 0.12, 0, 0.02, -BL / 2 + 0.06);
  for (let i = 0; i < n; i++) box(g, 'wheel_stop', 1.6, 0.12, 0.18, -W / 2 + BW * (i + 0.5), 0.02, -BL / 2 + 0.9);
  // sign post with a white P on an accent panel
  const sx = -W / 2 - 0.5, sz = -BL / 2 + 0.3;
  box(g, 'steel', 0.07, 2.2, 0.07, sx, 0, sz);
  box(g, 'accent', 0.6, 0.6, 0.04, sx, 2.0, sz + 0.05);
  box(g, 'white', 0.08, 0.4, 0.01, sx - 0.1, 2.1, sz + 0.075);
  box(g, 'white', 0.22, 0.07, 0.01, sx + 0.0, 2.43, sz + 0.075);
  box(g, 'white', 0.22, 0.07, 0.01, sx + 0.0, 2.26, sz + 0.075);
  box(g, 'white', 0.07, 0.24, 0.01, sx + 0.1, 2.26, sz + 0.075);
  return g;
}

// Outdoor truck bay sized for the 11.4 m truck. Origin at the door-end centre, bay runs along +Z.
export function parkingBay(type, W = 4, L = 14) {
  const g = new THREE.Group(); g.name = `parking_bay_${type}`;
  box(g, 'road', W + 0.4, 0.02, L, 0, 0, L / 2);
  for (const s of [-1, 1]) box(g, 'parking_line', 0.12, 0.005, L, s * (W / 2 - 0.06), 0.02, L / 2);
  const Z = ZONES[type];
  if (Z.bayFill) box(g, Z.fill, W - 0.24, 0.004, L - 0.2, 0, 0.018, L / 2);   // pale filled bay
  box(g, Z.stripe || Z.fill, W - 0.24, 0.005, 0.8, 0, 0.02, 0.4);                 // colored stripe at the door end
  box(g, 'parking_line', W - 0.24, 0.005, 0.12, 0, 0.02, L - 0.06);              // entry line
  box(g, 'wheel_stop', 1.8, 0.12, 0.2, 0, 0.02, 1.4);
  chevron(g, 0, L - 2.5, -1, 1.1, ZONES[type].mark || 'white');
  return g;
}

// ---------- GLB builders ----------
export const GROUND_LIST = [
  { name: 'road_segment', label: '10 × 7 m · two lanes', make: () => roadSegment(), ud: { roadWidth: 7, length: 10, axis: 'X' } },
  { name: 'road_crosswalk', label: '10 × 7 m · 7 zebra stripes', make: () => roadSegment({ crosswalk: true }), ud: { roadWidth: 7, length: 10, axis: 'X' } },
  { name: 'road_corner', label: '7 × 7 m · 90° turn (+X to +Z)', make: () => roadCorner(), ud: { roadWidth: 7, joins: ['+X', '+Z'] } },
  { name: 'road_t_junction', label: '7 × 7 m · branch to +Z', make: () => roadTJunction(), ud: { roadWidth: 7, joins: ['-X', '+X', '+Z'] } },
  { name: 'yard_tile', label: '10 × 10 m concrete', make: () => yardTile(), ud: { tile: 10 } },
  { name: 'parking_general', label: '5 car bays 2.5 × 5 m', make: () => parkingGeneral(), ud: { bays: 5, bay: [2.5, 5], opensTo: '+Z' } },
  { name: 'parking_bay_loading', label: '4 × 14 m truck bay', make: () => parkingBay('loading'), ud: { bayType: 'loading', bay: [4, 14], doorEnd: 'origin, bay runs +Z' } },
  { name: 'parking_bay_unloading', label: '4 × 14 m truck bay', make: () => parkingBay('unloading'), ud: { bayType: 'unloading', bay: [4, 14], doorEnd: 'origin, bay runs +Z' } },
];
export function buildGround(name) {
  const d = GROUND_LIST.find((x) => x.name === name);
  const root = new THREE.Group(); root.name = name;
  const g = d.make(); finalize(g); root.add(g);
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(root);
  g.position.y -= bb.min.y;                       // base at y = 0 so it sits on the site ground
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = { category: 'ground', name, palette: PALETTE_ID, version: '1.0', sizeMeters: [s.x, s.y, s.z].map((v) => +v.toFixed(2)), ...d.ud };
  return root;
}
