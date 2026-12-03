/*
 * Seed data for the prototype.
 * Everything here is made up. Edit freely; bump `version` so browsers that
 * already saved older data reset to this seed on their next load.
 *
 * Each site has its own local grid in metres: x runs 0 → size.w, y runs 0 → size.d.
 * In 3D, x stays x and y becomes depth (z), 1 unit = 1 metre. In the real system each
 * site would be georeferenced so phone coordinates can be converted into this grid.
 *
 * Rooms are rectangles. Doors are gaps in a room's wall:
 *   { side: 'n' | 's' | 'e' | 'w', at: metres from the wall's start (left or top), width }
 * A door on a wall two rooms share opens it for both.
 *
 * A site can have several buildings: { id, name, x, y, w, h }. Each is a floor slab and a roof
 * in 3D; rooms inside one share it, rooms outside every building get their own.
 * A building can have storeys: { floors: 3 }. Rooms and zones then say which one they're on with
 * { floor: 0 | 1 | 2 } (0 = ground floor, the default), and so does a simulated person (sim.floor).
 * Each floor has its own walls and routes; the live monitor can show one floor at a time.
 * A person's `look` picks their 3D character (office_staff, supervisor, admin, safety_officer, contractor).
 *
 * Roads and parking areas are rectangles too: { id, x, y, w, h }. A parking area also has
 * { name, kind: 'loading' | 'unloading' | 'any', entry: 'n' | 's' | 'e' | 'w' }. Trucks drive
 * along the roads and back into a 4 m slot, entering from the `entry` side.
 *
 * The gate: { name, x, y, width, rotation } where rotation 0 runs left–right and 90 runs
 * up–down. Drivers check in there. (Older saved data stored it as [x, y]; RMS.geo.gate() reads both.)
 */
window.RMS = window.RMS || {};

