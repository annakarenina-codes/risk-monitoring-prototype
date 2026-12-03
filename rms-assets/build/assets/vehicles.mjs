// Truck and forklift, each with and without a seated character.
import * as THREE from 'three';
import { group, box, quad, discZ, cylY, extrudeXY, finalize, recenter, PALETTE_ID } from '../lib.mjs';
import { seatCharacter } from './characters.mjs';

function wheel(p, r, w, x, y, z, seg = 12) {
  const g = group(p, 'Wheel'); g.position.set(x, y, z); g.rotation.z = Math.PI / 2;
  cylY(g, 'tyre', r, r, w, seg, 0, -w / 2, 0);
  cylY(g, 'hub', r * 0.5, r * 0.5, w + 0.02, 8, 0, -(w + 0.02) / 2, 0);
}
function node(parent, name, x, y, z, userData = {}) {
  const n = new THREE.Object3D(); n.name = name; n.position.set(x, y, z); n.userData = userData; parent.add(n); return n;
}

// ---------------- Truck ----------------
// Spec coordinates are measured from the rear (rear at 0, cab front at 11.2); Z() converts to centered.
const Z = (r) => r - 5.6;
export function buildTruck({ withDriver = false } = {}) {
  const root = new THREE.Group(); root.name = withDriver ? 'truck_with_driver' : 'truck';
  const body = group(root, 'Body');
  const cab = group(root, 'Cab');
  const wheels = group(root, 'Wheels');

  // chassis + axles (chassis top meets the trailer floor)
  box(body, 'chassis', 1.8, 0.45, 11.2, 0, 0.55, 0);
  for (const r of [1.3, 2.5, 7.3, 10.0]) box(body, 'chassis', 2.0, 0.14, 0.14, 0, 0.41, Z(r));

  // trailer box 2.4 x 3.0 x 8.6 (base at 1.0 so the wheels clear it)
  const TB = 1.0, TH = 3.0, tz = Z(4.3);
  box(body, 'trailer', 2.4, TH, 8.6, 0, TB, tz);
  for (const s of [-1, 1]) {
    const f = s > 0 ? '+x' : '-x', x = s * 1.205;
    quad(body, 'cab', 8.6, 0.4, x, 1.55, tz, f);                       // stripe y 1.35-1.75
    quad(body, 'cab_light', 3.0, 1.3, x, 2.75, Z(5.2), f);              // logo panel
    const lg = group(body, 'Logo'); lg.position.set(s * 1.206, 2.75, Z(5.2)); lg.rotation.y = s * Math.PI / 2;
    discZ(lg, 'accent', 0.45, 0.02, 12, -0.9, 0, 0);
    discZ(lg, 'white', 0.24, 0.01, 12, -0.9, 0, 0.02);
    box(lg, 'accent', 1.3, 0.18, 0.01, 0.45, 0.12, 0);
    box(lg, 'accent', 0.9, 0.12, 0.01, 0.25, -0.18, 0);
    // side marker/underrun guard
    box(body, 'dark', 0.06, 0.12, 4.2, s * 1.12, 0.62, Z(5.0));
  }
  // rear doors
  const rz = Z(0) - 0.004;
  quad(body, 'steel', 0.04, TH - 0.1, 0, TB + TH / 2, rz, '-z');
  for (const x of [-0.85, -0.3, 0.3, 0.85]) quad(body, 'steel', 0.05, TH - 0.2, x, TB + TH / 2, rz - 0.002, '-z');
  for (const y of [1.4, 2.5, 3.6]) for (const x of [-1.15, 1.15]) quad(body, 'dark', 0.08, 0.16, x, y, rz - 0.003, '-z');
  quad(body, 'wall_plinth', 2.4, 0.08, 0, TB + TH - 0.04, rz - 0.001, '-z');
  box(body, 'dark', 2.3, 0.15, 0.12, 0, 0.5, Z(0) + 0.02);               // underrun bumper
  for (const x of [-0.95, 0.95]) box(body, 'safety_red', 0.3, 0.12, 0.04, x, 0.66, Z(0) - 0.03);
  // mudguards over the rear tandem and the drive axle
  for (const s of [-1, 1]) {
    box(body, 'dark', 0.34, 0.04, 2.4, s * 1.05, 0.98, Z(1.9));
  }

  // cab: hollow shell so the driver shows through the glass
  const c0 = Z(8.8), c1 = Z(11.2), cm = (c0 + c1) / 2;
  // lower body, floor at 1.35: front fascia and rear block reach down, wheel arch between them
  box(cab, 'cab', 2.4, 0.35, 2.4, 0, 1.0, cm);
  box(cab, 'cab', 2.4, 0.45, c1 - Z(10.55), 0, 0.55, (c1 + Z(10.55)) / 2);
  box(cab, 'cab', 2.4, 0.45, Z(9.45) - c0, 0, 0.55, (c0 + Z(9.45)) / 2);
  box(cab, 'dark', 2.3, 0.04, Z(10.55) - Z(9.45), 0, 0.97, Z(10.0));          // arch liner
  for (const s of [-1, 1]) {
    box(cab, 'cab', 0.08, 0.7, 2.4, s * 1.16, 1.35, cm);                // door panels up to the belt line
    box(cab, 'cab', 0.1, 0.85, 0.12, s * 1.15, 2.05, c1 - 0.06);        // A pillar
    box(cab, 'cab', 0.08, 0.85, 0.7, s * 1.16, 2.05, c0 + 0.35);        // rear quarter
    quad(cab, 'dark', 0.03, 1.3, s * 1.202, 1.7, c0 + 0.75, s > 0 ? '+x' : '-x');   // door seam
    box(cab, 'steel', 0.03, 0.04, 0.16, s * 1.215, 1.85, c0 + 0.95);   // handle
    box(cab, 'dark', 0.04, 0.04, 0.35, s * 1.3, 2.35, c1 - 0.22);      // mirror arm
    box(cab, 'dark', 0.06, 0.4, 0.14, s * 1.48, 2.15, c1 - 0.05);      // mirror
    box(cab, 'dark', 0.4, 0.12, 0.3, s * 1.0, 0.62, c0 + 0.45);        // step
  }
  box(cab, 'cab', 2.4, 0.7, 0.08, 0, 1.35, c1 - 0.04);                  // front wall under windshield
  box(cab, 'cab', 2.4, 1.7, 0.08, 0, 1.35, c0 + 0.04);                  // back wall
  box(cab, 'cab', 2.4, 0.15, 2.4, 0, 2.9, cm);                          // roof
  // roof fairing up to the trailer top
  const fair = group(cab, 'Fairing'); fair.rotation.y = Math.PI / 2;
  extrudeXY(fair, 'cab', [[-(c0 + 0.05), 3.05], [-(c0 + 1.5), 3.05], [-(c0 + 0.05), 3.85]], 2.2, -1.1);
  // glass (the only transparent part: lets the driver show)
  box(cab, 'glass', 2.2, 0.85, 0.03, 0, 2.05, c1 - 0.015);
  for (const s of [-1, 1]) box(cab, 'glass', 0.03, 0.85, 1.6, s * 1.17, 2.05, (c0 + 0.7 + c1 - 0.12) / 2);
  // front: grille, lights, bumper
  quad(cab, 'dark', 1.5, 0.55, 0, 1.05, c1 + 0.005, '+z');
  for (const y of [0.92, 1.05, 1.18]) quad(cab, 'steel', 1.4, 0.03, 0, y, c1 + 0.007, '+z');
  for (const s of [-1, 1]) { quad(cab, 'white', 0.34, 0.2, s * 0.92, 1.05, c1 + 0.006, '+z'); quad(cab, 'fork', 0.14, 0.1, s * 0.92, 0.88, c1 + 0.006, '+z'); }
  box(cab, 'dark', 2.45, 0.3, 0.16, 0, 0.45, c1 + 0.08);
  // fuel tank (right side) and battery box (left side)
  const ft = group(cab, 'FuelTank'); ft.position.set(-1.0, 0.78, Z(8.4)); ft.rotation.x = Math.PI / 2;
  cylY(ft, 'steel', 0.25, 0.25, 0.9, 10, 0, -0.45, 0);
  box(cab, 'dark', 0.35, 0.4, 0.7, 1.0, 0.55, Z(8.3));
  // interior: dashboard, seats, steering wheel
  box(cab, 'dark', 2.24, 0.3, 0.32, 0, 1.75, c1 - 0.24);
  const seatTop = 1.72, seatZ = cm - 0.25;
  for (const sx of [0.55, -0.55]) {
    box(cab, 'dark', 0.4, 0.22, 0.4, sx, 1.35, seatZ);
    box(cab, 'fabric', 0.55, 0.15, 0.5, sx, seatTop - 0.15, seatZ);
    box(cab, 'fabric', 0.55, 0.75, 0.12, sx, seatTop, seatZ - 0.3);
  }
  const sw = group(cab, 'SteeringWheel'); sw.position.set(0.55, 2.12, seatZ + 0.42); sw.rotation.x = -0.55;
  discZ(sw, 'dark', 0.2, 0.04, 10, 0, 0, 0);
  const col = group(cab, 'Column'); col.position.set(0.55, 2.0, seatZ + 0.62); col.rotation.x = -0.55 - Math.PI / 2;
  cylY(col, 'dark', 0.03, 0.03, 0.4, 6, 0, -0.2, 0);

  // wheels r 0.48 at z 1.3, 2.5, 7.3, 10.0
  for (const r of [1.3, 2.5, 7.3, 10.0]) for (const s of [-1, 1]) wheel(wheels, 0.48, 0.3, s * 1.05, 0.48, Z(r));

  node(root, 'DockPoint', 0, TB, Z(0), { note: 'rear of the trailer; align with a building DockPoint' });
  node(root, 'DriverSeat', 0.55, seatTop, seatZ);
  finalize(root, { glass: { opacity: 0.3 } });
  let clips = [];
  if (withDriver) clips = seatCharacter(cab, 'driver', 0.55, seatTop, seatZ);
  root.updateMatrixWorld(true);
  const sz = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = {
    category: 'vehicles', name: root.name, palette: PALETTE_ID, version: '1.0',
    sizeMeters: [sz.x, sz.y, sz.z].map((v) => +v.toFixed(2)), driver: withDriver ? 'driver' : null, rearZ: -5.6,
  };
  return { root, clips };
}

