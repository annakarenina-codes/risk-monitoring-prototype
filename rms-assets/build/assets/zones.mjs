// Loading / unloading floor zones (indoor or outdoor). Origin: base center, the door side is +Z.
import * as THREE from 'three';
import { box, quad, tri, cylY, finalize, PALETTE_ID } from '../lib.mjs';

// ---------- zone: floor fill + white dashed border + direction chevrons + corner sign ----------
export const ZONES = {
  loading: { fill: 'bay_loading', mark: 'loading_mark', stripe: 'loading_mark', outline: 'parking_line', bayFill: true, dir: 1 },       // outbound: arrows point to the door (+Z)
  unloading: { fill: 'bay_unloading', mark: 'unloading_mark', stripe: 'unloading_mark', outline: 'parking_line', bayFill: true, dir: -1 }, // inbound: arrows point away from the door
};
export function chevron(t, x, z, dir, s = 0.9, role = 'white') {
  const y = 0.026, h = s * 0.55;
  tri(t, role, [x, y, z + dir * h], [x - s / 2, y, z], [x + s / 2, y, z]);
  quad(t, role, s * 0.36, s * 0.6, x, y, z - dir * s * 0.3, '+y');
}
export function zoneGroup(type, W = 8, D = 6) {
  const z = ZONES[type], mk = z.mark || 'white', g = new THREE.Group(); g.name = `zone_${type}`;
  box(g, z.fill, W, 0.02, D, 0, 0, 0);
  const dash = 0.6, gap = 0.4, bw = 0.12, y = 0.02, ins = 0.25;
  for (const sz of [-1, 1]) for (let x = -W / 2 + ins; x < W / 2 - ins - 0.1; x += dash + gap) box(g, mk, Math.min(dash, W / 2 - ins - x), 0.005, bw, x + Math.min(dash, W / 2 - ins - x) / 2, y, sz * (D / 2 - ins));
  for (const sx of [-1, 1]) for (let zz = -D / 2 + ins; zz < D / 2 - ins - 0.1; zz += dash + gap) box(g, mk, bw, 0.005, Math.min(dash, D / 2 - ins - zz), sx * (W / 2 - ins), y, zz + Math.min(dash, D / 2 - ins - zz) / 2);
  if (z.outline) for (const sd of [-1, 1]) { box(g, z.outline, W, 0.006, 0.15, 0, 0.02, sd * (D / 2 - 0.075)); box(g, z.outline, 0.15, 0.006, D - 0.3, sd * (W / 2 - 0.075), 0.02, 0); }
  for (const zz of [-1.2, 0.4]) chevron(g, 0, zz * z.dir, z.dir, 0.9, mk);
  // corner sign post
  const sx = -W / 2 + 0.4, sz = -D / 2 + 0.4;
  cylY(g, 'steel', 0.04, 0.04, 1.8, 6, sx, 0, sz);
  box(g, z.mark || z.fill, 0.7, 0.45, 0.04, sx, 1.4, sz + 0.05);
  box(g, 'white', 0.5, 0.06, 0.01, sx, 1.62, sz + 0.075);
  box(g, 'white', 0.35, 0.06, 0.01, sx, 1.5, sz + 0.075);
  return g;
}

export const ZONE_LIST = [
  { name: 'zone_loading', type: 'loading', label: 'Loading zone (outbound)' },
  { name: 'zone_unloading', type: 'unloading', label: 'Unloading zone (inbound)' },
];
export function buildZone(type, W = 8, D = 6) {
  const g = zoneGroup(type, W, D);
  finalize(g);
  g.userData = {
    category: 'zones', name: `zone_${type}`, palette: PALETTE_ID, version: '1.0', sizeMeters: [W, 1.8, D],
    zoneType: type, flow: type === 'loading' ? 'outbound' : 'inbound', doorSide: '+Z', resizable: 'build-time (W, D)',
  };
  return g;
}

