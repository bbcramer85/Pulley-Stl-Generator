import { loadManifoldModule } from "./manifold-union.js";
import { Triangle, Vector3 } from "three";

const MM_PER_INCH = 25.4;
const SEGMENTS = 144;
const EPSILON = 0.1;
const BAND = 1.3;
const TOP_RECESS = 2.4;
const BASE_RECESS = 8;
const DECK = 3.8;
const TOP_STOP = 1.35;
const GUIDE_START = 19;
const MIADY_GUIDE_START = 16;
const MIADY_LID_RECESS = 3;
const MIADY_RABBET = 1.6;
const MIADY_VENT_SLOPE = 5;
const MIADY_VENT_DIAMETER = 2.4;
const MIADY_DRAIN_DIAMETER = 2;
const MIADY_MOUNT_SPACING = 100;
const MIADY_MOUNT_DIAMETER = 6.6;
const MIADY_MOUNT_DEPTH = 8;
const TERMINAL_Y = -16;
const GUIDE_Y = -16;
const CRADLE_Z = 39;
const CRADLE_FLOOR = 4;
const CRADLE_WALL = 2.2;
const CHARGE_WALL = 1.75;
const SNAP_ENGAGEMENT = 1.25;
const RANGE_TOLERANCE = 0.002 / MM_PER_INCH;

const dimensions = {
  caseDiameter: 110,
  caseHeight: 244,
  caseWall: 3.2,
  packWidth: 62.5,
  packDepth: 62.5,
  packLength: 130.5,
  packFit: 0.8,
  snapClearance: 0.4,
  postSpacing: 40,
  postHole: 6.4,
  usbHole: 20.5,
  wireBore: 6.5,
  usbBore: 14,
};

const parts = {
  assembly: "Assembly / print layout",
  body: "Case body",
  lid: "Snap terminal lid",
  base: "Snap charge base",
  cradle: "Battery cradle and charging tube",
  guide: "Curved wire guide",
  coupon: "Hardware fit coupon",
  latchCoupon: "Snap fit coupon",
};

const miadyParts = {
  assembly: "Assembly / print layout",
  body: "Body with integral floor",
  lid: "Snap terminal lid",
  guide: "Curved wire guide",
  latchCoupon: "Snap fit coupon",
  terminalCoupon: "Terminal fit coupon",
};

function length(key, label, hint, min, max, step = 0.1) {
  return { key, label, hint, min: min / MM_PER_INCH, max: max / MM_PER_INCH, step: step / MM_PER_INCH };
}

export const dryCellBattery = {
  label: "Vintage Dry Cell",
  previewTitle: "Dry cell enclosure",
  filePrefix: "vintage-dry-cell",
  stlName: "vintage_dry_cell",
  fileDimensionKey: "caseDiameter",
  defaults: {
    part: "assembly",
    ...Object.fromEntries(Object.entries(dimensions).map(([key, value]) => [key, value / MM_PER_INCH])),
  },
  controlGroups: [
    {
      title: "Print",
      fields: [{
        key: "part", type: "select", label: "View and export", options: Object.keys(parts), optionLabels: parts,
        hint: "Export the five parts together or individually. Try the snap fit coupon first.",
      }],
    },
    {
      title: "Case",
      fields: [
        length("caseDiameter", "Wrap diameter", "Diameter between the raised rims", 84, 165, 1),
        length("caseHeight", "Overall height", "Check your printer’s Z limit", 120, 330, 1),
        length("caseWall", "Wall thickness", "Radial thickness of the straight shell", 2.6, 5, 0.2),
        length("snapClearance", "Snap fit clearance", "Radial clearance between each cover and the shell", 0.3, 0.7),
      ],
    },
    {
      title: "Battery clearance",
      fields: [
        length("packWidth", "Pack width", "Measure the bare battery housing", 20, 140, 0.5),
        length("packDepth", "Pack depth", "Measure the bare battery housing", 15, 110, 0.5),
        length("packLength", "Pack length", "Measure the housing with the port face upward", 45, 250, 0.5),
        length("packFit", "Cradle clearance per side", "Space for thin pads and print tolerance", 0.45, 1.8, 0.05),
      ],
    },
    {
      title: "Terminals and charge inlet",
      fields: [
        length("postSpacing", "Post spacing", "Center to center", 27, 68, 0.5),
        length("postHole", "Post hole diameter", "Use the installed bushing size", 4.2, 10.5),
        length("usbHole", "USB-C cutout diameter", "Round threaded inlet under the base", 12, 26),
        length("wireBore", "Output tube bore", "One tube per output lead", 5, 9),
        length("usbBore", "USB-C tube bore", "Allow room for the molded plug to pass through", 12, 20),
      ],
    },
  ],
  validate: validateDimensions,
  generate: generateDryCellBatteryMesh,
  metrics: batteryMetrics,
  buildGuideUrl: "./vintage-dry-cell/README.md",
};

