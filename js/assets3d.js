/*
 * The 3D asset pack ("Warehouse blue", rms-assets/) for the live monitor.
 *
 * An ES module, loaded by js/scene3d.js with import(). It imports 'three' by name, so the page's
 * import map must point 'three' at the same URL scene3d.js uses (one copy of three.js).
 *
 *   preload(paths)            fetch GLBs once; resolves when every file has loaded or failed
 *   getModel(path)            a clone of a loaded GLB (null if it isn't loaded or failed to load)
 *   play(instance, clip, o)   play an animation clip on a clone; one AnimationMixer per clone
 *   release(instance)         stop the clone's mixer (call when removing it from the scene)
 *   update(dt)                advance every mixer; called once per frame from the render loop
 *   bake(group)               merge a group of placed static models into one mesh per material
 *   gen                       the generators in rms-assets/build/assets (buildings, rooms, zones, ground)
 *
 * The models have no skinning, so clone(true) is enough. Clones share geometry and materials with
 * the cached file, so they're marked userData.shared: never dispose them, just drop the clone.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as warehouses from '../rms-assets/build/assets/warehouses_generic.mjs';
import * as offices from '../rms-assets/build/assets/offices.mjs';
import * as rooms from '../rms-assets/build/assets/rooms.mjs';
import * as zones from '../rms-assets/build/assets/zones.mjs';
import * as ground from '../rms-assets/build/assets/ground.mjs';
import * as doors from '../rms-assets/build/assets/doors.mjs';
import * as lib from '../rms-assets/build/lib.mjs';

/** Where the GLBs are, relative to the page (every page with a 3D view sits at the site root). */
export const BASE = 'rms-assets/warehouse_blue/';

/**
 * The asset pack's version, added to every GLB URL (?v=) so browsers and Vercel don't serve old files
 * after an update. Bump it whenever rms-assets/ is replaced.
 */
export const ASSET_VERSION = '1.1';

const loader = new GLTFLoader();
const files = new Map(); // path -> { promise, gltf, failed }
const mixers = new Map(); // instance -> { mixer, clips, actions, current }

/** Load one GLB once. Never rejects: a failure is logged and remembered. */
export function load(path) {
  let f = files.get(path);
  if (f) return f.promise;
  f = { gltf: null, failed: false };
  f.promise = loader.loadAsync(`${BASE}${path}?v=${ASSET_VERSION}`).then((gltf) => {
    gltf.scene.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    f.gltf = gltf;
    return gltf;
  }).catch((err) => {
    f.failed = true;
    console.warn(`3D asset ${path} failed to load; drawing the simple shape instead.`, err);
    return null;
  });
  files.set(path, f);
  return f.promise;
}

export function preload(paths) { return Promise.all(paths.map(load)); }

/** True once a file has loaded. */
export function has(path) { return !!files.get(path)?.gltf; }

/**
 * A fresh copy of a loaded model, or null. The copy is the file's root node (the one carrying
 * userData.sizeMeters), so its origin is the model's base centre.
 */
export function getModel(path) {
  const f = files.get(path);
  if (!f?.gltf) {
    if (!f) console.warn(`3D asset ${path} was used before it was loaded.`);
    return null;
  }
  const src = f.gltf.scene.children.length === 1 ? f.gltf.scene.children[0] : f.gltf.scene;
  const inst = src.clone(true);
  inst.position.set(0, 0, 0);
  inst.userData = { ...src.userData, shared: true, assetPath: path };
  return inst;
}

/** The animation clips in a model's file. */
function clipsOf(instance) {
  return files.get(instance.userData.assetPath)?.gltf?.animations || [];
}

/**
 * Play a clip (matched by name; tracks bind to node names inside the instance).
 * opts.once: play once and hold the last frame (barrier open / close). opts.fade: crossfade seconds.
 */
export function play(instance, clipName, opts = {}) {
  let m = mixers.get(instance);
  if (!m) {
    m = { mixer: new THREE.AnimationMixer(instance), actions: {}, current: null };
    mixers.set(instance, m);
  }
  if (m.current === clipName && !opts.restart) return;
  let action = m.actions[clipName];
  if (!action) {
    const clip = clipsOf(instance).find((c) => c.name === clipName);
    if (!clip) return;
    action = m.mixer.clipAction(clip);
    if (opts.once) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
    m.actions[clipName] = action;
  }
  const prev = m.current && m.actions[m.current];
  action.reset().play();
  if (prev && prev !== action) {
    if (opts.fade) prev.crossFadeTo(action, opts.fade, false);
    else prev.stop();
  }
  m.current = clipName;
}

export function release(instance) {
  const m = mixers.get(instance);
  if (!m) return;
  m.mixer.stopAllAction();
  m.mixer.uncacheRoot(instance);
  mixers.delete(instance);
}

export function update(dt) {
  mixers.forEach((m) => m.mixer.update(dt));
}

/**
 * Static decor (hundreds of trees, hedges, desks) as a few draw calls: every mesh under `group` is
 * moved into the group's space and merged with the others that look the same (same palette role,
 * colour and transparency). Returns a new group of merged meshes, which own their geometry; the
 * materials are the cached files' own, so the result is marked userData.sharedMats.
 */
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const buckets = new Map(); // look -> { material, geoms }
  const m4 = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const mat = o.material;
    const k = `${mat.name}|${mat.color?.getHexString()}|${mat.transparent ? mat.opacity : 1}|${mat.side}`;
    let b = buckets.get(k);
    if (!b) { b = { material: mat, geoms: [] }; buckets.set(k, b); }
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    b.geoms.push(g);
  });
  const out = new THREE.Group();
  buckets.forEach(({ material, geoms }) => {
    const merged = mergeGeometries(geoms, false);
    geoms.forEach((g) => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    out.add(mesh);
  });
  out.userData.sharedMats = true;
  return out;
}

export const gen = { warehouses, offices, rooms, zones, ground, doors, lib };
