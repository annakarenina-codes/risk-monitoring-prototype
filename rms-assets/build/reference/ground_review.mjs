// PNG-only review of the ground pieces (+ an example layout). Usage: node reference/ground_review.mjs
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { finalize } from '../lib.mjs';
import { renderPNG } from '../lib-node.mjs';
import { roadSegment, roadCorner, roadTJunction, yardTile, parkingGeneral, parkingBay } from '../assets/ground.mjs';
import { buildCharacter } from '../assets/characters.mjs';
import { buildTruck, buildForklift } from '../assets/vehicles.mjs';
import { buildGenericWarehouse, SAMPLE_BUILDINGS } from '../assets/warehouses_generic.mjs';
import { buildZone } from '../assets/zones.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TMP = path.resolve(here, '..', '.render', 'ground'); fs.mkdirSync(TMP, { recursive: true });
const OUT = path.resolve(here, '..', '..', 'warehouse_blue', 'previews', 'ground_review.png');
const worker = (p, x, z, ry = 0) => { const { root } = buildCharacter('warehouse_staff'); root.position.set(x, 0, z); root.rotation.y = ry; p.add(root); };

function card(fn) { const r = new THREE.Group(); const g = fn(); finalize(g); r.add(g); return r; }
function crosswalkCard() { const r = card(() => roadSegment({ crosswalk: true })); worker(r, 0.3, -4.2, 0); return r; }
function bayCard(type) { const r = card(() => parkingBay(type)); const { root: t } = buildTruck(); t.position.set(0, 0, 0.5 + 5.6); r.add(t); return r; }
function place(r, g, x, z, ry = 0) { finalize(g); g.position.set(x, 0, z); g.rotation.y = ry; r.add(g); }
function site() {
  const r = new THREE.Group();
  const wh = buildGenericWarehouse(SAMPLE_BUILDINGS[0]); r.add(wh);
  const doors = ['Door_1', 'Door_3'].map((n) => wh.getObjectByName(n).getWorldPosition(new THREE.Vector3()));
  const zf = doors[0].z, rz = zf + 23.85;
  for (const x of [-15, -5, 5]) for (const z of [5.1, 15.1]) place(r, yardTile(), x, zf + z);
  [['unloading', doors[0].x], ['loading', doors[1].x]].forEach(([type, x]) => {
    place(r, parkingBay(type), x, zf + 0.25);
    const { root: t } = buildTruck({ withDriver: true }); t.position.set(x, 0.01, zf + 0.6 + 5.6); r.add(t);
    const z = buildZone(type, 7, 5); z.position.set(x, 0.16, zf - 3.2); r.add(z);
  });
  // main road: crosswalk at the front-left door, T-junction into the car park, corner down the side
  place(r, roadSegment({ crosswalk: true }), -15, rz); place(r, roadSegment(), -5, rz); place(r, roadSegment(), 5, rz);
  place(r, roadTJunction(), 13.5, rz, Math.PI);
  place(r, roadSegment(), 22, rz); place(r, roadCorner(), 30.5, rz, Math.PI);
  for (const z of [rz - 8.5, rz - 18.5]) place(r, roadSegment(), 30.5, z, Math.PI / 2);
  place(r, roadSegment(), 13.5, rz - 8.5, Math.PI / 2);            // branch into the car park
  place(r, parkingGeneral(), 20.2, rz - 10.6, -Math.PI / 2);        // car bays open onto the branch
  worker(r, -15, rz - 4.6, Math.PI); worker(r, doors[0].x - 3, zf + 4, 0.6); worker(r, 19, rz - 7, -1.2);
  const { root: f } = buildForklift(); f.position.set(0, 0.01, zf + 4); f.rotation.y = -Math.PI / 2; r.add(f);
  return r;
}
const jobs = [
  ['road_segment', '10 × 7 m · two 3.5 m lanes, curbs, edge lines, centre dashes', () => card(() => roadSegment()), {}],
  ['road_crosswalk', '10 × 7 m · 7 zebra stripes, stop lines on the approach lanes', crosswalkCard, {}],
  ['road_corner', '7 × 7 m · 90° turn, outer curb, centre line follows the turn', () => card(() => roadCorner()), {}],
  ['road_t_junction', '7 × 7 m · through road with a branch, dashed give-way line at the branch', () => card(() => roadTJunction()), {}],
  ['yard_tile', '10 × 10 m concrete apron · joint lines every 5 m', () => card(() => yardTile()), {}],
  ['parking_general', '5 car bays 2.5 × 5 m · wheel stops · blue P sign (repeat for longer rows)', () => { const r = card(() => parkingGeneral()); worker(r, 0, 3.4, 0.4); return r; }, {}],
  ['parking_bay_loading', '4 × 14 m truck bay · yellow stripe at the door end', () => bayCard('loading'), {}],
  ['parking_bay_unloading', '4 × 14 m truck bay · orange stripe at the door end', () => bayCard('unloading'), {}],
  ['Example site', 'Yard tiles, truck bays, car parking, road with crosswalk, T-junction and corner', site, {}],
  ['Example site · top view', 'Same layout from above', site, { pitch: 1.2 }],
];
const cards = [];
for (const [label, sub, fn, opt] of jobs) {
  const png = path.join(TMP, label.replace(/\W+/g, '_') + '.png');
  renderPNG(fn(), png, { width: 1100, height: 720, ...opt });
  cards.push({ png, label, sub }); console.log('rendered', label);
}
const spec = path.join(TMP, 'sheet.json');
fs.writeFileSync(spec, JSON.stringify({ title: 'Ground · Warehouse blue (PNG review)', cols: 2, cards, out: OUT }));
execFileSync('python3', [path.join(here, '..', 'compose.py'), spec], { stdio: 'inherit' });
