// Usage: node build-all.mjs warehouse_blue [group]
// Groups built so far: buildings_main
import fs from 'node:fs';
import * as THREE from 'three';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { triCount, meshCount, PALETTE_ID, mat } from './lib.mjs';
import { exportGLB, renderPNG } from './lib-node.mjs';
import { MAIN_WAREHOUSES, buildWarehouse } from './assets/buildings.mjs';
import { buildTruck, buildForklift } from './assets/vehicles.mjs';
import { CHARACTERS, buildCharacter } from './assets/characters.mjs';
import { ZONE_LIST, buildZone, buildGeneralZone, buildRestrictedZone, buildPrivateZone, buildColdZone } from './assets/zones.mjs';
import { GROUND_LIST, buildGround } from './assets/ground.mjs';
import { PROPS, NATURE, buildProp, buildNature, buildGateGuardhouse } from './assets/props_nature.mjs';
import { buildRoom } from './assets/rooms.mjs';
import { WAREHOUSE_FURNITURE, buildWarehouseFurniture } from './assets/furniture_warehouse.mjs';
import { buildZone as buildZoneLD, buildPrivateZone as buildPZ } from './assets/zones.mjs';
import { OFFICE_FURNITURE, OUTDOOR_FURNITURE, buildFurniture } from './assets/furniture_more.mjs';
import { DOOR_LIST, buildDoor, doorPreviewContext } from './assets/doors.mjs';
import { GENERIC_WAREHOUSES, SAMPLE_BUILDINGS, buildGenericWarehouse } from './assets/warehouses_generic.mjs';
import { OFFICES, OFFICE_DESIGNS, buildOffice, buildOfficeDesign, applyFloors, MAX_FLOORS } from './assets/offices.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const palette = process.argv[2] || PALETTE_ID;
if (palette !== PALETTE_ID) throw new Error(`only ${PALETTE_ID} is supported`);
const only = process.argv[3] || 'buildings_main';
const arguments_png = (s) => s.name.includes('(');
const OUT = path.resolve(here, '..', palette); // build/ lives inside rms-assets/, next to warehouse_blue/
const TMP = path.join(here, '.render');

