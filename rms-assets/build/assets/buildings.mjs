// Main warehouses: hollow shells with Roof, Floor_n and DockDoor_n groups (docks on the +Z face).
import * as THREE from 'three';
import { group, box, quad, discZ, cylY, ribZ, finalize, recenter, PALETTE_ID } from '../lib.mjs';

const T = 0.3;        // wall thickness
const FH = 1.2;       // dock-height warehouse floor
const PLINTH = 0.9;
const DOCK_PITCH = 4.5;
const FLOOR_H = 3.6;  // office storey

export const MAIN_WAREHOUSES = [
  { name: 'warehouse_small', label: 'Warehouse small', W: 18, D: 12, H: 5, docks: 2 },
  { name: 'warehouse_medium', label: 'Warehouse medium', W: 36, D: 22, H: 7, docks: 5, office: { w: 8, d: 8, floors: 1 } },
  { name: 'warehouse_large', label: 'Warehouse large', W: 64, D: 36, H: 9, docks: 10, skylights: true, office: { w: 12, d: 10, floors: 2 } },
  { name: 'warehouse_crossdock', label: 'Warehouse cross-dock', W: 80, D: 24, H: 7, docks: 16 },
];

export function buildWarehouse(s) {
  const { W, D, H } = s;
  const root = new THREE.Group(); root.name = s.name;
  const shell = group(root, 'Shell');
  const floor1 = group(root, 'Floor_1');
  const roof = group(root, 'Roof');
  const zf = D / 2; // front face

  // --- Floor slab (dock height) ---
  box(floor1, 'floor', W - 2 * T, FH, D - 2 * T, 0, 0, 0);

  // --- Walls ---
  box(shell, 'wall', W, H, T, 0, 0, zf - T / 2);
  box(shell, 'wall', W, H, T, 0, 0, -zf + T / 2);
  box(shell, 'wall', T, H, D - 2 * T, W / 2 - T / 2, 0, 0);
  box(shell, 'wall', T, H, D - 2 * T, -W / 2 + T / 2, 0, 0);
  // plinth band (proud 4 cm)
  const P = 0.04;
  box(shell, 'wall_plinth', W + 2 * P, PLINTH, P, 0, 0, zf + P / 2);
  box(shell, 'wall_plinth', W + 2 * P, PLINTH, P, 0, 0, -zf - P / 2);
  box(shell, 'wall_plinth', P, PLINTH, D, W / 2 + P / 2, 0, 0);
  box(shell, 'wall_plinth', P, PLINTH, D, -W / 2 - P / 2, 0, 0);
  // parapet caps (pale tint)
  const C = T + 0.08, CH = 0.12;
  box(shell, 'roof_light', W + 0.08, CH, C, 0, H, zf - T / 2);
  box(shell, 'roof_light', W + 0.08, CH, C, 0, H, -zf + T / 2);
  box(shell, 'roof_light', C, CH, D - 2 * T, W / 2 - T / 2, H, 0);
  box(shell, 'roof_light', C, CH, D - 2 * T, -W / 2 + T / 2, H, 0);

  // wall seams on back and sides
  const seamH = H - PLINTH - 0.3, seamY = PLINTH + seamH / 2;
  for (let x = -W / 2 + 4; x < W / 2 - 1; x += 4) quad(shell, 'wall_seam', 0.07, seamH, x, seamY, -zf - 0.005, '-z');
  const officeD = s.office ? s.office.d : 0;
  for (let z = -D / 2 + 4; z < D / 2 - 1; z += 4) {
    quad(shell, 'wall_seam', 0.07, seamH, -W / 2 - 0.005, seamY, z, '-x');
    if (!s.office || z < zf - officeD - 0.2) quad(shell, 'wall_seam', 0.07, seamH, W / 2 + 0.005, seamY, z, '+x');
  }

  // --- Ribbon windows on both long sides (±X) ---
  const winH = H >= 7 ? 1.2 : 0.9, winY = H - 1.0 - winH / 2;
  const ribbon = (sideX, z0, z1, facing) => {
    const len = z1 - z0, zc = (z0 + z1) / 2, sgn = Math.sign(sideX);
    box(shell, 'wall_plinth', 0.06, winH + 0.16, len + 0.16, sideX + sgn * 0.03, winY - winH / 2 - 0.08, zc);
    box(shell, 'glass', 0.05, winH, len, sideX + sgn * 0.085, winY - winH / 2, zc);
    for (let z = z0 + 2.5; z < z1 - 0.5; z += 2.5) quad(shell, 'white', 0.07, winH, sideX + sgn * 0.112, winY, z, facing);
  };
  ribbon(-W / 2, -D / 2 + 2, D / 2 - 2, '-x');
  const rEnd = s.office && s.office.floors * FLOOR_H + 0.6 > winY - winH / 2 ? zf - officeD - 1.5 : D / 2 - 2;
  if (rEnd - (-D / 2 + 2) > 3) ribbon(W / 2, -D / 2 + 2, rEnd, '+x');

  // --- Dock doors on +Z ---
  const doorW = 3.0, doorH = Math.min(3.0, H - FH - 1.0), doorTop = FH + doorH;
  const span = s.docks * DOCK_PITCH, regionL = -W / 2 + 1, regionR = W / 2 - 3.6;
  const firstX = (regionL + regionR) / 2 - span / 2 + DOCK_PITCH / 2;
  for (let i = 0; i < s.docks; i++) {
    const x = firstX + i * DOCK_PITCH;
    const g = group(root, `DockDoor_${i + 1}`);
    g.position.set(x, 0, zf);
    g.userData = { dock: i + 1 };
    quad(g, 'wall_plinth', doorW + 0.3, doorH + 0.15, 0, FH + (doorH + 0.15) / 2, 0.005, '+z'); // frame
    box(g, 'door', doorW, doorH, 0.06, 0, FH, 0.03);
    for (let k = 1; k <= 4; k++) quad(g, 'door_slat', doorW - 0.1, 0.05, 0, FH + (doorH * k) / 5, 0.062, '+z');
    box(g, 'steel', doorW - 0.6, 0.06, 0.45, 0, FH - 0.06, 0.225);           // leveler lip
    box(g, 'dark', 0.25, 0.45, 0.16, -doorW / 2 + 0.15, FH - 0.5, 0.08 + P);  // bumpers
    box(g, 'dark', 0.25, 0.45, 0.16, doorW / 2 - 0.15, FH - 0.5, 0.08 + P);
    box(g, 'light_green', 0.16, 0.16, 0.08, doorW / 2 + 0.35, doorTop - 0.35, 0.04); // status light
    if (H > 6) box(g, 'roof_ridge', doorW + 0.8, 0.16, 1.4, 0, doorTop + 0.35, 0.7);  // canopy
    const dp = new THREE.Object3D(); dp.name = `DockPoint_${i + 1}`; dp.position.set(0, FH, 0.45);
    dp.userData = { dock: i + 1, facing: '+Z' };
    g.add(dp);
  }

  // --- Personnel door + logo disc (front, right end) ---
  const pdx = W / 2 - 1.8;
  box(shell, 'door', 1.0, 2.2, 0.07, pdx, 0, zf + 0.035);
  quad(shell, 'steel', 0.05, 0.22, pdx + 0.35, 1.05, zf + 0.072, '+z');
  box(shell, 'accent', 1.6, 0.1, 0.9, pdx, 2.55, zf + 0.45);
  const lr = Math.min(1.2, (H - 3.0) / 2 - 0.1), ly = H - 0.35 - lr;
  discZ(shell, 'accent', lr, 0.08, 16, pdx, ly, zf);
  discZ(shell, 'white', lr * 0.62, 0.03, 16, pdx, ly, zf + 0.08);
  box(shell, 'accent', lr * 0.5, lr * 0.32, 0.03, pdx, ly - lr * 0.28, zf + 0.09);   // little warehouse glyph
  ribZ(shell, 'accent', lr * 0.7, lr * 0.22, 0.03, pdx, ly + lr * 0.04, zf + 0.11 + 0.015);

  // --- Roof group: slab, ribs, skylights ---
  const roofTop = H - 0.45, iw = W - 2 * T, id = D - 2 * T;
  box(roof, 'roof', iw, 0.2, id, 0, roofTop - 0.2, 0);
  const ribPitch = 2.0, nRibs = Math.floor(iw / ribPitch);
  const skyEvery = s.skylights ? 4 : 0;
  for (let i = 0; i < nRibs; i++) {
    const x = -iw / 2 + ribPitch * (i + 0.5) + (iw - nRibs * ribPitch) / 2;
    if (skyEvery && i % skyEvery === 2) {
      box(roof, 'roof_light', 1.4, 0.14, id - 4, x, roofTop, 0);
      box(roof, 'glass', 1.1, 0.1, id - 4.4, x, roofTop + 0.14, 0);
    } else ribZ(roof, 'roof_ridge', 0.22, 0.12, id - 0.1, x, roofTop, 0);
  }

  // --- Attached office (+X side, flush with the front) ---
  let floors = 1;
  if (s.office) floors = addOffice(root, roof, s.office, W / 2, zf);

  finalize(root);
  const sizeMeters = recenter(root);
  root.userData = {
    category: 'buildings', name: s.name, palette: PALETTE_ID, sizeMeters, version: '1.0',
    floors, docks: s.docks, floorHeight: FH, footprint: [W, D], wallHeight: H,
    office: s.office ? { width: s.office.w, depth: s.office.d, floors: s.office.floors } : null,
  };
  return root;
}

