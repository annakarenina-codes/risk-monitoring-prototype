// Writes manifest.json (every GLB) and palettes.json for the package.
import fs from 'node:fs'; import path from 'node:path'; import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ROLES } from './lib.mjs';
const root = path.resolve(process.argv[2]); const out = [];
for (const cat of fs.readdirSync(root).filter((d) => fs.statSync(path.join(root, d)).isDirectory() && d !== 'previews').sort()) {
  for (const f of fs.readdirSync(path.join(root, cat)).filter((f) => f.endsWith('.glb')).sort()) {
    const b = fs.readFileSync(path.join(root, cat, f));
    const g = await new Promise((r, j) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', r, j));
    const s = g.scene.children[0]; let tris = 0, meshes = 0; s.traverse((o) => { if (o.isMesh) { meshes++; tris += o.geometry.attributes.position.count / 3; } });
    const bb = new THREE.Box3().setFromObject(s);
    out.push({ file: `${cat}/${f}`, label: f.replace('.glb', ''), category: cat, triangles: tris, sizeMeters: s.userData.sizeMeters, meshes, clips: g.animations.map((a) => a.name), bytes: b.length, minY: +bb.min.y.toFixed(3) });
  }
}
fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify({ palette: 'warehouse_blue', generated: new Date().toISOString().slice(0, 10), count: out.length, assets: out }, null, 1));
fs.writeFileSync(path.join(root, '..', 'palettes.json'), JSON.stringify({ warehouse_blue: ROLES }, null, 1));
const bad = out.filter((a) => a.minY < -0.001 || a.triangles > 3200);
console.log(out.length, 'assets in manifest; over budget or below ground:', bad.length ? bad.map((a) => a.file) : 'none');
const byCat = {}; for (const a of out) byCat[a.category] = (byCat[a.category] || 0) + 1; console.log(byCat);
