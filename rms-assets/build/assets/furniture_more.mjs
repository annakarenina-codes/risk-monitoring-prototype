// Office (12) and outdoor (17) furniture. Real-world sizes, palette roles only, ≤ 800 triangles.
// Origin: base centre on the ground, front +Z.
import * as THREE from 'three';
import { group, box, quad, cylY, discZ, addGeo, finalize, PALETTE_ID } from '../lib.mjs';

const legs = (t, w, d, h, role = 'steel', s = 0.05) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, role, s, h, s, sx * (w / 2 - s), 0, sz * (d / 2 - s)); };
const gem = (t, role, r, h, x, y, z) => { const a = new THREE.ConeGeometry(r, h * 0.6, 6); a.translate(x, y + h * 0.3, z); addGeo(t, role, a); const b = new THREE.ConeGeometry(r, h * 0.4, 6); b.rotateX(Math.PI); b.translate(x, y - h * 0.2, z); addGeo(t, role, b); };
function chair(t, x = 0, z = 0, ry = 0, swivel = true) {
  const g = group(t, 'Chair'); g.position.set(x, 0, z); g.rotation.y = ry;
  if (swivel) { for (const a of [0, Math.PI / 2]) { const b = group(g, 'Base'); b.rotation.y = a + 0.4; box(b, 'dark', 0.6, 0.04, 0.05, 0, 0.04, 0); } cylY(g, 'steel', 0.03, 0.03, 0.36, 6, 0, 0.06, 0); }
  else legs(g, 0.45, 0.45, 0.43, 'dark', 0.03);
  box(g, 'fabric', 0.5, 0.08, 0.48, 0, 0.42, 0);
  box(g, 'fabric', 0.48, 0.5, 0.07, 0, 0.55, -0.24);
  if (swivel) for (const s of [-1, 1]) box(g, 'dark', 0.04, 0.04, 0.3, s * 0.25, 0.63, -0.02);
}
function monitor(t, x, y, z, ry = 0, w = 0.55) {
  const g = group(t, 'Monitor'); g.position.set(x, y, z); g.rotation.y = ry;
  box(g, 'dark', 0.2, 0.02, 0.15, 0, 0, 0); box(g, 'dark', 0.04, 0.12, 0.04, 0, 0.02, -0.02);
  box(g, 'dark', w, 0.34, 0.03, 0, 0.12, 0); quad(g, 'screen', w - 0.04, 0.3, 0, 0.29, 0.016, '+z');
}
function desk(t, w = 1.4, d = 0.7) { box(t, 'wood', w, 0.04, d, 0, 0.72, 0); for (const s of [-1, 1]) box(t, 'steel', 0.05, 0.72, d - 0.1, s * (w / 2 - 0.05), 0, 0); box(t, 'steel', w - 0.1, 0.3, 0.02, 0, 0.42, -d / 2 + 0.06); }

