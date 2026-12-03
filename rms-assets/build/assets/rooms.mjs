// Room partitions: walls that follow the room drawn in the editor, with door openings.
// buildRoom({ width, depth, height, doors: [{ wall, at, type }], skip: ['left', ...] })
//   wall: 'front' (+Z) | 'back' (-Z) | 'left' (-X) | 'right' (+X); at = offset from the wall centre (m)
//   skip: walls not built because a neighbouring room already has them (shared walls).
import * as THREE from 'three';
import { group, box, finalize, PALETTE_ID } from '../lib.mjs';
import { buildDoor, DOOR_LIST } from './doors.mjs';

const T = 0.15, PL = 0.3;

export function buildRoom({ width = 8, depth = 6, height = 3, doors = [{ wall: 'front', at: 0, type: 'door_single' }], skip = [], name = 'room_partition' } = {}) {
  const root = new THREE.Group(); root.name = name;
  const walls = group(root, 'Walls');            // hide or fade this group in the monitor
  const doorG = group(root, 'Doors');
  const W = width, D = depth, H = height;
  const defs = {
    front: { len: W, axis: 'x', c: [0, D / 2 - T / 2], rot: 0 },
    back: { len: W, axis: 'x', c: [0, -D / 2 + T / 2], rot: Math.PI },
    left: { len: D - 2 * T, axis: 'z', c: [-W / 2 + T / 2, 0], rot: -Math.PI / 2 },
    right: { len: D - 2 * T, axis: 'z', c: [W / 2 - T / 2, 0], rot: Math.PI / 2 },
  };
  const seg = (def, a0, a1, y0, y1) => {      // wall piece from a0 to a1 along the wall, y0..y1
    if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return;
    const m = (a0 + a1) / 2, l = a1 - a0, [cx, cz] = def.c;
    const [x, z, sx, sz] = def.axis === 'x' ? [cx + m, cz, l, T] : [cx, cz + m, T, l];
    box(walls, 'wall', sx, y1 - y0, sz, x, y0, z);
    if (y0 < PL) box(walls, 'wall_plinth', sx + (def.axis === 'z' ? 0.02 : 0), Math.min(PL, y1) - y0, sz + (def.axis === 'x' ? 0.02 : 0), x, y0, z);
    if (y1 >= H - 0.001) box(walls, 'roof_light', sx + (def.axis === 'z' ? 0.03 : 0), 0.04, sz + (def.axis === 'x' ? 0.03 : 0), x, H, z);
  };
  for (const [key, def] of Object.entries(defs)) {
    if (skip.includes(key)) continue;
    const ops = doors.filter((d) => d.wall === key).map((d) => {
      const dd = DOOR_LIST.find((x) => x.name === d.type);
      return { a0: d.at - dd.w / 2, a1: d.at + dd.w / 2, h: dd.h, d };
    }).sort((p, q) => p.a0 - q.a0);
    let a = -def.len / 2;
    for (const o of ops) {
      seg(def, a, o.a0, 0, H);                  // wall up to the opening
      seg(def, o.a0, o.a1, o.h + 0.12, H);      // header above the door
      a = o.a1;
      // door leaf sits in the opening, facing out of the room
      const g = group(doorG, `Door_${doorG.children.length + 1}`);
      const [cx, cz] = def.c;
      g.position.set(def.axis === 'x' ? cx + (key === 'front' ? o.d.at : -o.d.at) : cx, 0, def.axis === 'z' ? cz + (key === 'right' ? -o.d.at : o.d.at) : cz);
      g.rotation.y = def.rot;
      const leaf = buildDoor(o.d.type, { canopy: false }); leaf.position.z = -0.05; g.add(leaf);
      g.userData = { type: o.d.type, wall: key, at: o.d.at };
    }
    seg(def, a, def.len / 2, 0, H);
  }
  finalize(root);
  root.userData = {
    category: 'rooms', name, palette: PALETTE_ID, version: '1.0', sizeMeters: [W, H + 0.04, D],
    width: W, depth: D, wallHeight: H, wallThickness: T, doors: doors.map((d) => ({ ...d })), skip,
    note: 'Generated at any size by buildRoom(); hide or fade the Walls group to see people inside.',
  };
  return root;
}

// Wall runs for a whole floor plan: the same wall style as buildRoom, but built from merged,
// axis-aligned segments (so walls two rooms share appear once and partial overlaps work).
//   walls: [[[x0, z0], [x1, z1]], ...]  wall centre lines, in metres, x0 <= x1 and z0 <= z1
//   headers: [{ a: [x, z], b: [x, z], h }]  door gaps that get a header above the door height h
// Returns a group named 'Walls' in the caller's coordinates (y = 0 at the floor).
export function buildWallRuns(walls, { height = 3, headers = [], name = 'wall_runs' } = {}) {
  const root = new THREE.Group(); root.name = name;
  const g = group(root, 'Walls');
  const H = height;
  const piece = (a, b, y0, y1, horiz) => {
    if (y1 - y0 < 0.01) return;
    const len = horiz ? b[0] - a[0] : b[1] - a[1];
    // Horizontal runs reach past their ends to close the corners; vertical runs stop short.
    const along = horiz ? len + T : Math.max(0.02, len - T);
    const [sx, sz] = horiz ? [along, T] : [T, along];
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    box(g, 'wall', sx, y1 - y0, sz, x, y0, z);
    if (y0 < PL) box(g, 'wall_plinth', sx + (horiz ? 0 : 0.02), Math.min(PL, y1) - y0, sz + (horiz ? 0.02 : 0), x, y0, z);
    if (y1 >= H - 0.001) box(g, 'roof_light', sx + (horiz ? 0 : 0.03), 0.04, sz + (horiz ? 0.03 : 0), x, H, z);
  };
  for (const [a, b] of walls) piece(a, b, 0, H, a[1] === b[1]);
  for (const { a, b, h } of headers) {
    const horiz = a[1] === b[1];
    // a header spans the gap exactly, so trim the corner allowance back off
    const [a2, b2] = horiz ? [[a[0] + T / 2, a[1]], [b[0] - T / 2, b[1]]] : [[a[0], a[1] - T / 2], [b[0], b[1] + T / 2]];
    piece(a2, b2, h + 0.12, H, horiz);
  }
  finalize(root);
  root.userData = { category: 'rooms', name, palette: PALETTE_ID, version: '1.0', wallHeight: H, wallThickness: T };
  return root;
}