// ---------- general / restricted / private ----------
function signPost(t, panelRole, x, z, icon = 'lines') {
  cylY(t, 'steel', 0.04, 0.04, 1.8, 6, x, 0, z);
  box(t, panelRole, 0.7, 0.45, 0.04, x, 1.4, z + 0.05);
  if (icon === 'noentry') box(t, 'white', 0.45, 0.1, 0.01, x, 1.575, z + 0.075);
  else { box(t, 'white', 0.5, 0.06, 0.01, x, 1.62, z + 0.075); box(t, 'white', 0.35, 0.06, 0.01, x, 1.5, z + 0.075); }
}
function dashedBorder(t, role, W, D, ins = 0.25, bw = 0.12, y = 0.02) {
  const dash = 0.6, gap = 0.4;
  for (const sz of [-1, 1]) for (let x = -W / 2 + ins; x < W / 2 - ins - 0.1; x += dash + gap) { const l = Math.min(dash, W / 2 - ins - x); box(t, role, l, 0.005, bw, x + l / 2, y, sz * (D / 2 - ins)); }
  for (const sx of [-1, 1]) for (let z = -D / 2 + ins; z < D / 2 - ins - 0.1; z += dash + gap) { const l = Math.min(dash, D / 2 - ins - z); box(t, role, bw, 0.005, l, sx * (W / 2 - ins), y, z + l / 2); }
}
export function buildGeneralZone(W = 8, D = 6) {
  const g = new THREE.Group(); g.name = 'zone_general';
  box(g, 'general_zone', W, 0.02, D, 0, 0, 0);
  dashedBorder(g, 'general_edge', W, D);
  signPost(g, 'accent', -W / 2 + 0.4, -D / 2 + 0.4);
  finalize(g);
  g.userData = { category: 'zones', name: 'zone_general', palette: PALETTE_ID, version: '1.0', sizeMeters: [W, 1.8, D], zoneType: 'general' };
  return g;
}
export function buildRestrictedZone(W = 8, D = 6) {
  const g = new THREE.Group(); g.name = 'zone_restricted';
  box(g, 'restricted_floor', W, 0.02, D, 0, 0, 0);
  const bw = 0.2, i = 0.1;   // solid red border
  for (const s of [-1, 1]) { box(g, 'restricted', W - 2 * i, 0.005, bw, 0, 0.02, s * (D / 2 - i - bw / 2)); box(g, 'restricted', bw, 0.005, D - 2 * i - 2 * bw, s * (W / 2 - i - bw / 2), 0.02, 0); }
  // barrier posts with white bands, rope between them
  const pi = 0.2, posts = [];
  const nx = Math.max(2, Math.round((W - 2 * pi) / 2.6)), nz = Math.max(2, Math.round((D - 2 * pi) / 2.6));
  for (let k = 0; k <= nx; k++) { const x = -W / 2 + pi + (k * (W - 2 * pi)) / nx; posts.push([x, -D / 2 + pi], [x, D / 2 - pi]); }
  for (let k = 1; k < nz; k++) { const z = -D / 2 + pi + (k * (D - 2 * pi)) / nz; posts.push([-W / 2 + pi, z], [W / 2 - pi, z]); }
  for (const [x, z] of posts) {
    box(g, 'dark', 0.22, 0.05, 0.22, x, 0.02, z);
    box(g, 'restricted', 0.08, 1.0, 0.08, x, 0.07, z);
    for (const y of [0.45, 0.8]) box(g, 'white', 0.09, 0.1, 0.09, x, 0.07 + y - 0.05, z);
  }
  const ry = 0.92;
  for (const s of [-1, 1]) {
    box(g, 'barrier_red', W - 2 * pi, 0.04, 0.03, 0, ry, s * (D / 2 - pi));
    box(g, 'barrier_red', 0.03, 0.04, D - 2 * pi, s * (W / 2 - pi), ry, 0);
  }
  // diagonal hazard hatching in the corners
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0; k < 3; k++) {
    const hg = new THREE.Group(); hg.rotation.y = Math.PI / 4; hg.position.set(sx * (W / 2 - 0.9 - k * 0.32), 0.022, sz * (D / 2 - 0.9 + k * 0.0)); g.add(hg); hg.name = 'Hatch';
    box(hg, 'restricted', 0.12, 0.004, 0.7, 0, 0, 0);
  }
  signPost(g, 'restricted', 0, -D / 2 + pi + 0.02, 'noentry');
  finalize(g);
  g.userData = { category: 'zones', name: 'zone_restricted', palette: PALETTE_ID, version: '1.0', sizeMeters: [W, 1.8, D], zoneType: 'restricted' };
  return g;
}
export function buildPrivateZone(W = 6, H = 2.6, D = 5) {
  const g = new THREE.Group(); g.name = 'zone_private';
  const block = new THREE.Group(); block.name = 'Frosted'; g.add(block);
  box(block, 'private_zone', W, H, D, 0, 0, 0);
  const top = new THREE.Group(); top.name = 'Top'; g.add(top);
  box(top, 'white', W, 0.04, D, 0, H, 0);
  const sign = new THREE.Group(); sign.name = 'Sign'; g.add(sign);
  box(sign, 'dark', W + 0.1, 0.02, D + 0.1, 0, 0, 0);                       // floor outline
  box(sign, 'private_zone', W - 0.1, 0.022, D - 0.1, 0, 0, 0);
  signPost(sign, 'dark', -W / 2 - 0.35, D / 2 + 0.35);
  finalize(block);                                                          // private_zone at 60% (palette default)
  finalize(top, { white: { opacity: 0.3 } });
  finalize(sign, { private_zone: { opacity: 1 } });
  g.userData = { category: 'zones', name: 'zone_private', palette: PALETTE_ID, version: '1.0', sizeMeters: [W + 0.7, H + 0.04, D + 0.7], zoneType: 'private' };
  return g;
}

// ---------- cold zone ----------
export function buildColdZone(W = 8, D = 6) {
  const g = new THREE.Group(); g.name = 'zone_cold';
  box(g, 'cold', W, 0.02, D, 0, 0, 0);
  dashedBorder(g, 'bay_cold', W, D, 0.25, 0.14);
  // snowflake: 3 crossing bars with ticks near the ends
  const R = Math.min(W, D) * 0.2;
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Group(); a.rotation.y = (k * Math.PI) / 3; a.name = 'Flake'; g.add(a);
    box(a, 'white', 0.16, 0.006, 2 * R, 0, 0.022, 0);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const tk = new THREE.Group(); tk.position.set(0, 0.022, s * R * 0.62); tk.rotation.y = t * 0.8; a.add(tk); tk.name = 'Tick';
      box(tk, 'white', 0.12, 0.006, R * 0.45, 0, 0, -s * R * 0.12 * 0);
    }
  }
  signPost(g, 'bay_cold', -W / 2 + 0.4, -D / 2 + 0.4);
  finalize(g);
  g.userData = { category: 'zones', name: 'zone_cold', palette: PALETTE_ID, version: '1.0', sizeMeters: [W, 1.8, D], zoneType: 'cold' };
  return g;
}