export const miadyDryCellBattery = {
  ...dryCellBattery,
  label: "Miady 12V Dry Cell",
  previewTitle: "Miady MH1270 enclosure",
  filePrefix: "miady-12v-dry-cell",
  stlName: "miady_12v_dry_cell",
  defaults: {
    part: "assembly",
    ...Object.fromEntries(Object.entries({
      caseDiameter: 186, caseHeight: 170, caseWall: 4.5, floor: 8,
      packWidth: 151, packDepth: 65, packLength: 96, packFit: 1,
      snapClearance: 0.4, postSpacing: 40, postHole: 6.6, postCollar: 19, wireBore: 6.5,
    }).map(([key, value]) => [key, value / MM_PER_INCH])),
  },
  controlGroups: [
    {
      title: "Print",
      fields: [{
        key: "part", type: "select", label: "View and export", options: Object.keys(miadyParts), optionLabels: miadyParts,
        hint: "Export the body and lid individually for a typical print bed.",
      }],
    },
    {
      title: "Case",
      fields: [
        length("caseDiameter", "Wrap diameter", "Diameter between the raised rims", 173, 230, 1),
        length("caseHeight", "Overall height", "Allow clearance for the wire guides and connectors", 155, 320, 1),
        length("caseWall", "Wall thickness", "Radial thickness above the reinforced foot", 3.5, 6, 0.1),
        length("floor", "Integral floor thickness", "Solid floor below the strap channels", 7, 12, 0.5),
        length("snapClearance", "Snap fit clearance", "Radial clearance between the lid and shell", 0.3, 0.7),
      ],
    },
    {
      title: "Upright battery",
      fields: [
        length("packWidth", "Battery length", "Long dimension across the round base", 145, 160, 0.5),
        length("packDepth", "Battery width", "Short dimension across the round base", 60, 72, 0.5),
        length("packLength", "Battery height", "Measure with the F2 tabs upward", 90, 108, 0.5),
        length("packFit", "Padding clearance per side", "Space for thin pads and print tolerance", 0.55, 1.8, 0.05),
      ],
    },
    {
      title: "Top terminals",
      fields: [
        length("postSpacing", "Post spacing", "Center to center", 27, 68, 0.5),
        length("postHole", "Stud clearance hole", "The pictured 6 mm threaded stud uses a 6.6 mm hole", 4.2, 10.5),
        length("postCollar", "Insulating collar diameter", "Each locating seat adds 0.8 mm of diameter clearance", 15, 24),
        length("wireBore", "Output tube bore", "One tube per output lead", 5, 9),
      ],
    },
  ],
  validate: validateMiadyDimensions,
  metrics: miadyMetrics,
  buildGuideUrl: "./miady-dry-cell/README.md",
};

function outputRoutes(d) {
  const angle = d.miady ? 17 : 25;
  return [
    { x: -d.postSpacing / 2, y: TERMINAL_Y, dx: 0, dy: -1, bore: d.wireBore, radius: 16, angle },
    { x: d.postSpacing / 2, y: TERMINAL_Y, dx: 0, dy: -1, bore: d.wireBore, radius: 16, angle },
  ];
}

function chargeRoute(d) {
  return {
    x: 0, y: d.chargeY, dx: 0, dy: -1, bore: d.usbBore, radius: 30, angle: 20,
    lead: CRADLE_FLOOR + d.packLength + 4, wall: CHARGE_WALL,
  };
}

function routeEnd(route) {
  return (route.lead ?? 6) + 7 + 2 * route.radius * Math.sin(route.angle * Math.PI / 180);
}

function validateDimensions(raw) {
  const warnings = [];
  const d = dimensionsFor(raw, dryCellBattery, parts, warnings);
  d.guideStart = GUIDE_START;
  d.cradleX = d.packWidth / 2 + d.packFit;
  d.cradleY = d.packDepth / 2 + d.packFit;
  d.chargeY = d.cradleY + d.usbBore / 2 + CHARGE_WALL + 0.45;
  d.usbY = Math.min(d.chargeY - 7.5, d.lidRadius - d.usbHole / 2 - 5.5);
  d.batteryZ = CRADLE_Z + CRADLE_FLOOR + 1;
  d.packFace = d.batteryZ + d.packLength;
  d.packClearHeight = heightBelowGuides(d);

  const assembly = d.part === "assembly";
  if (assembly || ["body", "cradle"].includes(d.part)) {
    const corners = Math.hypot(d.cradleX + CRADLE_WALL, d.cradleY + CRADLE_WALL);
    const tube = d.chargeY + d.usbBore / 2 + CHARGE_WALL;
    const strap = Math.hypot(d.cradleX + CRADLE_WALL + 2.9, Math.abs(d.cradleY - 8.5) + 6.75);
    if (Math.max(corners, tube) + 0.35 > d.inside - TOP_STOP || strap > d.inside - 3.15) {
      warnings.push("Increase the wrap diameter or reduce the pack clearance and USB-C tube diameter to fit the cradle through the upper rim.");
    }
    if (d.packClearHeight < 16 || CRADLE_Z + routeEnd(chargeRoute(d)) + 8 > d.caseHeight - TOP_RECESS) {
      warnings.push("Increase case height or reduce pack length to leave room above the battery for the wiring.");
    }
  }
  validateTerminalFit(d, warnings);
  return { params: d, warnings };
}