// ---------------- Forklift ----------------
function pallet(p, x, y, z) {
  for (const sx of [-0.5, 0, 0.5]) box(p, 'pallet', 0.14, 0.1, 1.2, x + sx, y, z);
  box(p, 'pallet', 1.2, 0.04, 1.2, x, y + 0.1, z);
}
function palletBoxes(p, x, y, z) {
  pallet(p, x, y, z);
  const y1 = y + 0.14;
  for (const [dx, dz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    box(p, 'box', 0.54, 0.42, 0.54, x + dx, y1, z + dz);
    box(p, 'box_top', 0.5, 0.005, 0.5, x + dx, y1 + 0.42, z + dz);
  }
  box(p, 'box', 1.12, 0.38, 0.54, x, y1 + 0.425, z);
  box(p, 'tape', 0.08, 0.005, 0.56, x, y1 + 0.805, z);
  box(p, 'tape', 1.14, 0.06, 0.005, x, y1 + 0.58, z + 0.272);
}

export function buildForklift({ withOperator = false } = {}) {
  const root = new THREE.Group(); root.name = withOperator ? 'forklift_with_operator' : 'forklift';
  const body = group(root, 'Body');
  const guard = group(root, 'Guard');
  const mast = group(root, 'Mast');
  const wheels = group(root, 'Wheels');

  // body 1.2 x 0.85 x 2.1 + counterweight
  box(body, 'fork', 1.2, 0.85, 2.1, 0, 0.25, 0);
  box(body, 'fork_dark', 1.24, 0.7, 0.42, 0, 0.3, -1.12);
  box(body, 'fork_dark', 1.1, 0.12, 0.3, 0, 1.0, -1.05);
  box(body, 'dark', 1.1, 0.04, 0.9, 0, 1.1, 0.5);                       // floor plate/top deck front
  quad(body, 'fork_dark', 1.0, 0.04, 0, 0.8, 1.051, '+z');
  for (const s of [-1, 1]) { quad(body, 'dark', 0.04, 0.5, s * 0.601, 0.7, -0.5, s > 0 ? '+x' : '-x'); box(body, 'dark', 0.06, 0.06, 0.06, s * 0.45, 0.95, -1.34); }
  for (const s of [-1, 1]) box(body, 'safety_red', 0.16, 0.08, 0.03, s * 0.42, 0.85, -1.345);
  // seat + back
  const seatTop = 1.24, seatZ = -0.25;
  box(body, 'dark', 0.55, 0.14, 0.5, 0, 1.1, seatZ);
  box(body, 'dark', 0.55, 0.55, 0.1, 0, seatTop, seatZ - 0.3);
  // dashboard + steering
  box(body, 'dark', 0.9, 0.3, 0.25, 0, 1.1, 0.82);
  const col = group(body, 'Column'); col.position.set(0, 1.4, 0.62); col.rotation.x = -0.5;
  cylY(col, 'dark', 0.03, 0.03, 0.35, 6, 0, -0.15, 0);
  const sw = group(body, 'SteeringWheel'); sw.position.set(0, 1.55, 0.52); sw.rotation.x = -0.9;
  discZ(sw, 'dark', 0.17, 0.035, 10, 0, 0, 0);

  // overhead guard: 4 posts + roof
  const GT = 2.45;
  for (const [sx, sz] of [[-0.55, -0.82], [0.55, -0.82], [-0.55, 0.78], [0.55, 0.78]]) box(guard, 'dark', 0.07, GT - 1.1, 0.07, sx, 1.1, sz);
  box(guard, 'dark', 1.2, 0.06, 1.72, 0, GT, -0.02);
  for (let z = -0.6; z <= 0.6; z += 0.3) box(guard, 'dark', 1.16, 0.04, 0.05, 0, GT - 0.04, z);
  cylY(guard, 'safety_red', 0.07, 0.08, 0.12, 8, 0.4, GT + 0.06, -0.7);       // beacon
  for (const s of [-1, 1]) quad(guard, 'white', 0.1, 0.08, s * 0.55, 2.2, 0.82, '+z');

  // mast rails 0.14 x 2.8
  for (const s of [-1, 1]) box(mast, 'steel', 0.14, 2.8, 0.12, s * 0.42, 0.12, 1.16);
  box(mast, 'steel', 0.98, 0.1, 0.1, 0, 2.82, 1.16);
  box(mast, 'steel', 0.98, 0.08, 0.1, 0, 0.6, 1.16);
  // Forks group (the app can raise it): carriage + 2 tines
  const forks = group(mast, 'Forks');
  box(forks, 'steel', 1.0, 0.55, 0.06, 0, 0.1, 1.25);
  for (const s of [-1, 1]) { box(forks, 'steel', 0.12, 0.05, 1.15, s * 0.3, 0.1, 1.86); box(forks, 'steel', 0.12, 0.5, 0.05, s * 0.3, 0.1, 1.305); }
  if (withOperator) palletBoxes(forks, 0, 0.15, 1.88);

  // wheels r 0.32
  for (const [z, w] of [[0.65, 0.26], [-0.75, 0.22]]) for (const s of [-1, 1]) wheel(wheels, 0.32, w, s * 0.5, 0.32, z, 10);

  node(root, 'OperatorSeat', 0, seatTop, seatZ);
  finalize(root);
  let clips = [];
  if (withOperator) clips = seatCharacter(body, 'warehouse_staff', 0, seatTop, seatZ);
  root.userData = {
    category: 'vehicles', name: root.name, palette: PALETTE_ID, version: '1.0',
    sizeMeters: recenter(root), operator: withOperator ? 'warehouse_staff' : null, load: withOperator ? 'pallet_boxes' : null,
  };
  return { root, clips };
}
