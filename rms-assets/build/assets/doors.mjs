// General door kit for warehouses and other configurable buildings: one simple style, four sizes.
// Origin: base center of the opening on the wall's outer face (z = 0 is the wall surface), front +Z, y = 0 at ground.
import * as THREE from 'three';
import { box, quad, finalize, PALETTE_ID } from '../lib.mjs';
import { buildCharacter } from './characters.mjs';

const DOORS = [
  { name: 'door_large', label: 'Large door (vehicles)', w: 5, h: 5, slats: true },
  { name: 'door_medium', label: 'Medium door (forklifts)', w: 3, h: 3, slats: true },
  { name: 'door_single', label: 'Single door (people)', w: 1, h: 2.2, leaves: 1 },
  { name: 'door_double', label: 'Double door (entrance)', w: 1.8, h: 2.4, leaves: 2 },
];
export const DOOR_LIST = DOORS;

export function buildDoor(name, { canopy = true } = {}) {
  const d = DOORS.find((x) => x.name === name);
  const { w, h } = d, F = 0.12;
  const root = new THREE.Group(); root.name = name;
  box(root, 'wall_plinth', w + 2 * F, h + F, 0.03, 0, 0, 0.015);          // frame
  box(root, 'door', w, h, 0.05, 0, 0, 0.05);                              // panel
  if (d.slats) {
    const n = Math.round(h / 0.7);
    for (let k = 1; k < n; k++) quad(root, 'door_slat', w - 0.1, 0.05, 0, (h * k) / n, 0.076, '+z');
  } else {
    const lw = w / d.leaves;
    for (let i = 0; i < d.leaves; i++) {
      const x = -w / 2 + lw * (i + 0.5);
      quad(root, 'glass', lw * 0.45, 0.6, x, h * 0.72, 0.076, '+z');       // small window
      box(root, 'steel', 0.04, 0.04, 0.06, x + (d.leaves === 1 ? 0.35 : (i ? -0.32 : 0.32)) * (lw / 0.9), 1.0, 0.1);
    }
    if (d.leaves === 2) quad(root, 'door_slat', 0.03, h, 0, h / 2, 0.076, '+z');
  }
  const cw = w + 0.6, cd = Math.min(1.4, 0.5 + w * 0.15);
  if (canopy) box(root, 'roof_ridge', cw, 0.12, cd, 0, h + F + 0.1, cd / 2);          // canopy (skipped on interior doors)
  const ap = new THREE.Object3D(); ap.name = 'AccessPoint'; ap.position.set(0, 0, 1.0); root.add(ap);

  finalize(root);
  root.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = {
    category: 'doors', name, palette: PALETTE_ID, version: '1.0', sizeMeters: [s.x, s.y, s.z].map((v) => +v.toFixed(2)),
    opening: [w, h], slotWidth: +(w + 1).toFixed(2), mount: 'wall_face', role: 'general',
  };
  return root;
}

// Preview only (not exported): a wall piece behind the door and a worker for scale.
export function doorPreviewContext(root) {
  const d = DOORS.find((x) => x.name === root.name);
  const g = new THREE.Group(); g.name = 'PreviewContext';
  const W = d.w + 3, H = Math.max(4, d.h + 1.5);
  box(g, 'wall', W, H, 0.3, 0, 0, -0.15);
  box(g, 'wall_plinth', W, 0.9, 0.04, 0, 0, 0.002);
  box(g, 'road', W + 1, 0.04, 3, 0, -0.04, 1.5);
  finalize(g);
  const { root: worker } = buildCharacter('warehouse_staff');
  worker.position.set(d.w / 2 + 0.9, 0, 0.6); worker.rotation.y = -0.5;
  g.add(worker);
  root.add(g);
}