function dimensionsFor(raw, project, options, warnings) {
  const d = {
    part: Object.hasOwn(options, raw.part) ? raw.part : "assembly",
    lidRecess: TOP_RECESS,
  };
  for (const { fields } of project.controlGroups) {
    for (const field of fields) {
      if (field.type === "select") continue;
      const value = raw[field.key];
      if (!Number.isFinite(value) || value < field.min - RANGE_TOLERANCE || value > field.max + RANGE_TOLERANCE) {
        warnings.push(`${field.label} is outside the supported range.`);
      }
      const bounded = Number.isFinite(value) ? Math.max(field.min, Math.min(value, field.max)) : project.defaults[field.key];
      d[field.key] = bounded * MM_PER_INCH;
    }
  }

  d.radius = d.caseDiameter / 2;
  d.inside = d.radius - d.caseWall;
  d.lidRadius = d.inside - d.snapClearance;
  return d;
}

function validateMiadyDimensions(raw) {
  const warnings = [];
  const d = dimensionsFor(raw, miadyDryCellBattery, miadyParts, warnings);
  d.miady = true;
  d.lidRecess = MIADY_LID_RECESS;
  d.lidRadius = d.inside + MIADY_RABBET - d.snapClearance;
  d.guideStart = MIADY_GUIDE_START;
  d.seatX = d.packWidth / 2 + d.packFit;
  d.seatY = d.packDepth / 2 + d.packFit;
  d.strapRailHeight = 10.4;
  d.batteryZ = d.floor + d.strapRailHeight + 1;
  d.packFace = d.batteryZ + d.packLength;
  d.packClearHeight = heightBelowGuides(d);
  if (["assembly", "body"].includes(d.part)) {
    const batteryCorner = Math.hypot(d.seatX, d.seatY);
    const locatorCorner = Math.hypot(d.seatX + 3, d.seatY + 3);
    if (batteryCorner + 0.7 > d.inside || locatorCorner > d.inside - 0.1) {
      warnings.push("Increase the wrap diameter or reduce wall thickness to fit the upright battery through the rim and between the floor locators.");
    }
    if (d.packClearHeight < 13) {
      warnings.push("Increase case height to leave room for insulated F2 connectors and fused wiring above the battery.");
    }
  }
  validateTerminalFit(d, warnings);
  return { params: d, warnings };
}

function heightBelowGuides(d) {
  return d.caseHeight - d.lidRecess - d.guideStart - routeEnd(outputRoutes(d)[0]) - d.packFace;
}

function validateTerminalFit(d, warnings) {
  if (["assembly", "guide", "lid"].includes(d.part)) {
    const guideClearance = Math.hypot(d.postSpacing / 2, Math.abs(TERMINAL_Y) + 3) + d.wireBore / 2 + 2.4;
    const hardwareRadius = d.miady ? d.postCollar / 2 + 0.4 : 8;
    const postClearance = Math.hypot(d.postSpacing / 2, TERMINAL_Y) + Math.max(d.postHole / 2 + 3, hardwareRadius);
    if (guideClearance > d.inside - TOP_STOP || postClearance > d.lidRadius - 3) {
      warnings.push("Increase the wrap diameter or bring the terminals closer together to clear the snap arms.");
    }
  }
}

function batteryMetrics(d) {
  return [
    ["Rim diameter", `${(d.caseDiameter + BAND * 2).toFixed(1)} mm`],
    ["Wrap", `${(d.caseDiameter * Math.PI).toFixed(1)} × ${(d.caseHeight - 36).toFixed(1)} mm`],
    ["Clearance below output guides", `${d.packClearHeight.toFixed(1)} mm`],
    ["Tube bend radii", "16 mm leads / 30 mm USB-C"],
  ];
}

function miadyMetrics(d) {
  return [
    ["Rim diameter", `${(d.caseDiameter + BAND * 2).toFixed(1)} mm`],
    ["Overall height", `${d.caseHeight.toFixed(1)} mm`],
    ["Integral floor", `${d.floor.toFixed(1)} mm`],
    ["Lid recess", `${d.lidRecess.toFixed(1)} mm`],
    ["Rear vent angle", `${MIADY_VENT_SLOPE}° downward`],
    ["Mounting pattern", `${MIADY_MOUNT_SPACING} × ${MIADY_MOUNT_SPACING} mm`],
  ];
}

