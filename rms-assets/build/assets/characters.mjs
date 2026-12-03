// Shared low-poly character body (spec section 4) with Walk / Idle / Seated clips.
import * as THREE from 'three';
import { group, box, addGeo, finalize, PALETTE_ID } from '../lib.mjs';

// Per-role looks (spec section 4 table). `hold` arms keep a fixed pose in every clip.
export const CHARACTERS = {
  guard: {
    label: 'Guard', colors: { shirt: '#1B2340', pants: '#6B7391', cap: '#1B2340' },
    headwear: 'cap', chestBand: 'safety_yellow', radio: 'belt', collar: true,
  },
  warehouse_staff: {
    label: 'Warehouse staff', colors: { shirt: '#2F5BE0', pants: '#1B2340', vest: '#F5B82E' },
    headwear: 'hardhat', helmetRole: 'helmet', vest: true, vestBands: 'reflective', gloves: true,
  },
  office_staff: {
    label: 'Office staff', colors: { shirt: '#F4F6FB', pants: '#6B7391', hair: '#7A5230' },
    collar: true, lanyard: true,
  },
  supervisor: {
    label: 'Supervisor', colors: { shirt: '#2F5BE0', pants: '#6B7391', vest: '#F4F6FB', helmet: '#F4F6FB' },
    headwear: 'hardhat', vest: true, vestBands: 'accent', hold: { Arm_L: 'tablet' },
  },
  safety_officer: {
    label: 'Safety officer', colors: { shirt: '#2F5BE0', pants: '#1B2340', vest: '#6AB38A', helmet: '#F4F6FB', hair: '#7A5230' },
    headwear: 'hardhat', vest: true, vestBands: 'reflective', radio: 'chest',
  },
  admin: {
    label: 'Admin (user accounts)', colors: { shirt: '#F4F6FB', jacket: '#1B2340', pants: '#1B2340' },
    blazer: true, longSleeves: true, hold: { Arm_R: 'laptop' },
  },
  visitor: {
    label: 'Visitor', colors: { shirt: '#B89DEA', pants: '#6B7391', vest: '#E3EAFF', helmet: '#F4F6FB', accent: '#FF8246' },
    headwear: 'hardhat', vest: true,
  },
  contractor: {
    label: 'Contractor', colors: { shirt: '#C3A692', pants: '#C3A692', helmet: '#FF8246', belt: '#8A6A4A' },
    headwear: 'hardhat', longSleeves: true, zip: true, gloves: true, toolBelt: true,
  },
  driver: {
    label: 'Driver', colors: { shirt: '#2F5BE0', pants: '#1B2340', cap: '#2F5BE0' },
    longSleeves: true, headwear: 'cap', zip: true, phoneOnBelt: true,
  },
};

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 2, 6);
function put(t, role, geo, x, y, z, sx = 1, sy = 1, sz = 1) { geo.scale(sx, sy, sz); geo.translate(x, y, z); addGeo(t, role, geo); }

