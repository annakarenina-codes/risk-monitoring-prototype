// JPG-only review of the new loading / unloading / road colors. Usage: node reference/colors_review.mjs
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROLES, finalize } from '../lib.mjs';
import { renderPNG } from '../lib-node.mjs';
import { ZONES, zoneGroup } from '../assets/zones.mjs';
import { roadSegment, roadCorner, roadTJunction, yardTile, parkingGeneral, parkingBay } from '../assets/ground.mjs';
import { buildCharacter } from '../assets/characters.mjs';
import { buildTruck, buildForklift } from '../assets/vehicles.mjs';
import { buildGenericWarehouse, SAMPLE_BUILDINGS } from '../assets/warehouses_generic.mjs';

// candidate colors from the reference image (all from the original palette sheet)
Object.assign(ROLES, { road: '#3F4656', bay_loading: '#CFF3D8', bay_unloading: '#FFDDAB', loading_mark: '#1E8A4C', unloading_mark: '#C26A00' });
Object.assign(ZONES.loading, { mark: 'loading_mark', stripe: 'loading_mark', outline: 'parking_line', bayFill: true });
Object.assign(ZONES.unloading, { mark: 'unloading_mark', stripe: 'unloading_mark', outline: 'parking_line', bayFill: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const TMP = path.resolve(here, '..', '.render', 'colors'); fs.mkdirSync(TMP, { recursive: true });
const OUT_PNG = path.join(TMP, 'sheet.png');
const OUT = path.resolve(here, '..', '..', 'warehouse_blue', 'previews', 'colors_review.jpg');
const worker = (p, k, x, z, ry = 0) => { const { root } = buildCharacter(k); root.position.set(x, 0, z); root.rotation.y = ry; p.add(root); };
const fin = (g) => { finalize(g); return g; };
const place = (r, g, x, z, ry = 0, y = 0) => { finalize(g); g.position.set(x, y, z); g.rotation.y = ry; r.add(g); };

function zoneCard(type) { const r = new THREE.Group(); r.add(fin(zoneGroup(type))); worker(r, 'warehouse_staff', 2.6, 1.6, -0.5); return r; }
function bayCard(type) { const r = new THREE.Group(); r.add(fin(parkingBay(type))); const { root: t } = buildTruck(); t.position.set(0, 0.02, 0.5 + 5.6); r.add(t); return r; }
function site(top) {
  const r = new THREE.Group();
  const wh = buildGenericWarehouse(SAMPLE_BUILDINGS[0]); r.add(wh);
  const doors = ['Door_1', 'Door_3'].map((n) => wh.getObjectByName(n).getWorldPosition(new THREE.Vector3()));
  const zf = doors[0].z, rz = zf + 23.85;
  for (const x of [-15, -5, 5]) for (const z of [5.1, 15.1]) place(r, yardTile(), x, zf + z);
  [['loading', doors[0].x], ['unloading', doors[1].x]].forEach(([type, x]) => {
    place(r, parkingBay(type), x, zf + 0.25, 0, 0.05);
    const { root: t } = buildTruck({ withDriver: true }); t.position.set(x, 0.07, zf + 0.6 + 5.6); r.add(t);
    place(r, zoneGroup(type, 7, 5), x, zf - 3.2, 0, 0.16);
  });
  place(r, roadSegment({ crosswalk: true }), -15, rz); place(r, roadSegment(), -5, rz); place(r, roadSegment(), 5, rz);
  place(r, roadTJunction(), 13.5, rz, Math.PI); place(r, roadSegment(), 22, rz); place(r, roadCorner(), 30.5, rz, Math.PI);
  for (const z of [rz - 8.5, rz - 18.5]) place(r, roadSegment(), 30.5, z, Math.PI / 2);
  place(r, roadSegment(), 13.5, rz - 8.5, Math.PI / 2); place(r, parkingGeneral(), 20.2, rz - 10.6, -Math.PI / 2);
  worker(r, 'warehouse_staff', doors[0].x - 3, zf + 4, 0.6); worker(r, 'driver', doors[1].x + 2.8, zf + 3, -0.4);
  const { root: f } = buildForklift({ withOperator: true }); f.position.set(0, 0.06, zf + 4.5); f.rotation.y = -Math.PI / 2; r.add(f);
  return r;
}
const jobs = [
  ['zone_loading', 'Fill #CFF3D8 · markings #1E8A4C · yellow outline #F2D27A', () => zoneCard('loading'), {}],
  ['zone_unloading', 'Fill #FFDDAB · markings #C26A00 · yellow outline #F2D27A', () => zoneCard('unloading'), {}],
  ['parking_bay_loading', 'Pale green bay, dark green stripe and arrow', () => bayCard('loading'), {}],
  ['parking_bay_unloading', 'Pale orange bay, dark orange stripe and arrow', () => bayCard('unloading'), {}],
  ['road_segment', 'Road #3F4656 (asphalt)', () => { const r = new THREE.Group(); r.add(fin(roadSegment())); return r; }, {}],
  ['road_crosswalk', 'Road #3F4656 with crosswalk', () => { const r = new THREE.Group(); r.add(fin(roadSegment({ crosswalk: true }))); worker(r, 'visitor', 0.3, -4.2); return r; }, {}],
  ['road_corner + road_t_junction', 'Turn and junction pieces', () => { const r = new THREE.Group(); place(r, roadCorner(), -4.5, 0); place(r, roadTJunction(), 4.5, 0); return r; }, {}],
  ['parking_general', 'Car parking on the new road color', () => { const r = new THREE.Group(); r.add(fin(parkingGeneral())); return r; }, {}],
  ['Example site', 'Loading at door 1, unloading at door 3', () => site(false), {}],
  ['Example site · top view', 'Same layout from above', () => site(true), { pitch: 1.2 }],
];
const cards = [];
for (const [label, sub, fn, opt] of jobs) {
  const png = path.join(TMP, label.replace(/\W+/g, '_') + '.png');
  renderPNG(fn(), png, { width: 1100, height: 720, ...opt });
  cards.push({ png, label, sub }); console.log('rendered', label);
}
const spec = path.join(TMP, 'sheet.json');
fs.writeFileSync(spec, JSON.stringify({ title: 'New loading, unloading and road colors · JPG review', cols: 2, cards, out: OUT_PNG }));
execFileSync('python3', [path.join(here, '..', 'compose.py'), spec], { stdio: 'inherit' });
execFileSync('python3', ['-c', `from PIL import Image; Image.open('${OUT_PNG}').convert('RGB').save('${OUT}', quality=90)`]);
console.log('jpg ->', OUT);
