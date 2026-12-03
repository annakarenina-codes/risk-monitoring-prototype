// Node-only helpers: GLB export, software preview renderer, FileReader polyfill for GLTFExporter.
// Browser code imports lib.mjs only.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

// ---------- FileReader polyfill (GLTFExporter binary path) ----------
if (!globalThis.FileReader) {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onload?.({ target: this }); this.onloadend?.({ target: this }); }); }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((b) => {
        this.result = `data:${blob.type || 'application/octet-stream'};base64,` + Buffer.from(b).toString('base64');
        this.onload?.({ target: this }); this.onloadend?.({ target: this });
      });
    }
  };
}

// ---------- GLB export ----------
export function exportGLB(root, file, animations = []) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return new Promise((res, rej) => {
    new GLTFExporter().parse(root, (buf) => { fs.writeFileSync(file, Buffer.from(buf)); res(buf.byteLength); }, rej, { binary: true, animations });
  });
}

// ---------- Software preview renderer (orthographic 3/4, flat shading, z-buffer, 2x SSAA) ----------
export function renderPNG(root, file, { width = 900, height = 640, yaw = -0.65, pitch = 0.48, margin = 0.08 } = {}) {
  const SS = 2, W = width * SS, H = height * SS;
  root.updateMatrixWorld(true);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const view = (v) => { // yaw about Y, then pitch about X
    const x1 = cy * v.x + sy * v.z, z1 = -sy * v.x + cy * v.z;
    return [x1, v.y * cp - z1 * sp, v.y * sp + z1 * cp];
  };
  const light = new THREE.Vector3(0.35, 1.0, 0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(yaw + 0.65)).normalize();
  const tris = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index;
    const col = o.material.color.clone().convertLinearToSRGB();
    const alpha = o.material.transparent ? o.material.opacity : 1;
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
      va.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld);
      vb.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld);
      vc.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
      const nrm = e1.subVectors(vb, va).cross(e2.subVectors(vc, va)).normalize();
      const p = [view(va), view(vb), view(vc)];
      const nz = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
      for (const q of p) { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); }
      if (nz <= 0) continue; // back-face
      const shade = 0.74 + 0.30 * Math.max(0, nrm.dot(light)) + 0.03 * nrm.z;
      tris.push({ p, r: Math.min(255, col.r * 255 * shade), g: Math.min(255, col.g * 255 * shade), b: Math.min(255, col.b * 255 * shade), a: alpha });
    }
  });
  const scale = Math.min((W * (1 - 2 * margin)) / (maxX - minX), (H * (1 - 2 * margin)) / (maxY - minY));
  const ox = W / 2 - ((minX + maxX) / 2) * scale, oy = H / 2 + ((minY + maxY) / 2) * scale;
  const zbuf = new Float32Array(W * H).fill(-Infinity);
  const rgba = new Float32Array(W * H * 4);
  // opaque first, then transparent sorted back-to-front
  tris.sort((a, b) => (a.a < 1) - (b.a < 1) || (a.a < 1 ? (a.p[0][2] + a.p[1][2] + a.p[2][2]) - (b.p[0][2] + b.p[1][2] + b.p[2][2]) : 0));
  for (const t of tris) {
    const s = t.p.map((q) => [ox + q[0] * scale, oy - q[1] * scale, q[2]]);
    const x0 = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
    const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[1][1] - s[0][1]) * (s[2][0] - s[0][0]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((s[1][0] - px) * (s[2][1] - py) - (s[1][1] - py) * (s[2][0] - px)) / area;
      const w1 = ((s[2][0] - px) * (s[0][1] - py) - (s[2][1] - py) * (s[0][0] - px)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2] + 1e-4;
      const k = y * W + x;
      if (z <= zbuf[k]) continue;
      const j = k * 4;
      if (t.a >= 1) { zbuf[k] = z; rgba[j] = t.r; rgba[j + 1] = t.g; rgba[j + 2] = t.b; rgba[j + 3] = 1; }
      else {
        const a = t.a, ia = 1 - a, da = rgba[j + 3];
        const outA = a + da * ia;
        rgba[j] = (t.r * a + rgba[j] * da * ia) / outA; rgba[j + 1] = (t.g * a + rgba[j + 1] * da * ia) / outA; rgba[j + 2] = (t.b * a + rgba[j + 2] * da * ia) / outA; rgba[j + 3] = outA;
      }
    }
  }
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const j = ((y * SS + dy) * W + x * SS + dx) * 4; const al = rgba[j + 3];
      r += rgba[j] * al; g += rgba[j + 1] * al; b += rgba[j + 2] * al; a += al;
    }
    const o = (y * width + x) * 4;
    png.data[o] = a ? r / a : 0; png.data[o + 1] = a ? g / a : 0; png.data[o + 2] = a ? b / a : 0; png.data[o + 3] = (a / (SS * SS)) * 255;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(png));
}
