// Shared helpers: palette materials and geometry builders. Browser-safe (three.js only).
// Node-only pieces (GLB export, PNG previews, FileReader polyfill) are in lib-node.mjs.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PALETTE_ID = 'warehouse_blue';

// ---------- Palette (section 3) ----------
export const ROLES = {
  ground: '#EEF1F8', road: '#3F4656', curb: '#DCE5FA', floor: '#E6EBF5', concrete: '#E1DDD5', curb_stone: '#DDD9D1',
  wall: '#F4F6FB', wall_plinth: '#B8C8E2', wall_seam: '#DDE5F2',
  roof: '#5994F9', roof_ridge: '#3F67CD', roof_light: '#E3EAFF', bay_cold: '#5994F9',
  door: '#1753CC', door_slat: '#154DBF', rack_upright: '#1753CC',
  accent: '#2F5BE0', accent_light: '#E3EAFF', accent_soft: '#E3EAFF', cab: '#2F5BE0', cab_light: '#E3EAFF', fabric: '#2F5BE0',
  general_zone: '#E3EAFF', general_edge: '#B8C8E2',
  fork: '#F5B82E', fork_dark: '#E3A71F', helmet: '#F5B82E', safety_yellow: '#F5B82E', parking_line: '#F2D27A', bay_loading: '#CFF3D8', loading_mark: '#1E8A4C',
  beam: '#FF8246', bay_unloading: '#FFDDAB', unloading_mark: '#C26A00', cone: '#FF8246',
  box: '#E4C7A7', box_top: '#DABB98', tape: '#C9A47E', pallet: '#C3A692', wood: '#C3A692',
  tree: '#6AB38A', tree_light: '#88BE9E', tree_lighter: '#9CC7AD', pine: '#64A982', pine_mid: '#7BB292', pine_top: '#8DBA9F', lawn: '#E3F9ED',
  dark: '#2A3045', chassis: '#1B2340', tyre: '#1B2340', screen: '#1B2340', steel: '#8E97AD', hub: '#CDD2DB',
  crate: '#9DBEF9', crate_slot: '#819CCE',
  cold: '#D2E2FD', cold_seam: '#CADAF4', cold_wall: '#F7F9FB', cold_roof: '#E8EDF2', cold_door: '#EEF3F7', handle: '#9AA6B8', hvac: '#EEF1F5', fan: '#B9C3D0',
  restricted: '#EF9A9A', restricted_floor: '#FCE7E7', barrier_red: '#F29A9A', safety_red: '#E57373',
  glass: '#C9DAF8', white: '#FFFFFF', trailer: '#FFFFFF', private_zone: '#C7D0DC', wheel_stop: '#CBD1DA', light_green: '#86D3A0', first_aid: '#7FC8A9',
  trunk: '#C49C76', palm_trunk: '#C9A27E', palm_ring: '#BE966F', coconut: '#A3B86C', bloom: '#F7C1D2', soil: '#B48F6E',
  skin: '#F8D7C4', hair: '#3B3B3B', eyes: '#2E3442', reflective: '#F4F6F8', boots: '#565C6C', gloves: '#7C869A', badge: '#FFFFFF',
};
const TRANSPARENT = { private_zone: 0.6 };

// Character roles: default hex here, per-character colors are passed to finalize() as overrides.
Object.assign(ROLES, { shirt: '#2F5BE0', pants: '#1B2340', cap: '#1B2340', vest: '#F5B82E', belt: '#2A3045', jacket: '#1B2340', laptop: '#B9C3D0' });

const matCache = new Map();
// opts.opacity makes a transparent variant (depthWrite off), used only where the spec allows it.
export function mat(role, hex, opts = {}) {
  if (!ROLES[role]) throw new Error(`unknown role ${role}`);
  const color = hex || ROLES[role];
  const opacity = opts.opacity ?? TRANSPARENT[role];
  const key = `${role}|${color}|${opacity ?? 1}`;
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.85, metalness: 0, flatShading: true });
    if (opacity != null && opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
    m.name = role;
    matCache.set(key, m);
  }
  return matCache.get(key);
}