export const OFFICE_FURNITURE = {
  desk_with_chair: { label: 'Desk 1.4 × 0.7 with chair', build: (r) => { desk(r); monitor(r, 0, 0.76, -0.15); box(r, 'dark', 0.45, 0.02, 0.15, 0, 0.76, 0.12); chair(r, 0, 0.55, Math.PI); } },
  office_chair: { label: 'Office chair', build: (r) => chair(r) },
  meeting_table_6: { label: 'Meeting table for 6', build: (r) => {
    box(r, 'wood', 2.4, 0.05, 1.1, 0, 0.72, 0); for (const x of [-0.8, 0.8]) { box(r, 'steel', 0.1, 0.72, 0.6, x, 0, 0); box(r, 'steel', 0.12, 0.03, 0.8, x, 0, 0); }
    for (const x of [-0.8, 0, 0.8]) { chair(r, x, 0.85, Math.PI, false); chair(r, x, -0.85, 0, false); }
  } },
  sofa: { label: 'Sofa 2 m', build: (r) => {
    box(r, 'fabric', 2.0, 0.42, 0.85, 0, 0.08, 0); box(r, 'fabric', 2.0, 0.45, 0.2, 0, 0.5, -0.32);
    for (const s of [-1, 1]) box(r, 'fabric', 0.18, 0.25, 0.85, s * 0.91, 0.5, 0);
    for (const x of [-0.45, 0.45]) box(r, 'accent_light', 0.8, 0.1, 0.6, x, 0.5, 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(r, 'dark', 0.06, 0.08, 0.06, sx * 0.92, 0, sz * 0.36);
  } },
  reception_counter: { label: 'Reception counter 2.4 m', build: (r) => {
    box(r, 'wall', 2.4, 1.05, 0.25, 0, 0, 0.3); box(r, 'wood', 2.5, 0.05, 0.4, 0, 1.05, 0.3);
    box(r, 'accent', 2.4, 0.12, 0.01, 0, 0.75, 0.43); box(r, 'wall_plinth', 2.4, 0.12, 0.26, 0, 0, 0.3);
    discZ(r, 'accent', 0.16, 0.02, 12, 0, 0.45, 0.425); discZ(r, 'white', 0.09, 0.01, 12, 0, 0.45, 0.445);
    box(r, 'wood', 2.3, 0.04, 0.6, 0, 0.72, -0.15); for (const s of [-1, 1]) box(r, 'wall', 0.05, 0.72, 0.6, s * 1.15, 0, -0.15);
    monitor(r, -0.5, 0.76, -0.2); chair(r, -0.5, -0.65, 0);
  } },
  filing_cabinet: { label: 'Filing cabinet · 4 drawers', build: (r) => {
    box(r, 'hvac', 0.45, 1.32, 0.6, 0, 0, 0);
    for (let i = 0; i < 4; i++) { const y = 0.05 + i * 0.32; quad(r, 'wall_plinth', 0.41, 0.01, 0, y + 0.3, 0.301, '+z'); box(r, 'steel', 0.14, 0.03, 0.03, 0, y + 0.2, 0.31); quad(r, 'white', 0.08, 0.04, 0, y + 0.25, 0.301, '+z'); }
  } },
  printer: { label: 'Printer on a stand', build: (r) => {
    box(r, 'hvac', 0.55, 0.6, 0.5, 0, 0, 0); box(r, 'dark', 0.03, 0.4, 0.4, 0, 0.08, 0.255);
    box(r, 'hvac', 0.5, 0.35, 0.45, 0, 0.62, 0); box(r, 'dark', 0.5, 0.04, 0.45, 0, 0.97, 0);
    box(r, 'white', 0.3, 0.03, 0.2, 0, 0.82, 0.3); quad(r, 'screen', 0.12, 0.06, 0.15, 0.92, 0.226, '+z'); box(r, 'light_green', 0.02, 0.02, 0.02, 0.22, 0.9, 0.23);
  } },
  water_dispenser: { label: 'Water dispenser', build: (r) => {
    box(r, 'white', 0.32, 1.0, 0.32, 0, 0, 0); box(r, 'hvac', 0.28, 0.3, 0.02, 0, 0.55, 0.16);
    box(r, 'safety_red', 0.04, 0.05, 0.05, -0.06, 0.78, 0.18); box(r, 'accent', 0.04, 0.05, 0.05, 0.06, 0.78, 0.18);
    box(r, 'dark', 0.2, 0.02, 0.1, 0, 0.6, 0.2);
    cylY(r, 'glass', 0.14, 0.14, 0.35, 10, 0, 1.03, 0); cylY(r, 'glass', 0.05, 0.14, 0.08, 10, 0, 1.0, 0);
  } },
  potted_plant: { label: 'Potted plant', build: (r) => {
    cylY(r, 'concrete', 0.2, 0.16, 0.42, 8, 0, 0, 0); cylY(r, 'soil', 0.18, 0.18, 0.02, 8, 0, 0.41, 0);
    cylY(r, 'trunk', 0.02, 0.025, 0.4, 5, 0, 0.42, 0);
    gem(r, 'tree', 0.32, 0.7, 0, 0.95, 0); gem(r, 'tree_light', 0.22, 0.45, 0.12, 1.15, 0.08);
  } },
  guard_cctv_desk: { label: 'Guard CCTV desk · 3 screens', build: (r) => {
    desk(r, 1.8, 0.8);
    monitor(r, 0, 0.76, -0.2); monitor(r, -0.58, 0.76, -0.12, 0.4); monitor(r, 0.58, 0.76, -0.12, -0.4);
    box(r, 'dark', 0.45, 0.02, 0.15, 0, 0.76, 0.15); box(r, 'dark', 0.12, 0.05, 0.08, 0.45, 0.76, 0.2);
    chair(r, 0, 0.6, Math.PI);
  } },
  whiteboard: { label: 'Whiteboard on a stand', build: (r) => {
    for (const s of [-1, 1]) { box(r, 'steel', 0.04, 1.9, 0.04, s * 0.92, 0, 0); box(r, 'steel', 0.06, 0.04, 0.6, s * 0.92, 0, 0); }
    box(r, 'steel', 1.84, 1.24, 0.03, 0, 0.6, 0); box(r, 'white', 1.76, 1.16, 0.01, 0, 0.64, 0.02);
    box(r, 'steel', 1.6, 0.03, 0.08, 0, 0.6, 0.05);
    quad(r, 'accent', 0.8, 0.03, -0.3, 1.5, 0.026, '+z'); quad(r, 'accent', 0.6, 0.03, -0.4, 1.38, 0.026, '+z'); quad(r, 'safety_red', 0.5, 0.03, 0.4, 1.1, 0.026, '+z'); quad(r, 'tree', 0.4, 0.3, 0.45, 1.45, 0.026, '+z');
  } },
  bookshelf: { label: 'Bookshelf 0.9 × 2 m', build: (r) => {
    for (const s of [-1, 1]) box(r, 'wood', 0.03, 2.0, 0.35, s * 0.435, 0, 0);
    box(r, 'wood', 0.9, 2.0, 0.02, 0, 0, -0.165);
    for (let i = 0; i < 5; i++) box(r, 'wood', 0.84, 0.03, 0.33, 0, 0.05 + i * 0.48, 0);
    const roles = ['accent', 'tree', 'safety_red', 'fork', 'dark', 'accent_light', 'crate'];
    for (let i = 0; i < 4; i++) { let x = -0.38; let k = i; while (x < 0.3) { const w = 0.05 + ((k * 7) % 4) * 0.015, h = 0.28 + ((k * 5) % 3) * 0.04; box(r, roles[k % roles.length], w, h, 0.24, x + w / 2, 0.08 + i * 0.48, 0); x += w + 0.008; k += 3; } }
  } },
};

export const OUTDOOR_FURNITURE = {
  bench: { label: 'Bench 1.8 m', build: (r) => {
    for (const z of [-0.12, 0, 0.12]) box(r, 'wood', 1.8, 0.04, 0.1, 0, 0.44, z);
    for (const y of [0.6, 0.75]) box(r, 'wood', 1.8, 0.1, 0.03, 0, y, -0.2);
    for (const s of [-1, 1]) { box(r, 'dark', 0.05, 0.44, 0.4, s * 0.75, 0, 0); box(r, 'dark', 0.05, 0.45, 0.05, s * 0.75, 0.44, -0.2); }
  } },
  bollard: { label: 'Bollard', build: (r) => { cylY(r, 'safety_yellow', 0.1, 0.1, 1.0, 8, 0, 0, 0); cylY(r, 'dark', 0.105, 0.105, 0.08, 8, 0, 0.75, 0); cylY(r, 'dark', 0.18, 0.18, 0.03, 8, 0, 0, 0); } },
  traffic_cone: { label: 'Traffic cone', build: (r) => { box(r, 'dark', 0.38, 0.03, 0.38, 0, 0, 0); cylY(r, 'cone', 0.03, 0.15, 0.7, 10, 0, 0.03, 0); cylY(r, 'reflective', 0.075, 0.1, 0.12, 10, 0, 0.36, 0); } },
  plastic_barrier: { label: 'Plastic barrier 1.5 m', build: (r) => {
    const g = new THREE.Shape([[-0.75, 0], [0.75, 0], [0.7, 0.15], [0.68, 0.9], [-0.68, 0.9], [-0.7, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(g, { depth: 0.45, bevelEnabled: false }); geo.translate(0, 0, -0.225); addGeo(r, 'cone', geo);
    for (const s of [-1, 1]) quad(r, 'reflective', 1.2, 0.12, 0, 0.62, s * 0.227, s > 0 ? '+z' : '-z');
    box(r, 'cone', 0.3, 0.05, 0.2, 0, 0.9, 0);
  } },
  lamp_post: { label: 'Lamp post 6 m', build: (r) => {
    box(r, 'concrete', 0.45, 0.3, 0.45, 0, 0, 0); cylY(r, 'steel', 0.06, 0.09, 6.0, 8, 0, 0.3, 0);
    box(r, 'steel', 0.06, 0.06, 1.2, 0, 6.15, 0.55); box(r, 'dark', 0.3, 0.12, 0.55, 0, 6.05, 1.1); quad(r, 'white', 0.24, 0.45, 0, 6.049, 1.1, '+y');
  } },
  cctv_pole: { label: 'CCTV pole 4.5 m', build: (r) => {
    box(r, 'concrete', 0.4, 0.25, 0.4, 0, 0, 0); cylY(r, 'steel', 0.06, 0.07, 4.5, 8, 0, 0.25, 0);
    box(r, 'hvac', 0.25, 0.35, 0.15, 0, 2.0, 0.1);
    for (const a of [0.4, -2.2]) { const c = group(r, 'Camera'); c.position.set(0, 4.5, 0); c.rotation.y = a; box(c, 'steel', 0.05, 0.05, 0.3, 0, 0, 0.15); box(c, 'white', 0.14, 0.13, 0.32, 0, -0.08, 0.38); box(c, 'dark', 0.1, 0.09, 0.02, 0, -0.06, 0.545); box(c, 'white', 0.18, 0.02, 0.36, 0, 0.05, 0.38); }
  } },
  signboard: { label: 'Site signboard 2 × 1 m', build: (r) => {
    for (const s of [-1, 1]) box(r, 'steel', 0.08, 2.2, 0.08, s * 0.95, 0, 0);
    box(r, 'accent', 2.0, 1.0, 0.06, 0, 1.15, 0);
    discZ(r, 'white', 0.25, 0.01, 12, -0.6, 1.65, 0.03); discZ(r, 'accent', 0.13, 0.01, 12, -0.6, 1.65, 0.04);
    for (const [w, y] of [[0.9, 1.78], [0.7, 1.6], [1.6, 1.38], [1.2, 1.25]]) box(r, 'white', w, 0.07, 0.01, 0.2 + (w > 1 ? -0.2 : 0), y, 0.035);
  } },
  bike_rack: { label: 'Bike rack · 5 hoops', build: (r) => {
    for (let i = 0; i < 5; i++) { const x = -1.0 + i * 0.5; for (const s of [-1, 1]) box(r, 'steel', 0.04, 0.8, 0.04, x, 0, s * 0.3); box(r, 'steel', 0.04, 0.04, 0.64, x, 0.8, 0); }
    for (const s of [-1, 1]) box(r, 'steel', 2.1, 0.03, 0.05, 0, 0, s * 0.3);
  } },
  rest_shelter: { label: 'Rest shelter 3 × 2 m', build: (r) => {
    box(r, 'concrete', 3.2, 0.1, 2.2, 0, 0, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(r, 'steel', 0.08, 2.5, 0.08, sx * 1.45, 0.1, sz * 0.95);
    box(r, 'roof', 3.4, 0.12, 2.4, 0, 2.6, 0); box(r, 'accent', 3.44, 0.1, 2.44, 0, 2.52, 0);
    box(r, 'glass', 2.82, 1.8, 0.03, 0, 0.6, -0.95);
    for (const z of [-0.6, -0.48]) box(r, 'wood', 2.4, 0.04, 0.1, 0, 0.55, z); for (const s of [-1, 1]) box(r, 'dark', 0.05, 0.45, 0.3, s * 1.0, 0.1, -0.54);
  } },
  outdoor_bins: { label: 'Outdoor bins · 2', build: (r) => {
    [['tree', -0.35], ['dark', 0.35]].forEach(([role, x]) => { cylY(r, role, 0.25, 0.22, 0.9, 10, x, 0, 0); cylY(r, role, 0.28, 0.28, 0.06, 10, x, 0.9, 0); quad(r, 'white', 0.16, 0.16, x, 0.55, 0.245, '+z'); });
    box(r, 'concrete', 1.4, 0.05, 0.7, 0, 0, 0);
  } },
  fence_panel_2m: { label: 'Fence panel 2 m', build: (r) => {
    for (const s of [-1, 1]) { box(r, 'steel', 0.08, 2.1, 0.08, s * 0.96, 0, 0); box(r, 'concrete', 0.25, 0.1, 0.25, s * 0.96, 0, 0); }
    for (const y of [0.1, 1.0, 1.95]) box(r, 'steel', 1.84, 0.04, 0.04, 0, y, 0);
    for (let i = 0; i < 12; i++) box(r, 'steel', 0.02, 1.9, 0.02, -0.85 + i * 0.155, 0.1, 0);
  } },
  fence_gate: { label: 'Fence gate · 4 m double', build: (r) => {
    for (const s of [-1, 1]) { box(r, 'steel', 0.14, 2.3, 0.14, s * 2.07, 0, 0); box(r, 'concrete', 0.35, 0.12, 0.35, s * 2.07, 0, 0); box(r, 'accent', 0.16, 0.08, 0.16, s * 2.07, 2.3, 0); }
    for (const s of [-1, 1]) {
      const cx = s * 1.0;
      for (const y of [0.1, 1.9]) box(r, 'steel', 1.95, 0.06, 0.05, cx, y, 0);
      for (const x of [-0.95, 0.95]) box(r, 'steel', 0.06, 1.86, 0.05, cx + x, 0.1, 0);
      for (let i = 1; i < 9; i++) box(r, 'steel', 0.025, 1.8, 0.025, cx - 0.95 + i * 0.211, 0.13, 0);
      box(r, 'accent', 1.95, 0.12, 0.052, cx, 1.0, 0);
    }
    box(r, 'dark', 0.06, 0.2, 0.06, 0.06, 0.95, 0.04);
  } },
  generator_set: { label: 'Generator set 3 × 1.2 m', build: (r) => {
    box(r, 'dark', 3.1, 0.15, 1.3, 0, 0, 0); box(r, 'hvac', 3.0, 1.45, 1.2, 0, 0.15, 0);
    box(r, 'safety_yellow', 3.02, 0.12, 1.22, 0, 1.4, 0);
    for (let i = 0; i < 6; i++) quad(r, 'door_slat', 0.6, 0.04, -0.9, 0.5 + i * 0.12, 0.601, '+z');
    for (let i = 0; i < 6; i++) quad(r, 'door_slat', 0.6, 0.04, 0.9, 0.5 + i * 0.12, 0.601, '+z');
    quad(r, 'screen', 0.3, 0.2, 0, 1.0, 0.601, '+z'); box(r, 'light_green', 0.05, 0.05, 0.02, 0.2, 1.0, 0.6);
    cylY(r, 'steel', 0.07, 0.07, 0.5, 8, 1.1, 1.6, -0.2);
  } },
  water_tank: { label: 'Water tank on a stand', build: (r) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(r, 'steel', 0.1, 2.0, 0.1, sx * 0.7, 0, sz * 0.7);
    for (const y of [0.8, 1.95]) for (const s of [-1, 1]) { box(r, 'steel', 1.5, 0.06, 0.06, 0, y, s * 0.7); box(r, 'steel', 0.06, 0.06, 1.5, s * 0.7, y, 0); }
    cylY(r, 'white', 1.0, 1.0, 1.9, 12, 0, 2.0, 0); cylY(r, 'hvac', 0.4, 1.02, 0.25, 12, 0, 3.9, 0);
    quad(r, 'accent', 1.2, 0.18, 0, 3.0, 1.0, '+z');
    for (const s of [-1, 1]) box(r, 'steel', 0.03, 3.8, 0.03, 0.85 + s * 0.15, 0, 0.85); for (let i = 1; i < 12; i++) box(r, 'steel', 0.3, 0.025, 0.025, 0.85, i * 0.3, 0.85);
  } },
  flagpole: { label: 'Flagpole 8 m', build: (r) => {
    box(r, 'concrete', 0.6, 0.25, 0.6, 0, 0, 0); cylY(r, 'steel', 0.04, 0.07, 8.0, 8, 0, 0.25, 0); cylY(r, 'steel', 0.08, 0.08, 0.08, 8, 0, 8.25, 0);
    const f = new THREE.PlaneGeometry(1.5, 0.9); f.translate(0.8, 7.6, 0); addGeo(r, 'accent', f); const f2 = f.clone(); f2.rotateY(Math.PI); f2.translate(1.6, 0, 0); addGeo(r, 'accent', f2);
    const w = new THREE.PlaneGeometry(1.5, 0.25); w.translate(0.8, 7.6, 0.003); addGeo(r, 'white', w); const w2 = w.clone(); w2.rotateY(Math.PI); w2.translate(1.6, 0, 0); addGeo(r, 'white', w2);
  } },
  speed_bump: { label: 'Speed bump 4 m', build: (r) => {
    const s = new THREE.Shape([[-0.25, 0], [0.25, 0], [0.12, 0.06], [-0.12, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 4.0, bevelEnabled: false }); g.translate(0, 0, -2.0); g.rotateY(Math.PI / 2); addGeo(r, 'dark', g);
    for (let i = 0; i < 8; i++) box(r, 'safety_yellow', 0.25, 0.004, 0.24, -1.75 + i * 0.5, 0.06, 0);
  } },
  fire_hydrant: { label: 'Fire hydrant', build: (r) => {
    cylY(r, 'safety_red', 0.16, 0.16, 0.06, 10, 0, 0, 0); cylY(r, 'safety_red', 0.1, 0.11, 0.55, 10, 0, 0.06, 0);
    cylY(r, 'safety_red', 0.12, 0.12, 0.05, 10, 0, 0.5, 0); cylY(r, 'safety_red', 0.04, 0.11, 0.12, 10, 0, 0.55, 0);
    for (const s of [-1, 1]) { const o = group(r, 'Outlet'); o.position.set(s * 0.1, 0.38, 0); o.rotation.z = Math.PI / 2; cylY(o, 'safety_red', 0.04, 0.04, 0.1, 8, 0, -0.05 + s * 0.05, 0); }
    discZ(r, 'white', 0.05, 0.03, 8, 0, 0.38, 0.1);
  } },
};

export function buildFurniture(category, name) {
  const cat = category === 'furniture_office' ? OFFICE_FURNITURE : OUTDOOR_FURNITURE;
  const root = new THREE.Group(); root.name = name;
  cat[name].build(root); finalize(root);
  root.updateMatrixWorld(true);
  const minY = new THREE.Box3().setFromObject(root).min.y;
  if (minY < 0) { for (const ch of root.children) ch.position.y -= minY; root.updateMatrixWorld(true); }
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = { category, name, palette: PALETTE_ID, version: '1.0', sizeMeters: [s.x, s.y, s.z].map((v) => +v.toFixed(2)) };
  return root;
}
