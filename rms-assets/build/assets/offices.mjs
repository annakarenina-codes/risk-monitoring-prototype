// Flat-roof office blocks: 3.6 m floors, window grid, slab bands, parapet, rooftop unit, glass entrance.
import * as THREE from 'three';
import { group, box, quad, cylY, finalize, recenter, PALETTE_ID } from '../lib.mjs';
import { buildDoor } from './doors.mjs';

const FH = 3.6, T = 0.25;
const ROT = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };

function placeDoor(parent, type, face, x, z, name) {
  const g = group(parent, name); g.rotation.y = ROT[face]; g.position.set(x, 0, z);
  g.add(buildDoor(type));
  g.userData = { type, role: 'general' };
  return g;
}

// Builds into `parent`. Footprint w (x) × d (z) centred at (cx, cz). `skip` = face joined to another building.
// Each storey (walls, bands, slab, windows) is its own Floor_n group so the app can stack 1..floors;
// the Roof group sits on the top floor (move it down by (floors - n) * 3.6 m when showing n floors).
export function officeBlock(parent, { w, d, floors, cx = 0, cz = 0, entrance = '+z', skip = null, crown = false }) {
  const H = floors * FH, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const roof = group(parent, 'Roof');
  const faces = {
    '+z': { len: w, pos: (a) => [cx + a, z1], f: '+z' }, '-z': { len: w, pos: (a) => [cx - a, z0], f: '-z' },
    '+x': { len: d, pos: (a) => [x1, cz - a], f: '+x' }, '-x': { len: d, pos: (a) => [x0, cz + a], f: '-x' },
  };
  const walls = (t, y0, h) => {
    box(t, 'wall', w, h, T, cx, y0, z1 - T / 2);
    box(t, 'wall', w, h, T, cx, y0, z0 + T / 2);
    box(t, 'wall', T, h, d - 2 * T, x1 - T / 2, y0, cz);
    box(t, 'wall', T, h, d - 2 * T, x0 + T / 2, y0, cz);
  };
  const band = (t, role, y, h) => {
    box(t, role, w + 0.06, h, 0.03, cx, y, z1 + 0.015);
    box(t, role, w + 0.06, h, 0.03, cx, y, z0 - 0.015);
    box(t, role, 0.03, h, d, x1 + 0.015, y, cz);
    box(t, role, 0.03, h, d, x0 - 0.015, y, cz);
  };
  for (let f = 0; f < floors; f++) {
    const fl = group(parent, `Floor_${f + 1}`);
    walls(fl, f * FH, FH);
    if (f === 0) band(fl, 'wall_plinth', 0, 0.9); else band(fl, 'wall_plinth', f * FH - 0.175, 0.35);
    box(fl, 'floor', w - 2 * T, 0.2, d - 2 * T, cx, f * FH, cz);
    const wy = f * FH + 0.95 + 0.85;
    for (const [key, F] of Object.entries(faces)) {
      if (key === skip) continue;
      const n = Math.floor(F.len / 2), off = (F.len - n * 2) / 2;
      for (let i = 0; i < n; i++) {
        const a = -F.len / 2 + off + 1 + i * 2;
        if (f === 0 && key === entrance && Math.abs(a) < 1.9) continue;
        const [px, pz] = F.pos(a), e = 0.006, nx = key === '+x' ? e : key === '-x' ? -e : 0, nz = key === '+z' ? e : key === '-z' ? -e : 0;
        quad(fl, 'glass', 1.2, 1.7, px + nx, wy, pz + nz, F.f);
        quad(fl, 'white', 1.3, 0.06, px + nx * 1.2, wy - 0.88, pz + nz * 1.2, F.f);
      }
    }
    if (f === 0) {
      const [ex, ez] = faces[entrance].pos(0);
      placeDoor(fl, 'door_double', entrance, ex, ez, 'Entrance');
      const back = { '+z': '-z', '-z': '+z', '+x': '-x', '-x': '+x' }[entrance];
      if (back !== skip) { const [bx, bz] = faces[back].pos(faces[back].len / 4); placeDoor(fl, 'door_single', back, bx, bz, 'BackDoor'); }
    }
  }
  // roof: slab, parapet, caps, then a rooftop unit or an accent crown
  box(roof, 'roof', w - 2 * T, 0.2, d - 2 * T, cx, H, cz);
  walls(roof, H, 0.8);
  band(roof, 'wall_plinth', H - 0.175, 0.35);
  const capRole = crown ? 'accent' : 'roof_light', capH = crown ? 0.5 : 0.1, capY = H + 0.8 - (crown ? 0.4 : 0);
  box(roof, capRole, w + 0.08, capH, T + 0.08, cx, capY, z1 - T / 2);
  box(roof, capRole, w + 0.08, capH, T + 0.08, cx, capY, z0 + T / 2);
  box(roof, capRole, T + 0.08, capH, d - 2 * T, x1 - T / 2, capY, cz);
  box(roof, capRole, T + 0.08, capH, d - 2 * T, x0 + T / 2, capY, cz);
  if (crown) {
    // Crown is modelled for the tallest building; the app scales it for fewer floors (userData.crownScale).
    const cg = group(roof, 'Crown'); cg.position.set(cx, H + 0.2, cz);
    const ch = 0.5 + 0.25 * floors, cs = Math.min(w, d) * 0.45;
    box(cg, 'accent', cs, ch, cs, 0, 0, 0);
    box(cg, 'roof_light', cs * 1.1, 0.12, cs * 1.1, 0, ch, 0);
    const ant = group(roof, 'Antenna'); ant.position.set(cx, H + 0.32 + ch, cz);
    cylY(ant, 'steel', 0.05, 0.05, 2.5, 6, 0, 0, 0);
  } else {
    box(roof, 'hvac', 2.2, 1.1, 1.6, cx + w * 0.15, H + 0.2, cz - d * 0.1);
    for (const dx of [-0.5, 0.5]) cylY(roof, 'fan', 0.4, 0.4, 0.06, 12, cx + w * 0.15 + dx, H + 1.3, cz - d * 0.1);
  }
  return { H };
}

