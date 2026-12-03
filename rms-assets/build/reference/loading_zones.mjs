// PNG-only check sheet: loading/unloading zones (indoor) + parking bays (outdoor) + an example site.
// Usage: node reference/loading_zones.mjs
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { box, quad, tri, cylY, finalize } from '../lib.mjs';
import { renderPNG } from '../lib-node.mjs';
import { buildCharacter } from '../assets/characters.mjs';
import { zoneGroup as zone, ZONES, chevron } from '../assets/zones.mjs';
import { parkingBay } from '../assets/ground.mjs';
import { buildTruck, buildForklift } from '../assets/vehicles.mjs';
import { buildGenericWarehouse, GENERIC_WAREHOUSES } from '../assets/warehouses_generic.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '..', '..', 'warehouse_blue', 'previews', 'loading_bays.png');
const TMP = path.resolve(here, '..', '.render', 'loading');
fs.mkdirSync(TMP, { recursive: true });

function palletBoxes(t, x, z, y = 0) {
  for (const sx of [-0.5, 0, 0.5]) box(t, 'pallet', 0.14, 0.1, 1.2, x + sx, y, z);
  box(t, 'pallet', 1.2, 0.04, 1.2, x, y + 0.1, z);
  box(t, 'box', 1.1, 0.8, 1.1, x, y + 0.14, z);
  box(t, 'tape', 0.1, 0.005, 1.12, x, y + 0.94, z);
}
function worker(parent, x, z, ry = 0) { const { root } = buildCharacter('warehouse_staff'); root.position.set(x, 0, z); root.rotation.y = ry; parent.add(root); }

// ---------- scenes ----------
function zoneCard(type) {
  const r = new THREE.Group(); r.add(zone(type)); finalize(r);
  const p = new THREE.Group(); palletBoxes(p, 1.8, -1.2); palletBoxes(p, 1.8, 0.2); finalize(p); r.add(p);
  worker(r, -2.2, 1.6, 0.6);
  return r;
}
function bayCard(type) {
  const r = new THREE.Group(); r.add(parkingBay(type));
  const back = new THREE.Group(); box(back, 'wall', 6, 4, 0.3, 0, 0, -0.15); box(back, 'wall_plinth', 6, 0.9, 0.04, 0, 0, 0.002); r.add(back);
  finalize(r);
  const { root: t } = buildTruck(); t.position.set(0, 0, 0.5 + 5.6); r.add(t);
  worker(r, 2.8, 2.5, -0.8);
  return r;
}
function siteScene() {
  const r = new THREE.Group();
  const wh = buildGenericWarehouse(GENERIC_WAREHOUSES[0]);   // approved side-door warehouse
  wh.traverse((o) => { if (o.isMesh) { let p = o; while (p && p !== wh) { if (p.name === 'Roof') o.visible = false; p = p.parent; } } });
  r.add(wh);
  const doors = ['DockDoor_1', 'DockDoor_2', 'DockDoor_3'].map((n) => wh.getObjectByName(n).getObjectByName(n.replace('DockDoor', 'DockPoint')).getWorldPosition(new THREE.Vector3()));
  const zf = doors[0].z - 1.5;                 // front wall face
  const fl = 0.16;
  const deco = new THREE.Group();
  box(deco, 'road', 40, 0.02, 18, 0, -0.02, zf + 9);
  finalize(deco); r.add(deco);
  const plan = [[0, 'unloading'], [2, 'loading']];
  for (const [i, type] of plan) {
    const x = doors[i].x;
    const zn = zone(type, 7, 5.5); finalize(zn); zn.position.set(x, fl, zf - 0.3 - 2.95); r.add(zn);
    const pb = parkingBay(type); finalize(pb); pb.position.set(x, 0, zf + 0.25); r.add(pb);
    const { root: t } = buildTruck({ withDriver: true }); t.position.set(x, 0, zf + 0.6 + 5.6); r.add(t);
    const p = new THREE.Group(); palletBoxes(p, x + 1.6, zf - 4.5, fl); palletBoxes(p, x + 1.6, zf - 3.1, fl); finalize(p); r.add(p);
  }
  const gz = new THREE.Group(); box(gz, 'general_zone', 26, 0.02, 7, 0, fl, -4.2);
  for (let x = -12.5; x < 12.5; x += 1) box(gz, 'general_edge', 0.6, 0.005, 0.1, x + 0.3, fl + 0.02, -0.85);
  finalize(gz); r.add(gz);
  const rack = new THREE.Group();
  for (const x of [-10, -4, 2, 8]) { for (const dx of [0, 2.6, 5.2]) if (x + dx < 13) box(rack, 'rack_upright', 0.12, 4.2, 0.12, x + dx - 1.3, fl, -6.4); for (const y of [0.1, 1.5, 2.9]) box(rack, 'beam', 5.2, 0.12, 0.1, x + 1.3, fl + y, -5.85); }
  finalize(rack); r.add(rack);
  const { root: f } = buildForklift({ withOperator: true }); f.position.set(5.5, fl, zf - 5.5); f.rotation.y = Math.PI / 2; r.add(f);
  worker(r, doors[1].x, zf - 2.5, 0.3);
  worker(r, doors[0].x - 2.5, zf + 3, 0.8);
  return r;
}

const cards = [];
const jobs = [
  ['zone_loading', 'Indoor floor zone · outbound (arrows to the door)', () => zoneCard('loading'), {}],
  ['zone_unloading', 'Indoor floor zone · inbound (arrows from the door)', () => zoneCard('unloading'), {}],
  ['parking_bay_loading', 'Outdoor truck bay 4 × 14 m · yellow stripe', () => bayCard('loading'), {}],
  ['parking_bay_unloading', 'Outdoor truck bay 4 × 14 m · orange stripe', () => bayCard('unloading'), {}],
  ['Example site (roof hidden)', 'Unloading at door 1, loading at door 3, storage behind', siteScene, {}],
  ['Example site · top view', 'Same layout from above', siteScene, { pitch: 1.15 }],
];
for (const [label, sub, fn, opt] of jobs) {
  const png = path.join(TMP, label.replace(/\W+/g, '_') + '.png');
  renderPNG(fn(), png, { width: 1100, height: 720, ...opt });
  cards.push({ png, label, sub });
  console.log('rendered', label);
}
const spec = path.join(TMP, 'sheet.json');
fs.writeFileSync(spec, JSON.stringify({ title: 'Loading bays · Warehouse blue', cols: 2, cards, out: OUT }));
execFileSync('python3', [path.join(here, '..', 'compose.py'), spec], { stdio: 'inherit' });