export async function generateDryCellBatteryMesh(d, module) {
  const { Manifold, Mesh } = module ?? await loadManifoldModule();
  const owned = [];
  const keep = (solid) => {
    owned.push(solid);
    return solid;
  };
  const translate = (solid, x, y, z) => keep(solid.translate([x, y, z]));
  const cylinder = (x, y, z, height, radius, topRadius = radius, segments = 48) =>
    translate(keep(Manifold.cylinder(height, radius, topRadius, segments)), x, y, z);
  const block = (x, y, z, width, depth, height) =>
    translate(keep(Manifold.cube([width, depth, height])), x, y, z);
  const union = (solids) => keep(Manifold.union(solids));
  const subtract = (solid, cuts) => keep(Manifold.difference([solid, ...cuts]));

  function capsule(x, y, z, width, length, height) {
    const offset = (length - width) / 2;
    return keep(Manifold.hull([
      cylinder(x - offset, y, z, height, width / 2, width / 2, 24),
      cylinder(x + offset, y, z, height, width / 2, width / 2, 24),
    ]));
  }

  function roundedBlock(x, y, z, width, depth, height, radius) {
    const corners = [
      [x + radius, y + radius],
      [x + width - radius, y + radius],
      [x + width - radius, y + depth - radius],
      [x + radius, y + depth - radius],
    ];
    return keep(Manifold.hull(corners.map(([cx, cy]) => cylinder(cx, cy, z, height, radius, radius, 24))));
  }

  function sector(inner, outer, from, to, height) {
    const intervals = Math.ceil((to - from) / 2);
    const arc = (radius) => Array.from({ length: intervals + 1 }, (_, index) => {
      const angle = (from + (to - from) * index / intervals) * Math.PI / 180;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
    return keep(Manifold.extrude([[...arc(outer), ...arc(inner).reverse()]], height));
  }

  function radialWindow(y, z, width, height, inner = d.inside - 2) {
    const depth = Math.max(d.caseWall + 6, d.radius + BAND + 2 - inner);
    const hole = roundedBlock(y - width / 2, z, inner, width, height, depth, Math.min(4, height / 3));
    return keep(hole.rotate([90, 0, 90]));
  }

  function miadyVent(exitZ, azimuth) {
    const radians = MIADY_VENT_SLOPE * Math.PI / 180;
    const outer = d.radius + BAND;
    const start = d.inside - 5;
    const run = outer + 3 - start;
    const bore = MIADY_VENT_DIAMETER / 2;
    const hole = cylinder(0, 0, 0, run / Math.cos(radians), bore, bore, 32);
    const sloped = keep(hole.rotate([0, 90 + MIADY_VENT_SLOPE, 0]));
    const located = translate(sloped, start, 0, exitZ + (outer - start) * Math.tan(radians));
    return keep(located.rotate([0, 0, azimuth]));
  }

  function miadyDrains() {
    const inlet = d.inside - 12;
    const outlet = d.radius + BAND + 1.5;
    const reliefWidth = 3;
    const reliefDepth = 0.9;
    const radius = MIADY_DRAIN_DIAMETER / 2;
    const hole = cylinder(inlet, 0, -EPSILON, d.floor + 2 * EPSILON, radius, radius, 32);
    const relief = capsule((inlet + outlet) / 2, 0, -EPSILON, reliefWidth, outlet - inlet + reliefWidth, reliefDepth + EPSILON);
    return [90, 240, 300].flatMap((angle) => [
      keep(hole.rotate([0, 0, angle])),
      keep(relief.rotate([0, 0, angle])),
    ]);
  }

  function body() {
    const h = d.caseHeight;
    const r = d.radius;
    const inside = d.inside;
    const topSeat = h - TOP_RECESS - DECK;
    const baseSeat = BASE_RECESS + DECK;
    const profile = [
      [r - 0.8, 0], [r + BAND, 2.2], [r + BAND, 18.5], [r, 20.5],
      [r, h - 15.5], [r + BAND, h - 13.5], [r + BAND, h - 1.4], [r + 0.15, h],
      [inside + 0.65, h], [inside, h - 0.8], [inside, topSeat],
      [inside - TOP_STOP, topSeat], [inside - TOP_STOP, topSeat - 1.2], [inside, topSeat - 1.2 - TOP_STOP],
      [inside, CRADLE_Z], [inside - 8.5, CRADLE_Z], [inside - 8.5, CRADLE_Z - 1.6], [inside, CRADLE_Z - 10.1],
      [inside, baseSeat + 3.5], [inside - 2, baseSeat + 1.5], [inside - 2, baseSeat], [inside, baseSeat],
      [inside, 0.8], [inside + 0.7, 0],
    ];
    const shell = keep(Manifold.revolve([profile], SEGMENTS));
    const cuts = [
      cylinder(0, d.chargeY, CRADLE_Z - 11, 11.3, d.usbBore / 2 + 0.55),
      ...[-1, 1].map(side => cylinder(side * (inside - 5.7), 0, CRADLE_Z - 11, 11.3, 1.75)),
    ];
    for (const z of [BASE_RECESS - 0.35, h - TOP_RECESS - DECK - 0.35]) {
      const window = radialWindow(0, z, 21, DECK + 0.7);
      const pocket = radialWindow(0, z - 3, 26, DECK + 6.7, d.inside + 1.55);
      cuts.push(window, pocket, keep(window.rotate([0, 0, 180])), keep(pocket.rotate([0, 0, 180])));
    }
    for (const y of [r + 3, -r - 3]) {
      cuts.push(cylinder(0, y, -0.2, BASE_RECESS + 1.25, 11), cylinder(0, y, h - 4.1, 4.3, 11));
    }
    for (const z of [12, h - 15]) {
      for (const y of [-19, -11, 11, 19]) {
        const vent = radialWindow(y, z, 3.1, 6);
        cuts.push(keep(vent.rotate([0, 0, 90])));
      }
    }
    cuts.push(cylinder(0, d.chargeY, CRADLE_Z - 10.5, 10.7, d.usbBore / 2 + 0.7));
    for (const x of cradleScrews()) {
      cuts.push(cylinder(x, 0, CRADLE_Z - 10.5, 10.7, 1.8));
    }
    return subtract(shell, cuts);
  }

  function miadyBody() {
    const h = d.caseHeight;
    const r = d.radius;
    const inside = d.inside;
    const lidFace = h - d.lidRecess;
    const seat = lidFace - DECK;
    const rabbet = inside + MIADY_RABBET;
    const upperLipBottom = h - 18;
    const upperRim = [
      [r, upperLipBottom], [r + BAND, h - 15.8], [r + BAND, h - 1.35], [r + 0.2, h],
    ];
    const lowerRim = upperRim.map(([radius, z]) => [radius, h - z]).reverse();
    // The heel joins a solid floor to the shell. The straps run above that floor.
    const profile = [
      [0, 0], ...lowerRim, ...upperRim,
      [rabbet + 0.55, h], [rabbet, h - 0.55], [rabbet, seat], [inside, seat],
      [inside, lidFace - 15], [inside + 1.1, lidFace - 16.1],
      [inside + 1.1, lidFace - 18.15], [inside, lidFace - 19.25],
      [inside, d.floor + 2.8], [inside - 0.25, d.floor + 1.65],
      [inside - 0.95, d.floor + 0.7], [inside - 2.8, d.floor], [0, d.floor],
    ];
    const shell = keep(Manifold.revolve([profile], SEGMENTS));
    const rails = [];
    const cuts = [];
    const reach = d.seatY + 5;
    for (const x of [-d.packWidth * 0.245, d.packWidth * 0.245]) {
      rails.push(roundedBlock(x - 12, -reach, d.floor - EPSILON, 24, reach * 2, d.strapRailHeight + EPSILON, 2.5));
      const section = [[-7.1, 0], [7.1, 0], [7.1, 2.5], [0.9, 8.7], [-0.9, 8.7], [-7.1, 2.5]];
      const slot = keep(Manifold.extrude([section], 2 * reach + 2));
      cuts.push(translate(keep(slot.rotate([90, 0, 0])), x, reach + 1, d.floor + 0.45));
    }
    for (const xSide of [-1, 1]) {
      for (const ySide of [-1, 1]) {
        const x = xSide * d.seatX;
        const y = ySide * d.seatY;
        const xOutside = Math.min(x, x + xSide * 3);
        const yOutside = Math.min(y, y + ySide * 3);
        const xStart = Math.min(x + xSide * 3, x - xSide * 12);
        const yStart = Math.min(y + ySide * 3, y - ySide * 12);
        rails.push(
          roundedBlock(xOutside, yStart, d.floor - EPSILON, 3, 15, 25, 0.8),
          roundedBlock(xStart, yOutside, d.floor - EPSILON, 15, 3, 25, 0.8),
        );
      }
    }
    const mountOffset = MIADY_MOUNT_SPACING / 2;
    const mountRadius = MIADY_MOUNT_DIAMETER / 2;
    for (const x of [-mountOffset, mountOffset]) {
      for (const y of [-mountOffset, mountOffset]) {
        rails.push(cylinder(x, y, d.floor - EPSILON, 3.5 + EPSILON, 7.2, 6.4));
        cuts.push(
          cylinder(x, y, -EPSILON, MIADY_MOUNT_DEPTH + EPSILON, mountRadius),
          cylinder(x, y, -EPSILON, 0.75 + EPSILON, mountRadius + 0.4, mountRadius),
        );
      }
    }
    // Leave the shoulder intact below the rear lift recess.
    cuts.push(cylinder(0, r + 2, seat + 1.35, h - seat + EPSILON, 12.4));
    for (const azimuth of [66, 76, 86, 94, 104, 114]) {
      cuts.push(miadyVent(upperLipBottom - 2.45, azimuth));
    }
    cuts.push(...miadyDrains());
    return subtract(union([shell, ...rails]), cuts);
  }

  function hardwareCuts(x, y, radius) {
    return [
      cylinder(x, y, -EPSILON, DECK + 2 * EPSILON, radius),
      cylinder(x, y, DECK - 0.6, 0.75, radius, radius + 0.75),
    ];
  }

  function snapDeck() {
    const radius = d.lidRadius;
    const deck = cylinder(0, 0, 0, DECK, radius, radius, SEGMENTS);
    const pad = keep(Manifold.hull([
      block(radius - 1.95, 0.35, 0, 1.75, 7.1, 0.2),
      block(radius - 1.95, 0.35, 1.45, 1.95 + d.snapClearance + SNAP_ENGAGEMENT, 7.1, 0.55),
      block(radius - 1.95, 0.35, DECK - 0.4, 1.6, 7.1, 0.4),
    ]));
    const alongArm = translate(sector(radius - 4.95, radius - 2.5, -5, 31, DECK + 0.2), 0, 0, -EPSILON);
    const acrossEnd = translate(sector(radius - 5.0, radius + 0.3, -5, -0.8, DECK + 0.2), 0, 0, -EPSILON);
    return subtract(union([deck, pad, keep(pad.rotate([0, 0, 180]))]), [
      alongArm, acrossEnd, keep(alongArm.rotate([0, 0, 180])), keep(acrossEnd.rotate([0, 0, 180])),
    ]);
  }

  function miadySnapDeck() {
    const r = d.lidRadius;
    const deck = keep(Manifold.revolve([[
      [0, 0], [r - 0.4, 0], [r, 0.5], [r, DECK], [0, DECK],
    ]], SEGMENTS));
    const lip = d.inside - d.snapClearance;
    // Both slopes on the detent allow the fingers to flex during insertion and removal.
    const finger = keep(Manifold.revolve([[
      [lip - 2.55, DECK - EPSILON], [lip, DECK - EPSILON],
      [lip, 15.3], [lip + 1.05, 16.8], [lip + 1.05, 17.45],
      [lip - 0.12, 19.1], [lip - 1.52, 19.1], [lip - 1.52, 7.3],
    ]], 12, 8));
    const tabs = [41, 131, 221, 311].map((angle) => keep(finger.rotate([0, 0, angle])));
    const grip = roundedBlock(-8.6, r - 2.6, 1.1, 17.2, 4.6, DECK, 1.15);
    return subtract(union([deck, ...tabs]), [grip]);
  }

  function miadyTerminalCuts(polarity) {
    // The installed lid turns over around Y. Negative is on the assembled left.
    const x = -polarity * d.postSpacing / 2;
    const seatRadius = d.postCollar / 2 + 0.4;
    const markY = TERMINAL_Y - seatRadius - 8;
    const cuts = [
      ...hardwareCuts(x, TERMINAL_Y, d.postHole / 2),
      cylinder(x, TERMINAL_Y, -EPSILON, 0.8, seatRadius, seatRadius, 72),
      roundedBlock(x - 4.5, markY - 1, -EPSILON, 9, 2, 0.95, 0.45),
    ];
    if (polarity > 0) {
      cuts.push(roundedBlock(x - 1, markY - 4.5, -EPSILON, 2, 9, 0.95, 0.45));
    }
    return cuts;
  }

  function lid() {
    const deck = d.miady ? miadySnapDeck() : snapDeck();
    const standoff = cylinder(0, GUIDE_Y, DECK - EPSILON, d.guideStart - DECK + EPSILON, 4.8);
    const posts = d.miady
      ? [...miadyTerminalCuts(-1), ...miadyTerminalCuts(1)]
      : [-1, 1].flatMap((side) => hardwareCuts(side * d.postSpacing / 2, TERMINAL_Y, d.postHole / 2));
    const guidePilot = cylinder(0, GUIDE_Y, d.guideStart - 6.2, 6.4, 2);
    return subtract(union([deck, standoff]), [...posts, guidePilot]);
  }

  function base() {
    return subtract(snapDeck(), hardwareCuts(0, d.usbY, d.usbHole / 2));
  }

  function sweptSolid(route, bore) {
    const steps = routeSamples(route);
    const extra = bore ? 0.35 : 0;
    const stations = bore
      ? [{ ...steps[0], z: -extra }, ...steps, { ...steps.at(-1), z: steps.at(-1).z + extra }]
      : steps;
    const vertices = [];
    const triangles = [];
    const sides = 48;
    const lastZ = steps.at(-1).z;
    for (const { offset, z, angle } of stations) {
      const mouthDistance = Math.max(0, Math.min(4, z, lastZ - z));
      const flare = 0.85 * (1 + Math.cos(mouthDistance * Math.PI / 4)) / 2;
      const radius = route.bore / 2 + (bore ? flare : (route.wall ?? 2.4));
      for (let side = 0; side < sides; side++) {
        const azimuth = 2 * Math.PI * side / sides;
        const radial = radius * Math.cos(azimuth);
        const lateral = radius * Math.sin(azimuth);
        const horizontal = offset + radial * Math.cos(angle);
        vertices.push(
          route.x + route.dx * horizontal - route.dy * lateral,
          route.y + route.dy * horizontal + route.dx * lateral,
          z - radial * Math.sin(angle),
        );
      }
    }
    for (let index = 0; index < stations.length - 1; index++) {
      for (let side = 0; side < sides; side++) {
        const a = index * sides + side;
        const b = index * sides + (side + 1) % sides;
        triangles.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
    const end = (stations.length - 1) * sides;
    for (let side = 1; side < sides - 1; side++) {
      triangles.push(0, side + 1, side, end, end + side, end + side + 1);
    }
    return keep(Manifold.ofMesh(new Mesh({
      numProp: 3,
      vertProperties: new Float32Array(vertices),
      triVerts: new Uint32Array(triangles),
    })));
  }

  function guide() {
    const baseHeight = 4;
    const halfSpacing = d.postSpacing / 2;
    const crossbar = block(-halfSpacing, GUIDE_Y - 4.5, 0, d.postSpacing, 9, baseHeight);
    const routes = outputRoutes(d);
    const joined = union([crossbar, ...routes.map((route) => sweptSolid(route, false))]);
    return subtract(joined, [
      ...routes.map((route) => sweptSolid(route, true)),
      cylinder(0, GUIDE_Y, -EPSILON, baseHeight + 2 * EPSILON, 1.7),
    ]);
  }

  function cradleScrews() {
    const spacing = d.inside - 6.5;
    return [-spacing, spacing];
  }

  function cradle() {
    const radius = d.inside - 3.0;
    const floor = cylinder(0, 0, 0, CRADLE_FLOOR, radius, radius, SEGMENTS);
    const route = chargeRoute(d);
    const walls = [];
    const railHeight = Math.min(85, d.packLength - 15);
    for (const xSide of [-1, 1]) {
      for (const ySide of [-1, 1]) {
        const xCorner = xSide * d.cradleX;
        const yCorner = ySide * d.cradleY;
        const xEdge = Math.min(xCorner, xCorner + xSide * CRADLE_WALL);
        const yEdge = Math.min(yCorner, yCorner + ySide * CRADLE_WALL);
        const inwardX = Math.min(xCorner, xCorner - xSide * 7.5);
        const inwardY = Math.min(yCorner, yCorner - ySide * 7.5);
        walls.push(
          block(xEdge, Math.min(inwardY, yEdge), CRADLE_FLOOR - EPSILON, CRADLE_WALL, 7.5 + CRADLE_WALL, railHeight),
          block(Math.min(inwardX, xEdge), yEdge, CRADLE_FLOOR - EPSILON, 7.5 + CRADLE_WALL, CRADLE_WALL, railHeight),
        );
      }
    }
    const inserts = cradleScrews().map((x) => cylinder(x, 0, CRADLE_FLOOR - EPSILON, 4.0, 3.9));
    const tubeBrace = block(-d.cradleX - 1, d.cradleY + 0.1, CRADLE_FLOOR - EPSILON,
      2 * d.cradleX + 2, 2.1, Math.min(44, railHeight));
    const cuts = [
      sweptSolid(route, true),
      roundedBlock(-d.cradleX * 0.68, -d.cradleY * 0.56, -EPSILON,
        d.cradleX * 1.36, d.cradleY * 1.12, CRADLE_FLOOR + 2 * EPSILON, 3),
    ];
    const strapY = d.cradleY - 8.5;
    for (const side of [-1, 1]) {
      const slot = capsule(0, 0, -EPSILON, 2.8, 13.5, CRADLE_FLOOR + 2 * EPSILON);
      cuts.push(translate(keep(slot.rotate([0, 0, 90])), side * (d.cradleX + CRADLE_WALL + 1.5), strapY, 0));
    }
    for (const x of cradleScrews()) {
      cuts.push(cylinder(x, 0, -EPSILON, 6.4, 2));
    }
    return subtract(union([floor, sweptSolid(route, false), tubeBrace, ...walls, ...inserts]), cuts);
  }

  function coupon() {
    const postX = d.usbHole / 2 + d.postHole / 2 + 10;
    const blank = capsule(postX / 2, 0, 0, d.usbHole + 8, postX + d.usbHole + 8, DECK);
    return subtract(blank, [
      ...hardwareCuts(0, 0, d.usbHole / 2),
      ...hardwareCuts(postX, 0, d.postHole / 2),
    ]);
  }

  function latchCoupon() {
    const sample = block(d.inside - 15, -11, -EPSILON, d.caseWall + 19, 45, 15.5);
    const sleeveSample = keep(Manifold.intersection([body(), sample]));
    const coverSample = keep(Manifold.intersection([snapDeck(), sample]));
    return union([sleeveSample, translate(coverSample, -d.caseWall - 18, 0, 0)]);
  }

  function miadyLatchCoupon() {
    const x = d.inside - 11;
    const size = d.caseWall + 20;
    const startZ = d.caseHeight - d.lidRecess - 24;
    const topSlice = block(x, -13, startZ, size, 26, 25 + d.lidRecess);
    const lidSlice = block(x, -13, -EPSILON, size, 26, 20);
    const shell = keep(miadyBody().rotate([0, 0, -45]));
    const cover = keep(miadySnapDeck().rotate([0, 0, -45]));
    const sleeveSample = keep(Manifold.intersection([shell, topSlice]));
    const coverSample = keep(Manifold.intersection([cover, lidSlice]));
    return union([translate(sleeveSample, 0, 0, -startZ), translate(coverSample, -size - 3, 0, 0)]);
  }

  function miadyTerminalCoupon() {
    const x = -d.postSpacing / 2;
    const radius = d.postCollar / 2 + 0.4;
    const width = 2 * radius + 8;
    const blank = roundedBlock(x - width / 2, TERMINAL_Y - radius - 16, 0, width, width + 12, DECK, 3);
    return subtract(blank, miadyTerminalCuts(1));
  }

  try {
    if (d.miady && d.part === "assembly") {
      const can = miadyBody();
      const cap = lid();
      const sleeves = guide();
      const lidZ = d.caseHeight - d.lidRecess;
      const capInBody = translate(keep(cap.rotate([0, 180, 0])), 0, 0, lidZ);
      const guideInBody = translate(keep(sleeves.rotate([0, 180, 0])), 0, 0, lidZ - d.guideStart);
      const layoutLid = translate(cap, d.caseDiameter + 7, 0, 0);
      const layoutGuide = translate(sleeves, d.caseDiameter / 2, d.radius + 32, 0);
      const previewParts = {
        body: solidTriangles(can),
        lid: solidTriangles(capInBody),
        guide: solidTriangles(guideInBody),
      };
      return {
        triangles: Object.values(previewParts).flat(),
        exportTriangles: [...previewParts.body, ...[layoutLid, layoutGuide].flatMap(solidTriangles)],
        fileSuffix: "print-layout",
        derived: d,
        previewParts,
      };
    }
    if (d.part === "assembly") {
      const can = body();
      const cap = lid();
      const bottom = base();
      const carrier = cradle();
      const sleeves = guide();
      const capTurned = keep(cap.rotate([0, 180, 0]));
      const capInBody = translate(capTurned, 0, 0, d.caseHeight - TOP_RECESS);
      const baseInBody = translate(bottom, 0, 0, BASE_RECESS);
      const cradleInBody = translate(carrier, 0, 0, CRADLE_Z);
      const guideInBody = translate(keep(sleeves.rotate([0, 180, 0])), 0, 0, d.caseHeight - TOP_RECESS - d.guideStart);
      const layoutPitch = d.caseDiameter + 6;
      const layoutLid = translate(cap, layoutPitch, 0, 0);
      const layoutBase = translate(bottom, 0, layoutPitch, 0);
      const layoutCradle = translate(carrier, layoutPitch, layoutPitch, 0);
      const layoutGuide = translate(sleeves, layoutPitch / 2, layoutPitch + d.radius + 27, 0);
      const previewParts = {
        body: solidTriangles(can),
        lid: solidTriangles(capInBody),
        base: solidTriangles(baseInBody),
        cradle: solidTriangles(cradleInBody),
        guide: solidTriangles(guideInBody),
      };
      return {
        triangles: Object.values(previewParts).flat(),
        exportTriangles: [
          ...previewParts.body,
          ...[layoutLid, layoutBase, layoutCradle, layoutGuide].flatMap(solidTriangles),
        ],
        previewParts,
        fileSuffix: "print-layout",
        derived: d,
      };
    }
    const builders = d.miady
      ? { body: miadyBody, lid, guide, latchCoupon: miadyLatchCoupon, terminalCoupon: miadyTerminalCoupon }
      : { body, lid, base, cradle, guide, coupon, latchCoupon };
    const solid = builders[d.part]();
    return { triangles: solidTriangles(solid), fileSuffix: d.part, derived: d };
  } finally {
    owned.reverse().forEach((solid) => solid.delete());
  }
}

function routeSamples(route) {
  const angle = route.angle * Math.PI / 180;
  const r = route.radius;
  const lead = route.lead ?? 6;
  const samples = [0, 1, 2, 3, 4, lead].map((z) => ({ offset: 0, z, angle: 0 }));
  const arcSteps = 16;
  for (let step = 1; step <= arcSteps; step++) {
    const sweep = angle * step / arcSteps;
    samples.push({ offset: r * (1 - Math.cos(sweep)), z: lead + r * Math.sin(sweep), angle: sweep });
  }
  for (let step = 1; step <= arcSteps; step++) {
    const sweep = angle * (1 - step / arcSteps);
    samples.push({
      offset: r * (1 - 2 * Math.cos(angle) + Math.cos(sweep)),
      z: lead + r * (2 * Math.sin(angle) - Math.sin(sweep)),
      angle: sweep,
    });
  }
  const end = samples.at(-1);
  return [...samples, ...[3, 4, 5, 6, 7].map((length) => ({ ...end, z: end.z + length }))];
}

function solidTriangles(solid) {
  const { vertProperties, triVerts, numProp } = solid.getMesh();
  if (!triVerts.length) throw new Error("The battery part has no solid geometry.");
  const vertices = [];
  for (let index = 0; index < vertProperties.length; index += numProp) {
    vertices.push([
      vertProperties[index] / MM_PER_INCH,
      vertProperties[index + 1] / MM_PER_INCH,
      vertProperties[index + 2] / MM_PER_INCH,
    ]);
  }
  const triangles = [];
  const start = new Vector3();
  const middle = new Vector3();
  const end = new Vector3();
  const normal = new Vector3();
  for (let index = 0; index < triVerts.length; index += 3) {
    const a = vertices[triVerts[index]];
    const b = vertices[triVerts[index + 1]];
    const c = vertices[triVerts[index + 2]];
    Triangle.getNormal(start.fromArray(a), middle.fromArray(b), end.fromArray(c), normal);
    triangles.push({ a, b, c, normal: normal.toArray() });
  }
  return triangles;
}
