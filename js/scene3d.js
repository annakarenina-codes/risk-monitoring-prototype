/*
 * 3D site view (three.js), shown on the live monitor (index.html).
 *
 * Read-only. Everything is built from the site configuration in RMS.store (set up on the
 * Configure page) and rebuilt whenever that configuration changes, in this tab or another.
 * Coordinates: plan x → 3D x, plan y → 3D z, y is up, 1 unit = 1 metre.
 *
 * three.js is only published as ES modules. This file is a normal script that pulls them in
 * with import() from the CDN, so the page also works when opened straight from disk
 * (browsers refuse to load a local file as a module, but CDN modules are fine).
 * When ready it sets RMS.scene3d and fires 'rms:scene3d-ready', or 'rms:scene3d-failed'.
 *
 * People: positions come from RMS.live() every frame (no logic duplicated here). Only
 * records with kind 'site' are drawn. Paused (private zone) and offline people never are:
 * private zones show a head count instead, with no names.
 *
 * Clicking: people, rooms, zones, the gate and waiting trucks can be selected. The selection
 * lives in RMS.ui.selection (this tab only, never in the shared store).
 */
(function () {
/*
 * Draw with the "Warehouse blue" asset pack (rms-assets/, loaded by js/assets3d.js).
 * false, or if the pack can't load (e.g. the page was opened from disk), draws the simple shapes.
 * A single model that fails to load falls back to its simple shape on its own.
 */
const USE_ASSETS = true;
/** Size of people relative to life (the simple shapes used 1.6 so they read at site scale). */
const PEOPLE_SCALE = 1;
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
const SCRIPT_URL = document.currentScript?.src || location.href;

/** Models fetched before the view starts, so they can be placed straight away. */
const PRELOAD = [
  ...['guard', 'warehouse_staff', 'office_staff', 'supervisor', 'safety_officer', 'admin', 'visitor', 'contractor', 'driver'].map((n) => `characters/${n}.glb`),
  'vehicles/forklift.glb', 'vehicles/forklift_with_operator.glb', 'vehicles/truck.glb', 'vehicles/truck_with_driver.glb',
  'doors/door_single.glb', 'doors/door_double.glb', 'doors/door_medium.glb', 'doors/door_large.glb',
  'ground/parking_bay_loading.glb', 'ground/parking_bay_unloading.glb',
  'structures/gate_guardhouse.glb', 'props/selection_ring.glb',
];

/** The asset module and its models, or null (then everything is drawn with simple shapes). */
const loadAssets = () => (USE_ASSETS
  ? import(new URL(`assets3d.js${new URL(SCRIPT_URL).search}`, SCRIPT_URL).href) // same ?v= as this script, so a new version isn't served from cache
    .then((A) => A.preload(PRELOAD).then(() => A))
    .catch((err) => { console.warn('3D asset pack could not load; drawing simple shapes.', err); return null; })
  : Promise.resolve(null));

Promise.all([
  import(THREE_URL + 'build/three.module.js'),
  // These import 'three' themselves; the import map in index.html points that at the same file.
  import(THREE_URL + 'examples/jsm/controls/OrbitControls.js'),
  import(THREE_URL + 'examples/jsm/renderers/CSS2DRenderer.js'),
  import(THREE_URL + 'examples/jsm/geometries/RoundedBoxGeometry.js'),
  loadAssets(),
]).then(([THREE, { OrbitControls }, { CSS2DRenderer, CSS2DObject }, { RoundedBoxGeometry }, A]) => {
const { RMS } = window;

const SLAB = 0.3; // building floor slab height
const WALL_T = 0.3; // wall thickness
const CAP = 0.18; // teal strip on top of the walls

const material = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 0.95, metalness: 0, ...extra });

/* Asset pack sizes and names (see rms-assets/README.md). */
const EAVE = 6.5; // warehouse eave height
const FH = 3.6; // storey height of the office buildings (offices.mjs)
const DOOR_SIZE = { door_single: [1, 2.2], door_double: [1.8, 2.4], door_medium: [3, 3], door_large: [5, 5] }; // opening w × h
const CHARACTERS = new Set(['guard', 'warehouse_staff', 'office_staff', 'supervisor', 'safety_officer', 'admin', 'visitor', 'contractor', 'driver']);
/** A person's character model: their `look` (office_staff, supervisor…) if set, else their role's. */
const characterFor = (role, look) => `characters/${CHARACTERS.has(look) ? look : CHARACTERS.has(role) ? role : 'warehouse_staff'}.glb`;
const LOAD_ROLES = new Set(['pallet', 'box', 'box_top', 'tape']); // the pallet on forklift_with_operator's forks
/* Colors from the asset pack's palette (rms-assets/build/lib.mjs ROLES), so a new pack version needs no edits here. */
const PALETTE = A?.gen.lib.ROLES || {};
const PACK_GROUND = PALETTE.ground; // the site ground in asset mode
const PACK_ROAD = PALETTE.road; // roads the tiles can't draw
/** Cold truck bays: the loading bay's materials recolored (fill → cold, stripe and arrow → bay_cold). */
const COLD_BAY_ROLES = { bay_loading: 'cold', loading_mark: 'bay_cold' };

/** The door model for an opening this wide. Interior walls are lower than door_large, so they get door_medium. */
function doorType(width, exterior) {
  if (width <= 1.4) return 'door_single';
  if (width <= 2.5) return 'door_double';
  if (width <= 4 || !exterior) return 'door_medium';
  return 'door_large';
}

/** An axis-aligned rectangle from 4 polygon points, or null for any other shape. */
function rectOf(pts) {
  if (pts.length !== 4) return null;
  for (let i = 0; i < 4; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % 4];
    if (p[0] !== q[0] && p[1] !== q[1]) return null;
  }
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const r = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...ys), z1: Math.max(...ys) };
  return r.x1 > r.x0 && r.z1 > r.z0 ? r : null;
}

/** Turn a plan direction into rotation.y for a model whose front is +Z. */
const faceAlong = (dx, dz) => Math.atan2(dx, dz);

/** Everything the 3D structure depends on, as a string, so we only rebuild when it changes. */
function structureKey(state, siteId) {
  const site = RMS.site(state, siteId);
  return JSON.stringify([site, state.zones.filter((z) => z.siteId === siteId)]);
}

/** A flat shape on the floor from plan points. Shape y is -plan y so rotating onto the floor gives z = plan y. */
function floorShape(points) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, -y)));
}

function label(text, cls, chip) {
  const el = document.createElement('div');
  el.className = `label3d ${cls}`;
  const name = document.createElement('span');
  name.textContent = text;
  el.appendChild(name);
  if (chip) {
    const c = document.createElement('span');
    c.className = `chip ${chip.cls}`;
    c.textContent = chip.text;
    el.appendChild(c);
  }
  return new CSS2DObject(el);
}

const ZONE_CHIP = {
  private: { cls: 'private', text: 'Private' },
  restricted: { cls: 'restricted', text: 'Restricted' },
  general: null,
};

/**
 * Mount a 3D view into `container`. opts.padRight: pixels covered by a side panel,
 * so the site is centred in the part of the screen you can see.
 */