// ---------- Geometry accumulation ----------
// Parts are collected per (group, role) and merged into one mesh per role on finalize().
function push(target, role, geo) {
  if (!target.userData._parts) target.userData._parts = {};
  (target.userData._parts[role] ||= []).push(geo);
}
function prep(geo) {
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo.computeVertexNormals();
  return geo;
}
export function group(parent, name) { const g = new THREE.Group(); g.name = name; parent.add(g); return g; }

// Box with base at y0.
export function box(t, role, sx, sy, sz, x = 0, y0 = 0, z = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y0 + sy / 2, z); push(t, role, prep(g));
}
// Single-sided decal quad. facing: +x -x +z -z +y
export function quad(t, role, w, h, x, y, z, facing = '+z') {
  const g = new THREE.PlaneGeometry(w, h);
  if (facing === '+x') g.rotateY(Math.PI / 2);
  else if (facing === '-x') g.rotateY(-Math.PI / 2);
  else if (facing === '-z') g.rotateY(Math.PI);
  else if (facing === '+y') g.rotateX(-Math.PI / 2);
  g.translate(x, y, z); push(t, role, prep(g));
}
// Disc facing +Z (axis along Z), back face at z.
export function discZ(t, role, r, depth, seg, x, y, z) {
  const g = new THREE.CylinderGeometry(r, r, depth, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + depth / 2); push(t, role, prep(g));
}
export function cylY(t, role, rt, rb, h, seg, x, y0, z) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y0 + h / 2, z); push(t, role, prep(g));
}
// Triangular rib running along Z (roof ribs). 6 triangles.
export function ribZ(t, role, w, h, len, x, y0, zc) {
  const a = [-w / 2, 0, -len / 2], b = [w / 2, 0, -len / 2], c = [0, h, -len / 2];
  const a2 = [-w / 2, 0, len / 2], b2 = [w / 2, 0, len / 2], c2 = [0, h, len / 2];
  const tris = [a, a2, c2, a, c2, c, b, c, c2, b, c2, b2, a, c, b, a2, b2, c2];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.translate(x, y0, zc); push(t, role, prep(g));
}

// Any prepared geometry (already positioned).
export function addGeo(t, role, geo) { push(t, role, prep(geo)); }
// Polygon in the XY plane extruded along +Z from z0 by depth.
export function extrudeXY(t, role, pts, depth, z0 = 0) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, z0); push(t, role, prep(g));
}

// Single upward-facing triangle (points [x,y,z]).
export function tri(t, role, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const pts = ab[2] * ac[0] - ab[0] * ac[2] >= 0 ? [a, b, c] : [a, c, b];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  push(t, role, prep(g));
}

// overrides: { role: hex | { hex, opacity } }
export function finalize(root, overrides = {}) {
  const holders = [];
  root.traverse((o) => { if (o.userData._parts) holders.push(o); });
  for (const o of holders) {
    const parts = o.userData._parts; delete o.userData._parts;
    for (const role of Object.keys(parts)) {
      const ov = overrides[role];
      const m = new THREE.Mesh(mergeGeometries(parts[role], false), typeof ov === 'object' ? mat(role, ov.hex, ov) : mat(role, ov));
      m.name = `${o.name}_${role}`;
      o.add(m);
    }
  }
  return root;
}

export function triCount(root) {
  let n = 0; root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n;
}
export function meshCount(root) { let n = 0; root.traverse((o) => { if (o.isMesh) n++; }); return n; }

// Recenters the root's children so the base center of the bounding box is at the origin.
export function recenter(root) {
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(root);
  const c = bb.getCenter(new THREE.Vector3());
  for (const ch of root.children) { ch.position.x -= c.x; ch.position.z -= c.z; ch.position.y -= bb.min.y; }
  root.updateMatrixWorld(true);
  const bb2 = new THREE.Box3().setFromObject(root);
  const s = bb2.getSize(new THREE.Vector3());
  return [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)];
}
