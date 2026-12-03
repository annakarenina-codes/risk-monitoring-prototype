# RMS 3D assets · Warehouse blue

97 low-poly GLB models for the Risk Management Monitoring System (Flutter app, React dashboard, Express backend).

- Units are meters, Y is up, the front faces +Z, and the origin is at the base center (y = 0). Wall-mounted items have their origin on the wall face.
- Materials are named by palette role (see `palettes.json`), so the apps can recolor by name.
- `warehouse_blue/manifest.json` lists every model with its triangles, size, meshes, clips and bytes.
- `warehouse_blue/previews/` has one preview sheet per group.

## Colors updated (v1.1)
- Roads and parking: asphalt `road` #3F4656.
- Loading: fill `bay_loading` #CFF3D8, markings `loading_mark` #1E8A4C. Unloading: fill `bay_unloading` #FFDDAB, markings `unloading_mark` #C26A00. Yellow `parking_line` #F2D27A edges.
- Changed files: zones/zone_loading.glb, zones/zone_unloading.glb and all 8 files in ground/.

## Sizing
- **Generated at any size** (default sizes are shipped here): buildings (`buildWarehouse`, `buildOffice`), zones (`buildZone`) and rooms (`buildRoom`). The code is in `build/assets/`. React can run it in the browser; Express can run it in Node and cache a GLB per saved size.
- **Office and admin buildings** hold 5 floors. Show `Floor_1`…`Floor_n` and move `Roof` down by (5 − n) × 3.6 m (see `userData.stacking`).
- **Tiled, not stretched:** roads, crosswalks, corners, T-junctions, yard tiles and parking rows.
- **Fixed real-world size:** characters, vehicles, doors, props, structures, nature and furniture.

## Animations
- Characters: `Walk`, `Idle`, `Seated`.
- `gate_guardhouse`: `BarrierOpen`, `BarrierClose`.

## Rebuild
`cd build && npm i && node build-all.mjs warehouse_blue <group>`

Groups: characters, vehicles, buildings, zones_loading, zone_cold, doors, ground, rooms, props, nature, structures, furniture_warehouse, furniture_office, furniture_outdoor.

`rms_asset_prompt.txt` is the full spec and checklist.