(function () {
  const now = Date.now();
  const min = 60 * 1000;

  /*
   * Decor from the 3D asset pack (drawn in the 3D view only): { model, x, y, rot, floor? }.
   * model is a file in rms-assets/warehouse_blue/ without '.glb'; rot is degrees clockwise on the
   * plan (0 = the model's front faces +y); floor is the storey inside a multi-storey building.
   * lift raises it (things lying on a road). row() repeats a model every `step` metres along a line,
   * centred on it, turned 90° when the line runs up–down.
   */
  const P = (model, x, y, rot = 0, floor = 0, extra = {}) => ({ model, x, y, rot, ...(floor ? { floor } : {}), ...extra });
  function row(model, x0, y0, x1, y1, step, rot = null, floor = 0) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.floor(len / step + 1e-6));
    const off = (len - n * step) / 2 + step / 2;
    const r = rot ?? (Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? 0 : 90);
    return Array.from({ length: n }, (_, i) => {
      const t = (off + i * step) / len;
      return P(model, +(x0 + (x1 - x0) * t).toFixed(2), +(y0 + (y1 - y0) * t).toFixed(2), r, floor);
    });
  }
  const H = 'nature/hedge_row';

  /* Cross-dock Hub (WH-05): hedges and trees outside, furniture and stock inside, 3 floors of the head office. */
  const WH05_PROPS = [
    // Hedges round the site edge, open at the west gate
    ...row(H, 8, 1.5, 198, 1.5, 6.3), ...row(H, 2, 248.5, 198, 248.5, 6.3),
    ...row(H, 1.5, 6, 1.5, 117, 6.3), ...row(H, 1.5, 133, 1.5, 245, 6.3),
    ...row(H, 198.5, 6, 198.5, 245, 6.3),
    // Hedges along the head office front and the canteen garden
    ...row(H, 26, 95, 40, 95, 6.3), ...row(H, 20, 177, 60, 177, 6.3),
    // Trees: pines on the north edge, palms along the entry road, broadleaf trees along the spine road
    ...row('nature/tree_pine', 20, 6, 86, 6, 11),
    ...row('nature/tree_palm', 16, 134, 86, 134, 10),
    ...row('nature/tree_broadleaf', 86.5, 24, 86.5, 58, 11), ...row('nature/tree_broadleaf_large', 86.5, 136, 86.5, 196, 12),
    ...row('nature/tree_broadleaf_small', 6, 10, 6, 100, 12), ...row('nature/tree_broadleaf_small', 6, 146, 6, 240, 12),
    ...row('nature/tree_pine', 100, 244, 196, 244, 12),
    P('nature/tree_flowering', 76, 64), P('nature/tree_flowering', 78, 90), P('nature/tree_broadleaf_large', 64, 26),
    P('nature/tree_flowering', 64, 46), P('nature/tree_broadleaf', 12, 60), P('nature/tree_broadleaf', 12, 80),
    // Head office lawn, entrance planters, flagpole, car park and bike rack
    P('nature/grass_patch', 78, 70), P('nature/grass_patch', 78, 84), P('nature/grass_patch', 14, 70),
    P('nature/planter', 31, 94.6), P('nature/planter', 39.5, 94.6),
    P('furniture_outdoor/flagpole', 60, 97.5), P('furniture_outdoor/bike_rack', 66, 99),
    P('ground/parking_general', 48, 99), P('ground/parking_general', 71, 158, 90), P('ground/parking_general', 77, 158, 90),
    // Canteen garden: rest shelter, benches, flowering trees, bins
    P('furniture_outdoor/rest_shelter', 40, 188), P('furniture_outdoor/bench', 28, 186, 90), P('furniture_outdoor/bench', 28, 191, 90),
    P('furniture_outdoor/bench', 54, 188, -90), P('furniture_outdoor/outdoor_bins', 62, 176), P('furniture_outdoor/outdoor_bins', 62, 152),
    P('nature/tree_flowering', 24, 196), P('nature/tree_flowering', 58, 196), P('nature/tree_broadleaf_large', 72, 186),
    P('nature/grass_patch', 34, 183), P('nature/grass_patch', 48, 194),
    // Gate: bollards, signboard, CCTV and speed bumps on the entry road
    P('furniture_outdoor/bollard', 3, 118.5), P('furniture_outdoor/bollard', 3, 131.5),
    P('furniture_outdoor/signboard', 14, 117, 90), P('furniture_outdoor/cctv_pole', 14, 137),
    P('furniture_outdoor/speed_bump', 30, 123, 0, 0, { lift: 0.1 }), P('furniture_outdoor/speed_bump', 30, 127, 0, 0, { lift: 0.1 }),
    // CCTV in the corners, lamp posts along the spine road, fire hydrants
    P('furniture_outdoor/cctv_pole', 6, 6), P('furniture_outdoor/cctv_pole', 194, 6), P('furniture_outdoor/cctv_pole', 6, 244), P('furniture_outdoor/cctv_pole', 194, 240),
    ...row('furniture_outdoor/lamp_post', 88, 20, 88, 230, 30, 90),
    P('furniture_outdoor/fire_hydrant', 99.5, 70), P('furniture_outdoor/fire_hydrant', 99.5, 152), P('furniture_outdoor/fire_hydrant', 88, 210), P('furniture_outdoor/fire_hydrant', 152, 52),
    // Diesel tank: the tank, a fence round it with a gate, plastic barriers
    P('furniture_outdoor/water_tank', 67, 218),
    ...row('furniture_outdoor/fence_panel_2m', 60, 225, 74, 225, 2.1), ...row('furniture_outdoor/fence_panel_2m', 60, 211, 74, 211, 2.1).filter((p) => p.x < 64 || p.x > 70),
    P('furniture_outdoor/fence_gate', 67, 211),
    ...row('furniture_outdoor/fence_panel_2m', 59, 212, 59, 224, 2.1), ...row('furniture_outdoor/fence_panel_2m', 75, 212, 75, 224, 2.1),
    // Maintenance yard: generator, cones and barriers by the workshop door
    P('furniture_outdoor/generator_set', 178, 232), P('furniture_outdoor/plastic_barrier', 174, 228), P('furniture_outdoor/plastic_barrier', 182, 228),
    P('furniture_outdoor/traffic_cone', 164, 182), P('furniture_outdoor/traffic_cone', 177, 182), P('furniture_outdoor/traffic_cone', 158, 176),
    // Pallet yard: paving, pallets, stacked stock and crates
    P('ground/yard_tile', 25, 221), P('ground/yard_tile', 35, 221), P('ground/yard_tile', 45, 221),
    P('ground/yard_tile', 25, 231), P('ground/yard_tile', 35, 231), P('ground/yard_tile', 45, 231),
    ...row('props/pallet_boxes', 22, 218.5, 50, 218.5, 2), ...row('props/pallet', 22, 238, 46, 238, 1.6),
    P('props/crate_stack', 24, 230), P('props/crate_stack', 24, 233), P('props/crate', 50, 226), P('props/crate', 50.2, 227.5),

    // Cross-dock: floor markings at the dock doors, stock by the walls, conveyors and packing tables, returns crates
    ...[116.5, 136.5, 156.5, 176.5].flatMap((x) => [P('furniture_warehouse/floor_safety_marking', x, 86), P('furniture_warehouse/floor_safety_marking', x, 138)]),
    ...row('props/pallet_boxes', 140, 97.5, 156, 97.5, 1.6), ...row('props/pallet_boxes', 178, 97.5, 192, 97.5, 1.6),
    ...row('props/pallet_boxes', 140, 126.5, 156, 126.5, 1.6), ...row('props/pallet', 178, 126.5, 192, 126.5, 1.4),
    ...row('furniture_warehouse/conveyor_2m', 132, 107, 160, 107, 2),
    ...[136, 142, 148, 154].map((x) => P('furniture_warehouse/packing_table', x, 121.5, 180)),
    P('props/crate_stack', 174, 106), P('props/crate_stack', 186, 106), P('props/crate', 172, 116), P('props/crate', 188, 117),
    P('furniture_warehouse/first_aid_station', 104.6, 110, 90), P('furniture_warehouse/fire_extinguisher', 104.2, 114, 90),
    P('furniture_warehouse/fire_extinguisher', 193.8, 90, -90), P('furniture_warehouse/fire_extinguisher', 193.8, 134, -90),
    P('furniture_warehouse/hand_truck', 106, 96), P('furniture_warehouse/pallet_jack', 106, 128, 180),
    P('furniture_warehouse/wet_floor_sign', 112, 121), P('furniture_warehouse/trash_recycling_bins', 190, 122.5, 180),
    // Bulk store: pallet racks in rows, office desks, pantry
    ...row('props/pallet_rack', 112, 13, 168, 13, 5.4),
    ...row('props/pallet_rack', 112, 27, 156, 27, 5.4),
    ...row('props/pallet_rack', 112, 46, 136, 46, 5.4), ...row('props/pallet_rack', 145, 46, 168, 46, 5.4),
    P('furniture_office/desk_with_chair', 176, 12), P('furniture_office/desk_with_chair', 184, 12),
    P('furniture_office/filing_cabinet', 188.8, 22, -90), P('furniture_office/printer', 172, 26),
    P('furniture_office/water_dispenser', 189, 41.5), P('furniture_office/meeting_table_6', 180, 45),
    // Cold chain: shelving in the freezer and chiller, pallets on the dock
    ...row('furniture_warehouse/shelving_unit', 113.2, 204, 113.2, 234, 2.2, 90), ...row('furniture_warehouse/shelving_unit', 128.8, 206, 128.8, 234, 2.2, -90),
    ...row('furniture_warehouse/shelving_unit', 146.8, 204, 146.8, 234, 2.2, -90),
    ...row('props/pallet_boxes', 132, 197, 146, 197, 1.6),
    // Maintenance: workbenches, safety cabinet, chargers, spare-part shelving
    P('furniture_warehouse/workbench', 165, 220.5, 180), P('furniture_warehouse/workbench', 169, 220.5, 180),
    P('furniture_warehouse/safety_cabinet', 160.8, 196, 90), P('furniture_warehouse/pallet_jack', 179, 214),
    P('furniture_warehouse/forklift_charger', 194.2, 190, -90), P('furniture_warehouse/forklift_charger', 194.2, 198, -90),
    ...row('furniture_warehouse/shelving_unit', 195.5, 205, 195.5, 221, 2.2, -90),
    P('furniture_warehouse/fire_extinguisher', 183.8, 216, -90),
    // Admin office
    P('furniture_office/reception_counter', 28, 38), P('furniture_office/sofa', 21.6, 47, 90), P('furniture_office/sofa', 21.6, 50.5, 90),
    P('furniture_office/potted_plant', 34.5, 52.5), P('furniture_office/potted_plant', 21, 31.5),
    P('furniture_office/desk_with_chair', 40, 33), P('furniture_office/desk_with_chair', 48, 33), P('furniture_office/desk_with_chair', 52, 39),
    P('furniture_office/bookshelf', 54, 30.3), P('furniture_office/filing_cabinet', 38, 30.4), P('furniture_office/printer', 55, 42.5), P('furniture_office/whiteboard', 36.4, 39, 90),
    // Staff office & canteen
    P('furniture_office/reception_counter', 30, 156.5), P('furniture_office/meeting_table_6', 25, 166), P('furniture_office/meeting_table_6', 25, 171.5),
    P('furniture_office/meeting_table_6', 34, 171.5), P('furniture_office/meeting_table_6', 41, 163), P('furniture_office/water_dispenser', 45.2, 151),
    P('furniture_warehouse/trash_recycling_bins', 21, 173, 90), ...row('furniture_warehouse/lockers_3door', 47, 150.4, 59, 150.4, 1),
    P('furniture_office/sofa', 53, 173.4, 180), P('furniture_office/potted_plant', 58.5, 163),
    // Gate house
    P('furniture_office/guard_cctv_desk', 6.5, 138.6, 180),

    // Head office · ground floor: security, training, lobby, mail room
    P('furniture_office/guard_cctv_desk', 38, 63.5), P('furniture_office/filing_cabinet', 43.4, 64, -90), P('furniture_office/water_dispenser', 33, 63),
    ...[48, 53, 58, 63].flatMap((x) => [P('furniture_office/desk_with_chair', x, 65), P('furniture_office/desk_with_chair', x, 71)]),
    P('furniture_office/whiteboard', 69.4, 68, -90),
    P('furniture_office/reception_counter', 40, 79), P('furniture_office/sofa', 27, 85, 90), P('furniture_office/sofa', 27, 89, 90),
    P('furniture_office/potted_plant', 27, 91.3), P('furniture_office/potted_plant', 45, 91.3), P('furniture_office/potted_plant', 45, 75),
    P('furniture_office/water_dispenser', 27, 76), P('furniture_warehouse/fire_extinguisher', 60, 74.2), P('furniture_warehouse/first_aid_station', 52, 74.6),
    P('furniture_office/printer', 59, 91), P('furniture_office/printer', 62, 91), ...row('furniture_office/filing_cabinet', 69.5, 82, 69.5, 90, 1.5, -90),
    P('furniture_warehouse/packing_table', 63, 86),
    // Head office · 2F: open office, manager, meeting room, pantry
    ...[36, 41, 46, 51, 56, 61, 66].flatMap((x) => [P('furniture_office/desk_with_chair', x, 64.6, 0, 1), P('furniture_office/desk_with_chair', x, 71.4, 180, 1)]),
    P('furniture_office/potted_plant', 33, 63, 0, 1), P('furniture_office/printer', 69, 68, -90, 1),
    P('furniture_office/desk_with_chair', 32, 84, 0, 1), P('furniture_office/bookshelf', 26.4, 86, 90, 1), P('furniture_office/sofa', 32, 91, 180, 1),
    P('furniture_office/potted_plant', 37, 81, 0, 1),
    P('furniture_office/meeting_table_6', 45, 86.5, 0, 1), P('furniture_office/whiteboard', 51.4, 86, -90, 1),
    P('furniture_office/water_dispenser', 59, 81, 0, 1), P('furniture_office/reception_counter', 56, 90.6, 180, 1), P('furniture_warehouse/wet_floor_sign', 55, 84, 0, 1),
    P('furniture_warehouse/fire_extinguisher', 60, 74.2, 0, 1), P('furniture_office/potted_plant', 69, 77, 0, 1),
    // Head office · 3F: board room, executive office, server room, HR & finance
    P('furniture_office/meeting_table_6', 39, 68, 0, 2), P('furniture_office/meeting_table_6', 45, 68, 0, 2), P('furniture_office/whiteboard', 51.4, 68, -90, 2),
    P('furniture_office/potted_plant', 33, 63, 0, 2), P('furniture_office/potted_plant', 51, 63, 0, 2),
    P('furniture_office/desk_with_chair', 61, 65, 0, 2), P('furniture_office/sofa', 65, 72.5, 180, 2), P('furniture_office/bookshelf', 69.6, 66, -90, 2),
    P('furniture_office/potted_plant', 53, 73, 0, 2),
    ...row('furniture_warehouse/safety_cabinet', 27, 83.5, 37, 83.5, 1.2, 0, 2), ...row('furniture_warehouse/safety_cabinet', 27, 89.5, 37, 89.5, 1.2, 180, 2),
    P('furniture_warehouse/fire_extinguisher', 37.8, 86, -90, 2),
    ...[42, 47, 52].flatMap((x) => [P('furniture_office/desk_with_chair', x, 84, 0, 2), P('furniture_office/desk_with_chair', x, 89, 0, 2)]),
    ...row('furniture_office/filing_cabinet', 57.5, 82, 57.5, 90, 1.5, -90, 2),
    P('furniture_warehouse/fire_extinguisher', 60, 74.2, 0, 2),
  ];

  RMS.SEED = {
    version: 11,
    settings: {
      // Open question for the client: when someone is in a private space, should the
      // dashboard show nothing (false) or their last position before entering (true)?
      showLastKnownWhenPaused: false,
    },

    sites: [
      {
        id: 'WH-01', name: 'Warehouse 1', area: 'North Harbor',
        lat: 14.6095, lng: 120.9605,
        size: { w: 100, d: 80 },
        wallHeight: 4,
        buildings: [{ id: 'B1', name: 'Warehouse 1', x: 16, y: 4, w: 80, h: 50 }],
        gate: { name: 'Main gate', x: 20, y: 80, width: 8, rotation: 0 },
        roads: [
          { id: 'RD1', x: 4, y: 69, w: 92, h: 6 },
          { id: 'RD2', x: 16, y: 75, w: 8, h: 5 },
        ],
        parking: [
          { id: 'PK1', name: 'Unloading dock', kind: 'unloading', entry: 's', x: 18, y: 55, w: 24, h: 12 },
          { id: 'PK2', name: 'Loading dock', kind: 'loading', entry: 's', x: 44, y: 55, w: 24, h: 12 },
          { id: 'PK3', name: 'Yard parking', kind: 'any', entry: 's', x: 72, y: 56, w: 20, h: 11 },
        ],
        rooms: [
          { id: 'R1', name: 'Storage hall', x: 16, y: 4, w: 52, h: 34, doors: [{ side: 's', at: 20, width: 6 }, { side: 'e', at: 26, width: 3 }] },
          { id: 'R2', name: 'Loading bays', x: 16, y: 38, w: 52, h: 16, doors: [{ side: 's', at: 8, width: 8 }, { side: 's', at: 30, width: 8 }] },
          { id: 'R3', name: 'Office', x: 70, y: 4, w: 26, h: 18, doors: [{ side: 'w', at: 12, width: 2 }] },
          { id: 'R4', name: 'Comfort rooms', x: 70, y: 22, w: 12, h: 12, doors: [{ side: 'w', at: 6, width: 2 }] },
          { id: 'R5', name: 'Clinic', x: 82, y: 22, w: 14, h: 12, doors: [{ side: 's', at: 5, width: 2 }] },
          { id: 'R6', name: 'Break room', x: 70, y: 34, w: 26, h: 20, doors: [{ side: 'w', at: 4, width: 3 }] },
          { id: 'R7', name: 'Guard post', x: 2, y: 44, w: 12, h: 12, doors: [{ side: 'e', at: 4, width: 2 }] },
        ],
      },
      {
        id: 'WH-02', name: 'Warehouse 2', area: 'Valenzuela',
        lat: 14.7004, lng: 120.9831,
        size: { w: 100, d: 80 },
        wallHeight: 4,
        buildings: [{ id: 'B1', name: 'Warehouse 2', x: 4, y: 4, w: 92, h: 48 }],
        gate: { name: 'Main gate', x: 80, y: 80, width: 8, rotation: 0 },
        roads: [
          { id: 'RD1', x: 4, y: 67, w: 92, h: 6 },
          { id: 'RD2', x: 76, y: 73, w: 8, h: 7 },
        ],
        parking: [
          { id: 'PK1', name: 'Truck dock', kind: 'any', entry: 's', x: 8, y: 53, w: 48, h: 12 },
        ],
        rooms: [
          { id: 'R1', name: 'Cold storage', x: 4, y: 4, w: 30, h: 30, doors: [{ side: 's', at: 12, width: 4 }] },
          { id: 'R2', name: 'Dry storage', x: 34, y: 4, w: 40, h: 30, doors: [{ side: 's', at: 16, width: 6 }] },
          { id: 'R3', name: 'Unloading bays', x: 4, y: 34, w: 70, h: 18, doors: [{ side: 's', at: 10, width: 8 }, { side: 's', at: 40, width: 8 }] },
          { id: 'R4', name: 'Comfort rooms', x: 76, y: 4, w: 20, h: 12, doors: [{ side: 'w', at: 5, width: 2 }] },
          { id: 'R5', name: 'Office', x: 76, y: 16, w: 20, h: 18, doors: [{ side: 'w', at: 8, width: 2 }] },
          { id: 'R6', name: 'Guard post', x: 86, y: 53, w: 10, h: 6, doors: [{ side: 'w', at: 2, width: 2 }] },
        ],
      },
      {
        // A larger site with several buildings: two warehouses, cold storage, admin and maintenance.
        id: 'WH-03', name: 'Logistics Hub', area: 'Calamba, Laguna',
        lat: 14.2117, lng: 121.1653,
        size: { w: 200, d: 140 },
        wallHeight: 5,
        buildings: [
          { id: 'B1', name: 'Warehouse A', x: 12, y: 24, w: 72, h: 44 },
          { id: 'B2', name: 'Warehouse B', x: 116, y: 24, w: 72, h: 44 },
          { id: 'B3', name: 'Cold storage', x: 88, y: 30, w: 24, h: 28 },
          { id: 'B4', name: 'Admin building', x: 130, y: 104, w: 30, h: 20 },
          { id: 'B5', name: 'Maintenance', x: 30, y: 104, w: 30, h: 22 },
        ],
        gate: { name: 'Main gate', x: 100, y: 140, width: 10, rotation: 0 },
        roads: [
          { id: 'RD1', x: 96, y: 86, w: 8, h: 54 },
          { id: 'RD2', x: 8, y: 80, w: 184, h: 6 },
          { id: 'RD3', x: 90, y: 73, w: 20, h: 7 },
        ],
        parking: [
          { id: 'PK1', name: 'Dock A', kind: 'loading', entry: 's', x: 16, y: 69, w: 64, h: 10 },
          { id: 'PK2', name: 'Dock B', kind: 'unloading', entry: 's', x: 120, y: 69, w: 64, h: 10 },
          { id: 'PK3', name: 'Cold dock', kind: 'any', entry: 's', x: 90, y: 59, w: 20, h: 14 },
        ],
        rooms: [
          // Warehouse A
          { id: 'R1', name: 'Storage A', x: 12, y: 24, w: 60, h: 28, doors: [{ side: 's', at: 28, width: 8 }] },
          { id: 'R2', name: 'Loading bays A', x: 12, y: 52, w: 72, h: 16, doors: [{ side: 's', at: 8, width: 8 }, { side: 's', at: 30, width: 8 }, { side: 's', at: 52, width: 8 }] },
          { id: 'R3', name: 'Comfort rooms A', x: 72, y: 24, w: 12, h: 10, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R4', name: 'Office A', x: 72, y: 34, w: 12, h: 18, doors: [{ side: 'w', at: 8, width: 2 }] },
          // Warehouse B
          { id: 'R5', name: 'Storage B', x: 116, y: 24, w: 60, h: 28, doors: [{ side: 's', at: 28, width: 8 }] },
          { id: 'R6', name: 'Unloading bays B', x: 116, y: 52, w: 72, h: 16, doors: [{ side: 's', at: 8, width: 8 }, { side: 's', at: 30, width: 8 }, { side: 's', at: 52, width: 8 }] },
          { id: 'R7', name: 'Comfort rooms B', x: 176, y: 24, w: 12, h: 10, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R8', name: 'Office B', x: 176, y: 34, w: 12, h: 18, doors: [{ side: 'w', at: 8, width: 2 }] },
          // Cold storage
          { id: 'R9', name: 'Cold room', x: 88, y: 30, w: 24, h: 18, doors: [{ side: 's', at: 8, width: 8 }] },
          { id: 'R10', name: 'Cold dock bay', x: 88, y: 48, w: 24, h: 10, doors: [{ side: 's', at: 8, width: 8 }] },
          // Admin building
          { id: 'R11', name: 'Reception', x: 130, y: 104, w: 12, h: 20, doors: [{ side: 's', at: 4, width: 3 }, { side: 'e', at: 4, width: 2 }] },
          { id: 'R12', name: 'Admin office', x: 142, y: 104, w: 18, h: 12, doors: [] },
          { id: 'R13', name: 'Clinic', x: 142, y: 116, w: 10, h: 8, doors: [{ side: 'n', at: 3, width: 2 }] },
          { id: 'R14', name: 'Comfort rooms', x: 152, y: 116, w: 8, h: 8, doors: [{ side: 'n', at: 3, width: 2 }] },
          // Maintenance
          { id: 'R15', name: 'Workshop', x: 30, y: 104, w: 22, h: 22, doors: [{ side: 'n', at: 8, width: 6 }] },
          { id: 'R16', name: 'Tool room', x: 52, y: 104, w: 8, h: 10, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R17', name: 'Forklift charging', x: 52, y: 114, w: 8, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          // At the gate
          { id: 'R18', name: 'Guard house', x: 106, y: 128, w: 10, h: 8, doors: [{ side: 'w', at: 3, width: 2 }] },
        ],
      },
      {
        // A 5-hectare distribution park (250 × 200 m): two big warehouses, cold storage, offices,
        // a canteen, a maintenance workshop and a guard house, on a road network with four truck docks.
        id: 'WH-04', name: 'Distribution Park', area: 'Calamba, Laguna',
        lat: 14.1985, lng: 121.1421,
        size: { w: 250, d: 200 },
        wallHeight: 5,
        buildings: [
          { id: 'B1', name: 'Warehouse A', x: 10, y: 14, w: 80, h: 72 },
          { id: 'B2', name: 'Cold storage', x: 100, y: 36, w: 36, h: 50 },
          { id: 'B3', name: 'Warehouse B', x: 146, y: 14, w: 94, h: 72 },
          { id: 'B4', name: 'Admin building', x: 20, y: 150, w: 36, h: 24 },
          { id: 'B5', name: 'Staff office & canteen', x: 64, y: 150, w: 32, h: 22 },
          { id: 'B6', name: 'Maintenance', x: 160, y: 140, w: 40, h: 36 },
        ],
        gate: { name: 'Main gate', x: 125, y: 200, width: 10, rotation: 0 },
        roads: [
          { id: 'RD1', x: 6, y: 103, w: 238, h: 7 }, // main road along the docks
          { id: 'RD2', x: 121, y: 110, w: 8, h: 90 }, // spine from the gate
          { id: 'RD3', x: 129, y: 178, w: 76, h: 7 }, // to the maintenance workshop
          { id: 'RD4', x: 6, y: 136, w: 115, h: 7 }, // to the offices
        ],
        parking: [
          { id: 'PK1', name: 'Dock A', kind: 'loading', entry: 's', x: 22, y: 87, w: 56, h: 14 },
          { id: 'PK2', name: 'Cold dock', kind: 'any', entry: 's', x: 102, y: 87, w: 32, h: 14 },
          { id: 'PK3', name: 'Dock B', kind: 'unloading', entry: 's', x: 158, y: 87, w: 72, h: 14 },
          { id: 'PK4', name: 'Truck holding', kind: 'any', entry: 'n', x: 196, y: 112, w: 40, h: 14 },
        ],
        rooms: [
          // Warehouse A
          { id: 'R1', name: 'Storage A', x: 10, y: 14, w: 60, h: 48, doors: [{ side: 's', at: 26, width: 6 }, { side: 'e', at: 20, width: 2 }] },
          { id: 'R2', name: 'Loading bays A', x: 10, y: 62, w: 80, h: 24, doors: [{ side: 's', at: 18, width: 5 }, { side: 's', at: 38, width: 5 }, { side: 's', at: 58, width: 5 }] },
          { id: 'R3', name: 'Office A', x: 70, y: 14, w: 20, h: 24, doors: [{ side: 'w', at: 20, width: 2 }, { side: 'n', at: 8, width: 2 }] },
          { id: 'R4', name: 'Comfort rooms A', x: 70, y: 38, w: 20, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R5', name: 'Break room A', x: 70, y: 50, w: 20, h: 12, doors: [{ side: 's', at: 8, width: 3 }] },
          // Cold storage
          { id: 'R6', name: 'Cold room', x: 100, y: 36, w: 36, h: 34, doors: [{ side: 's', at: 14, width: 6 }] },
          { id: 'R7', name: 'Cold dock bay', x: 100, y: 70, w: 36, h: 16, doors: [{ side: 's', at: 6, width: 5 }, { side: 's', at: 24, width: 5 }] },
          // Warehouse B
          { id: 'R8', name: 'Storage B', x: 146, y: 14, w: 70, h: 48, doors: [{ side: 's', at: 30, width: 6 }, { side: 'e', at: 20, width: 2 }] },
          { id: 'R9', name: 'Unloading bays B', x: 146, y: 62, w: 94, h: 24, doors: [{ side: 's', at: 16, width: 5 }, { side: 's', at: 40, width: 5 }, { side: 's', at: 64, width: 5 }, { side: 's', at: 84, width: 5 }] },
          { id: 'R10', name: 'Office B', x: 216, y: 14, w: 24, h: 24, doors: [{ side: 'w', at: 20, width: 2 }, { side: 'n', at: 8, width: 2 }] },
          { id: 'R11', name: 'Comfort rooms B', x: 216, y: 38, w: 24, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R12', name: 'Packing area', x: 216, y: 50, w: 24, h: 12, doors: [{ side: 's', at: 8, width: 3 }] },
          // Admin building
          { id: 'R13', name: 'Reception', x: 20, y: 150, w: 16, h: 24, doors: [{ side: 'n', at: 6, width: 2 }, { side: 'e', at: 6, width: 2 }] },
          { id: 'R14', name: 'Admin offices', x: 36, y: 150, w: 20, h: 14, doors: [] },
          { id: 'R15', name: 'Clinic', x: 36, y: 164, w: 10, h: 10, doors: [{ side: 'n', at: 3, width: 2 }] },
          { id: 'R16', name: 'Comfort rooms', x: 46, y: 164, w: 10, h: 10, doors: [{ side: 'n', at: 3, width: 2 }] },
          // Staff office & canteen
          { id: 'R17', name: 'Canteen', x: 64, y: 150, w: 22, h: 22, doors: [{ side: 'n', at: 8, width: 2 }] },
          { id: 'R18', name: 'Locker rooms', x: 86, y: 150, w: 10, h: 11, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R19', name: 'Training room', x: 86, y: 161, w: 10, h: 11, doors: [{ side: 'w', at: 4, width: 2 }] },
          // Maintenance
          { id: 'R20', name: 'Workshop', x: 160, y: 140, w: 28, h: 36, doors: [{ side: 's', at: 10, width: 5 }, { side: 'e', at: 6, width: 2 }] },
          { id: 'R21', name: 'Forklift charging', x: 188, y: 140, w: 12, h: 18, doors: [{ side: 'w', at: 6, width: 2 }] },
          { id: 'R22', name: 'Tool room', x: 188, y: 158, w: 12, h: 18, doors: [{ side: 'w', at: 6, width: 2 }] },
          // At the gate
          { id: 'R23', name: 'Guard house', x: 136, y: 186, w: 10, h: 8, doors: [{ side: 'w', at: 3, width: 2 }] },
        ],
      },
      {
        // A second 5-hectare site (200 × 250 m), laid out differently: the gate is on the west edge,
        // a cross-dock warehouse takes trucks on both long sides, with a bulk store, cold chain,
        // maintenance, offices, a diesel tank and a pallet yard around a north–south spine road.
        id: 'WH-05', name: 'Cross-dock Hub', area: 'Sto. Tomas, Batangas',
        lat: 14.0878, lng: 121.159,
        size: { w: 200, d: 250 },
        wallHeight: 5,
        buildings: [
          { id: 'B1', name: 'Cross-dock', x: 104, y: 80, w: 90, h: 64 },
          { id: 'B2', name: 'Bulk store', x: 110, y: 8, w: 80, h: 42 },
          { id: 'B3', name: 'Cold chain', x: 112, y: 186, w: 36, h: 50 },
          { id: 'B4', name: 'Maintenance', x: 160, y: 186, w: 36, h: 36 },
          { id: 'B5', name: 'Admin office', x: 20, y: 30, w: 36, h: 24 },
          { id: 'B6', name: 'Staff office & canteen', x: 20, y: 150, w: 40, h: 24 },
          // Three storeys: each room below says which floor it's on (0 = ground floor).
          { id: 'B7', name: 'Head office', x: 26, y: 62, w: 44, h: 30, floors: 3 },
        ],
        gate: { name: 'West gate', x: 0, y: 125, width: 10, rotation: 90 },
        roads: [
          { id: 'RD1', x: 0, y: 121, w: 90, h: 8 }, // entry road from the gate
          { id: 'RD2', x: 90, y: 20, w: 7, h: 210 }, // north–south spine
          { id: 'RD3', x: 97, y: 56, w: 99, h: 7 }, // north dock road
          { id: 'RD4', x: 97, y: 162, w: 99, h: 7 }, // south dock road
          { id: 'RD5', x: 20, y: 200, w: 70, h: 7 }, // service road to the yard
        ],
        parking: [
          { id: 'PK1', name: 'North docks', kind: 'unloading', entry: 'n', x: 108, y: 64, w: 82, h: 14 },
          { id: 'PK2', name: 'South docks', kind: 'loading', entry: 's', x: 108, y: 146, w: 82, h: 14 },
          { id: 'PK3', name: 'Cold dock', kind: 'any', entry: 'n', x: 112, y: 170, w: 36, h: 14 },
          { id: 'PK4', name: 'Truck staging', kind: 'any', entry: 's', x: 20, y: 105, w: 56, h: 14 },
        ],
        rooms: [
          // Cross-dock: trucks unload on the north side, goods are sorted, trucks load on the south side
          { id: 'R1', name: 'Unloading bays N', x: 104, y: 80, w: 90, h: 20, doors: [{ side: 'n', at: 10, width: 5 }, { side: 'n', at: 30, width: 5 }, { side: 'n', at: 50, width: 5 }, { side: 'n', at: 70, width: 5 }] },
          { id: 'R2', name: 'Sortation floor', x: 104, y: 100, w: 90, h: 24, doors: [{ side: 'n', at: 20, width: 6 }, { side: 'n', at: 60, width: 6 }, { side: 's', at: 20, width: 6 }, { side: 's', at: 60, width: 6 }, { side: 'w', at: 10, width: 2 }] },
          { id: 'R3', name: 'Loading bays S', x: 104, y: 124, w: 90, h: 20, doors: [{ side: 's', at: 10, width: 5 }, { side: 's', at: 30, width: 5 }, { side: 's', at: 50, width: 5 }, { side: 's', at: 70, width: 5 }] },
          // Bulk store
          { id: 'R4', name: 'Bulk storage', x: 110, y: 8, w: 60, h: 42, doors: [{ side: 's', at: 28, width: 5 }, { side: 'e', at: 8, width: 2 }] },
          { id: 'R5', name: 'Office N', x: 170, y: 8, w: 20, h: 20, doors: [{ side: 'n', at: 8, width: 2 }] },
          { id: 'R6', name: 'Comfort rooms N', x: 170, y: 28, w: 20, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R7', name: 'Pantry', x: 170, y: 40, w: 20, h: 10, doors: [{ side: 'w', at: 3, width: 2 }, { side: 's', at: 8, width: 2 }] },
          // Cold chain
          { id: 'R8', name: 'Cold dock bay', x: 112, y: 186, w: 36, h: 14, doors: [{ side: 'n', at: 6, width: 5 }, { side: 'n', at: 24, width: 5 }] },
          { id: 'R9', name: 'Freezer', x: 112, y: 200, w: 18, h: 36, doors: [{ side: 'n', at: 6, width: 4 }] },
          { id: 'R10', name: 'Chiller', x: 130, y: 200, w: 18, h: 36, doors: [{ side: 'n', at: 6, width: 4 }] },
          // Maintenance
          { id: 'R11', name: 'Workshop', x: 160, y: 186, w: 24, h: 36, doors: [{ side: 'n', at: 8, width: 5 }, { side: 'e', at: 6, width: 2 }] },
          { id: 'R12', name: 'Forklift charging', x: 184, y: 186, w: 12, h: 18, doors: [{ side: 'w', at: 6, width: 2 }] },
          { id: 'R13', name: 'Spare parts', x: 184, y: 204, w: 12, h: 18, doors: [{ side: 'w', at: 6, width: 2 }] },
          // Admin office
          { id: 'R14', name: 'Reception', x: 20, y: 30, w: 16, h: 24, doors: [{ side: 's', at: 6, width: 2 }, { side: 'e', at: 6, width: 2 }] },
          { id: 'R15', name: 'Admin offices', x: 36, y: 30, w: 20, h: 14, doors: [] },
          { id: 'R16', name: 'Clinic', x: 36, y: 44, w: 10, h: 10, doors: [{ side: 'n', at: 3, width: 2 }] },
          { id: 'R17', name: 'Comfort rooms', x: 46, y: 44, w: 10, h: 10, doors: [{ side: 'n', at: 3, width: 2 }] },
          // Staff office & canteen
          { id: 'R18', name: 'Canteen', x: 20, y: 150, w: 26, h: 24, doors: [{ side: 'n', at: 8, width: 2 }] },
          { id: 'R19', name: 'Locker rooms', x: 46, y: 150, w: 14, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          { id: 'R20', name: 'Prayer room', x: 46, y: 162, w: 14, h: 12, doors: [{ side: 'w', at: 4, width: 2 }] },
          // By the gate
          { id: 'R21', name: 'Gate house', x: 4, y: 132, w: 8, h: 8, doors: [{ side: 'n', at: 3, width: 2 }] },
          // Head office · ground floor
          { id: 'R22', name: 'Stairs', x: 26, y: 62, w: 6, h: 12, doors: [{ side: 's', at: 2, width: 2 }] },
          { id: 'R23', name: 'Security room', x: 32, y: 62, w: 12, h: 12, doors: [{ side: 's', at: 4, width: 2 }] },
          { id: 'R24', name: 'Training room', x: 44, y: 62, w: 26, h: 12, doors: [{ side: 's', at: 4, width: 2 }, { side: 's', at: 20, width: 2 }] },
          { id: 'R25', name: 'Lobby', x: 26, y: 74, w: 20, h: 18, doors: [{ side: 's', at: 8, width: 2 }, { side: 'e', at: 1, width: 4 }] },
          { id: 'R26', name: 'Corridor', x: 46, y: 74, w: 24, h: 6, doors: [{ side: 'e', at: 1, width: 4 }] },
          { id: 'R27', name: 'Comfort rooms G', x: 46, y: 80, w: 10, h: 12, doors: [{ side: 'n', at: 3, width: 2 }] },
          { id: 'R28', name: 'Mail & print room', x: 56, y: 80, w: 14, h: 12, doors: [{ side: 'n', at: 4, width: 2 }] },
          // Head office · 2F
          { id: 'R29', name: 'Stairs', floor: 1, x: 26, y: 62, w: 6, h: 12, doors: [{ side: 's', at: 2, width: 2 }] },
          { id: 'R30', name: 'Open office', floor: 1, x: 32, y: 62, w: 38, h: 12, doors: [{ side: 's', at: 4, width: 2 }, { side: 's', at: 30, width: 2 }] },
          { id: 'R31', name: 'Corridor', floor: 1, x: 26, y: 74, w: 44, h: 6, doors: [] },
          { id: 'R32', name: 'Manager office', floor: 1, x: 26, y: 80, w: 12, h: 12, doors: [{ side: 'n', at: 4, width: 2 }] },
          { id: 'R33', name: 'Meeting room', floor: 1, x: 38, y: 80, w: 14, h: 12, doors: [{ side: 'n', at: 4, width: 2 }] },
          { id: 'R34', name: 'Pantry 2F', floor: 1, x: 52, y: 80, w: 8, h: 12, doors: [{ side: 'n', at: 2, width: 2 }] },
          { id: 'R35', name: 'Comfort rooms 2F', floor: 1, x: 60, y: 80, w: 10, h: 12, doors: [{ side: 'n', at: 3, width: 2 }] },
          // Head office · 3F
          { id: 'R36', name: 'Stairs', floor: 2, x: 26, y: 62, w: 6, h: 12, doors: [{ side: 's', at: 2, width: 2 }] },
          { id: 'R37', name: 'Board room', floor: 2, x: 32, y: 62, w: 20, h: 12, doors: [{ side: 's', at: 4, width: 2 }] },
          { id: 'R38', name: 'Executive office', floor: 2, x: 52, y: 62, w: 18, h: 12, doors: [{ side: 's', at: 4, width: 2 }] },
          { id: 'R39', name: 'Corridor', floor: 2, x: 26, y: 74, w: 44, h: 6, doors: [] },
          { id: 'R40', name: 'IT server room', floor: 2, x: 26, y: 80, w: 12, h: 12, doors: [{ side: 'n', at: 4, width: 2 }] },
          { id: 'R41', name: 'HR & finance', floor: 2, x: 38, y: 80, w: 20, h: 12, doors: [{ side: 'n', at: 4, width: 2 }, { side: 'n', at: 14, width: 2 }] },
          { id: 'R42', name: 'Comfort rooms 3F', floor: 2, x: 58, y: 80, w: 12, h: 12, doors: [{ side: 'n', at: 3, width: 2 }] },
        ],
        props: WH05_PROPS,
      },
    ],

    // type: 'private'    → location is not shared while inside (comfort rooms, clinic…)
    //       'restricted' → visitors inside raise an alert
    //       'general'    → just a labelled area
    zones: [
      { id: 'Z1', siteId: 'WH-01', name: 'Comfort rooms', type: 'private', points: [[70, 22], [82, 22], [82, 34], [70, 34]] },
      { id: 'Z2', siteId: 'WH-01', name: 'Clinic', type: 'private', points: [[82, 22], [96, 22], [96, 34], [82, 34]] },
      { id: 'Z3', siteId: 'WH-01', name: 'High-value cage', type: 'restricted', points: [[50, 6], [66, 6], [66, 20], [50, 20]] },
      { id: 'Z4', siteId: 'WH-02', name: 'Comfort rooms', type: 'private', points: [[76, 4], [96, 4], [96, 16], [76, 16]] },
      { id: 'Z5', siteId: 'WH-02', name: 'Cold storage', type: 'restricted', points: [[4, 4], [34, 4], [34, 34], [4, 34]] },
      { id: 'Z31', siteId: 'WH-03', name: 'Comfort rooms A', type: 'private', points: [[72, 24], [84, 24], [84, 34], [72, 34]] },
      { id: 'Z32', siteId: 'WH-03', name: 'Comfort rooms B', type: 'private', points: [[176, 24], [188, 24], [188, 34], [176, 34]] },
      { id: 'Z33', siteId: 'WH-03', name: 'Clinic', type: 'private', points: [[142, 116], [152, 116], [152, 124], [142, 124]] },
      { id: 'Z34', siteId: 'WH-03', name: 'Comfort rooms', type: 'private', points: [[152, 116], [160, 116], [160, 124], [152, 124]] },
      { id: 'Z35', siteId: 'WH-03', name: 'Cold room', type: 'restricted', points: [[88, 30], [112, 30], [112, 48], [88, 48]] },
      { id: 'Z36', siteId: 'WH-03', name: 'High-value racks', type: 'restricted', points: [[150, 26], [174, 26], [174, 38], [150, 38]] },
      { id: 'Z41', siteId: 'WH-04', name: 'Comfort rooms A', type: 'private', points: [[70, 38], [90, 38], [90, 50], [70, 50]] },
      { id: 'Z42', siteId: 'WH-04', name: 'Comfort rooms B', type: 'private', points: [[216, 38], [240, 38], [240, 50], [216, 50]] },
      { id: 'Z43', siteId: 'WH-04', name: 'Clinic', type: 'private', points: [[36, 164], [46, 164], [46, 174], [36, 174]] },
      { id: 'Z44', siteId: 'WH-04', name: 'Comfort rooms', type: 'private', points: [[46, 164], [56, 164], [56, 174], [46, 174]] },
      { id: 'Z45', siteId: 'WH-04', name: 'Locker rooms', type: 'private', points: [[86, 150], [96, 150], [96, 161], [86, 161]] },
      { id: 'Z46', siteId: 'WH-04', name: 'Cold room', type: 'restricted', points: [[100, 36], [136, 36], [136, 70], [100, 70]] },
      { id: 'Z47', siteId: 'WH-04', name: 'High-value cage', type: 'restricted', points: [[190, 16], [214, 16], [214, 30], [190, 30]] },
      { id: 'Z48', siteId: 'WH-04', name: 'Fuel & chemicals', type: 'restricted', points: [[176, 164], [186, 164], [186, 174], [176, 174]] },
      { id: 'Z49', siteId: 'WH-04', name: 'Staging area', type: 'general', points: [[14, 18], [34, 18], [34, 30], [14, 30]] },
      { id: 'Z51', siteId: 'WH-05', name: 'Comfort rooms N', type: 'private', points: [[170, 28], [190, 28], [190, 40], [170, 40]] },
      { id: 'Z52', siteId: 'WH-05', name: 'Clinic', type: 'private', points: [[36, 44], [46, 44], [46, 54], [36, 54]] },
      { id: 'Z53', siteId: 'WH-05', name: 'Comfort rooms', type: 'private', points: [[46, 44], [56, 44], [56, 54], [46, 54]] },
      { id: 'Z54', siteId: 'WH-05', name: 'Locker rooms', type: 'private', points: [[46, 150], [60, 150], [60, 162], [46, 162]] },
      { id: 'Z55', siteId: 'WH-05', name: 'Freezer', type: 'restricted', points: [[112, 200], [130, 200], [130, 236], [112, 236]] },
      { id: 'Z56', siteId: 'WH-05', name: 'Diesel tank', type: 'restricted', points: [[60, 212], [74, 212], [74, 224], [60, 224]] },
      { id: 'Z57', siteId: 'WH-05', name: 'Returns cage', type: 'restricted', points: [[170, 104], [190, 104], [190, 120], [170, 120]] },
      { id: 'Z58', siteId: 'WH-05', name: 'Pallet yard', type: 'general', points: [[20, 216], [52, 216], [52, 240], [20, 240]] },
      { id: 'Z59', siteId: 'WH-05', name: 'Sorting lanes', type: 'general', points: [[110, 104], [150, 104], [150, 120], [110, 120]] },
      { id: 'Z60', siteId: 'WH-05', name: 'Comfort rooms G', type: 'private', points: [[46, 80], [56, 80], [56, 92], [46, 92]] },
      { id: 'Z61', siteId: 'WH-05', name: 'Comfort rooms 2F', type: 'private', floor: 1, points: [[60, 80], [70, 80], [70, 92], [60, 92]] },
      { id: 'Z62', siteId: 'WH-05', name: 'Comfort rooms 3F', type: 'private', floor: 2, points: [[58, 80], [70, 80], [70, 92], [58, 92]] },
      { id: 'Z63', siteId: 'WH-05', name: 'IT server room', type: 'restricted', floor: 2, points: [[26, 80], [38, 80], [38, 92], [26, 92]] },
    ],

    /*
     * People with `sim` move on their own (computed from the clock, so every open tab
     * agrees without anyone saving positions). People without `sim` are moved from
     * the phone demo page, and their `live` record is what their phone last sent.
     *
     * Path points are [x, y], [x, y, secondsToWait] or [x, y, secondsToWait, 'Activity'].
     * The activity is the person's status while they are at that point or heading to it
     * ("Picking", "On break"...). Phone users set their status on the phone instead, and
     * drivers' status comes from their trip phase.
     */
    people: [
      // Warehouse 1
      { id: 'P01', name: 'Maria Santos', role: 'employee', siteId: 'WH-01',
        sim: { speed: 3, offset: 0, path: [[24, 12, 6, 'Picking'], [44, 30, 4, 'Packing'], [66, 30], [76, 28, 8], [66, 30], [80, 12, 6, 'Admin work'], [44, 12, 4, 'Picking']] } },
      { id: 'P02', name: 'Ramon Cruz', role: 'employee', siteId: 'WH-01',
        sim: { speed: 4, offset: 7, path: [[20, 44, 4, 'Loading'], [64, 44, 4, 'Loading'], [64, 50, 2, 'Loading'], [20, 50, 4, 'Loading']] } },
      { id: 'P03', name: 'Liza Reyes', role: 'visitor', siteId: 'WH-01',
        sim: { speed: 2.5, offset: 11, path: [[84, 10, 6, 'In a meeting'], [84, 42, 6, 'Waiting'], [58, 14, 4, 'Site tour'], [84, 10]] } },
      { id: 'P08', name: 'Joy Mercado', role: 'employee', siteId: 'WH-01',
        sim: { speed: 2, offset: 4, path: [[76, 8, 30, 'Admin work'], [86, 14, 20, 'Admin work'], [69, 17], [69, 40], [80, 44, 25, 'On break'], [69, 40], [69, 17]] } },
      { id: 'P09', name: 'Dante Villareal', role: 'employee', siteId: 'WH-01',
        sim: { speed: 3, offset: 15, path: [[24, 48, 15, 'Unloading'], [52, 48, 15, 'Loading'], [40, 42, 8, 'Checking stock']] } },
      { id: 'P10', name: 'Kim Soriano', role: 'employee', siteId: 'WH-01',
        sim: { speed: 3, offset: 9, path: [[30, 8, 12, 'Picking'], [30, 32, 12, 'Picking'], [46, 32, 10, 'Packing'], [44, 24, 10, 'Picking']] } },

      // Warehouse 2
      { id: 'P05', name: 'Ana Lim', role: 'employee', siteId: 'WH-02',
        sim: { speed: 3, offset: 3, path: [[10, 40, 4, 'Unloading'], [30, 28, 4, 'Checking stock'], [60, 20, 3, 'Picking'], [84, 10, 6], [86, 24, 5, 'Admin work'], [50, 44, 4, 'Loading']] } },
      { id: 'P06', name: 'Carlo Mendoza', role: 'visitor', siteId: 'WH-02',
        sim: { speed: 2, offset: 20, path: [[86, 26, 6, 'In a meeting'], [60, 44, 4, 'Site tour'], [20, 20, 3, 'Site tour'], [86, 26]] } },
      { id: 'P12', name: 'Ben Aquino', role: 'employee', siteId: 'WH-02',
        sim: { speed: 3, offset: 5, path: [[40, 10, 12, 'Picking'], [68, 10, 12, 'Picking'], [68, 28, 10, 'Packing'], [40, 28, 10, 'Picking']] } },
      { id: 'P13', name: 'Rosa Dizon', role: 'employee', siteId: 'WH-02',
        sim: { speed: 3, offset: 12, path: [[14, 46, 15, 'Loading'], [40, 44, 15, 'Staging pallets'], [64, 44, 10, 'Checking stock']] } },
      { id: 'P14', name: 'Leo Castro', role: 'employee', siteId: 'WH-02',
        sim: { speed: 2, offset: 2, path: [[82, 22, 30, 'Admin work'], [92, 28, 20, 'Admin work']] } },

      // Logistics Hub (WH-03)
      { id: 'P21', name: 'Joel Manalo', role: 'employee', siteId: 'WH-03',
        sim: { speed: 3, offset: 2, path: [[24, 30, 10, 'Picking'], [60, 30, 10, 'Picking'], [60, 46, 8, 'Packing'], [24, 46, 8, 'Picking']] } },
      { id: 'P22', name: 'Cris Bautista', role: 'employee', siteId: 'WH-03',
        sim: { speed: 3, offset: 9, path: [[20, 60, 12, 'Loading'], [50, 62, 12, 'Loading'], [76, 60, 8, 'Checking stock']] } },
      { id: 'P23', name: 'Lea Domingo', role: 'employee', siteId: 'WH-03',
        sim: { speed: 3, offset: 4, path: [[124, 30, 10, 'Picking'], [144, 44, 10, 'Packing'], [130, 46, 8, 'Picking']] } },
      { id: 'P24', name: 'Noel Rivera', role: 'employee', siteId: 'WH-03',
        sim: { speed: 3, offset: 14, path: [[126, 60, 12, 'Unloading'], [160, 62, 12, 'Unloading'], [180, 58, 8, 'Checking stock']] } },
      { id: 'P25', name: 'Tess Aquino', role: 'employee', siteId: 'WH-03',
        sim: { speed: 2, offset: 6, path: [[150, 108, 30, 'Admin work'], [136, 112, 20, 'At reception']] } },
      { id: 'P26', name: 'Rico Valdez', role: 'employee', siteId: 'WH-03',
        sim: { speed: 2, offset: 3, path: [[38, 112, 25, 'Repairing forklift'], [56, 120, 15, 'Charging forklifts'], [56, 108, 10, 'Getting tools']] } },
      { id: 'P27', name: 'Mika Santos', role: 'visitor', siteId: 'WH-03',
        sim: { speed: 2, offset: 18, path: [[136, 112, 20, 'Waiting'], [100, 90, 6, 'Site tour'], [46, 40, 6, 'Site tour'], [100, 90, 4, 'Site tour']] } },
      { id: 'P28', name: 'Ben Cruz', role: 'employee', siteId: 'WH-03',
        sim: { speed: 2.5, offset: 7, path: [[96, 36, 12, 'Picking'], [104, 52, 10, 'Loading'], [106, 40, 10, 'Checking stock']] } },
      { id: 'P29', name: 'Ramil Ortiz', role: 'guard', siteId: 'WH-03',
        sim: { speed: 1.5, offset: 0, path: [[100, 120, 20, 'On patrol'], [60, 92, 10, 'On patrol'], [100, 90, 6, 'On patrol'], [160, 92, 10, 'On patrol']] } },
      { id: 'O05', name: 'Jomar Reyes', role: 'employee', siteId: 'WH-03', rides: 'FL-05' },
      { id: 'O06', name: 'Ivy Navarro', role: 'employee', siteId: 'WH-03', rides: 'FL-06' },
      { id: 'O07', name: 'Paul Sison', role: 'employee', siteId: 'WH-03', rides: 'FL-07' },

      // Distribution Park (WH-04)
      { id: 'P41', name: 'Andrea Lim', role: 'employee', siteId: 'WH-04',
        sim: { speed: 3, offset: 1, path: [[20, 40, 10, 'Picking'], [60, 40, 10, 'Picking'], [60, 54, 8, 'Packing'], [20, 54, 8, 'Picking']] } },
      { id: 'P42', name: 'Marco Diaz', role: 'employee', siteId: 'WH-04',
        sim: { speed: 3, offset: 6, path: [[20, 74, 12, 'Loading'], [50, 76, 12, 'Loading'], [80, 72, 8, 'Checking stock']] } },
      { id: 'P43', name: 'Celia Ramos', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2, offset: 3, path: [[76, 22, 30, 'Admin work'], [84, 30, 20, 'Admin work'], [80, 56, 15, 'On break'], [78, 26]] } },
      { id: 'P44', name: 'Victor Santos', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2.5, offset: 9, path: [[108, 44, 12, 'Checking temperature'], [128, 60, 10, 'Picking'], [118, 78, 10, 'Loading']] } },
      { id: 'P45', name: 'Lorna Cruz', role: 'employee', siteId: 'WH-04',
        sim: { speed: 3, offset: 4, path: [[156, 24, 10, 'Picking'], [180, 40, 10, 'Picking'], [200, 50, 8, 'Packing'], [160, 50, 8, 'Picking']] } },
      { id: 'P46', name: 'Rey Navarro', role: 'employee', siteId: 'WH-04',
        sim: { speed: 3, offset: 12, path: [[156, 74, 12, 'Unloading'], [200, 76, 12, 'Unloading'], [232, 72, 8, 'Checking stock']] } },
      { id: 'P47', name: 'Gina Morales', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2, offset: 7, path: [[226, 56, 20, 'Packing'], [230, 24, 25, 'Admin work'], [228, 44, 15], [226, 56]] } },
      { id: 'P48', name: 'Edwin Tan', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2, offset: 2, path: [[44, 156, 30, 'Admin work'], [28, 162, 15, 'At reception']] } },
      { id: 'P49', name: 'Rosa Villa', role: 'employee', siteId: 'WH-04',
        sim: { speed: 1.5, offset: 5, path: [[72, 160, 25, 'Cooking'], [80, 166, 20, 'Serving']] } },
      { id: 'P50', name: 'Dan Ocampo', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2, offset: 8, path: [[168, 150, 25, 'Repairing forklift'], [194, 150, 15, 'Charging forklifts'], [194, 168, 10, 'Getting tools']] } },
      { id: 'P51', name: 'Hazel Uy', role: 'visitor', siteId: 'WH-04',
        sim: { speed: 2, offset: 15, path: [[28, 162, 20, 'Waiting'], [80, 120, 6, 'Site tour'], [40, 40, 6, 'Site tour'], [200, 24, 6, 'Site tour'], [125, 140, 4, 'Site tour']] } },
      { id: 'P52', name: 'Tomas Reyes', role: 'guard', siteId: 'WH-04',
        sim: { speed: 1.5, offset: 0, path: [[125, 150, 20, 'On patrol'], [60, 120, 10, 'On patrol'], [200, 120, 10, 'On patrol'], [141, 190, 15, 'At gate post']] } },
      { id: 'P54', name: 'Ivy Castro', role: 'employee', siteId: 'WH-04',
        sim: { speed: 2.5, offset: 10, path: [[80, 56, 20, 'On break'], [80, 44, 10], [30, 30, 10, 'Picking']] } },
      { id: 'P53', name: 'Nora Bautista', role: 'guard', siteId: 'WH-04', status: 'At gate post',
        live: { kind: 'site', siteId: 'WH-04', x: 141, y: 190, at: now } },
      { id: 'O41', name: 'Jay Aquino', role: 'employee', siteId: 'WH-04', rides: 'FL-41' },
      { id: 'O42', name: 'Mia Torres', role: 'employee', siteId: 'WH-04', rides: 'FL-42' },
      { id: 'O43', name: 'Leo Ramos', role: 'employee', siteId: 'WH-04', rides: 'FL-43' },
      { id: 'O44', name: 'Ana Perez', role: 'employee', siteId: 'WH-04', rides: 'FL-44' },
      { id: 'O45', name: 'Ken Flores', role: 'employee', siteId: 'WH-04', rides: 'FL-45' },
      { id: 'D41', name: 'Ramon Dizon', role: 'driver', siteId: 'WH-04',
        live: { kind: 'site', siteId: 'WH-04', x: 186, y: 102, at: now } },
      { id: 'D42', name: 'Carla Lopez', role: 'driver', siteId: 'WH-04',
        live: { kind: 'site', siteId: 'WH-04', x: 36, y: 102, at: now } },
      { id: 'D43', name: 'Jun Herrera', role: 'driver', siteId: 'WH-04',
        live: { kind: 'site', siteId: 'WH-04', x: 125, y: 197, at: now } },
      { id: 'D44', name: 'Pia Mercado', role: 'driver', siteId: 'WH-04',
        live: { kind: 'site', siteId: 'WH-04', x: 210, y: 102, at: now } },

      // Cross-dock Hub (WH-05)
      { id: 'P61', name: 'Bryan Soriano', role: 'employee', look: 'supervisor', siteId: 'WH-05',
        sim: { speed: 3, offset: 2, path: [[115, 112, 10, 'Sorting'], [160, 112, 10, 'Sorting'], [160, 118, 8, 'Scanning'], [115, 118, 8, 'Sorting']] } },
      { id: 'P62', name: 'Lea Fernandez', role: 'employee', siteId: 'WH-05',
        sim: { speed: 3, offset: 7, path: [[112, 90, 12, 'Unloading'], [150, 92, 12, 'Unloading'], [186, 88, 8, 'Checking stock']] } },
      { id: 'P63', name: 'Arnold Gutierrez', role: 'employee', siteId: 'WH-05',
        sim: { speed: 3, offset: 11, path: [[112, 134, 12, 'Loading'], [150, 136, 12, 'Loading'], [186, 132, 8, 'Checking stock']] } },
      { id: 'P64', name: 'Joyce Pineda', role: 'employee', siteId: 'WH-05',
        sim: { speed: 3, offset: 4, path: [[120, 20, 10, 'Picking'], [160, 20, 10, 'Picking'], [160, 40, 8, 'Packing'], [120, 40, 8, 'Picking']] } },
      { id: 'P65', name: 'Ramil Cortez', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { speed: 2, offset: 9, path: [[176, 16, 30, 'Admin work'], [184, 22, 20, 'Admin work'], [180, 34, 12], [180, 45, 15, 'On break']] } },
      { id: 'P66', name: 'Shiela Mendoza', role: 'employee', siteId: 'WH-05',
        sim: { speed: 2.5, offset: 5, path: [[120, 192, 10, 'Loading'], [120, 220, 12, 'Checking temperature'], [140, 220, 12, 'Picking']] } },
      { id: 'P67', name: 'Oscar Velasco', role: 'employee', look: 'contractor', siteId: 'WH-05',
        sim: { speed: 2, offset: 3, path: [[170, 200, 25, 'Repairing forklift'], [190, 196, 15, 'Charging forklifts'], [190, 212, 10, 'Getting tools']] } },
      { id: 'P68', name: 'Tina Salazar', role: 'employee', look: 'admin', siteId: 'WH-05',
        sim: { speed: 2, offset: 6, path: [[44, 36, 30, 'Admin work'], [28, 44, 15, 'At reception']] } },
      { id: 'P69', name: 'Nestor Abad', role: 'employee', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 8, path: [[30, 160, 25, 'Cooking'], [38, 168, 20, 'Serving']] } },
      { id: 'P70', name: 'Karen Yap', role: 'visitor', siteId: 'WH-05',
        sim: { speed: 2, offset: 12, path: [[28, 44, 20, 'Waiting'], [60, 98, 6, 'Site tour'], [130, 112, 6, 'Site tour'], [180, 112, 6, 'Site tour'], [120, 215, 6, 'Site tour'], [60, 125, 4, 'Site tour']] } },
      { id: 'P71', name: 'Rodel Baron', role: 'guard', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 0, path: [[50, 95, 15, 'On patrol'], [93, 40, 10, 'On patrol'], [93, 210, 10, 'On patrol'], [66, 218, 10, 'Checking diesel tank'], [8, 136, 15, 'At gate post']] } },
      { id: 'P73', name: 'Elmer Santos', role: 'employee', siteId: 'WH-05',
        sim: { speed: 2, offset: 10, path: [[30, 225, 15, 'Stacking pallets'], [48, 232, 15, 'Stacking pallets'], [40, 210, 8, 'Checking stock']] } },
      { id: 'P72', name: 'Liza Manuel', role: 'guard', siteId: 'WH-05', status: 'At gate post',
        live: { kind: 'site', siteId: 'WH-05', x: 8, y: 136, at: now } },
      { id: 'O61', name: 'Jerome Lim', role: 'employee', siteId: 'WH-05', rides: 'FL-61' },
      { id: 'O62', name: 'Aileen Cruz', role: 'employee', siteId: 'WH-05', rides: 'FL-62' },
      { id: 'O63', name: 'Paolo Reyes', role: 'employee', siteId: 'WH-05', rides: 'FL-63' },
      { id: 'O64', name: 'Mylene Go', role: 'employee', siteId: 'WH-05', rides: 'FL-64' },
      { id: 'O65', name: 'Cesar Dela Rosa', role: 'employee', siteId: 'WH-05', rides: 'FL-65' },
      // Head office (WH-05 B7): sim.floor is the storey each one works on
      { id: 'P74', name: 'Grace Tan', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 3, path: [[40, 81.5, 40, 'At reception'], [35, 88, 10, 'Greeting visitors']] } },
      { id: 'P75', name: 'Ramon Ilagan', role: 'guard', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 6, path: [[38, 66, 40, 'Watching CCTV'], [50, 77, 8, 'On patrol'], [66, 77, 8, 'On patrol']] } },
      { id: 'P76', name: 'Dennis Uy', role: 'employee', look: 'safety_officer', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 1, path: [[66, 66, 30, 'Safety training'], [51, 68, 25, 'Safety training']] } },
      { id: 'P77', name: 'Mae Santos', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { floor: 1, speed: 1.5, offset: 2, path: [[38.5, 68, 40, 'Admin work'], [56, 77, 4], [56, 86, 15, 'On break']] } },
      { id: 'P78', name: 'Jun Ocampo', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { floor: 1, speed: 1.5, offset: 9, path: [[53.5, 68, 45, 'Admin work'], [43, 84, 25, 'In a meeting']] } },
      { id: 'P79', name: 'Carla Reyes', role: 'employee', look: 'supervisor', siteId: 'WH-05',
        sim: { floor: 1, speed: 1.5, offset: 5, path: [[32, 86.5, 50, 'Admin work'], [47, 84, 25, 'In a meeting']] } },
      { id: 'P80', name: 'Ivy Lim', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { floor: 1, speed: 1.5, offset: 12, path: [[63.5, 68, 40, 'Admin work'], [65, 86, 20], [50, 77, 4]] } },
      { id: 'P81', name: 'Victor Chua', role: 'employee', look: 'admin', siteId: 'WH-05',
        sim: { floor: 2, speed: 1.5, offset: 4, path: [[61, 67.5, 50, 'Admin work'], [42, 70.5, 25, 'Board meeting']] } },
      { id: 'P82', name: 'Nora Bautista', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { floor: 2, speed: 1.5, offset: 7, path: [[42, 86.5, 40, 'Admin work'], [52, 86.5, 20, 'Admin work']] } },
      { id: 'P83', name: 'Leo Garcia', role: 'employee', look: 'office_staff', siteId: 'WH-05',
        sim: { floor: 2, speed: 1.5, offset: 0, path: [[32, 86.5, 30, 'Server check'], [48, 77, 10, 'Walking'], [30, 77, 6]] } },
      { id: 'P84', name: 'Paula Diaz', role: 'visitor', siteId: 'WH-05',
        sim: { floor: 2, speed: 1.5, offset: 14, path: [[45, 70.5, 30, 'Board meeting'], [32, 86.5, 12, 'Server room tour'], [62, 77, 15, 'Waiting']] } },
      { id: 'P85', name: 'Toto Mercado', role: 'employee', look: 'contractor', siteId: 'WH-05',
        sim: { speed: 2, offset: 8, path: [[176, 210, 20, 'Fixing equipment'], [172, 192, 20, 'Inspecting'], [170, 178, 10, 'Setting out cones']] } },
      { id: 'P86', name: 'Rina Castro', role: 'employee', siteId: 'WH-05',
        sim: { speed: 1.5, offset: 11, path: [[33, 160, 30, 'Lunch'], [40, 186, 40, 'On break']] } },
      { id: 'D61', name: 'Alvin Ramos', role: 'driver', siteId: 'WH-05',
        live: { kind: 'site', siteId: 'WH-05', x: 106, y: 70, at: now } },
      { id: 'D62', name: 'Bong Navarro', role: 'driver', siteId: 'WH-05',
        live: { kind: 'site', siteId: 'WH-05', x: 192, y: 70, at: now } },
      { id: 'D63', name: 'Cora Villanueva', role: 'driver', siteId: 'WH-05',
        live: { kind: 'site', siteId: 'WH-05', x: 106, y: 152, at: now } },
      { id: 'D64', name: 'Edgar Pascual', role: 'driver', siteId: 'WH-05',
        live: { kind: 'site', siteId: 'WH-05', x: 3, y: 125, at: now } },
      { id: 'D65', name: 'Flor Domingo', role: 'driver', siteId: 'WH-05',
        live: { kind: 'site', siteId: 'WH-05', x: 192, y: 152, at: now } },

      // On the road between sites (not shown on the live monitor)
      { id: 'D02', name: 'Paolo Garcia', role: 'driver', siteId: null,
        sim: { transit: { tripId: 'TRP-1039', from: 'WH-02', to: 'WH-01', startedAt: now - 30 * min } } },

      // Forklift operators: they ride their forklift, so their position is the forklift's.
      { id: 'O01', name: 'Arnel Pascual', role: 'employee', siteId: 'WH-01', rides: 'FL-01' },
      { id: 'O02', name: 'Grace Tan', role: 'employee', siteId: 'WH-01', rides: 'FL-02' },
      { id: 'O03', name: 'Ruel Ocampo', role: 'employee', siteId: 'WH-02', rides: 'FL-03' },
      { id: 'O04', name: 'Mae Flores', role: 'employee', siteId: 'WH-02', rides: 'FL-04' },

      // Controlled from phone.html
      { id: 'D01', name: 'Juan Bautista', role: 'driver', siteId: 'WH-01',
        live: { kind: 'site', siteId: 'WH-01', x: 8, y: 52, at: now } },
      { id: 'D03', name: 'Lito Ramos', role: 'driver', siteId: 'WH-02',
        live: { kind: 'site', siteId: 'WH-02', x: 24, y: 55, at: now } },
      { id: 'D04', name: 'Ely Santos', role: 'driver', siteId: 'WH-01',
        live: { kind: 'site', siteId: 'WH-01', x: 34, y: 57, at: now } },
      { id: 'P30', name: 'Arvin Lopez', role: 'guard', siteId: 'WH-03', status: 'At gate post',
        live: { kind: 'site', siteId: 'WH-03', x: 110, y: 132, at: now } },
      { id: 'D05', name: 'Dennis Uy', role: 'driver', siteId: 'WH-03',
        live: { kind: 'site', siteId: 'WH-03', x: 140, y: 82, at: now } },
      { id: 'D06', name: 'Gina Pascua', role: 'driver', siteId: 'WH-03',
        live: { kind: 'site', siteId: 'WH-03', x: 98, y: 134, at: now } },
      { id: 'E01', name: 'Bea Navarro', role: 'employee', siteId: 'WH-01', status: 'Checking stock',
        live: { kind: 'site', siteId: 'WH-01', x: 30, y: 30, at: now } },
      { id: 'P04', name: 'Jun Dela Cruz', role: 'guard', siteId: 'WH-01', status: 'At gate post',
        live: { kind: 'site', siteId: 'WH-01', x: 8, y: 48, at: now } },
      { id: 'P07', name: 'Mark Villanueva', role: 'guard', siteId: 'WH-02', status: 'At gate post',
        live: { kind: 'site', siteId: 'WH-02', x: 90, y: 56, at: now } },
    ],

    /*
     * Equipment. A forklift with a `job` shuttles pallets between two rooms (by room id):
     * it picks up just inside the dock doors of a loading/unloading bay, or along a row in a
     * storage room, and finds its own way through the doors. Its operator is the person whose
     * `rides` is the forklift's id.
     */
    assets: [
      { id: 'FL-01', type: 'forklift', name: 'Forklift FL-01', siteId: 'WH-01', job: { from: 'R2', to: 'R1' }, speed: 2.5, offset: 0 },
      { id: 'FL-02', type: 'forklift', name: 'Forklift FL-02', siteId: 'WH-01', job: { from: 'R1', to: 'R2' }, speed: 2.2, offset: 17 },
      { id: 'FL-03', type: 'forklift', name: 'Forklift FL-03', siteId: 'WH-02', job: { from: 'R3', to: 'R2' }, speed: 2.5, offset: 5 },
      { id: 'FL-05', type: 'forklift', name: 'Forklift FL-05', siteId: 'WH-03', job: { from: 'R2', to: 'R1' }, speed: 2.5, offset: 3 },
      { id: 'FL-06', type: 'forklift', name: 'Forklift FL-06', siteId: 'WH-03', job: { from: 'R6', to: 'R5' }, speed: 2.5, offset: 11 },
      { id: 'FL-07', type: 'forklift', name: 'Forklift FL-07', siteId: 'WH-03', job: { from: 'R10', to: 'R9' }, speed: 2, offset: 6 },
      { id: 'FL-04', type: 'forklift', name: 'Forklift FL-04', siteId: 'WH-02', job: { from: 'R3', to: 'R1' }, speed: 2.2, offset: 23 },
      { id: 'FL-41', type: 'forklift', name: 'Forklift FL-41', siteId: 'WH-04', job: { from: 'R2', to: 'R1' }, speed: 2.5, offset: 0 },
      { id: 'FL-42', type: 'forklift', name: 'Forklift FL-42', siteId: 'WH-04', job: { from: 'R1', to: 'R2' }, speed: 2.2, offset: 14 },
      { id: 'FL-43', type: 'forklift', name: 'Forklift FL-43', siteId: 'WH-04', job: { from: 'R9', to: 'R8' }, speed: 2.5, offset: 5 },
      { id: 'FL-44', type: 'forklift', name: 'Forklift FL-44', siteId: 'WH-04', job: { from: 'R7', to: 'R6' }, speed: 2, offset: 9 },
      { id: 'FL-45', type: 'forklift', name: 'Forklift FL-45', siteId: 'WH-04', job: { from: 'R8', to: 'R9' }, speed: 2.2, offset: 21 },
      { id: 'FL-61', type: 'forklift', name: 'Forklift FL-61', siteId: 'WH-05', job: { from: 'R1', to: 'R2' }, speed: 2.5, offset: 0 },
      { id: 'FL-62', type: 'forklift', name: 'Forklift FL-62', siteId: 'WH-05', job: { from: 'R2', to: 'R3' }, speed: 2.5, offset: 8 },
      { id: 'FL-63', type: 'forklift', name: 'Forklift FL-63', siteId: 'WH-05', job: { from: 'R1', to: 'R3' }, speed: 2.2, offset: 15 },
      { id: 'FL-64', type: 'forklift', name: 'Forklift FL-64', siteId: 'WH-05', job: { from: 'R8', to: 'R10' }, speed: 2, offset: 4 },
      { id: 'FL-65', type: 'forklift', name: 'Forklift FL-65', siteId: 'WH-05', job: { from: 'R3', to: 'R4' }, speed: 2.5, offset: 11 },
    ],

    /*
     * A trip is a list of phases (stops). At each stop the driver checks in at the gate
     * and the guard of that site approves before the driver can move on.
     * phase.status: 'upcoming' -> 'arrived' (waiting for guard) -> 'approved' | 'rejected'
     * On the live monitor a truck waits outside the gate while 'arrived', then backs up to a
     * loading-bay door once 'approved', until the driver departs.
     */
    trips: [
      { id: 'TRP-1042', driverId: 'D01', vehicle: 'Truck NBC 4821', cargo: '18 pallets · dry goods',
        transit: null,
        phases: [
          { siteId: 'WH-01', label: 'Pickup', status: 'arrived', arrivedAt: now - 4 * min },
          { siteId: 'WH-02', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1039', driverId: 'D02', vehicle: 'Truck WTR 1187', cargo: '6 pallets · chilled',
        transit: { from: 'WH-02', to: 'WH-01' },
        phases: [
          { siteId: 'WH-02', label: 'Pickup', status: 'approved', arrivedAt: now - 38 * min, approvedAt: now - 31 * min, approvedBy: 'Mark Villanueva' },
          { siteId: 'WH-01', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1045', driverId: 'D03', vehicle: 'Truck ABK 3390', cargo: '12 pallets · frozen goods',
        transit: null,
        phases: [
          { siteId: 'WH-02', label: 'Pickup', status: 'approved', arrivedAt: now - 14 * min, approvedAt: now - 9 * min, approvedBy: 'Mark Villanueva' },
          { siteId: 'WH-01', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1046', driverId: 'D04', vehicle: 'Truck NDA 7712', cargo: '20 pallets · beverages',
        transit: null,
        phases: [
          { siteId: 'WH-01', label: 'Drop-off', status: 'approved', arrivedAt: now - 25 * min, approvedAt: now - 20 * min, approvedBy: 'Jun Dela Cruz' },
          { siteId: 'WH-02', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1050', driverId: 'D05', vehicle: 'Truck LGN 2045', cargo: '24 pallets · canned goods',
        transit: null,
        phases: [
          { siteId: 'WH-03', label: 'Drop-off', status: 'approved', arrivedAt: now - 12 * min, approvedAt: now - 6 * min, approvedBy: 'Arvin Lopez' },
          { siteId: 'WH-01', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1051', driverId: 'D06', vehicle: 'Truck CLB 7310', cargo: '10 pallets · frozen seafood',
        transit: null,
        phases: [
          { siteId: 'WH-03', label: 'Pickup', status: 'arrived', arrivedAt: now - 3 * min },
          { siteId: 'WH-02', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1060', driverId: 'D41', vehicle: 'Truck CDP 1101', cargo: '22 pallets · household goods',
        transit: null,
        phases: [
          { siteId: 'WH-04', label: 'Drop-off', status: 'approved', arrivedAt: now - 9 * min, approvedAt: now - 7 * min, approvedBy: 'Nora Bautista' },
          { siteId: 'WH-01', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1061', driverId: 'D42', vehicle: 'Truck CDP 2214', cargo: '16 pallets · electronics',
        transit: null,
        phases: [
          { siteId: 'WH-04', label: 'Pickup', status: 'approved', arrivedAt: now - 6 * min, approvedAt: now - 5 * min, approvedBy: 'Nora Bautista' },
          { siteId: 'WH-02', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1062', driverId: 'D43', vehicle: 'Truck LGN 5530', cargo: '8 pallets · frozen meat',
        transit: null,
        phases: [
          { siteId: 'WH-04', label: 'Pickup', status: 'arrived', arrivedAt: now - 2 * min },
          { siteId: 'WH-03', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1063', driverId: 'D44', vehicle: 'Truck CDP 3307', cargo: '18 pallets · paper goods',
        transit: null,
        phases: [
          { siteId: 'WH-04', label: 'Drop-off', status: 'approved', arrivedAt: now - 4 * min, approvedAt: now - 3 * min, approvedBy: 'Nora Bautista' },
          { siteId: 'WH-02', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1070', driverId: 'D61', vehicle: 'Truck BTG 4410', cargo: '24 pallets · mixed retail',
        transit: null,
        phases: [
          { siteId: 'WH-05', label: 'Drop-off', status: 'approved', arrivedAt: now - 10 * min, approvedAt: now - 8 * min, approvedBy: 'Liza Manuel' },
          { siteId: 'WH-03', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1071', driverId: 'D62', vehicle: 'Truck BTG 4422', cargo: '20 pallets · beverages',
        transit: null,
        phases: [
          { siteId: 'WH-05', label: 'Drop-off', status: 'approved', arrivedAt: now - 7 * min, approvedAt: now - 6 * min, approvedBy: 'Liza Manuel' },
          { siteId: 'WH-04', label: 'Pickup', status: 'upcoming' },
        ] },
      { id: 'TRP-1072', driverId: 'D63', vehicle: 'Truck BTG 5108', cargo: '18 pallets · sorted parcels',
        transit: null,
        phases: [
          { siteId: 'WH-05', label: 'Pickup', status: 'approved', arrivedAt: now - 5 * min, approvedAt: now - 4 * min, approvedBy: 'Liza Manuel' },
          { siteId: 'WH-01', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1073', driverId: 'D64', vehicle: 'Truck BTG 6631', cargo: '12 pallets · frozen vegetables',
        transit: null,
        phases: [
          { siteId: 'WH-05', label: 'Pickup', status: 'arrived', arrivedAt: now - 1 * min },
          { siteId: 'WH-02', label: 'Drop-off', status: 'upcoming' },
        ] },
      { id: 'TRP-1074', driverId: 'D65', vehicle: 'Truck BTG 7015', cargo: '16 pallets · sorted parcels',
        transit: null,
        phases: [
          { siteId: 'WH-05', label: 'Pickup', status: 'approved', arrivedAt: now - 4 * min, approvedAt: now - 3 * min, approvedBy: 'Liza Manuel' },
          { siteId: 'WH-04', label: 'Drop-off', status: 'upcoming' },
        ] },
    ],

    // Activity log. Note: entering or leaving a private space is never logged,
    // because "who was in the comfort room and when" is itself sensitive.
    events: [
      { t: now - 1 * min, kind: 'checkin', text: 'Edgar Pascual checked in at Cross-dock Hub (TRP-1073 · Pickup). Waiting for guard.' },
      { t: now - 3 * min, kind: 'approve', text: 'Liza Manuel approved Pickup at Cross-dock Hub for TRP-1074.' },
      { t: now - 4 * min, kind: 'approve', text: 'Liza Manuel approved Pickup at Cross-dock Hub for TRP-1072.' },
      { t: now - 6 * min, kind: 'approve', text: 'Liza Manuel approved Drop-off at Cross-dock Hub for TRP-1071.' },
      { t: now - 8 * min, kind: 'approve', text: 'Liza Manuel approved Drop-off at Cross-dock Hub for TRP-1070.' },
      { t: now - 2 * min, kind: 'checkin', text: 'Jun Herrera checked in at Distribution Park (TRP-1062 · Pickup). Waiting for guard.' },
      { t: now - 3 * min, kind: 'approve', text: 'Nora Bautista approved Drop-off at Distribution Park for TRP-1063.' },
      { t: now - 5 * min, kind: 'approve', text: 'Nora Bautista approved Pickup at Distribution Park for TRP-1061.' },
      { t: now - 7 * min, kind: 'approve', text: 'Nora Bautista approved Drop-off at Distribution Park for TRP-1060.' },
      { t: now - 3 * min, kind: 'checkin', text: 'Gina Pascua checked in at Logistics Hub (TRP-1051 · Pickup). Waiting for guard.' },
      { t: now - 6 * min, kind: 'approve', text: 'Arvin Lopez approved Drop-off at Logistics Hub for TRP-1050.' },
      { t: now - 12 * min, kind: 'checkin', text: 'Dennis Uy checked in at Logistics Hub (TRP-1050 · Drop-off).' },
      { t: now - 4 * min, kind: 'checkin', text: 'Juan Bautista checked in at Warehouse 1 (TRP-1042 · Pickup). Waiting for guard.' },
      { t: now - 9 * min, kind: 'approve', text: 'Mark Villanueva approved Pickup at Warehouse 2 for TRP-1045.' },
      { t: now - 14 * min, kind: 'checkin', text: 'Lito Ramos checked in at Warehouse 2 (TRP-1045 · Pickup).' },
      { t: now - 20 * min, kind: 'approve', text: 'Jun Dela Cruz approved Drop-off at Warehouse 1 for TRP-1046.' },
      { t: now - 25 * min, kind: 'checkin', text: 'Ely Santos checked in at Warehouse 1 (TRP-1046 · Drop-off).' },
      { t: now - 31 * min, kind: 'approve', text: 'Mark Villanueva approved Pickup at Warehouse 2 for TRP-1039.' },
      { t: now - 38 * min, kind: 'checkin', text: 'Paolo Garcia checked in at Warehouse 2 (TRP-1039 · Pickup).' },
    ],
  };
})();
