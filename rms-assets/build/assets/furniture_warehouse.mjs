// Warehouse furniture (14). Real-world sizes, palette roles only, ≤ 800 triangles.
// Origin: base centre on the floor, front +Z. Wall-mounted items: origin on the wall face (z = 0) at floor level.
import * as THREE from 'three';
import { group, box, quad, cylY, discZ, addGeo, finalize, PALETTE_ID } from '../lib.mjs';

const wheel = (t, r, w, x, y, z, role = 'tyre') => { const g = group(t, 'Wheel'); g.position.set(x, y, z); g.rotation.z = Math.PI / 2; cylY(g, role, r, r, w, 8, 0, -w / 2, 0); };
const legs = (t, w, d, h, role = 'steel', s = 0.05) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, role, s, h, s, sx * (w / 2 - s), 0, sz * (d / 2 - s)); };
const cardboard = (t, w, h, d, x, y, z) => { box(t, 'box', w, h, d, x, y, z); box(t, 'tape', Math.min(0.06, w * 0.2), 0.004, d + 0.01, x, y + h, z); };

export const WAREHOUSE_FURNITURE = {
  shelving_unit: { label: 'Shelving unit 2 × 0.6 × 2 m', build: (r) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(r, 'rack_upright', 0.05, 2.0, 0.05, sx * 0.97, 0, sz * 0.27);
    for (const y of [0.1, 0.6, 1.1, 1.6, 1.98]) box(r, 'steel', 2.0, 0.03, 0.6, 0, y, 0);
    cardboard(r, 0.5, 0.35, 0.4, -0.6, 0.13, 0); cardboard(r, 0.4, 0.3, 0.4, 0.2, 0.13, 0); box(r, 'crate', 0.6, 0.25, 0.4, 0.55, 0.63, 0);
    cardboard(r, 0.45, 0.4, 0.4, -0.5, 0.63, 0); cardboard(r, 0.55, 0.35, 0.4, 0.4, 1.13, 0); box(r, 'crate', 0.5, 0.22, 0.4, -0.55, 1.63, 0);
  } },
  workbench: { label: 'Workbench 2 × 0.8 m', build: (r) => {
    box(r, 'wood', 2.0, 0.06, 0.8, 0, 0.86, 0); legs(r, 2.0, 0.8, 0.86); box(r, 'steel', 1.9, 0.03, 0.7, 0, 0.2, 0);
    box(r, 'wall_plinth', 2.0, 0.8, 0.03, 0, 0.92, -0.385);
    for (const [x, y, h] of [[-0.6, 1.3, 0.3], [-0.3, 1.25, 0.35], [0.1, 1.3, 0.25], [0.5, 1.2, 0.4]]) box(r, 'dark', 0.05, h, 0.03, x, y, -0.36);
    box(r, 'safety_red', 0.45, 0.2, 0.22, 0.6, 0.92, 0.1); box(r, 'dark', 0.3, 0.12, 0.15, -0.4, 0.92, 0.1);
  } },
  packing_table: { label: 'Packing table 1.8 × 0.9 m', build: (r) => {
    box(r, 'wood', 1.8, 0.05, 0.9, 0, 0.87, 0); legs(r, 1.8, 0.9, 0.87); box(r, 'steel', 1.7, 0.03, 0.8, 0, 0.25, 0);
    for (const sx of [-1, 1]) box(r, 'steel', 0.04, 0.6, 0.04, sx * 0.85, 0.92, -0.42);
    box(r, 'steel', 1.74, 0.04, 0.04, 0, 1.5, -0.42);
    const roll = group(r, 'Roll'); roll.position.set(0, 1.35, -0.38); roll.rotation.z = Math.PI / 2; cylY(roll, 'white', 0.1, 0.1, 1.5, 10, 0, -0.75, 0);
    cardboard(r, 0.5, 0.35, 0.4, 0.3, 0.92, 0.1); box(r, 'dark', 0.15, 0.1, 0.08, -0.5, 0.92, 0.2);
    cardboard(r, 0.6, 0.12, 0.45, -0.3, 0.28, 0); cardboard(r, 0.6, 0.12, 0.45, -0.3, 0.4, 0);
  } },
  conveyor_2m: { label: 'Roller conveyor 2 m', build: (r) => {
    for (const s of [-1, 1]) box(r, 'steel', 2.0, 0.12, 0.05, 0, 0.72, s * 0.32);
    for (let i = 0; i < 12; i++) { const g = group(r, 'Roller'); g.position.set(-0.92 + i * 0.167, 0.79, 0); g.rotation.x = Math.PI / 2; cylY(g, 'hub', 0.035, 0.035, 0.6, 6, 0, -0.3, 0); }
    for (const x of [-0.85, 0.85]) for (const s of [-1, 1]) box(r, 'dark', 0.05, 0.72, 0.05, x, 0, s * 0.3);
    for (const x of [-0.85, 0.85]) box(r, 'dark', 0.04, 0.04, 0.6, x, 0.2, 0);
    cardboard(r, 0.45, 0.3, 0.4, 0.2, 0.83, 0);
  } },
  pallet_jack: { label: 'Pallet jack', build: (r) => {
    for (const s of [-1, 1]) { box(r, 'fork', 0.16, 0.07, 1.15, s * 0.28, 0.02, 0.45); wheel(r, 0.04, 0.06, s * 0.28, 0.04, 0.95); }
    box(r, 'fork', 0.72, 0.16, 0.3, 0, 0.02, -0.25);
    box(r, 'fork_dark', 0.22, 0.3, 0.22, 0, 0.18, -0.28);
    wheel(r, 0.09, 0.08, 0, 0.09, -0.36);
    const h = group(r, 'Handle'); h.position.set(0, 0.48, -0.3); h.rotation.x = -0.35;
    box(h, 'dark', 0.04, 1.0, 0.04, 0, 0, 0); box(h, 'dark', 0.35, 0.04, 0.04, 0, 1.0, 0);
  } },
  hand_truck: { label: 'Hand truck', build: (r) => {
    const f = group(r, 'Frame'); f.rotation.x = -0.15;
    for (const s of [-1, 1]) box(f, 'steel', 0.03, 1.2, 0.03, s * 0.2, 0.05, 0);
    for (const y of [0.4, 0.8]) box(f, 'steel', 0.4, 0.025, 0.025, 0, y, 0);
    box(f, 'dark', 0.46, 0.03, 0.03, 0, 1.25, 0);
    box(f, 'steel', 0.42, 0.01, 0.22, 0, 0.04, 0.12);
    cardboard(f, 0.38, 0.35, 0.3, 0, 0.06, 0.17); cardboard(f, 0.34, 0.3, 0.28, 0, 0.42, 0.16);
    for (const s of [-1, 1]) wheel(r, 0.12, 0.06, s * 0.27, 0.12, -0.05);
  } },
  safety_cabinet: { label: 'Safety cabinet (flammables)', build: (r) => {
    box(r, 'safety_yellow', 1.1, 1.7, 0.6, 0, 0.05, 0); box(r, 'dark', 1.0, 0.05, 0.55, 0, 0, 0);
    quad(r, 'fork_dark', 0.015, 1.5, 0, 0.92, 0.301, '+z');
    for (const s of [-1, 1]) box(r, 'dark', 0.03, 0.2, 0.03, s * 0.06, 0.9, 0.31);
    quad(r, 'white', 0.5, 0.18, 0, 1.45, 0.302, '+z'); quad(r, 'safety_red', 0.46, 0.06, 0, 1.42, 0.304, '+z');
    quad(r, 'white', 0.2, 0.2, 0.3, 1.1, 0.302, '+z'); quad(r, 'safety_red', 0.1, 0.1, 0.3, 1.1, 0.304, '+z');
  } },
  fire_extinguisher: { label: 'Fire extinguisher on a wall plate', wall: true, build: (r) => {
    box(r, 'white', 0.4, 0.75, 0.02, 0, 0.45, 0.01); box(r, 'safety_red', 0.36, 0.12, 0.022, 0, 1.08, 0.012);
    cylY(r, 'safety_red', 0.08, 0.08, 0.5, 10, 0, 0.5, 0.11);
    cylY(r, 'dark', 0.03, 0.05, 0.08, 8, 0, 1.0, 0.11); box(r, 'dark', 0.12, 0.025, 0.03, 0.04, 1.08, 0.11);
    box(r, 'dark', 0.02, 0.3, 0.02, -0.09, 0.7, 0.13); box(r, 'steel', 0.18, 0.03, 0.04, 0, 0.75, 0.04);
    box(r, 'safety_red', 0.3, 0.22, 0.02, 0, 1.25, 0.01); box(r, 'white', 0.12, 0.12, 0.005, 0, 1.3, 0.021);
  } },
  first_aid_station: { label: 'First aid station (wall)', wall: true, build: (r) => {
    box(r, 'first_aid', 0.55, 0.65, 0.18, 0, 1.1, 0.09);
    box(r, 'white', 0.22, 0.07, 0.005, 0, 1.42, 0.18); box(r, 'white', 0.07, 0.22, 0.005, 0, 1.345, 0.18);
    box(r, 'steel', 0.04, 0.12, 0.03, 0.22, 1.35, 0.19); quad(r, 'light_green', 0.5, 0.005, 0, 1.1, 0.181, '+z');
    box(r, 'first_aid', 0.5, 0.25, 0.02, 0, 1.95, 0.01); box(r, 'white', 0.1, 0.03, 0.005, -0.12, 2.06, 0.021); box(r, 'white', 0.03, 0.1, 0.005, -0.12, 2.025, 0.021);
    box(r, 'white', 0.22, 0.04, 0.005, 0.08, 2.08, 0.021); box(r, 'white', 0.16, 0.04, 0.005, 0.05, 2.0, 0.021);
    box(r, 'safety_yellow', 0.8, 0.005, 0.8, 0, 0, 0.45);
  } },
  lockers_3door: { label: 'Lockers · 3 doors', build: (r) => {
    box(r, 'accent_soft', 0.9, 1.8, 0.5, 0, 0.05, 0); box(r, 'dark', 0.86, 0.05, 0.46, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const x = -0.3 + i * 0.3;
      quad(r, 'wall_plinth', 0.01, 1.7, x + 0.15, 0.95, 0.252, '+z');
      for (let k = 0; k < 4; k++) quad(r, 'wall_plinth', 0.16, 0.02, x, 1.6 + k * 0.05, 0.252, '+z');
      box(r, 'steel', 0.03, 0.12, 0.03, x + 0.1, 1.0, 0.26); quad(r, 'white', 0.1, 0.05, x, 1.4, 0.252, '+z');
    }
  } },
  trash_recycling_bins: { label: 'Trash & recycling bins', build: (r) => {
    [['dark', -0.5], ['accent', 0], ['tree', 0.5]].forEach(([role, x]) => {
      box(r, role, 0.42, 0.85, 0.5, x, 0.04, 0); box(r, role, 0.46, 0.06, 0.54, x, 0.89, 0);
      quad(r, 'white', 0.18, 0.18, x, 0.55, 0.251, '+z'); box(r, 'dark', 0.4, 0.04, 0.48, x, 0, 0);
      box(r, 'white', 0.2, 0.01, 0.06, x, 0.95, 0.1);
    });
  } },
  wet_floor_sign: { label: 'Wet floor sign', build: (r) => {
    for (const s of [-1, 1]) {
      const p = group(r, 'Panel'); p.position.set(0, 0, s * 0.16); p.rotation.x = -s * 0.25;
      box(p, 'safety_yellow', 0.3, 0.62, 0.02, 0, 0, 0);
      box(p, 'dark', 0.14, 0.14, 0.005, 0, 0.36, s * 0.012); box(p, 'dark', 0.22, 0.04, 0.005, 0, 0.18, s * 0.012);
    }
    box(r, 'dark', 0.1, 0.06, 0.06, 0, 0.6, 0);
  } },
  floor_safety_marking: { label: 'Floor safety marking 4 m (stripes + arrow)', build: (r) => {
    for (const s of [-1, 1]) box(r, 'safety_yellow', 4.0, 0.004, 0.1, 0, 0, s * 0.35);
    for (let i = 0; i < 8; i++) {
      const g = group(r, 'Stripe'); g.position.set(-1.75 + i * 0.5, 0.001, 0); g.rotation.y = Math.PI / 4;
      box(g, i % 2 ? 'chassis' : 'safety_yellow', 0.22, 0.004, 0.75, 0, 0, 0);
    }
    const a = group(r, 'Arrow'); a.position.set(0, 0.006, 0.9);
    box(a, 'safety_yellow', 1.2, 0.004, 0.18, -0.2, 0, 0);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0.75, 0.002, 0, 0.35, 0.002, -0.3, 0.35, 0.002, 0.3], 3)); addGeo(a, 'safety_yellow', tri);
  } },
  forklift_charger: { label: 'Forklift charger + bay', build: (r) => {
    box(r, 'hvac', 0.6, 1.3, 0.45, 0, 0.05, -0.6); box(r, 'dark', 0.62, 0.05, 0.47, 0, 0, -0.6);
    quad(r, 'screen', 0.3, 0.18, 0, 1.05, -0.374, '+z'); box(r, 'light_green', 0.06, 0.06, 0.02, -0.18, 0.85, -0.37); box(r, 'safety_red', 0.06, 0.06, 0.02, -0.08, 0.85, -0.37);
    box(r, 'safety_yellow', 0.6, 0.06, 0.02, 0, 1.25, -0.37);
    box(r, 'dark', 0.08, 0.08, 0.6, 0.2, 0.55, -0.1); box(r, 'dark', 0.08, 0.5, 0.08, 0.2, 0.08, 0.2); box(r, 'safety_red', 0.16, 0.12, 0.1, 0.2, 0.02, 0.28);
    for (const s of [-1, 1]) box(r, 'safety_yellow', 0.1, 0.004, 3.0, s * 0.85, 0, 1.0);
    box(r, 'safety_yellow', 1.8, 0.004, 0.1, 0, 0, 2.45);
  } },
};

export function buildWarehouseFurniture(name) {
  const d = WAREHOUSE_FURNITURE[name];
  const root = new THREE.Group(); root.name = name;
  d.build(root); finalize(root);
  root.updateMatrixWorld(true);
  const minY = new THREE.Box3().setFromObject(root).min.y;
  if (!d.wall && minY < 0) { for (const ch of root.children) ch.position.y -= minY; root.updateMatrixWorld(true); }
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = { category: 'furniture_warehouse', name, palette: PALETTE_ID, version: '1.0', sizeMeters: [s.x, s.y, s.z].map((v) => +v.toFixed(2)), mount: d.wall ? 'wall_face' : 'floor' };
  return root;
}