// Runtime stacking rule (mirrors what the app does): show Floor_1..Floor_n, drop the roof, scale the crown.
export function applyFloors(root, n, max) {
  for (let f = 1; f <= max; f++) { const g = root.getObjectByName(`Floor_${f}`); if (g) g.traverse((o) => { if (o.isMesh) o.visible = f <= n; }); }
  const roof = root.getObjectByName('Roof'); roof.position.y = -(max - n) * FH;
  const crown = root.getObjectByName('Crown');
  if (crown) {
    const k = (0.5 + 0.25 * n) / (0.5 + 0.25 * max), base = crown.userData.baseY ?? crown.position.y;
    crown.userData.baseY = base; crown.scale.set(n > 1 ? 1 : 0.72, k, n > 1 ? 1 : 0.72);
    const ant = root.getObjectByName('Antenna'); const ab = ant.userData.baseY ?? ant.position.y; ant.userData.baseY = ab;
    ant.position.y = ab - (1 - k) * (0.5 + 0.25 * max); ant.traverse((o) => { if (o.isMesh) o.visible = n >= 3; });
  }
}

export const OFFICES = [
  { name: 'office_3floor', label: 'Office 3 floors 16×10', w: 16, d: 10, floors: 3 },
  { name: 'admin_tower_5floor', label: 'Admin tower 5 floors 12×12', w: 12, d: 12, floors: 5, crown: true },
];
// The two configurable designs: footprint and floors (1-5) come from the config.
export const OFFICE_DESIGNS = {
  office_building: { w: 16, d: 10, crown: false, label: 'Office building · entrance on the long side' },
  admin_building: { w: 12, d: 12, crown: true, label: 'Admin building · square, blue crown' },
};
export const MAX_FLOORS = 5;
// One GLB per design with all 5 storeys; `show` previews the runtime stacking rule.
export function buildOfficeDesign(name, { show = MAX_FLOORS, w, d } = {}) {
  const D = OFFICE_DESIGNS[name];
  const root = buildOffice({ name, w: w ?? D.w, d: d ?? D.d, floors: MAX_FLOORS, crown: D.crown });
  root.userData = {
    ...root.userData, floors: MAX_FLOORS, floorHeight: FH, minFloors: 1, maxFloors: MAX_FLOORS,
    stacking: 'Show Floor_1..Floor_n and hide the rest; move Roof down by (5 - n) * 3.6 m.' + (D.crown ? ' Scale Crown y by (0.5 + 0.25n) / 1.75 (and x, z by 0.72 for n = 1); hide Antenna below 3 floors.' : ''),
  };
  if (show < MAX_FLOORS) applyFloors(root, show, MAX_FLOORS);
  return root;
}

export function buildOffice(spec) {
  const root = new THREE.Group(); root.name = spec.name;
  officeBlock(root, { w: spec.w, d: spec.d, floors: spec.floors, crown: spec.crown, entrance: '+z' });
  finalize(root);
  const sizeMeters = recenter(root);
  root.userData = { category: 'buildings', name: spec.name, palette: PALETTE_ID, version: '1.0', sizeMeters, floors: spec.floors, roofType: 'flat', footprint: [spec.w, spec.d], entrance: '+Z' };
  return root;
}