function addOffice(root, roof, o, x0, zf) {
  const { w, d, floors } = o, t = 0.25;
  const cx = x0 + w / 2, cz = zf - d / 2, xr = x0 + w;
  const top = floors * FLOOR_H;
  for (let f = 0; f < floors; f++) {
    const g = root.getObjectByName(`Floor_${f + 1}`) || group(root, `Floor_${f + 1}`);
    const y0 = f * FLOOR_H;
    box(g, 'floor', w - t, 0.2, d - 2 * t, cx - t / 2, y0, cz);
    box(g, 'wall', w, FLOOR_H, t, cx, y0, zf - t / 2);
    box(g, 'wall', w, FLOOR_H, t, cx, y0, zf - d + t / 2);
    box(g, 'wall', t, FLOOR_H, d - 2 * t, xr - t / 2, y0, cz);
    // slab band at the top of each storey (proud 3 cm), plinth on the ground floor
    const bh = f === 0 ? PLINTH : 0.35, by = f === 0 ? 0 : y0 - 0.175;
    box(g, 'wall_plinth', w + 0.03, bh, 0.03, cx + 0.015, by, zf + 0.015);
    box(g, 'wall_plinth', w + 0.03, bh, 0.03, cx + 0.015, by, zf - d - 0.015);
    box(g, 'wall_plinth', 0.03, bh, d, xr + 0.015, by, cz);
    // window grid: 1.2 x 1.7 per 2 m module
    const wy = y0 + 0.95 + 0.85;
    const nF = Math.floor(w / 2), offF = (w - nF * 2) / 2;
    for (let i = 0; i < nF; i++) {
      const x = x0 + offF + 1 + i * 2;
      const isEntrance = f === 0 && i === Math.floor(nF / 2);
      if (!isEntrance) quad(g, 'glass', 1.2, 1.7, x, wy, zf + 0.035, '+z');
      quad(g, 'glass', 1.2, 1.7, x, wy, zf - d - 0.035, '-z');
    }
    const nS = Math.floor(d / 2), offS = (d - nS * 2) / 2;
    for (let i = 0; i < nS; i++) quad(g, 'glass', 1.2, 1.7, xr + 0.035, wy, zf - d + offS + 1 + i * 2, '+x');
    if (f === 0) {
      const ex = x0 + offF + 1 + Math.floor(nF / 2) * 2;
      box(g, 'glass', 1.8, 2.4, 0.06, ex, 0, zf + 0.03);
      quad(g, 'steel', 0.05, 2.4, ex, 1.2, zf + 0.062, '+z');
      box(g, 'accent', 3.0, 0.16, 1.6, ex, 2.75, zf + 0.8);
      box(g, 'accent', 3.0, 0.3, 0.06, ex, 2.75, zf + 1.6 - 0.03);
    }
  }
  // office roof (inside the Roof group): slab, parapet, cap, rooftop unit
  box(roof, 'roof', w - t, 0.2, d - 2 * t, cx - t / 2, top, cz);
  box(roof, 'wall', w, 0.6, t, cx, top, zf - t / 2);
  box(roof, 'wall', w, 0.6, t, cx, top, zf - d + t / 2);
  box(roof, 'wall', t, 0.6, d - 2 * t, xr - t / 2, top, cz);
  box(roof, 'roof_light', w + 0.06, 0.1, t + 0.06, cx, top + 0.6, zf - t / 2);
  box(roof, 'roof_light', w + 0.06, 0.1, t + 0.06, cx, top + 0.6, zf - d + t / 2);
  box(roof, 'roof_light', t + 0.06, 0.1, d - 2 * t, xr - t / 2, top + 0.6, cz);
  box(roof, 'wall_plinth', w + 0.03, 0.35, 0.03, cx + 0.015, top - 0.175, zf + 0.015);
  box(roof, 'wall_plinth', w + 0.03, 0.35, 0.03, cx + 0.015, top - 0.175, zf - d - 0.015);
  box(roof, 'wall_plinth', 0.03, 0.35, d, xr + 0.015, top - 0.175, cz);
  box(roof, 'hvac', 2.0, 1.0, 1.4, cx, top + 0.2, cz - 0.5);
  cylY(roof, 'fan', 0.45, 0.45, 0.06, 12, cx - 0.4, top + 1.2, cz - 0.5);
  cylY(roof, 'fan', 0.45, 0.45, 0.06, 12, cx + 0.5, top + 1.2, cz - 0.5);
  return floors;
}