function mount(container, opts = {}) {
  const T = RMS.theme;
  const assetMode = !!A;
  const FL = assetMode ? 0.15 : SLAB; // floor height inside buildings (the warehouse slab is 0.15 m)

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'labels3d';
  container.appendChild(labelRenderer.domElement);

  // Say why the simple shapes are showing when the models were wanted but couldn't load.
  if (USE_ASSETS && !assetMode) {
    const note = document.createElement('div');
    note.textContent = location.protocol === 'file:'
      ? 'Simple 3D shapes: the 3D models only load when the site is served over http(s), not opened from disk.'
      : 'Simple 3D shapes: the 3D models could not load (see the browser console).';
    Object.assign(note.style, {
      position: 'absolute', left: '50%', bottom: '16px', transform: 'translateX(-50%)', zIndex: 5, pointerEvents: 'none',
      background: 'rgba(255,255,255,0.92)', borderRadius: '8px', padding: '6px 12px', font: '500 12px Inter, sans-serif', color: '#5b6472',
    });
    container.appendChild(note);
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(assetMode ? PACK_GROUND : T.ground);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.45; // never look from below the ground
  controls.minDistance = 12;
  controls.maxDistance = 450;
  controls.autoRotateSpeed = 0.6;

  scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(T.ground), 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), material(assetMode ? PACK_GROUND : T.ground));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  let siteId = null;
  let key = '';
  let group = null;
  let goal = null; // camera easing target { pos, target }
  let zoneFx = {}; // per zone, for live effects: private → count chip, restricted → materials to pulse
  let floorAt = () => 0.06; // floor height at a plan point, set by build()
  let structLabels = []; // room, zone, gate and parking labels, for decluttering
  let picks = []; // clickable structure objects (userData.pick = { kind, id })
  let boxes = {}; // 'kind:id' → { x0, z0, x1, z1, y } footprint, for selection brackets and the camera
  let selection = null; // this site's part of RMS.ui.selection
  let roofsOn = opts.roofs === true; // roofs hide the inside, so they start hidden
  let roofGroup = null;
  let floorView = null; // null = every floor; n = multi-storey buildings cut away above floor n (0 = ground)
  let inTower = () => false; // is a plan point inside a multi-storey building, set by build()
  const pickMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const bbox = (pts, y) => ({
    x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])),
    z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])), y,
  });

  /* ---------- asset pack: the structure as parts, each rebuilt only when it changes ---------- */

  const assetGroup = new THREE.Group();
  scene.add(assetGroup);
  const parts = new Map(); // key ('bldg:B1', 'walls:B1', 'zone:Z3', 'park:PK1', 'floor:R2', 'roads', 'gate') -> part
  let usedParts = new Set();
  let roofNodes = []; // 'Roof' groups in buildings, shown or hidden with setRoofs()
  const wallMats = {}; // room-wall materials, copied so only room walls fade when the roofs are off
  const roadTiles = new Map(); // 'L|W' -> generated road piece, cloned for every tile
  const coldBayMats = {}; // loading-bay material name -> its cold clone, shared by every cold bay
  let gateModel = null;
  let gateAt = null;
  let gateOpen = false;
  const propFiles = new Map(); // decor GLB path -> 'loading' | 'done' (decor loads after the view starts)

  const castShadows = (obj) => {
    obj.traverse((o) => {
      if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; }
    });
    return obj;
  };
  const shared = (obj) => { obj.userData.shared = true; return obj; };

  function disposePart(p) {
    if (!p) return;
    if (p.gateModel) A.release(p.gateModel);
    assetGroup.remove(p.obj);
    disposeGroup(p.obj, false); // generated geometry only: palette materials are shared by every part
    (p.mats || []).forEach((m) => m.dispose());
  }

  /**
   * The part under `key`: kept if `sig` (everything it's built from) is unchanged, otherwise made
   * again with make() → { obj, ... }. Null if make() fails, so the caller can draw the simple shape.
   */
  function part(key, sig, make) {
    usedParts.add(key);
    const old = parts.get(key);
    if (old && old.sig === sig) return old;
    disposePart(old);
    parts.delete(key);
    let made = null;
    try {
      made = make();
    } catch (err) {
      console.warn(`3D: could not build ${key}; drawing the simple shape instead.`, err);
    }
    if (!made) { usedParts.delete(key); return null; }
    const p = { mats: [], ...made, sig };
    assetGroup.add(p.obj);
    parts.set(key, p);
    return p;
  }

  function dropParts(keep = () => false) {
    [...parts.keys()].forEach((k) => {
      if (!usedParts.has(k) && !keep(k)) { disposePart(parts.get(k)); parts.delete(k); }
    });
  }

  /** Buildings, plus every room outside them (a guard post), which becomes a one-floor building. */
  function containersOf(site) {
    const list = (site.buildings || []).map((b) => ({
      id: b.id, name: b.name, x: b.x, y: b.y, w: b.w, h: b.h,
      kind: /admin|office/i.test(b.name) || (b.floors || 1) > 1 ? 'office' : 'warehouse', admin: /admin/i.test(b.name), cold: /cold/i.test(b.name),
      floors: b.floors || 1,
    }));
    const inside = (r) => list.some((o) => r.x >= o.x && r.y >= o.y && r.x + r.w <= o.x + o.w && r.y + r.h <= o.y + o.h);
    site.rooms.filter((r) => !r.floor && !inside(r)).forEach((r) => list.push({
      id: `room-${r.id}`, name: r.name, x: r.x, y: r.y, w: r.w, h: r.h, kind: 'hut', admin: false, cold: false, floors: 1,
    }));
    return list;
  }

  /**
   * Every door once, on the 1 m grid exactly as RMS.geo.siteWalls() cuts it (so the opening is where
   * people walk): { a, b, width, n } with a → b along the wall and n the outward side of the room that lists it.
   */
  function siteDoors(site, floor = 0) {
    const out = new Map();
    site.rooms.filter((r) => RMS.geo.floorOf(r) === floor).forEach((r) => (r.doors || []).forEach((d) => {
      const x0 = Math.round(r.x); const y0 = Math.round(r.y); const x1 = Math.round(r.x + r.w); const y1 = Math.round(r.y + r.h);
      const horiz = d.side === 'n' || d.side === 's';
      const len = horiz ? x1 - x0 : y1 - y0;
      const s = Math.min(len, Math.max(0, Math.round(d.at)));
      const e = Math.min(len, s + Math.max(1, Math.round(d.width)));
      if (e <= s) return;
      const line = { n: y0, s: y1, w: x0, e: x1 }[d.side];
      const a = horiz ? [x0 + s, line] : [line, y0 + s];
      const b = horiz ? [x0 + e, line] : [line, y0 + e];
      const k = `${a}|${b}`;
      if (!out.has(k)) out.set(k, { a, b, width: e - s, n: { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[d.side] });
    }));
    return [...out.values()];
  }

  /** A door model: the GLB when asked and loaded, else the same door from the generator. */
  function makeDoor(type, width, { glb = false, canopy = true } = {}) {
    let d = glb ? A.getModel(`doors/${type}.glb`) : null;
    if (!d) d = A.gen.doors.buildDoor(type, { canopy });
    const w = DOOR_SIZE[type][0];
    if ((type === 'door_medium' || type === 'door_large') && Math.abs(width - w) > 0.05) d.scale.x = width / w;
    const g = new THREE.Group();
    g.add(d);
    return g;
  }

  /** A building shell from the generators, with the plan's outside doors placed on its walls. */
  function buildingPart(c, doors) {
    return part(`bldg:${c.id}`, JSON.stringify([c, doors]), () => {
      const root = new THREE.Group();
      root.position.set(c.x + c.w / 2, 0, c.y + c.h / 2);
      let model;
      let floorH;
      let wallT;
      if (c.kind === 'warehouse') {
        // The ridge runs along the long side: the generator builds it along Z, so turn it when the plan is wider than deep.
        model = A.gen.warehouses.buildGenericWarehouse({
          name: c.name, W: Math.min(c.w, c.h), L: Math.max(c.w, c.h), He: EAVE, pitch: 0.36, layout: 'end',
          windows: ['+x', '-x'], gableLogo: '+z', vent: ['-z'], doors: [], bigDoors: [], pDoors: [], cold: c.cold,
        });
        if (c.w > c.h) model.rotation.y = Math.PI / 2;
        floorH = 0.15;
        wallT = 0.3;
      } else {
        model = A.gen.offices.buildOffice({ name: c.name, w: c.w, d: c.h, floors: c.floors, crown: c.admin });
        // Its own entrance and back door don't match the plan's doors; those are placed below instead.
        ['Entrance', 'BackDoor'].forEach((n) => {
          const o = model.getObjectByName(n);
          if (o) { disposeGroup(o, false); o.removeFromParent(); }
        });
        floorH = 0.2;
        wallT = 0.25;
      }
      root.add(castShadows(model));
      // The generator's walls have no openings: a door on the outer face, and one on the inner face so
      // the doorway also reads from inside when the roof is off.
      doors.forEach((d) => {
        const type = doorType(d.width, true);
        const x = (d.a[0] + d.b[0]) / 2 - root.position.x;
        const z = (d.a[1] + d.b[1]) / 2 - root.position.z;
        const rot = faceAlong(d.n[0], d.n[1]);
        const out = makeDoor(type, d.width, { glb: true });
        out.position.set(x, 0, z);
        out.rotation.y = rot;
        const inner = makeDoor(type, d.width, { canopy: false });
        inner.position.set(x - d.n[0] * (wallT + 0.01), floorH, z - d.n[1] * (wallT + 0.01));
        inner.rotation.y = rot + Math.PI;
        root.add(castShadows(out), castShadows(inner));
      });
      const roofs = [];
      root.traverse((o) => { if (o.name === 'Roof') { o.userData.tower = c.floors > 1; roofs.push(o); } });
      // Each storey of an office is its own Floor_n group, so the floor view can cut the building away above one.
      const floorNodes = c.floors > 1 ? Array.from({ length: c.floors }, (_, i) => model.getObjectByName(`Floor_${i + 1}`)) : null;
      return { obj: root, roofs, floorH, floorNodes };
    });
  }

  /** Room walls inside one building, from the site's merged wall segments, with door leaves in the gaps. */
  function wallsPart(c, segs, doors, H, floorH, floor = 0) {
    return part(`walls:${c.id}${floor ? `:${floor}` : ''}`, JSON.stringify([segs, doors, H, floorH]), () => {
      const headers = doors.map((d) => ({ a: d.a, b: d.b, h: DOOR_SIZE[doorType(d.width, false)][1] }));
      const runs = A.gen.rooms.buildWallRuns(segs, { height: H, headers });
      runs.traverse((o) => {
        if (!o.isMesh) return;
        const name = o.material.name;
        if (!wallMats[name]) wallMats[name] = o.material.clone();
        o.material = wallMats[name];
      });
      const root = new THREE.Group();
      root.position.y = floorH;
      root.add(runs);
      doors.forEach((d) => {
        const g = makeDoor(doorType(d.width, false), d.width, { canopy: false });
        g.children[0].position.z = -0.05; // the leaf sits in the opening, as buildRoom() places it
        g.position.set((d.a[0] + d.b[0]) / 2, 0, (d.a[1] + d.b[1]) / 2);
        g.rotation.y = faceAlong(d.n[0], d.n[1]);
        root.add(g);
      });
      return { obj: castShadows(root) };
    });
  }

  /** Room walls fade while the roofs are off, so people inside stay visible. */
  function fadeWalls(on) {
    Object.values(wallMats).forEach((m) => {
      m.transparent = on;
      m.opacity = on ? 0.35 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    });
  }

  /** A private, restricted or general zone from zones.mjs. Only rectangles: other shapes keep the simple drawing. */
  function zonePart(z, floorY) {
    const r = rectOf(z.points);
    if (!r) return null;
    return part(`zone:${z.id}`, JSON.stringify([z, floorY]), () => {
      const w = r.x1 - r.x0;
      const d = r.z1 - r.z0;
      const mats = [];
      let fx = null;
      let obj;
      if (z.type === 'private') obj = A.gen.zones.buildPrivateZone(w, 2.6, d);
      else if (z.type === 'restricted') {
        obj = A.gen.zones.buildRestrictedZone(w, d);
        // Its own copies of the red materials, so a visitor alert pulses this zone only.
        let edgeMat = null;
        let fillMat = null;
        obj.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material.name === 'restricted') {
            if (!edgeMat) { edgeMat = o.material.clone(); edgeMat.emissive = edgeMat.color.clone(); edgeMat.emissiveIntensity = 0; }
            o.material = edgeMat;
          } else if (o.material.name === 'restricted_floor') {
            if (!fillMat) { fillMat = o.material.clone(); fillMat.emissive = new THREE.Color(T.zones.restricted); fillMat.emissiveIntensity = 0; }
            o.material = fillMat;
          }
        });
        mats.push(...[edgeMat, fillMat].filter(Boolean));
        if (edgeMat && fillMat) fx = { type: 'restricted', asset: true, edgeMat, fillMat };
      } else obj = A.gen.zones.buildGeneralZone(w, d);
      obj.position.set((r.x0 + r.x1) / 2, floorY + 0.01, (r.z0 + r.z1) / 2); // above loading / cold floors
      return { obj: castShadows(obj), mats, fx };
    });
  }

  /** Loading, unloading and cold rooms get the matching floor zone, its arrows toward the dock doors. */
  function roomFloorPart(site, r, floorY) {
    const n = r.name.toLowerCase();
    const type = /cold/.test(n) ? 'cold' : /unload/.test(n) ? 'unloading' : /load|dock/.test(n) ? 'loading' : null;
    if (!type) return;
    const dock = RMS.trucks.docks(site).find((d) => {
      const x = d.x - d.ox * 0.5;
      const y = d.y - d.oy * 0.5;
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    });
    const side = dock ? (dock.ox > 0 ? 'e' : dock.ox < 0 ? 'w' : dock.oy > 0 ? 's' : 'n') : (r.doors?.[0]?.side || 's');
    part(`floor:${r.id}`, JSON.stringify([r.x, r.y, r.w, r.h, type, side, floorY]), () => {
      const turned = side === 'e' || side === 'w';
      const W = (turned ? r.h : r.w) - 0.3;
      const D = (turned ? r.w : r.h) - 0.3;
      if (W < 1 || D < 1) return null;
      const obj = type === 'cold' ? A.gen.zones.buildColdZone(W, D) : A.gen.zones.buildZone(type, W, D);
      obj.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[side]; // the zone's +Z is its door side
      obj.position.set(r.x + r.w / 2, floorY, r.y + r.h / 2);
      return { obj: castShadows(obj) };
    });
  }

  /** Truck bays, one per 4 m slot, the door end at the slot's back and the bay running toward its entry. */
  function parkingPart(pk) {
    return part(`park:${pk.id}`, JSON.stringify(pk), () => {
      const root = new THREE.Group();
      const type = pk.kind === 'unloading' ? 'unloading' : 'loading';
      const cold = /cold/i.test(pk.name);
      RMS.trucks.parkingSlots({ parking: [pk] }).forEach((sl) => {
        // The GLB is 14 m deep; other depths come from the same generator, so nothing is stretched.
        let bay = Math.abs(sl.depth - 14) < 0.01 ? A.getModel(`ground/parking_bay_${type}.glb`) : null;
        if (!bay) bay = A.gen.lib.finalize(A.gen.ground.parkingBay(type, 4, sl.depth));
        if (cold) {
          bay.traverse((o) => {
            const role = o.isMesh && COLD_BAY_ROLES[o.material.name];
            if (!role) return;
            // a clone, so normal loading bays (which share the GLB's materials) keep their colors
            coldBayMats[role] ||= Object.assign(o.material.clone(), { name: role });
            coldBayMats[role].color.set(PALETTE[role]);
            o.material = coldBayMats[role];
          });
        }
        bay.position.set(sl.x - sl.dir[0] * sl.depth / 2, 0.005, sl.y - sl.dir[1] * sl.depth / 2);
        bay.rotation.y = faceAlong(sl.dir[0], sl.dir[1]);
        root.add(bay);
      });
      root.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = false; } });
      return { obj: root };
    });
  }

  /** A road piece L long and W wide along X (generated once per size, then cloned). Base at y = 0. */
  function roadTile(L, W) {
    const k = `${L.toFixed(2)}|${W}`;
    let t = roadTiles.get(k);
    if (!t) {
      t = new THREE.Group();
      const g = A.gen.lib.finalize(A.gen.ground.roadSegment({ L, W }));
      g.position.y = 0.05; // the generator puts the road surface at y = 0
      t.add(g);
      t.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      roadTiles.set(k, t);
    }
    return shared(t.clone(true));
  }

  // Quarter turns, and where each turns a direction ('+X' etc.): rotation.y = a sends local +X to (cos a, -sin a).
  const TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const TURN_MAP = [
    { '+X': '+X', '-X': '-X', '+Z': '+Z', '-Z': '-Z' },
    { '+X': '-Z', '-X': '+Z', '+Z': '+X', '-Z': '-X' },
    { '+X': '-X', '-X': '+X', '+Z': '-Z', '-Z': '+Z' },
    { '+X': '+Z', '-X': '-Z', '+Z': '-X', '-Z': '+X' },
  ];

  /**
   * Roads, tiled: 10 m pieces plus a shorter last piece at the road's own width, a T-junction or corner
   * tile where one road's end meets another's side. Any other contact (roads lying alongside or across
   * each other) can't be tiled, so the smaller road is drawn as a flat strip.
   */
  function roadsPart(roads) {
    return part('roads', JSON.stringify(roads), () => {
      const root = new THREE.Group();
      const mats = [];
      // Which way each road runs: clear for long strips; a short stub (like 8 × 5 m to a gate) runs
      // away from the road its end touches.
      const info = roads.map((r) => ({ r, horiz: r.w >= r.h, clear: Math.max(r.w, r.h) >= 2 * Math.min(r.w, r.h), cuts: [], flat: false }));
      info.filter((s) => !s.clear).forEach((s) => {
        const b = s.r;
        info.filter((o) => o.clear && o !== s).forEach(({ r: a, horiz }) => {
          if (horiz && b.x >= a.x && b.x + b.w <= a.x + a.w && (b.y === a.y + a.h || b.y + b.h === a.y)) s.horiz = false;
          if (!horiz && b.y >= a.y && b.y + b.h <= a.y + a.h && (b.x === a.x + a.w || b.x + b.w === a.x)) s.horiz = true;
        });
      });
      const joined = new Set();
      const junctions = [];
      info.forEach((A1, i) => info.forEach((B, j) => {
        if (i === j || A1.horiz === B.horiz) return;
        const a = A1.r;
        const b = B.r;
        if (A1.horiz) {
          const within = b.x >= a.x && b.x + b.w <= a.x + a.w;
          const branch = b.y === a.y + a.h ? '+Z' : b.y + b.h === a.y ? '-Z' : null;
          if (!within || !branch) return;
          const dirs = [branch];
          if (b.x > a.x) dirs.push('-X');
          if (b.x + b.w < a.x + a.w) dirs.push('+X');
          A1.cuts.push([b.x - a.x, b.x + b.w - a.x]);
          junctions.push({ x0: b.x, x1: b.x + b.w, z0: a.y, z1: a.y + a.h, dirs });
        } else {
          const within = b.y >= a.y && b.y + b.h <= a.y + a.h;
          const branch = b.x === a.x + a.w ? '+X' : b.x + b.w === a.x ? '-X' : null;
          if (!within || !branch) return;
          const dirs = [branch];
          if (b.y > a.y) dirs.push('-Z');
          if (b.y + b.h < a.y + a.h) dirs.push('+Z');
          A1.cuts.push([b.y - a.y, b.y + b.h - a.y]);
          junctions.push({ x0: a.x, x1: a.x + a.w, z0: b.y, z1: b.y + b.h, dirs });
        }
        joined.add(`${i},${j}`).add(`${j},${i}`);
      }));
      const touch = (a, b) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
      info.forEach((A1, i) => info.forEach((B, j) => {
        if (j <= i || joined.has(`${i},${j}`) || !touch(A1.r, B.r)) return;
        // Corner-to-corner contact is fine; sharing an edge or overlapping isn't.
        const ox = Math.min(A1.r.x + A1.r.w, B.r.x + B.r.w) - Math.max(A1.r.x, B.r.x);
        const oz = Math.min(A1.r.y + A1.r.h, B.r.y + B.r.h) - Math.max(A1.r.y, B.r.y);
        if (ox <= 0 && oz <= 0) return;
        (A1.r.w * A1.r.h <= B.r.w * B.r.h ? A1 : B).flat = true;
      }));

      info.forEach(({ r, horiz, cuts, flat }) => {
        if (flat) {
          const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(PACK_ROAD), roughness: 0.85, flatShading: true });
          mats.push(m);
          const s = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.05, r.h), m);
          s.position.set(r.x + r.w / 2, 0.025, r.y + r.h / 2);
          s.receiveShadow = true;
          root.add(s);
          return;
        }
        const len = horiz ? r.w : r.h;
        const width = horiz ? r.h : r.w;
        let at = 0;
        const spans = [];
        cuts.sort((p, q) => p[0] - q[0]).forEach(([s, e]) => { if (s > at) spans.push([at, s]); at = Math.max(at, e); });
        if (at < len) spans.push([at, len]);
        spans.forEach(([s, e]) => {
          for (let k = s; e - k > 0.05; k += 10) {
            const L = Math.min(10, e - k);
            const t = roadTile(L, width);
            const c = k + L / 2;
            if (horiz) t.position.set(r.x + c, 0, r.y + r.h / 2);
            else { t.position.set(r.x + r.w / 2, 0, r.y + c); t.rotation.y = Math.PI / 2; }
            root.add(t);
          }
        });
      });

      junctions.forEach((j) => {
        const need = [...new Set(j.dirs)].sort().join();
        const tee = j.dirs.length === 3;
        const base = tee ? ['+X', '-X', '+Z'] : ['+X', '+Z'];
        const k = TURN_MAP.findIndex((m) => base.map((d) => m[d]).sort().join() === need);
        if (j.dirs.length < 2 || k === -1) return;
        const jx = j.x1 - j.x0;
        const jz = j.z1 - j.z0;
        const along = k % 2 === 0; // local X runs along world X
        const W = along ? jx : jz;
        const g = A.gen.lib.finalize(tee ? A.gen.ground.roadTJunction({ W }) : A.gen.ground.roadCorner({ W }));
        g.scale.z = (along ? jz : jx) / W; // non-square crossings (a 6 m road meeting an 8 m one)
        g.position.set((j.x0 + j.x1) / 2, 0.05, (j.z0 + j.z1) / 2);
        g.rotation.y = TURNS[k];
        g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
        root.add(g);
      });
      return { obj: root, mats };
    });
  }

  /** The gate guardhouse: barrier post on the gate's edge, arm stretched to the gate width, hut beside the guard post. */
  function gatePart(site, gate) {
    const ang = -gate.rotation * Math.PI / 180;
    const guard = site.rooms.find((r) => /guard/i.test(r.name));
    // The hut is on the model's -X side; turn it round when the guard post is on the other side.
    const flip = !!guard && ((guard.x + guard.w / 2 - gate.x) * Math.cos(ang) - (guard.y + guard.h / 2 - gate.y) * Math.sin(ang)) > 0;
    return part('gate', JSON.stringify([gate, flip]), () => {
      const model = A.getModel('structures/gate_guardhouse.glb');
      const arm = model?.getObjectByName('BarrierArm');
      if (!arm) return null;
      const g = new THREE.Group();
      g.position.set(gate.x, 0, gate.y);
      g.rotation.y = ang;
      const inner = new THREE.Group();
      inner.rotation.y = flip ? Math.PI : 0;
      model.position.x = -gate.width / 2 - arm.position.x;
      arm.scale.x = gate.width / 6; // the arm is modelled 6 m long
      const rest = model.getObjectByName('RestPost');
      if (rest) rest.position.x += gate.width - 6;
      inner.add(model);
      g.add(inner);
      return { obj: g, gateModel: model };
    });
  }

  /**
   * Are these decor models loaded? Loads the ones not asked for yet, then builds the view again.
   * Decor isn't in PRELOAD, so the site appears straight away and its decor follows.
   */
  function propsReady(paths) {
    const pending = paths.filter((p) => propFiles.get(p) !== 'done');
    const fresh = pending.filter((p) => !propFiles.has(p));
    if (fresh.length) {
      fresh.forEach((p) => propFiles.set(p, 'loading'));
      A.preload(fresh).then(() => {
        fresh.forEach((p) => propFiles.set(p, 'done'));
        key = '';
        sync();
      });
    }
    return !pending.length;
  }

  /**
   * One floor's decor (site.props): trees, hedges, furniture, stock. Placed as clones, then baked into
   * one mesh per material, so hundreds of models cost a few draw calls. A model that failed to load is skipped.
   */
  function propsPart(list, floor, yAt, sig) {
    const paths = [...new Set(list.map((p) => `${p.model}.glb`))];
    if (!propsReady(paths)) return null;
    return part(`props:${floor}`, JSON.stringify([list, sig]), () => {
      const g = new THREE.Group();
      list.forEach((p) => {
        const m = A.getModel(`${p.model}.glb`);
        if (!m) return;
        m.position.set(p.x, yAt(p.x, p.y) + (p.lift || 0), p.y);
        m.rotation.y = -(p.rot || 0) * Math.PI / 180;
        g.add(m);
      });
      return { obj: A.bake(g) };
    });
  }

  /** A flight of steps up one storey, in a room named "Stairs" of a multi-storey building. */
  function stairsPart(r, floorY) {
    return part(`stairs:${r.id}`, JSON.stringify([r.x, r.y, r.w, r.h, floorY]), () => {
      const { lib } = A.gen;
      const along = r.h >= r.w; // the flight runs along the room's long side, up away from its first door
      const len = along ? r.h : r.w;
      const n = 18;
      const rise = (FH - 0.2) / n;
      const run = Math.min(0.42, (len - 2.5) / n);
      const root = new THREE.Group();
      const t = lib.group(root, 'Stairs');
      for (let i = 0; i < n; i++) lib.box(t, i % 2 ? 'roof_light' : 'floor', 2.2, rise * (i + 1), run, 0, 0, -i * run - run / 2);
      lib.box(t, 'steel', 0.06, 1, n * run, -1.15, rise * n * 0.5, -n * run / 2);
      lib.box(t, 'accent', 2.2, 0.03, 1.2, 0, 0, 0.6); // landing strip at the foot
      lib.finalize(root);
      const door = (r.doors || [])[0]?.side || (along ? 's' : 'e');
      const back = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[door] ?? 0; // the flight climbs away from the door
      root.rotation.y = back;
      const inset = 1.6;
      const foot = {
        s: [r.x + r.w - inset, r.y + r.h - 1.4], n: [r.x + inset, r.y + 1.4],
        e: [r.x + r.w - 1.4, r.y + inset], w: [r.x + 1.4, r.y + r.h - inset],
      }[door];
      root.position.set(foot[0], floorY, foot[1]);
      return { obj: castShadows(root) };
    });
  }

  /**
   * The structure from the asset pack. Returns what it drew, so build() draws the simple shapes for
   * the rest: { structure, roads, parking: Set, zones: Set, gate, floorAt }.
   */
  function buildAssets(site, zones, H) {
    usedParts = new Set();
    const res = { structure: true, roads: true, parking: new Set(), zones: new Set(), gate: false, floorAt: null };
    const cs = containersOf(site);
    const doors = siteDoors(site);
    const contOf = (x, y) => cs.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
    const onEdge = (c, a, b) => (a[1] === b[1]
      ? (a[1] === c.y || a[1] === c.y + c.h) && a[0] >= c.x && b[0] <= c.x + c.w
      : (a[0] === c.x || a[0] === c.x + c.w) && a[1] >= c.y && b[1] <= c.y + c.h);
    const midOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const levels = Math.max(1, ...cs.map((c) => c.floors));
    const wallsOn = Array.from({ length: levels }, (_, f) => RMS.geo.siteWalls(site, f).walls);
    const doorsOn = Array.from({ length: levels }, (_, f) => (f ? siteDoors(site, f) : doors));
    const floorOf = {};
    const lvl = (p, f, tower) => { if (p) p.level = { f, tower }; return p; };

    cs.forEach((c) => {
      const b = buildingPart(c, doors.filter((d) => onEdge(c, d.a, d.b)));
      if (!b) { res.structure = false; return; }
      floorOf[c.id] = b.floorH;
      // Walls on the building's outline are the building's own; the rest are room partitions. One set per storey.
      for (let f = 0; f < c.floors; f++) {
        const segs = wallsOn[f].filter(([p, q]) => contOf(...midOf(p, q)) === c && !onEdge(c, p, q));
        const inner = doorsOn[f].filter((d) => contOf(...midOf(d.a, d.b)) === c && !onEdge(c, d.a, d.b));
        const wh = c.kind === 'warehouse' ? Math.min(H, EAVE - 0.5) : Math.min(H, 3.4); // under the eave / the office ceiling
        if (!segs.length && !inner.length) continue;
        const wp = wallsPart(c, segs, inner, wh, b.floorH + f * FH, f);
        if (!wp) res.structure = false;
        lvl(wp, f, c.floors > 1);
      }
    });
    const towerAt = (x, y) => { const c = contOf(x, y); return !!c && c.floors > 1; };
    if (res.structure) {
      res.floorAt = (x, y, f = 0) => { const c = contOf(x, y); return c ? floorOf[c.id] + Math.min(f, c.floors - 1) * FH : 0.05; };
      site.rooms.forEach((r) => {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const f = RMS.geo.floorOf(r);
        if (!f) roomFloorPart(site, r, res.floorAt(cx, cy));
        const c = contOf(cx, cy);
        if (c && c.floors > 1 && f < c.floors - 1 && /stair/i.test(r.name)) lvl(stairsPart(r, res.floorAt(cx, cy, f)), f, f > 0);
      });
    } else {
      [...usedParts].filter((k) => /^(bldg|walls|floor|stairs):/.test(k)).forEach((k) => usedParts.delete(k));
    }
    const fa = res.floorAt || ((x, y, f = 0) => FL + f * FH);
    zones.forEach((z) => {
      const [cx, cy] = RMS.geo.centroid(z.points);
      const f = RMS.geo.floorOf(z);
      const p = zonePart(z, fa(cx, cy, f));
      if (!p) return;
      lvl(p, f, f > 0 && towerAt(cx, cy));
      res.zones.add(z.id);
      if (p.fx) zoneFx[z.id] = p.fx;
    });
    // Decor, one part per floor: outdoors and every ground floor in the first, upper storeys after.
    const props = site.props || [];
    if (props.length && res.structure) {
      const byFloor = new Map();
      props.forEach((p) => { const f = p.floor || 0; if (!byFloor.has(f)) byFloor.set(f, []); byFloor.get(f).push(p); });
      const sig = cs.map((c) => [c.x, c.y, c.w, c.h, c.floors]);
      byFloor.forEach((list, f) => {
        const yAt = (x, y) => (contOf(x, y) ? res.floorAt(x, y, f) : 0);
        lvl(propsPart(list, f, yAt, sig), f, f > 0);
      });
    }
    (site.parking || []).forEach((pk) => { if (parkingPart(pk)) res.parking.add(pk.id); });
    if ((site.roads || []).length) res.roads = !!roadsPart(site.roads);
    const gate = RMS.geo.gate(site);
    const gp = gate && gatePart(site, gate);
    res.gate = !!gp;
    if (gp?.gateModel !== gateModel) { gateModel = gp?.gateModel || null; gateOpen = false; }
    gateAt = gate;
    dropParts();
    roofNodes = [];
    parts.forEach((p) => (p.roofs || []).forEach((n) => roofNodes.push(n)));
    fadeWalls(!roofsOn);
    return res;
  }

  /* ---------- building the structure ---------- */

  function build(state) {
    if (group) { disposeGroup(group); scene.remove(group); }
    group = new THREE.Group();
    zoneFx = {};
    picks = [];
    boxes = {};
    const addPick = (obj, kind, id) => { obj.userData.pick = { kind, id }; picks.push(obj); };
    /** An invisible floor area you can click. */
    const floorPick = (pts, y, kind, id) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(floorShape(pts)).rotateX(-Math.PI / 2), pickMat);
      m.position.y = y;
      group.add(m);
      addPick(m, kind, id);
    };
    const site = RMS.site(state, siteId);
    const { w, d } = RMS.geo.size(site);
    const H = site.wallHeight || 4;
    const zones = state.zones.filter((z) => z.siteId === siteId);
    // With the asset pack: the models it could draw (the rest gets the simple shapes below).
    const res = assetMode ? buildAssets(site, zones, H) : null;

    // Yard: the site area. With the asset pack, only its outline on the plain ground.
    if (res) {
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([[0, 0], [w, 0], [w, d], [0, d]].map(([x, z]) => new THREE.Vector3(x, 0.01, z))),
        new THREE.LineBasicMaterial({ color: new THREE.Color('#B8C8E2') }),
      );
      group.add(edge);
    } else {
      const yard = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), material(T.yard));
      yard.position.set(w / 2, 0.02, d / 2);
      yard.receiveShadow = true;
      group.add(yard);
    }
    /** An invisible box you can click, over a model that has no pick area of its own. */
    const hitBox = (x0, z0, x1, z1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.2, z1 - z0), pickMat);
      m.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2);
      group.add(m);
      return m;
    };

    // Roads: a raised strip with a dashed centre line. Clickable.
    const roadMat = material(T.road);
    const paintMat = material('#FFFFFF');
    (site.roads || []).forEach((r) => {
      if (res?.roads) {
        addPick(hitBox(r.x, r.y, r.x + r.w, r.y + r.h), 'road', r.id);
        boxes[`road:${r.id}`] = { x0: r.x, x1: r.x + r.w, z0: r.y, z1: r.y + r.h, y: 0.1 };
        return;
      }
      const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.06, r.h), roadMat);
      m.position.set(r.x + r.w / 2, 0.09, r.y + r.h / 2);
      m.receiveShadow = true;
      group.add(m);
      const horiz = r.w >= r.h;
      const len = horiz ? r.w : r.h;
      for (let k = 1; k + 1.2 < len; k += 2.4) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(horiz ? 1.2 : 0.18, 0.02, horiz ? 0.18 : 1.2), paintMat);
        dash.position.set(horiz ? r.x + k + 0.6 : r.x + r.w / 2, 0.13, horiz ? r.y + r.h / 2 : r.y + k + 0.6);
        group.add(dash);
      }
      m.userData.pick = { kind: 'road', id: r.id };
      picks.push(m);
      boxes[`road:${r.id}`] = { x0: r.x, x1: r.x + r.w, z0: r.y, z1: r.y + r.h, y: 0.1 };
    });

    // Parking areas: the same surface with white slot lines and a "P" sign. Clickable.
    (site.parking || []).forEach((pk) => {
      const kind = { loading: 'Loading', unloading: 'Unloading' }[pk.kind];
      const l = label(`P · ${pk.name}`, 'parking', kind ? { cls: 'tone-accent', text: kind } : null);
      l.position.set(pk.x + pk.w / 2, 1.2, pk.y + pk.h / 2);
      group.add(l);
      boxes[`parking:${pk.id}`] = { x0: pk.x, x1: pk.x + pk.w, z0: pk.y, z1: pk.y + pk.h, y: 0.1 };
      if (res?.parking.has(pk.id)) { addPick(hitBox(pk.x, pk.y, pk.x + pk.w, pk.y + pk.h), 'parking', pk.id); return; }
      const m = new THREE.Mesh(new THREE.BoxGeometry(pk.w, 0.06, pk.h), roadMat);
      m.position.set(pk.x + pk.w / 2, 0.09, pk.y + pk.h / 2);
      m.receiveShadow = true;
      group.add(m);
      const slots = RMS.trucks.parkingSlots({ parking: [pk] });
      const across = (pk.entry || 's') === 'n' || (pk.entry || 's') === 's';
      const edges = slots.map((sl) => (across ? sl.x : sl.y) - 2);
      if (slots.length) edges.push((across ? slots[slots.length - 1].x : slots[slots.length - 1].y) + 2);
      edges.forEach((c) => {
        const line = new THREE.Mesh(new THREE.BoxGeometry(across ? 0.2 : pk.w, 0.02, across ? pk.h : 0.2), paintMat);
        line.position.set(across ? c : pk.x + pk.w / 2, 0.13, across ? pk.y + pk.h / 2 : c);
        group.add(line);
      });
      m.userData.pick = { kind: 'parking', id: pk.id };
      picks.push(m);
    });

    // A slab under each building, plus one under any room that's in no building (a guard hut).
    const slabMat = material(T.wall);
    const addSlab = (r) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(r.w + WALL_T, SLAB, r.h + WALL_T, 2, 0.1), slabMat);
      m.position.set(r.x + r.w / 2, SLAB / 2, r.y + r.h / 2);
      m.receiveShadow = true;
      m.castShadow = true;
      group.add(m);
    };
    const buildings = site.buildings || [];
    const inBuilding = (r) => buildings.some((o) => r.x >= o.x && r.y >= o.y && r.x + r.w <= o.x + o.w && r.y + r.h <= o.y + o.h);
    const simple = !res?.structure; // buildings, walls and doors drawn with simple shapes
    if (simple) buildings.forEach(addSlab);
    if (simple) site.rooms.forEach((r) => { if (!inBuilding(r)) addSlab(r); });
    // Roofs: over each building, and over any hut outside them. Shown or hidden with setRoofs().
    roofGroup = new THREE.Group();
    roofGroup.visible = roofsOn;
    const roofMat = material(T.roof);
    const roofEdgeMat = material(T.roofShade);
    const addRoof = (r) => {
      const y = SLAB + H + CAP;
      const edge = new THREE.Mesh(new RoundedBoxGeometry(r.w + WALL_T + 0.8, 0.3, r.h + WALL_T + 0.8, 2, 0.12), roofEdgeMat);
      edge.position.set(r.x + r.w / 2, y + 0.15, r.y + r.h / 2);
      const top = new THREE.Mesh(new RoundedBoxGeometry(r.w + WALL_T + 0.2, 0.3, r.h + WALL_T + 0.2, 2, 0.12), roofMat);
      top.position.set(r.x + r.w / 2, y + 0.4, r.y + r.h / 2);
      edge.castShadow = true;
      top.castShadow = true;
      roofGroup.add(edge, top);
    };
    if (simple) buildings.forEach(addRoof);
    if (simple) site.rooms.forEach((r) => { if (!inBuilding(r)) addRoof(r); });
    group.add(roofGroup);
    // With several buildings, name each one above its roof line.
    if (buildings.length > 1) {
      buildings.forEach((b) => {
        const n = b.floors || 1;
        const l = label(n > 1 ? `${b.name} · ${n} floors` : b.name, 'building');
        l.position.set(b.x + b.w / 2, simple ? SLAB + H + 3.2 : (n > 1 ? n * FH + 2 : EAVE + 2), b.y + 6);
        group.add(l);
      });
    }

    const onSlab = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    floorAt = res?.floorAt || ((x, y, f = 0) => (buildings.some((o) => onSlab(x, y, o)) || site.rooms.some((r) => onSlab(x, y, r)) ? FL + f * FH : 0.06));
    inTower = (x, y) => !!RMS.geo.tower(site, x, y);
    /** Tag what belongs to one floor of a multi-storey building, for the floor view (see applyLevels). */
    const tag = (obj, f, x, y) => {
      const t = RMS.geo.tower(site, x, y);
      if (t) { obj.userData.level = f; obj.userData.top = (t.floors || 1) - 1; }
      return obj;
    };
    const fy = (o) => { const [cx, cy] = o.points ? RMS.geo.centroid(o.points) : [o.x + o.w / 2, o.y + o.h / 2]; return floorAt(cx, cy, RMS.geo.floorOf(o)); };
    site.rooms.forEach((r) => {
      const y = fy(r);
      floorPick([[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]], y + 0.01, 'room', r.id);
      tag(picks[picks.length - 1], RMS.geo.floorOf(r), r.x + r.w / 2, r.y + r.h / 2);
      boxes[`room:${r.id}`] = { x0: r.x, z0: r.y, x1: r.x + r.w, z1: r.y + r.h, y };
    });

    // Walls with door gaps (shared walls once), each with a teal strip on top.
    // Horizontal walls run a little past their ends to close the corners; vertical walls stop
    // short and sit a hair lower, so overlapping faces never flicker.
    const { walls, doors } = simple ? RMS.geo.siteWalls(site) : { walls: [], doors: [] };
    const wallMat = material(T.wall);
    const capMat = material(T.roof);
    walls.forEach(([a, b]) => {
      const horiz = a[1] === b[1];
      const len = horiz ? b[0] - a[0] : b[1] - a[1];
      const along = horiz ? len + WALL_T : Math.max(0.05, len - WALL_T);
      const hh = horiz ? H : H - 0.01;
      const sx = horiz ? along : WALL_T;
      const sz = horiz ? WALL_T : along;
      const cx = (a[0] + b[0]) / 2;
      const cz = (a[1] + b[1]) / 2;
      const wall = new THREE.Mesh(new RoundedBoxGeometry(sx, hh, sz, 2, 0.06), wallMat);
      wall.position.set(cx, SLAB + hh / 2, cz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      const cap = new THREE.Mesh(new RoundedBoxGeometry(sx + 0.04, CAP, sz + 0.04, 2, 0.06), capMat);
      cap.position.set(cx, SLAB + hh + CAP / 2 - 0.02, cz);
      cap.castShadow = true;
      group.add(wall, cap);
    });

    // Door thresholds: a thin accent strip on the floor where a gap is.
    const doorMat = material(T.accent);
    doors.forEach(([a, b]) => {
      const horiz = a[1] === b[1];
      const len = horiz ? b[0] - a[0] : b[1] - a[1];
      const m = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : WALL_T, 0.03, horiz ? WALL_T : len), doorMat);
      m.position.set((a[0] + b[0]) / 2, SLAB + 0.015, (a[1] + b[1]) / 2);
      group.add(m);
    });

    // Zones.
    zones.forEach((z) => {
      const zy = fy(z);
      const [zx, zz] = RMS.geo.centroid(z.points);
      boxes[`zone:${z.id}`] = bbox(z.points, zy);
      if (res?.zones.has(z.id)) { // drawn from the asset pack
        floorPick(z.points, zy + 0.05, 'zone', z.id);
        tag(picks[picks.length - 1], RMS.geo.floorOf(z), zx, zz);
        return;
      }
      if (z.type === 'general') floorPick(z.points, FL + 0.03, 'zone', z.id);
      if (z.type === 'private') {
        // A frosted block: you can see the room is there, not who is inside.
        const geom = new THREE.ExtrudeGeometry(floorShape(z.points), { depth: H - 0.1, bevelEnabled: false });
        geom.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geom, material(T.zones.private, {
          transparent: true, opacity: T.zones.privateOpacity, depthWrite: false,
        }));
        m.position.y = FL + 0.02;
        group.add(m);
        addPick(m, 'zone', z.id);
      } else if (z.type === 'restricted') {
        const fill = new THREE.Mesh(new THREE.ShapeGeometry(floorShape(z.points)), material(T.zones.restricted, {
          transparent: true, opacity: 0.1, depthWrite: false,
        }));
        fill.geometry.rotateX(-Math.PI / 2);
        fill.position.y = FL + 0.02;
        group.add(fill);
        addPick(fill, 'zone', z.id);
        const edgeMat = material(T.zones.restricted, { emissive: new THREE.Color(T.zones.restricted), emissiveIntensity: 0 });
        zoneFx[z.id] = { type: 'restricted', fillMat: fill.material, edgeMat };
        z.points.forEach((p, i) => {
          const q = z.points[(i + 1) % z.points.length];
          const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const edge = new THREE.Mesh(new THREE.BoxGeometry(len + 0.25, 0.06, 0.25), edgeMat);
          edge.position.set((p[0] + q[0]) / 2, FL + 0.05, (p[1] + q[1]) / 2);
          edge.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
          group.add(edge);
        });
      }
      // General zones: no fill, label only.
    });

    // Labels. A zone with the same name as a room shares the room's label.
    const labelY = FL + H + 1.2;
    const zoneByName = {};
    zones.forEach((z) => { zoneByName[z.name.trim().toLowerCase()] = z; });
    const merged = new Set();
    site.rooms.forEach((r) => {
      const z = zoneByName[r.name.trim().toLowerCase()];
      if (z) merged.add(z.id);
      const l = label(r.name, 'room', z ? ZONE_CHIP[z.type] : null);
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      // In a multi-storey building, just under the next floor up; elsewhere above the walls.
      l.position.set(cx, inTower(cx, cy) ? fy(r) + 2.6 : labelY, cy);
      tag(l, RMS.geo.floorOf(r), cx, cy);
      group.add(l);
      if (z?.type === 'private') addCountChip(z, l);
    });
    zones.filter((z) => !merged.has(z.id)).forEach((z) => {
      const [cx, cy] = RMS.geo.centroid(z.points);
      const l = label(z.name, `zone zone-${z.type}`, ZONE_CHIP[z.type]);
      l.position.set(cx, inTower(cx, cy) ? fy(z) + (z.type === 'private' ? 2.6 : 0.8) : (z.type === 'private' ? labelY : FL + 0.8), cy);
      tag(l, RMS.geo.floorOf(z), cx, cy);
      group.add(l);
      if (z.type === 'private') addCountChip(z, l);
    });

    // Gate: two posts and a bar.
    const gate = RMS.geo.gate(site);
    if (gate) {
      // Built along local x, then turned to match the plan (plan rotation is clockwise with y down).
      const gg = new THREE.Group();
      gg.position.set(gate.x, 0, gate.y);
      gg.rotation.y = -gate.rotation * Math.PI / 180;
      if (!res?.gate) { // the guardhouse model, when loaded, is one of the asset parts
        const postMat = material(T.roof);
        [-1, 1].forEach((side) => {
          const post = new THREE.Mesh(new RoundedBoxGeometry(0.5, 2.4, 0.5, 2, 0.12), postMat);
          post.position.set(side * gate.width / 2, 1.2, 0);
          post.castShadow = true;
          gg.add(post);
        });
        const bar = new THREE.Mesh(new RoundedBoxGeometry(gate.width + 0.4, 0.25, 0.25, 2, 0.08), material(T.roofShade));
        bar.position.set(0, 2.2, 0);
        bar.castShadow = true;
        gg.add(bar);
      }
      const hit = new THREE.Mesh(new THREE.BoxGeometry(gate.width + 1.5, 3, 2.5), pickMat); // easier to click
      hit.position.y = 1.5;
      gg.add(hit);
      group.add(gg);
      addPick(gg, 'gate', 'gate');
      const hw = gate.width / 2 + 0.5;
      boxes['gate:gate'] = gate.rotation % 180
        ? { x0: gate.x - 1, x1: gate.x + 1, z0: gate.y - hw, z1: gate.y + hw, y: 0 }
        : { x0: gate.x - hw, x1: gate.x + hw, z0: gate.y - 1, z1: gate.y + 1, y: 0 };
      const l = label(gate.name, 'gate');
      l.position.set(gate.x, res?.gate ? 4 : 3.4, gate.y);
      group.add(l);
    }

    scene.add(group);
    structLabels = [];
    group.traverse((o) => {
      if (!o.isCSS2DObject) return;
      // Restricted zones are safety information, so they win over ordinary room names.
      const cl = o.element.classList;
      o.userData.pri = cl.contains('gate') ? 650 : cl.contains('building') ? 645 : cl.contains('zone-restricted') || o.element.querySelector('.restricted') ? 640 : 600;
      structLabels.push(o);
    });

    // Sun and shadow area follow the site.
    const r = Math.max(w, d);
    sun.position.set(w / 2 - r * 0.35, r * 0.9, d / 2 + r * 0.25);
    sun.target.position.set(w / 2, 0, d / 2);
    const sc = sun.shadow.camera;
    sc.left = -r * 0.8; sc.right = r * 0.8; sc.top = r * 0.8; sc.bottom = -r * 0.8;
    sc.near = 1; sc.far = r * 3;
    sc.updateProjectionMatrix();

    updateTrucks(); // the gate or the roads may have changed
    applyLevels();
    applySelection(false);
  }

  /** Is something on floor f at a plan point shown? Only multi-storey buildings are cut by the floor view. */
  const levelShown = (f, x, y) => floorView === null || (f || 0) === floorView || !inTower(x, y);

  /**
   * The floor view: with a floor picked, multi-storey buildings show only that storey and the ones
   * under it (no roof), and only that floor's rooms, zones, labels and people. Everything else on
   * the site stays as it is. Roofs follow setRoofs() when every floor is shown.
   */
  function applyLevels() {
    const cut = floorView;
    parts.forEach((p) => {
      (p.floorNodes || []).forEach((n, i) => { if (n) n.visible = cut === null || i <= cut; });
      if (p.level?.tower) p.obj.visible = cut === null || p.level.f <= cut;
    });
    roofNodes.forEach((n) => { n.visible = roofsOn && !(cut !== null && n.userData.tower); });
    group?.traverse((o) => {
      if (o.userData.level === undefined) return;
      // Room and zone labels: the picked floor's; with every floor shown, the top floor's (the one you see from above).
      const on = o.userData.level === (cut === null ? o.userData.top : cut);
      o.userData.levelHidden = !on;
      o.visible = on;
    });
  }

  /**
   * Free a group's labels and GPU data. Models cloned from a GLB (userData.shared) share the cached
   * file's geometry and materials, so they're skipped. mats = false keeps materials (palette materials
   * from the generators are shared by every part).
   */
  function disposeGroup(g, mats = true) {
    const walk = (obj) => {
      if (obj.isCSS2DObject) obj.element.remove();
      if (obj.userData.shared) return;
      if (obj.geometry) obj.geometry.dispose();
      if (mats && obj.material) obj.material.dispose();
      obj.children.forEach(walk);
    };
    walk(g);
  }

  /** A private zone's label gets a "2 inside" chip. Counts only, never names. */
  function addCountChip(z, labelObj) {
    const chip = document.createElement('span');
    chip.className = 'chip count';
    chip.style.display = 'none';
    labelObj.element.appendChild(chip);
    zoneFx[z.id] = { type: 'private', chip, count: 0 };
  }

  /* ---------- people ---------- */

  const peopleGroup = new THREE.Group();
  scene.add(peopleGroup);
  const avatars = new Map(); // key → { group, ring, tag }
  const bodyGeo = new THREE.CapsuleGeometry(0.38, 0.6, 4, 12);
  const headGeo = new THREE.SphereGeometry(0.3, 16, 12);
  const ringGeo = new THREE.RingGeometry(0.75, 1.0, 32).rotateX(-Math.PI / 2);
  const roleMats = {};
  const roleMat = (role, ghost) => {
    const k = `${role}:${ghost ? 1 : 0}`;
    if (!roleMats[k]) {
      roleMats[k] = material(T.roles[role] || T.muted, ghost ? { transparent: true, opacity: 0.35, depthWrite: false } : {});
    }
    return roleMats[k];
  };
  const headMat = material(T.wall);
  const ghostHeadMat = material(T.wall, { transparent: true, opacity: 0.35, depthWrite: false });
  const selMat = material(T.accent, { emissive: new THREE.Color(T.accent), emissiveIntensity: 0.35 });
  let hoverId = null;
  let hoverEquip = null;
  let labelsOn = opts.labels !== false; // status labels above people and forklifts
  let namesOn = opts.names !== false; // people's names on those labels (hover or select still shows them)

  /** The selection ring model at a scale, or the simple teal ring. */
  function selRing(scale, y = 0.04) {
    const m = assetMode ? A.getModel('props/selection_ring.glb') : null;
    const sel = m || new THREE.Mesh(ringGeo, selMat);
    if (m) sel.scale.setScalar(scale);
    else sel.scale.set(scale * 0.53, 1, scale * 0.53); // ringGeo is 1 m across the outside, the model 0.85 m
    sel.position.y = y;
    sel.visible = false;
    return sel;
  }

  /** A character model for a role, playing Idle, or null when it didn't load. */
  function makeCharacter(role, ghost, look) {
    const m = assetMode ? A.getModel(characterFor(role, look)) : null;
    if (!m) return null;
    m.scale.setScalar(PEOPLE_SCALE);
    const mats = [];
    if (ghost) {
      m.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        Object.assign(o.material, { transparent: true, opacity: 0.35, depthWrite: false });
        o.castShadow = false;
        mats.push(o.material);
      });
    }
    A.play(m, 'Idle');
    return { model: m, mats };
  }

  /** A toy figure: role-colored capsule body, light head, a red ring under alerted visitors. */
  function makeAvatar(rec, ghost) {
    const g = new THREE.Group();
    g.userData.personId = rec.id;
    g.userData.pick = { kind: ghost ? 'ghost' : 'person', id: rec.id };
    const ch = makeCharacter(rec.person.role, ghost, rec.person.look);
    if (ch) {
      // The role's character model at real size; it faces where it walks (see updatePeople).
      const ring = new THREE.Mesh(ringGeo, material(T.zones.restricted, { transparent: true, opacity: 0.8, depthWrite: false }));
      ring.position.y = 0.03;
      ring.visible = false;
      const sel = selRing(1.1);
      const tag = ghost
        ? label(`${rec.person.name} (last seen)`, `person role-${rec.person.role}`)
        : label(rec.person.name, `person role-${rec.person.role}`, { cls: 'st', text: '' });
      tag.position.y = 1.84 * PEOPLE_SCALE + 0.5;
      tag.visible = false;
      g.add(ch.model, ring, sel, tag);
      return {
        group: g, ring, ringBase: 1.6, sel, tag, chip: ghost ? null : tag.element.lastChild, statusKey: '',
        model: ch.model, mats: ch.mats, speed: 0,
      };
    }
    const body = new THREE.Mesh(bodyGeo, roleMat(rec.person.role, ghost));
    body.position.y = 0.68;
    const head = new THREE.Mesh(headGeo, ghost ? ghostHeadMat : headMat);
    head.position.y = 1.65;
    body.castShadow = !ghost;
    head.castShadow = !ghost;
    const ring = new THREE.Mesh(ringGeo, material(T.zones.restricted, { transparent: true, opacity: 0.8, depthWrite: false }));
    ring.position.y = 0.03;
    ring.visible = false;
    const sel = new THREE.Mesh(ringGeo, selMat);
    sel.position.y = 0.04;
    sel.scale.set(0.85, 1, 0.85);
    sel.visible = false;
    const tag = ghost
      ? label(`${rec.person.name} (last seen)`, `person role-${rec.person.role}`)
      : label(rec.person.name, `person role-${rec.person.role}`, { cls: 'st', text: '' });
    tag.position.y = 2.5;
    tag.visible = false;
    g.add(body, head, ring, sel, tag);
    g.scale.setScalar(1.6); // a bit larger than life so people read at site scale
    return { group: g, ring, ringBase: 1, sel, tag, chip: ghost ? null : tag.element.lastChild, statusKey: '' };
  }

  function removeAvatar(k) {
    const a = avatars.get(k);
    a.tag.element.remove();
    a.ring.material.dispose();
    if (a.model) { A.release(a.model); a.mats.forEach((m) => m.dispose()); }
    peopleGroup.remove(a.group);
    avatars.delete(k);
  }

  const _prev = new THREE.Vector3();

  function updatePeople(t, dt) {
    if (!siteId) return;
    const recs = RMS.live(RMS.store.get());
    const show = [];
    recs.forEach((r) => {
      if (r.kind === 'site' && r.siteId === siteId && !r.rides) show.push({ r, x: r.x, y: r.y, f: r.floor || 0, ghost: false }); // operators sit on their forklift
      // Only when the client turns on "show last known position" (off by default).
      else if (r.kind === 'paused' && r.lastKnown?.siteId === siteId) show.push({ r, x: r.lastKnown.x, y: r.lastKnown.y, f: r.lastKnown.floor || 0, ghost: true });
    });

    const seen = new Set();
    show.forEach(({ r, x, y, f, ghost }) => {
      const k = `${r.id}:${ghost ? 'ghost' : 'live'}`;
      seen.add(k);
      let a = avatars.get(k);
      const target = new THREE.Vector3(x, floorAt(x, y, f), y);
      if (!a) {
        a = makeAvatar(r, ghost);
        a.group.position.copy(target);
        avatars.set(k, a);
        peopleGroup.add(a.group);
      }
      // Glide: simulated people already move smoothly; phone reports jump, so ease toward them.
      _prev.copy(a.group.position);
      a.group.position.lerp(target, 0.15);
      if (a.model) {
        // Walk while moving, facing the way they go (the model's front is +Z); Idle when still.
        const dx = a.group.position.x - _prev.x;
        const dz = a.group.position.z - _prev.z;
        a.speed += (Math.hypot(dx, dz) / Math.max(dt, 1e-3) - a.speed) * 0.2;
        const walking = a.speed > 0.3;
        if (walking && Math.hypot(dx, dz) > 1e-4) {
          let dd = faceAlong(dx, dz) - a.model.rotation.y;
          dd = ((dd + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
          a.model.rotation.y += dd * 0.2;
        }
        A.play(a.model, walking ? 'Walk' : 'Idle', { fade: 0.25 });
      }
      a.ring.visible = !!r.alert;
      if (r.alert) {
        const sc = (1 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6))) * a.ringBase;
        a.ring.scale.set(sc, 1, sc);
      }
      const picked = !ghost && selection?.kind === 'person' && selection.id === r.id;
      a.sel.visible = picked;
      if (a.chip && r.status) {
        const sk = r.status.text + r.status.tone;
        if (sk !== a.statusKey) {
          a.statusKey = sk;
          a.chip.textContent = r.status.text;
          a.chip.className = `chip st tone-${r.status.tone}`;
        }
      }
      const onView = levelShown(f, x, y); // hidden on floors the floor view cuts away
      a.group.visible = onView;
      a.tag.visible = onView && (hoverId === r.id || picked || (labelsOn && !ghost));
      a.tag.userData.pri = hoverId === r.id || picked ? 1000 : r.alert ? 900 : 400;
      // With names off the label shows only the status; hovering or selecting brings the name back.
      const nameEl = a.tag.element.firstChild;
      const showName = namesOn || hoverId === r.id || picked || !a.chip;
      if (nameEl.dataset.shown !== String(showName)) {
        nameEl.dataset.shown = String(showName);
        nameEl.style.display = showName ? '' : 'none';
      }
    });
    [...avatars.keys()].forEach((k) => { if (!seen.has(k)) removeAvatar(k); });

    // Private zones: a head count, no names.
    const counts = RMS.occupancy.privateCounts(recs, siteId);
    // Restricted zones pulse while a visitor is inside.
    const alertZones = new Set(recs.filter((r) => r.alert && r.siteId === siteId).map((r) => r.zone.id));
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    Object.entries(zoneFx).forEach(([id, fx]) => {
      if (fx.type === 'private') {
        const n = counts[id] || 0;
        if (n !== fx.count) {
          fx.count = n;
          fx.chip.textContent = `${n} inside`;
          fx.chip.style.display = n ? '' : 'none';
        }
      } else if (fx.type === 'restricted') {
        const on = alertZones.has(id);
        fx.edgeMat.emissiveIntensity = on ? 0.2 + 0.8 * pulse : 0;
        if (fx.asset) fx.fillMat.emissiveIntensity = on ? 0.15 + 0.35 * pulse : 0;
        else fx.fillMat.opacity = on ? 0.12 + 0.2 * pulse : 0.1;
      }
    });
  }

  /* ---------- trucks waiting at the gate ---------- */

  const truckGroup = new THREE.Group();
  scene.add(truckGroup);
  const trucks = new Map(); // trip id -> { group, sel, nameEl, chip, key }

  /**
   * The truck models (front +Z): truck_with_driver while it drives, the empty truck while it waits or
   * is parked. Both sit in `body`, which slides along the truck so its rear meets the slot's door end.
   */
  function makeAssetTruck() {
    const empty = assetMode ? A.getModel('vehicles/truck.glb') : null;
    const driven = assetMode ? A.getModel('vehicles/truck_with_driver.glb') : null;
    if (!empty || !driven) return null;
    const g = new THREE.Group();
    const body = new THREE.Group();
    driven.visible = false;
    body.add(empty, driven);
    g.add(body);
    A.play(driven, 'Seated');
    return { g, asset: { body, empty, driven, off: 0 } };
  }

  /** How deep the slot a parked truck is in (its rear goes to the door end), or null in the yard. */
  function slotDepth(tr) {
    const site = RMS.site(RMS.store.get(), siteId);
    const pk = tr.parkId && (site?.parking || []).find((p) => p.id === tr.parkId);
    if (pk) return (pk.entry || 's') === 'n' || (pk.entry || 's') === 's' ? pk.h : pk.w;
    return tr.place === 'Loading bay' ? 8.4 : null;
  }

  /** A small toy truck, cab toward local -z. */
  function makeTruck() {
    const g = new THREE.Group();
    const add = (geom, mat, x, y, z) => {
      const m = new THREE.Mesh(geom, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
      return m;
    };
    add(new RoundedBoxGeometry(2.4, 2.6, 5.2, 2, 0.15), material(T.wall), 0, 1.75, 1.2);
    add(new RoundedBoxGeometry(2.4, 2.1, 1.9, 2, 0.25), material(T.roles.driver), 0, 1.45, -2.5);
    add(new THREE.BoxGeometry(2.0, 0.7, 0.05), material(T.ink), 0, 1.95, -3.46);
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16).rotateZ(Math.PI / 2);
    const wheelMat = material(T.ink);
    [-2.5, 0.2, 2.6].forEach((z) => [-1.15, 1.15].forEach((x) => add(wheelGeo, wheelMat, x, 0.45, z)));
    return g;
  }

  /**
   * Trucks from the trips (RMS.trucks.atSite): waiting outside the gate, driving along the
   * roads, parked in a slot, or driving out. Positions come from the clock, so they're simply
   * placed every frame; the truck only turns smoothly.
   */
  function updateTrucks() {
    if (!siteId) return;
    const list = RMS.trucks.atSite(RMS.store.get(), siteId);
    const seen = new Set();
    list.forEach((tr) => {
      seen.add(tr.id);
      let t = trucks.get(tr.id);
      if (!t) {
        const made = makeAssetTruck();
        const g = made ? made.g : makeTruck();
        g.userData.pick = { kind: 'truck', id: tr.id };
        let sel;
        if (made) sel = selRing(7, 0.06);
        else {
          sel = new THREE.Mesh(ringGeo, selMat);
          sel.scale.set(4.4, 1, 4.4);
          sel.position.y = 0.06;
          sel.visible = false;
        }
        const tag = label('', 'truck', { cls: 'st', text: '' });
        tag.position.set(0, made ? 5 : 4.3, 0);
        g.add(sel, tag);
        g.position.set(tr.x, 0, tr.y);
        truckGroup.add(g);
        t = { group: g, sel, tag, nameEl: tag.element.firstChild, chip: tag.element.lastChild, key: '', asset: made?.asset || null };
        trucks.set(tr.id, t);
        t.group.rotation.y = t.asset ? faceAlong(tr.dir[0], tr.dir[1]) : Math.atan2(-tr.dir[0], -tr.dir[1]);
      }
      // The cab faces tr.dir: the models' fronts are +Z, the simple truck's cab is local -z.
      const want = t.asset ? faceAlong(tr.dir[0], tr.dir[1]) : Math.atan2(-tr.dir[0], -tr.dir[1]);
      if (t.asset) {
        const a = t.asset;
        a.driven.visible = !!tr.moving;
        a.empty.visible = !tr.moving;
        // Parked: ease the truck back until its rear (5.6 m behind its centre) meets the door end.
        const depth = !tr.moving && tr.state === 'docked' ? slotDepth(tr) : null;
        const off = depth ? 5.6 - depth / 2 : 0;
        a.off += (off - a.off) * 0.08;
        a.body.position.z = a.off;
      }
      t.group.position.set(tr.x, 0, tr.y);
      let dd = want - t.group.rotation.y;
      dd = ((dd + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      t.group.rotation.y += dd * 0.2;
      const k = `${tr.driver?.name}|${tr.status.text}|${tr.status.tone}`;
      if (k !== t.key) {
        t.key = k;
        t.chip.textContent = tr.status.text;
        t.chip.className = `chip st tone-${tr.status.tone}`;
      }
      t.sel.visible = selection?.kind === 'truck' && selection.id === tr.id;
      t.tag.userData.pri = t.sel.visible ? 1000 : tr.state === 'waiting' ? 800 : 700;
      // The plate always; the driver's name only with names on (or when selected).
      const plate = tr.trip.vehicle.replace(/^Truck\s*/i, '');
      const nm = namesOn || t.sel.visible ? `${plate} · ${tr.driver?.name || 'no driver'}` : plate;
      if (t.nameEl.textContent !== nm) t.nameEl.textContent = nm;
    });
    [...trucks.keys()].forEach((id) => { if (!seen.has(id)) removeTruck(id); });

    // The barrier opens while a truck drives through the gate (in or out), then closes behind it.
    if (gateModel && gateAt) {
      const near = list.some((tr) => tr.moving && Math.hypot(tr.x - gateAt.x, tr.y - gateAt.y) < 14);
      if (near !== gateOpen) {
        gateOpen = near;
        A.play(gateModel, near ? 'BarrierOpen' : 'BarrierClose', { once: true });
      }
    }
  }

  function removeTruck(id) {
    const t = trucks.get(id);
    if (t.asset) A.release(t.asset.driven);
    disposeGroup(t.group);
    truckGroup.remove(t.group);
    trucks.delete(id);
  }

  /* ---------- forklifts ---------- */

  const equipGroup = new THREE.Group();
  scene.add(equipGroup);
  const forklifts = new Map(); // id -> { group, tag, chip, sel, statusKey }
  const forkMat = material(T.equip.forklift);
  const darkMat = material(T.ink);

  /**
   * The forklift models (forks toward +Z): forklift_with_operator while someone drives it (its pallet
   * shows only while carrying, with the forks raised a little), the empty forklift otherwise.
   */
  function makeAssetForklift(e) {
    const plain = assetMode ? A.getModel('vehicles/forklift.glb') : null;
    const ridden = assetMode ? A.getModel('vehicles/forklift_with_operator.glb') : null;
    const forks = ridden?.getObjectByName('Forks');
    if (!plain || !forks) return null;
    const g = new THREE.Group();
    g.userData.pick = { kind: 'forklift', id: e.id };
    ridden.visible = false;
    g.add(plain, ridden);
    const load = [];
    forks.traverse((o) => { if (o.isMesh && LOAD_ROLES.has(o.material.name)) load.push(o); });
    A.play(ridden, 'Seated');
    const sel = selRing(2.5);
    const tag = label(e.asset.name.replace(/^Forklift\s*/i, ''), 'equip', { cls: 'st', text: '' });
    tag.position.y = 3.4;
    g.add(sel, tag);
    return {
      group: g, tag, nameEl: tag.element.firstChild, chip: tag.element.lastChild, sel, statusKey: '', opKey: null, opId: null,
      asset: { plain, ridden, load, forks, forksY: forks.position.y },
    };
  }

  /** A toy forklift, forks toward local -z. */
  function makeForklift(e) {
    const made = makeAssetForklift(e);
    if (made) return made;
    const g = new THREE.Group();
    g.userData.pick = { kind: 'forklift', id: e.id };
    const add = (geom, mat, x, y, z) => {
      const m = new THREE.Mesh(geom, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      g.add(m);
    };
    add(new RoundedBoxGeometry(1.3, 1.0, 2.0, 2, 0.15), forkMat, 0, 0.8, 0.25); // body
    add(new RoundedBoxGeometry(1.3, 0.7, 0.5, 2, 0.12), darkMat, 0, 0.75, 1.3); // counterweight
    [[-0.58, -0.35], [0.58, -0.35], [-0.58, 0.85], [0.58, 0.85]].forEach(([x, z]) => {
      add(new THREE.BoxGeometry(0.08, 1.3, 0.08), darkMat, x, 1.95, z); // cage posts
    });
    add(new THREE.BoxGeometry(1.35, 0.08, 1.4), darkMat, 0, 2.62, 0.25); // roof
    [-0.42, 0.42].forEach((x) => add(new THREE.BoxGeometry(0.12, 2.6, 0.12), darkMat, x, 1.4, -0.85)); // mast
    [-0.3, 0.3].forEach((x) => add(new THREE.BoxGeometry(0.16, 0.06, 1.2), darkMat, x, 0.2, -1.5)); // forks
    const wheel = new THREE.CylinderGeometry(0.33, 0.33, 0.26, 14).rotateZ(Math.PI / 2);
    [[-0.68, -0.4], [0.68, -0.4], [-0.68, 0.95], [0.68, 0.95]].forEach(([x, z]) => add(wheel, darkMat, x, 0.33, z));
    // The operator, seated (colored by role), and a pallet that shows while carrying.
    const driver = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.35, 4, 10), roleMat('employee'));
    torso.position.set(0, 1.75, 0.35);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), headMat);
    head.position.set(0, 2.25, 0.35);
    driver.add(torso, head);
    driver.visible = false;
    g.add(driver);
    const pallet = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.15), darkMat);
    base.position.set(0, 0.32, -1.5);
    const load = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.8, 1.05, 2, 0.06), material(T.equip.cargo));
    load.position.set(0, 0.8, -1.5);
    load.castShadow = true;
    pallet.add(base, load);
    pallet.visible = false;
    g.add(pallet);
    const sel = new THREE.Mesh(ringGeo, selMat);
    sel.scale.set(1.8, 1, 1.8);
    sel.position.y = 0.04;
    sel.visible = false;
    const tag = label(e.asset.name.replace(/^Forklift\s*/i, ''), 'equip', { cls: 'st', text: '' });
    tag.position.y = 3.3;
    g.add(sel, tag);
    g.scale.setScalar(1.3);
    return { group: g, tag, nameEl: tag.element.firstChild, chip: tag.element.lastChild, sel, driver, torso, pallet, statusKey: '', opKey: null, opId: null };
  }

  function removeForklift(id) {
    const f = forklifts.get(id);
    if (f.asset) A.release(f.asset.ridden);
    f.tag.element.remove();
    equipGroup.remove(f.group);
    forklifts.delete(id);
  }

  function updateEquipment() {
    if (!siteId) return;
    const list = RMS.equipment(RMS.store.get()).filter((e) => e.siteId === siteId);
    const seen = new Set();
    list.forEach((e) => {
      seen.add(e.id);
      let f = forklifts.get(e.id);
      const target = new THREE.Vector3(e.x, floorAt(e.x, e.y), e.y);
      if (!f) {
        f = makeForklift(e);
        f.group.position.copy(target);
        forklifts.set(e.id, f);
        equipGroup.add(f.group);
      }
      f.group.position.lerp(target, 0.15);
      if (e.heading) {
        // Turn smoothly toward the direction of travel (the shortest way round).
        const want = f.asset ? faceAlong(e.heading[0], e.heading[1]) : Math.atan2(-e.heading[0], -e.heading[1]);
        let dd = want - f.group.rotation.y;
        dd = ((dd + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        f.group.rotation.y += dd * 0.12;
      }
      const sk = e.status.text + e.status.tone;
      if (sk !== f.statusKey) {
        f.statusKey = sk;
        f.chip.textContent = e.status.text;
        f.chip.className = `chip st tone-${e.status.tone}`;
      }
      // Who's driving it, shown on the label and as a seated figure.
      const opKey = e.operator ? e.operator.id : '';
      if (opKey !== f.opKey) {
        f.opKey = opKey;
        f.opId = e.operator?.id || null;
        if (f.asset) {
          f.asset.ridden.visible = !!e.operator;
          f.asset.plain.visible = !e.operator;
        } else {
          f.driver.visible = !!e.operator;
          if (e.operator) f.torso.material = roleMat(e.operator.role);
        }
      }
      if (f.asset) {
        f.asset.load.forEach((o) => { o.visible = !!e.carry; });
        f.asset.forks.position.y = f.asset.forksY + (e.carry ? 0.3 : 0);
      } else f.pallet.visible = !!e.carry;
      const picked = (selection?.kind === 'forklift' && selection.id === e.id)
        || (selection?.kind === 'person' && f.opId === selection.id);
      f.sel.visible = picked;
      f.tag.visible = labelsOn || picked || hoverEquip === e.id;
      f.tag.userData.pri = picked || hoverEquip === e.id ? 1000 : 500;
      // The forklift id always; the operator's name only with names on (or on hover / select).
      const withName = namesOn || picked || hoverEquip === e.id;
      const nm = !withName ? e.id : `${e.id} · ${e.operator ? e.operator.name : 'no operator'}`;
      if (f.nameEl.textContent !== nm) f.nameEl.textContent = nm;
    });
    [...forklifts.keys()].forEach((id) => { if (!seen.has(id)) removeForklift(id); });
  }

  /* ---------- picking and selection ---------- */

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  /** What's under the pointer: { kind, id } or null. People and trucks win over floors. */
  function pickAt(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    for (const list of [[peopleGroup, truckGroup, equipGroup], picks]) {
      for (const h of raycaster.intersectObjects(list, true)) {
        let o = h.object;
        let shown = true;
        while (o && !o.userData.pick) { shown = shown && o.visible; o = o.parent; }
        if (o && shown && o.visible && o.parent?.visible !== false) return o.userData.pick; // not on a floor that's cut away
      }
    }
    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    const hit = pickAt(e);
    hoverId = hit && (hit.kind === 'person' || hit.kind === 'ghost') ? hit.id : null;
    hoverEquip = hit && hit.kind === 'forklift' ? hit.id : null;
    renderer.domElement.style.cursor = hit && hit.kind !== 'ghost' ? 'pointer' : '';
  });
  renderer.domElement.addEventListener('pointerleave', () => { hoverId = null; hoverEquip = null; });

  // A click selects; a drag moves the camera and selects nothing.
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    downAt = null;
    const hit = pickAt(e);
    RMS.ui.selection.set(hit && hit.kind !== 'ghost' ? { ...hit, siteId } : null);
  });

  /* teal corner brackets around the selected room, zone, gate or truck */
  const selGroup = new THREE.Group();
  scene.add(selGroup);

  function drawBrackets(b) {
    selGroup.children.forEach((c) => c.geometry.dispose());
    selGroup.clear();
    if (!b) return;
    const pad = 0.6;
    const x0 = b.x0 - pad; const x1 = b.x1 + pad; const z0 = b.z0 - pad; const z1 = b.z1 + pad;
    const L = Math.max(1, Math.min(3, (x1 - x0) / 3, (z1 - z0) / 3));
    const y = b.y + 0.2;
    [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]].forEach(([cx, cz, sx, sz]) => {
      const a = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, 0.4), selMat);
      a.position.set(cx + (sx * L) / 2, y, cz);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, L), selMat);
      c.position.set(cx, y, cz + (sz * L) / 2);
      selGroup.add(a, c);
    });
  }

  /** Redraw the brackets; with `ease`, also glide the camera toward the selection. */
  function applySelection(ease) {
    const s = selection;
    const follows = s && (s.kind === 'person' || s.kind === 'forklift' || s.kind === 'truck'); // these carry their own ring
    drawBrackets(s && !follows ? boxes[`${s.kind}:${s.id}`] : null);
    if (!ease || !s) return;
    let c;
    let size;
    if (follows) {
      const a = s.kind === 'person'
        ? avatars.get(`${s.id}:live`) || [...forklifts.values()].find((f) => f.opId === s.id)
        : (s.kind === 'truck' ? trucks.get(s.id) : forklifts.get(s.id));
      if (!a) return;
      c = a.group.position.clone();
      size = 6;
    } else {
      const b = boxes[`${s.kind}:${s.id}`];
      if (!b) return;
      c = new THREE.Vector3((b.x0 + b.x1) / 2, b.y, (b.z0 + b.z1) / 2);
      size = Math.max(b.x1 - b.x0, b.z1 - b.z0);
    }
    const dist = Math.min(90, Math.max(24, size * 2.2));
    const dir = camera.position.clone().sub(controls.target).normalize();
    goal = { pos: c.clone().add(dir.multiplyScalar(dist)), target: c };
  }

  RMS.ui.selection.subscribe((sel) => {
    selection = sel && sel.siteId === siteId ? sel : null;
    applySelection(true);
  });

  /* ---------- labels: keep the important ones readable ---------- */

  const _v = new THREE.Vector3();

  /**
   * Where labels would overlap on screen, hide the less important one. Order: selected or
   * hovered, alerts, trucks, the gate, room / zone / parking names, forklifts, people.
   * Zooming in spreads them out, so more come back.
   */
  function declutter() {
    const W = container.clientWidth;
    const H = container.clientHeight;
    structLabels.forEach((l) => { l.visible = !l.userData.levelHidden; });
    const cands = [];
    const add = (obj, pri) => { if (obj.visible) cands.push({ obj, pri }); };
    structLabels.forEach((l) => add(l, l.userData.pri));
    trucks.forEach((t) => add(t.tag, t.tag.userData.pri || 700));
    forklifts.forEach((f) => add(f.tag, f.tag.userData.pri || 500));
    avatars.forEach((a) => add(a.tag, a.tag.userData.pri || 400));
    cands.sort((a, b) => b.pri - a.pri);
    camera.updateMatrixWorld();
    const placed = [];
    for (const c of cands) {
      c.obj.getWorldPosition(_v).project(camera);
      if (_v.z > 1) continue;
      const x = ((_v.x + 1) / 2) * W;
      const y = ((1 - _v.y) / 2) * H;
      const text = [...c.obj.element.children].filter((e) => e.style.display !== 'none').map((e) => e.textContent).join(' ');
      const w = text.length * 6.4 + 34;
      const r = [x - w / 2, y - 11, x + w / 2, y + 11];
      if (c.pri < 1000 && placed.some((p) => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1])) {
        c.obj.visible = false;
        continue;
      }
      placed.push(r);
    }
  }

  /* ---------- camera ---------- */

  /** A light isometric-ish view of the whole site. */
  function homeView() {
    const site = RMS.site(RMS.store.get(), siteId);
    const { w, d } = RMS.geo.size(site);
    const target = new THREE.Vector3(w / 2, 0, d / 2);
    const pos = target.clone().add(new THREE.Vector3(-0.5, 0.85, 1).normalize().multiplyScalar(Math.max(w, d) * 1.6));
    return { pos, target };
  }

  controls.addEventListener('start', () => { goal = null; }); // the user takes over

  /* ---------- sizing and the frame loop ---------- */

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    labelRenderer.setSize(width, height);
    camera.aspect = width / height;
    // Shift the picture left so the site is centred in the area the side panel doesn't cover.
    const pad = width > 900 ? (opts.padRight || 0) : 0;
    if (pad) camera.setViewOffset(width + pad, height, pad, 0, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    updatePeople(clock.elapsedTime, dt);
    updateTrucks();
    updateEquipment();
    if (assetMode) A.update(dt); // character, barrier and seated-driver animations
    if (goal) {
      camera.position.lerp(goal.pos, 0.12);
      controls.target.lerp(goal.target, 0.12);
      if (camera.position.distanceTo(goal.pos) < 0.05 && controls.target.distanceTo(goal.target) < 0.05) goal = null;
    }
    controls.update();
    declutter();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  });

  /* ---------- staying in sync with the store ---------- */

  function sync() {
    if (!siteId) return;
    const state = RMS.store.get();
    if (!RMS.site(state, siteId)) return;
    const k = structureKey(state, siteId);
    if (k === key) return; // something else changed (a location, an approval): no rebuild
    key = k;
    build(state);
  }
  RMS.store.subscribe(sync);

  return {
    /** Show another site and jump the camera to it. */
    setSite(id) {
      if (id === siteId) return;
      siteId = id;
      key = '';
      [...avatars.keys()].forEach(removeAvatar);
      [...forklifts.keys()].forEach(removeForklift);
      selection = null;
      [...trucks.keys()].forEach(removeTruck);
      if (assetMode) { usedParts = new Set(); dropParts(); } // another site: none of its parts carry over
      floorView = null;
      sync();
      const v = homeView();
      camera.position.copy(v.pos);
      controls.target.copy(v.target);
      goal = null;
    },
    /** factor < 1 moves closer, > 1 moves away. */
    zoom(factor) {
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor);
      goal = { pos: controls.target.clone().add(offset), target: controls.target.clone() };
    },
    toggleRotate() {
      controls.autoRotate = !controls.autoRotate;
      return controls.autoRotate;
    },
    resetView() { goal = homeView(); },
    /** Show or hide the name and status labels above people and forklifts. */
    setLabels(on) { labelsOn = !!on; },
    /** Show or hide people's names on the labels (statuses stay). */
    setNames(on) { namesOn = !!on; },
    /** Show or hide the roofs. */
    setRoofs(on) {
      roofsOn = !!on;
      if (roofGroup) roofGroup.visible = roofsOn;
      applyLevels();
      if (assetMode) fadeWalls(!roofsOn);
    },
    /**
     * The floor view: n (0 = ground floor) cuts the site's multi-storey buildings away above floor n
     * and shows only that floor's rooms, zones and people; null shows every floor.
     */
    setFloor(n) {
      floorView = n === null || n === undefined ? null : Math.max(0, Math.round(n));
      applyLevels();
    },
    getFloor() { return floorView; },
  };
}

RMS.scene3d = { mount };
window.dispatchEvent(new Event('rms:scene3d-ready'));
}).catch((err) => {
  console.error('3D view failed to load', err);
  window.RMS.scene3dError = err;
  window.dispatchEvent(new Event('rms:scene3d-failed'));
});
})();