export const POSES = {
  stand: { leg: 0, arm: 0 },
  seated: { leg: -1.4, arm: -0.9 },
};
const ARM_REST = 0.06;
// Fixed arm poses for held items: [x, z] rotation.
const HOLD = { tablet: [-1.2, 0.1], laptop: [0, -0.22] };
const q = (x, z = 0, y = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

export function buildCharacter(key, { pose = 'stand', standalone = false } = {}) {
  const c = CHARACTERS[key];
  if (!c) throw new Error(`no character ${key}`);
  const root = new THREE.Group(); root.name = standalone ? key : `Character_${key}`;
  const longSleeves = c.longSleeves || c.blazer;
  const torsoRole = c.blazer ? 'jacket' : 'shirt';

  // --- legs ---
  for (const [name, sx] of [['Leg_L', 1], ['Leg_R', -1]]) {
    const leg = group(root, name); leg.position.set(sx * 0.105, 0.80, 0);
    put(leg, 'pants', capsule(0.085, 0.22), 0, -0.17, 0);
    put(leg, 'pants', capsule(0.075, 0.20), 0, -0.47, 0);
    box(leg, 'boots', 0.14, 0.11, 0.28, 0, -0.745 - 0.055, 0.035);
  }
  // --- hips ---
  const hips = group(root, 'Hips');
  box(hips, 'pants', 0.36, 0.16, 0.22, 0, 0.84 - 0.08, 0);
  box(hips, 'belt', 0.37, 0.04, 0.23, 0, 0.89, 0);
  if (c.phoneOnBelt) box(hips, 'screen', 0.06, 0.1, 0.03, -0.16, 0.8, 0.12);
  if (c.radio === 'belt') { box(hips, 'dark', 0.06, 0.11, 0.04, -0.17, 0.79, 0.11); box(hips, 'dark', 0.012, 0.08, 0.012, -0.185, 0.9, 0.11); }
  if (c.toolBelt) {
    box(hips, 'belt', 0.39, 0.06, 0.25, 0, 0.86, 0);
    box(hips, 'belt', 0.1, 0.13, 0.07, 0.17, 0.74, 0.1);
    box(hips, 'belt', 0.08, 0.11, 0.06, -0.17, 0.75, 0.1);
    box(hips, 'steel', 0.02, 0.1, 0.02, 0.15, 0.85, 0.12);
  }

  // --- torso ---
  const torso = group(root, 'Torso'); torso.position.y = 0.86;
  put(torso, torsoRole, new THREE.CylinderGeometry(0.20, 0.17, 0.52, 8), 0, 0.27, 0, 1, 1, 0.7);
  put(torso, 'skin', new THREE.CylinderGeometry(0.06, 0.065, 0.1, 6), 0, 0.56, 0);
  if (c.blazer) {
    box(torso, 'shirt', 0.11, 0.3, 0.02, 0, 0.22, 0.13);                  // shirt front in the open blazer
    box(torso, 'dark', 0.035, 0.22, 0.01, 0, 0.2, 0.142);                 // tie
  }
  if (c.collar || c.blazer) for (const s of [-1, 1]) box(torso, 'shirt', 0.07, 0.05, 0.03, s * 0.045, 0.5, 0.075);
  if (c.zip) box(torso, 'dark', 0.015, 0.42, 0.01, 0, 0.06, 0.137);
  if (c.chestBand) put(torso, c.chestBand, new THREE.CylinderGeometry(0.197, 0.19, 0.06, 8), 0, 0.36, 0, 1, 1, 0.72);
  if (c.vest) {
    put(torso, 'vest', new THREE.CylinderGeometry(0.214, 0.186, 0.42, 8), 0, 0.30, 0, 1, 1, 0.74);
    if (c.vestBands) for (const y of [0.12, 0.31]) put(torso, c.vestBands, new THREE.CylinderGeometry(0.217, 0.2, 0.04, 8), 0, y, 0, 1, 1, 0.75);
  }
  // ID badge with stripe, chest-left (+x is the character's left)
  const bz = c.vest ? 0.162 : 0.147;
  box(torso, 'badge', 0.07, 0.09, 0.01, 0.09, 0.30, bz);
  box(torso, 'accent', 0.07, 0.018, 0.012, 0.09, 0.39 - 0.018, bz);
  if (c.lanyard) { box(torso, 'accent', 0.012, 0.16, 0.01, 0.05, 0.4, 0.143); box(torso, 'accent', 0.012, 0.16, 0.01, 0.125, 0.4, 0.143); }
  if (c.radio === 'chest') { box(torso, 'dark', 0.06, 0.1, 0.04, -0.09, 0.3, bz + 0.02); box(torso, 'dark', 0.012, 0.07, 0.012, -0.105, 0.4, bz + 0.02); }

  // --- arms ---
  for (const [name, sx] of [['Arm_L', 1], ['Arm_R', -1]]) {
    const arm = group(torso, name); arm.position.set(sx * 0.245, 0.48, 0); arm.rotation.z = sx * ARM_REST;
    put(arm, torsoRole, capsule(0.066, 0.14), 0, -0.11, 0);
    put(arm, longSleeves ? torsoRole : 'skin', capsule(0.055, 0.16), 0, -0.31, 0);
    put(arm, c.gloves ? 'gloves' : 'skin', new THREE.IcosahedronGeometry(0.066, 0), 0, -0.47, 0);
    const item = c.hold?.[name];
    if (item === 'tablet') { box(arm, 'dark', 0.2, 0.27, 0.016, -0.03, -0.62, 0.075); box(arm, 'screen', 0.17, 0.23, 0.004, -0.03, -0.6, 0.084); }
    if (item === 'laptop') box(arm, 'laptop', 0.025, 0.24, 0.32, sx * -0.07, -0.42, 0.02);
  }

  // --- head ---
  const head = group(torso, 'Head'); head.position.y = 0.60;
  put(head, 'skin', new THREE.IcosahedronGeometry(0.165, 1), 0, 0.15, 0, 1, 1.05, 1);
  for (const sx of [-1, 1]) put(head, 'eyes', new THREE.IcosahedronGeometry(0.021, 0), sx * 0.058, 0.165, 0.152);
  put(head, 'hair', new THREE.SphereGeometry(0.172, 8, 5, Math.PI, Math.PI, 0, 2.0), 0, 0.16, -0.01);
  if (!c.headwear) put(head, 'hair', new THREE.SphereGeometry(0.175, 8, 4, 0, Math.PI * 2, 0, 1.15), 0, 0.165, -0.005);
  if (c.headwear === 'hardhat') {
    const r = c.helmetRole || 'helmet';
    put(head, r, new THREE.SphereGeometry(0.188, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.2, 0);
    put(head, r, new THREE.CylinderGeometry(0.215, 0.215, 0.02, 10), 0, 0.2, 0.01);
    box(head, r, 0.04, 0.045, 0.33, 0, 0.37, 0);
  } else if (c.headwear === 'cap') {
    put(head, 'cap', new THREE.SphereGeometry(0.182, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.2, 0);
    box(head, 'cap', 0.22, 0.02, 0.12, 0, 0.2, 0.2);
  }

  finalize(root, c.colors);
  applyPose(root, pose, c.hold);
  root.updateMatrixWorld(true);
  const sz = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.userData = {
    sizeMeters: [sz.x, sz.y, sz.z].map((v) => +v.toFixed(2)),
    category: 'characters', name: key, palette: PALETTE_ID, role: key, version: '1.0',
    holds: c.hold ? Object.values(c.hold) : [], recolor: { skin: ['#F8D7C4', '#E7B394'], hair: ['#3B3B3B', '#7A5230'] },
  };
  return { root, clips: characterClips(c.hold) };
}

function armQuat(name, hold, baseX = 0) {
  const sx = name === 'Arm_L' ? 1 : -1;
  const h = hold?.[name];
  return h ? q(HOLD[h][0], HOLD[h][1]) : q(baseX, sx * ARM_REST);
}

export function applyPose(root, pose, hold) {
  const p = POSES[pose];
  for (const n of ['Leg_L', 'Leg_R']) root.getObjectByName(n).rotation.set(p.leg, 0, 0);
  for (const n of ['Arm_L', 'Arm_R']) root.getObjectByName(n).quaternion.copy(armQuat(n, hold, p.arm));
}

export function characterClips(hold) {
  const T = (name, times, quats) => new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, quats.flatMap((v) => v.toArray()));
  const arm = (name, times, xs, dz = []) => hold?.[name]
    ? T(name, [0, times[times.length - 1]], [armQuat(name, hold), armQuat(name, hold)])     // held item: arm stays still
    : T(name, times, xs.map((x, i) => q(x, (name === 'Arm_L' ? 1 : -1) * (ARM_REST + (dz[i] || 0)))));
  const walkT = [0, 0.25, 0.5, 0.75, 1];
  const sw = [0, 1, 0, -1, 0];
  const walk = new THREE.AnimationClip('Walk', 1, [
    T('Leg_L', walkT, sw.map((s) => q(0.45 * s))),
    T('Leg_R', walkT, sw.map((s) => q(-0.45 * s))),
    arm('Arm_L', walkT, sw.map((s) => -0.4 * s)),
    arm('Arm_R', walkT, sw.map((s) => 0.4 * s)),
    new THREE.VectorKeyframeTrack('Torso.position', walkT, [0, 0.86, 0, 0, 0.885, 0, 0, 0.86, 0, 0, 0.885, 0, 0, 0.86, 0]),
  ]);
  const idleT = [0, 1, 2];
  const idle = new THREE.AnimationClip('Idle', 2, [
    new THREE.VectorKeyframeTrack('Torso.position', idleT, [0, 0.86, 0, 0, 0.866, 0, 0, 0.86, 0]),
    arm('Arm_L', idleT, [0, 0.04, 0], [0, 0.02, 0]),
    arm('Arm_R', idleT, [0, 0.04, 0], [0, 0.02, 0]),
    T('Head', idleT, [q(0), q(0, 0, 0.08), q(0)]),
  ]);
  const st = [0, 1];
  const seated = new THREE.AnimationClip('Seated', 1, [
    T('Leg_L', st, [q(-1.4), q(-1.4)]), T('Leg_R', st, [q(-1.4), q(-1.4)]),
    arm('Arm_L', st, [-0.9, -0.9]), arm('Arm_R', st, [-0.9, -0.9]),
    new THREE.VectorKeyframeTrack('Torso.position', st, [0, 0.86, 0, 0, 0.86, 0]),
  ]);
  return [walk, idle, seated];
}

// Places a seated character so its thighs rest on a seat top at (x, seatTop, z).
export function seatCharacter(parent, key, x, seatTop, z) {
  const { root, clips } = buildCharacter(key, { pose: 'seated' });
  root.position.set(x, seatTop + 0.085 - 0.80, z);
  parent.add(root);
  return clips;
}