const GROUPS = {
  characters: {
    folder: 'characters', preview: 'characters.png', title: 'Characters · Warehouse blue', cols: 3,
    items: Object.entries(CHARACTERS).map(([name, c]) => ({ s: { name, label: c.label, character: true }, build: () => buildCharacter(name, { standalone: true }) })),
  },
  zones_loading: {
    folder: 'zones', preview: 'zones.png', title: 'Zones · Warehouse blue', cols: 3,
    items: [
      { s: { name: 'zone_general', zone: true, label: 'General zone', dims: '8 × 6 m' }, build: () => buildGeneralZone() },
      { s: { name: 'zone_restricted', zone: true, label: 'Restricted zone · barrier posts', dims: '8 × 6 m' }, build: () => buildRestrictedZone() },
      { s: { name: 'zone_private', zone: true, label: 'Private zone · frosted 60%', dims: '6 × 2.6 × 5 m' }, build: () => buildPrivateZone() },
      ...ZONE_LIST.map((z) => ({ s: { ...z, zone: true, dims: '8 × 6 m' }, build: () => buildZone(z.type) })),
    ],
  },
  doors: {
    folder: 'doors', preview: 'doors.png', title: 'Doors · Warehouse blue', cols: 2,
    items: DOOR_LIST.map((d) => ({ s: d, build: () => buildDoor(d.name), decorate: doorPreviewContext })),
  },
  vehicles: {
    folder: 'vehicles', preview: 'vehicles.png', title: 'Vehicles · Warehouse blue', cols: 2,
    items: [
      { s: { name: 'truck' }, build: () => buildTruck() },
      { s: { name: 'truck_with_driver' }, build: () => buildTruck({ withDriver: true }), extraViews: [{ tag: 'driver view', yaw: 0.0, pitch: 0.12 }] },
      { s: { name: 'forklift' }, build: () => buildForklift() },
      { s: { name: 'forklift_with_operator' }, build: () => buildForklift({ withOperator: true }), extraViews: [{ tag: 'operator view', yaw: 1.2, pitch: 0.22 }] },
    ],
  },
  buildings: {
    folder: 'buildings', preview: 'buildings.png', title: 'Buildings · Warehouse blue', cols: 2,
    items: [
      ...SAMPLE_BUILDINGS.slice(0, 2).map((b) => ({ s: { ...b, bld: true, label: b.label.replace(' (done, new doors)', '') }, build: () => buildGenericWarehouse(b) })),
      ...Object.entries(OFFICE_DESIGNS).map(([name, d]) => ({ s: { name, label: `${d.label} · file holds 5 floors`, bld: true }, build: () => buildOfficeDesign(name),
        extraViews: [{ tag: 'shown at 2 floors', yaw: -0.65, floors: 2 }] })),
    ],
  },
  ground: {
    folder: 'ground', preview: 'ground.png', title: 'Ground · Warehouse blue', cols: 2,
    items: GROUND_LIST.map((d) => ({
      s: { name: d.name, label: d.label, bld: true }, build: () => buildGround(d.name),
      decorate: d.name.startsWith('parking_bay') ? (root) => { const { root: t } = buildTruck(); t.position.set(0, 0.02, 0.5 + 5.6); root.add(t); }
        : d.name === 'parking_general' || d.name === 'road_crosswalk' ? (root) => { const { root: w } = buildCharacter('warehouse_staff'); w.position.set(0.3, 0.05, d.name === 'road_crosswalk' ? -4.2 : 3.4); root.add(w); } : null,
    })),
  },
  props: {
    folder: 'props', preview: 'props.png', title: 'Props · Warehouse blue', cols: 4,
    items: Object.entries(PROPS).map(([name, d]) => ({ s: { name, label: d.label, bld: true }, build: () => buildProp(name) })),
  },
  nature: {
    folder: 'nature', preview: 'nature.png', title: 'Nature · Warehouse blue', cols: 3,
    items: Object.entries(NATURE).map(([name, d]) => ({ s: { name, label: d.label, bld: true }, build: () => buildNature(name) })),
  },
  structures: {
    folder: 'structures', preview: 'structures.png', title: 'Structures · Warehouse blue', cols: 2,
    items: [{ s: { name: 'gate_guardhouse', label: 'Gate guardhouse · barrier closed', bld: true }, build: () => buildGateGuardhouse(),
      extraViews: [{ tag: 'barrier open', yaw: -0.65, open: true }] }],
  },
  rooms: {
    folder: 'rooms', preview: 'rooms.png', title: 'Room partitions · Warehouse blue', cols: 2,
    items: [
      { s: { name: 'room_partition', label: 'Default 8 × 6 m, 3 m walls, one single door', bld: true }, build: () => buildRoom(),
        decorate: (root) => { const { root: w } = buildCharacter('office_staff'); w.position.set(1.5, 0, 0.5); root.add(w); } },
      { s: { name: 'room_partition (3 rooms, any size)', label: 'Office 8×6, comfort room 4×3 with privacy zone, store 6×6 · shared walls', bld: true }, png: true,
        build: () => {
          const r = new THREE.Group();
          const a = buildRoom({ name: 'office', width: 8, depth: 6, doors: [{ wall: 'front', at: 1.5, type: 'door_double' }] }); a.position.set(-5, 0, 0); r.add(a);
          const b = buildRoom({ name: 'cr', width: 4, depth: 3, skip: ['left', 'right'], doors: [{ wall: 'front', at: 0.6, type: 'door_single' }] }); b.position.set(1, 0, 1.5); r.add(b);
          const pz = buildPZ(3.7, 2.6, 2.7); pz.position.set(1, 0, 1.5); r.add(pz);
          const c = buildRoom({ name: 'store', width: 6, depth: 6, skip: [], doors: [{ wall: 'right', at: 1, type: 'door_medium' }] }); c.position.set(6, 0, 0); r.add(c);
          for (const [k, x, z] of [['office_staff', -6, 0], ['warehouse_staff', 7, 1]]) { const { root: w } = buildCharacter(k); w.position.set(x, 0, z); r.add(w); }
          return r;
        } },
    ],
  },
  furniture_warehouse: {
    folder: 'furniture_warehouse', preview: 'furniture_warehouse.png', title: 'Warehouse furniture · Warehouse blue', cols: 4,
    items: Object.entries(WAREHOUSE_FURNITURE).map(([name, d]) => ({ s: { name, label: d.label, bld: true }, build: () => buildWarehouseFurniture(name),
      decorate: d.wall ? (root) => { const w = new THREE.Group(); w.name = 'PreviewWall'; const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.1), mat('wall')); m.position.set(0, 1.3, -0.05); w.add(m); root.add(w); } : null })),
  },
  furniture_office: {
    folder: 'furniture_office', preview: 'furniture_office.png', title: 'Office furniture · Warehouse blue', cols: 4,
    items: Object.entries(OFFICE_FURNITURE).map(([name, d]) => ({ s: { name, label: d.label, bld: true }, build: () => buildFurniture('furniture_office', name) })),
  },
  furniture_outdoor: {
    folder: 'furniture_outdoor', preview: 'furniture_outdoor.png', title: 'Outdoor furniture · Warehouse blue', cols: 4,
    items: Object.entries(OUTDOOR_FURNITURE).map(([name, d]) => ({ s: { name, label: d.label, bld: true }, build: () => buildFurniture('furniture_outdoor', name) })),
  },
  zone_cold: {
    folder: 'zones', preview: 'zone_cold.png', title: 'Cold zone · Warehouse blue', cols: 2,
    items: [{ s: { name: 'zone_cold', label: 'Cold zone 8 × 6 m', bld: true }, build: () => buildColdZone() }],
  },
  offices_review: {
    folder: 'buildings', preview: 'offices.png', title: 'Office & admin buildings · stack 1–5 floors (PNG review)', cols: 3, pngOnly: true,
    items: Object.entries(OFFICE_DESIGNS).flatMap(([name, d]) => [1, 3, 5].map((f) => ({
      s: { name: `${name} · ${f} floor${f > 1 ? 's' : ''}`, label: d.label, bld: true }, build: () => buildOfficeDesign(name, { show: f }) }))),
  },
  zone_cold_review: {
    folder: 'zones', preview: 'zone_cold.png', title: 'Cold zone · Warehouse blue (PNG review)', cols: 2, pngOnly: true,
    items: [
      { s: { name: 'zone_cold', label: 'Cold zone 8 × 6 m', bld: true }, build: () => buildColdZone() },
      { s: { name: 'zone_cold in warehouse_end_doors', label: '12 × 10 m cold area at the back, roof hidden', bld: true },
        build: () => { const r = new THREE.Group(); const w = buildGenericWarehouse(SAMPLE_BUILDINGS[1]); r.add(w); const z = buildColdZone(12, 10); z.position.set(0, 0.16, -12); r.add(z); return r; },
        views: [{ tag: '', yaw: -0.65, hideRoof: true }] },
    ],
  },
  buildings_review: {
    folder: 'buildings', preview: 'buildings.png', title: 'Buildings · Warehouse blue (PNG review)', cols: 3, pngOnly: true,
    items: [
      ...SAMPLE_BUILDINGS.map((b) => ({ s: { ...b, bld: true }, build: () => buildGenericWarehouse(b),
        extraViews: b.mezzanine ? [{ tag: 'roof hidden', yaw: -0.65, hideRoof: true }] : b.condenser === '-x' ? [{ tag: 'back', yaw: -0.65 + Math.PI }] : [] })),
      ...OFFICES.map((o) => ({ s: { ...o, bld: true }, build: () => buildOffice(o) })),
    ],
  },
  buildings_generic: {
    folder: 'buildings', preview: 'buildings_generic.png', title: 'Generic warehouses · Warehouse blue', cols: 2,
    views: [{ tag: 'front', yaw: -0.65 }, { tag: 'back', yaw: -0.65 + Math.PI }],
    items: GENERIC_WAREHOUSES.map((s) => ({ s, build: () => buildGenericWarehouse(s) })),
  },
  buildings_main: { folder: 'buildings', preview: 'buildings.png', title: 'Buildings · Warehouse blue', cols: 2, items: MAIN_WAREHOUSES.map((s) => ({ s, build: () => buildWarehouse(s) })) },
};

const g = GROUPS[only];
if (!g) throw new Error(`unknown group ${only}`);
const cards = [];
for (const { s, build, extraViews = [], decorate, views: itemViews } of g.items) {
  const built = build(); if (g.items.find((it) => it.s === s)?.png) built.png = true;
  const root = built.root || built, clips = built.clips || [];
  const tris = triCount(root);
  const file = path.join(OUT, g.folder, `${s.name}.glb`);
  const bytes = g.pngOnly || built.png || arguments_png(s) ? 0 : await exportGLB(root, file, clips);
  if (!root.userData.sizeMeters) { const b = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()); root.userData.sizeMeters = [b.x, b.y, b.z].map((v) => +v.toFixed(2)); }
  const [x, y, z] = root.userData.sizeMeters;
  if (decorate) decorate(root);
  const extra = s.bld ? `${tris.toLocaleString()} tris` : s.character ? `${s.label} · ${tris} tris · clips: ${clips.map((c) => c.name).join(', ')}` : s.zone ? `${s.dims} · ${tris} tris · ${s.label}` : s.w ? `opening ${s.w}×${s.h} m · ${tris} tris` : !s.bigDoors && !s.docks ? [root.userData.driver && 'driver seated', root.userData.operator && 'operator seated + pallet', clips.length ? `clips: ${clips.map((c) => c.name).join(', ')}` : 'no clips'].filter(Boolean).join(' · ') : s.bigDoors ? `${s.bigDoors.length} roll-up doors · ${s.pDoors.length} personnel doors`
    : [`${s.docks} docks`, s.office ? `office ${s.office.w}×${s.office.d}, ${s.office.floors} fl` : null].filter(Boolean).join(' · ');
  for (const v of [...(itemViews || g.views || [{ tag: '', yaw: -0.65 }]), ...extraViews]) {
    const png = path.join(TMP, `${s.name.replace(/\W+/g, '_')}${v.tag ? '_' + v.tag.replace(/\W+/g, '_') : ''}.png`);
    const hidden = [];
    if (v.hideRoof) root.traverse((o) => { if (o.isMesh) { let p = o; while (p && p !== root) { if (/Roof/.test(p.name)) { o.visible = false; hidden.push(o); break; } p = p.parent; } } });
    if (v.floors) applyFloors(root, v.floors, MAX_FLOORS);
    const armNode = v.open ? root.getObjectByName('BarrierArm') : null; if (armNode) armNode.rotation.z = 1.45;
    renderPNG(root, png, { width: 1100, height: 720, yaw: v.yaw, pitch: v.pitch ?? 0.48 });
    if (v.floors) applyFloors(root, MAX_FLOORS, MAX_FLOORS);
    if (armNode) armNode.rotation.z = 0;
    hidden.forEach((o) => { o.visible = true; });
    cards.push({ png, label: s.name + (v.tag ? ` (${v.tag})` : ''), sub: s.bld ? `${s.label} · ${x} × ${y} × ${z} m · ${extra}` : s.zone || s.character ? `${s.character ? `${y} m tall · ` : ''}${extra}` : s.w ? `${s.label} · ${extra}` : `${x} × ${y} × ${z} m · ${tris.toLocaleString()} tris · ${extra}` });
  }
  console.log(`${s.name}: ${tris} tris, ${meshCount(root)} meshes, ${bytes} bytes, size ${root.userData.sizeMeters}`);
}
const spec = path.join(TMP, `${only}.json`);
fs.writeFileSync(spec, JSON.stringify({ title: g.title, cols: g.cols, cards, out: path.join(OUT, 'previews', g.preview) }));
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'), [path.join(here, 'compose.py'), spec], { stdio: 'inherit' });
