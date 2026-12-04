const archive = "https://www.telephonecollectors.info/index.php/browse/printable-documents/battery-labels/";

export const labelDesigns = {
  blank: { name: "Blank wrap" },
  "field-ignitor": { name: "Field Ignitor", artworkPage: 0 },
  "workshop-cell": { name: "Workshop Cell", artworkPage: 3 },
  "farm-and-shop": { name: "Farm & Shop", artworkPage: 6 },
  "columbia-ignitor": {
    name: "1925 Columbia Ignitor",
    artworkPage: 9,
    archive: archive + "13186-battery-label-10-1925-columbia-ignitor",
  },
  "blue-bell": {
    name: "1930 Western Electric Blue Bell",
    artworkPage: 12,
    archive: archive + "13180-battery-label-4-we-blue-bell-dry-cell-1930",
  },
};

const letterWidth = 279.4;
const letterHeight = 215.9;
const sideMargin = 18;
const headerHeight = 30;
const footerHeight = 34;
export const tileOverlap = 8;
const artworkClearance = 1;
const letterTileWidth = letterWidth - 2 * sideMargin;
const letterTileHeight = letterHeight - headerHeight - footerHeight;
export const artworkPanelWidths = [118, 156, 118];
export const artworkPanelHeight = 96;

const originalStyles = {
  "field-ignitor": { base: "#F5E9CE", dark: "#192E43", accent: "#91332E", voltageY: 28 },
  "workshop-cell": { base: "#182F3B", dark: "#F9EACE", accent: "#D8A24F", voltageY: 29.1 },
  "farm-and-shop": { base: "#3C5F50", dark: "#F2E8D0", accent: "#A1452A", voltageY: 30.7 },
  "columbia-ignitor": { base: "#ADAF9E", dark: "#202441", accent: "#202441", voltageY: 20 },
  "blue-bell": { base: "#002384", dark: "#FFFFFF", accent: "#FFFFFF", voltageY: 20 },
};

function originalWrapArtwork(spec, design, fit) {
  const { width, height, seamOverlap } = spec;
  const style = originalStyles[design];
  let bands;
  if (design === "field-ignitor") {
    bands = [
      [3.5, 0.8, style.accent], [height - 4.3, 0.8, style.accent],
      [10.4, 1.1, style.dark], [height - 11.5, 1.1, style.dark],
    ];
  } else if (design === "workshop-cell") {
    bands = [[3.5, 1.1], [13, 0.7], [height - 15.5, 0.7], [height - 7, 2.6]]
      .map(([y, thickness]) => [y, thickness, style.accent]);
  } else if (design === "farm-and-shop") {
    bands = [[15, height - 27, style.dark], [18.5, 0.55, style.accent], [height - 17.1, 0.55, style.accent]];
  } else {
    bands = design === "columbia-ignitor" ? [[height - 7.5, 7.5, style.dark]] : [];
  }
  const circumference = width - seamOverlap;
  const upperLimit = height - (spec.switchCutout ? 28 : 16);
  const scale = Math.min(
    (upperLimit - 16) / artworkPanelHeight,
    circumference / 494,
    (letterTileHeight - 2 * tileOverlap) / artworkPanelHeight,
  ) * fit;
  const bottom = 16 + (upperLimit - 16 - artworkPanelHeight * scale) / 2;
  const centers = [0.17, 0.5, 0.83].map((fraction) => circumference * fraction);
  const visible = design === "columbia-ignitor" ? [1] : design === "blue-bell" ? [0, 1] : [0, 1, 2];
  const panels = visible.map((index) => {
    const width = artworkPanelWidths[index] * scale;
    return { index, x: centers[index] - width / 2, y: bottom, width, height: artworkPanelHeight * scale };
  });
  return {
    background: style.base,
    makerColor: style.dark,
    bands,
    panels,
    scale,
    voltage: {
      value: spec.voltage ? `${spec.voltage} V DC` : "DC OUTPUT",
      x: centers[1],
      y: bottom + (style.voltageY - 16) * scale,
      color: design === "farm-and-shop" ? "#243D35" : style.accent,
    },
  };
}

function archiveWrapArea(spec, design, fit) {
  const circumference = spec.width - spec.seamOverlap;
  const { height, switchCutout } = spec;
  const isColumbia = design === "columbia-ignitor";
  const top = switchCutout ? height - switchCutout.top - switchCutout.diameter / 2 - 2 : height;
  const bottom = switchCutout ? 16 : 0;
  const areaHeight = Math.min(top - bottom - (isColumbia ? 0 : 4), letterTileHeight - 2 * tileOverlap) * fit;
  const areaWidth = Math.min(circumference * 0.4, areaHeight * (isColumbia ? 0.67 : 1.55), letterTileWidth - 2 * tileOverlap);
  const x = isColumbia
    ? circumference * (switchCutout ? 0.60 : 0.50) - areaWidth / 2
    : circumference * 0.35;
  return { x, y: (top + bottom - areaHeight) / 2, width: areaWidth, height: areaHeight };
}

export function archiveWrapArtwork(spec, design, scan, area) {
  const isColumbia = design === "columbia-ignitor";
  const showsBothColumbias = isColumbia && Math.abs(scan.width / scan.height - 1864 / 1220) < 0.035;
  const cropStart = showsBothColumbias ? 1115 / 1864 : 0;
  const imageHeight = Math.min(area.height, area.width * scan.height / scan.width / (1 - cropStart));
  const widthBeforeCrop = imageHeight * scan.width / scan.height;
  const visibleWidth = widthBeforeCrop * (1 - cropStart);
  const x = area.x + (area.width - visibleWidth) / 2;
  const y = area.y + (area.height - imageHeight) / 2;
  return {
    x, y, width: visibleWidth, height: imageHeight, cropStart, widthBeforeCrop,
    background: isColumbia ? "#ADAF9E" : "#002384",
    makerColor: isColumbia ? "#202441" : "#FFFFFF",
    bands: isColumbia ? [[spec.height - 7.5, 7.5, "#1F2245"]] : [],
  };
}

export function wrapMakerMark(spec, historicalDesign) {
  return {
    x: spec.width - spec.seamOverlap - 9,
    replica: historicalDesign
      ? spec.voltage ? `REPLICA / ${spec.voltage} V DC OUTPUT` : "REPLICA / CHECK OUTPUT VOLTAGE"
      : null,
  };
}

function artworkRegions(spec, design, artwork, scanArea) {
  const mark = wrapMakerMark(spec, Boolean(labelDesigns[design].archive));
  const markWidth = mark.replica ? 62 : 31;
  const regions = [{ type: "maker", x: mark.x - markWidth, y: 4, width: markWidth, height: mark.replica ? 11 : 7 }];
  if (scanArea) regions.push(scanArea);
  if (artwork) regions.push(...artwork.panels);
  if (spec.switchCutout) {
    const { x, top, diameter } = spec.switchCutout;
    regions.push({ type: "switch", x: x - diameter / 2, y: spec.height - top - diameter / 2, width: diameter, height: diameter });
  }
  return regions;
}

function tileAxis(length, capacity, blocked) {
  const windows = [];
  const joins = blocked
    .map(([start, end]) => [start - tileOverlap - artworkClearance, end + artworkClearance])
    .sort(([a], [b]) => b - a);
  let start = 0;
  while (length - start > capacity + 1e-7) {
    // Take the farthest join that leaves all of the overlap in the background.
    let next = start + capacity - tileOverlap;
    for (const [from, to] of joins) {
      if (next > from && next < to) next = from;
    }
    if (next <= start + 1e-7) return null;
    windows.push([start, next + tileOverlap]);
    start = next;
  }
  return [...windows, [start, length]];
}

function placeArtwork(spec, design, useScan) {
  for (const fit of [1, 0.88, 0.72, 0.56, 0.4, 0.26]) {
    const scanArea = useScan ? archiveWrapArea(spec, design, fit) : null;
    const artwork = !scanArea && labelDesigns[design].artworkPage !== undefined
      ? originalWrapArtwork(spec, design, fit)
      : null;
    const regions = artworkRegions(spec, design, artwork, scanArea);
    const columns = tileAxis(spec.width, letterTileWidth, regions.map(({ x, width }) => [x, x + width]));
    const rows = tileAxis(spec.height, letterTileHeight, regions.map(({ y, height }) => [y, y + height]));
    if (columns && rows) return { artwork, scanArea, regions, columns, rows };
  }
  throw new Error("Unable to place the wrap artwork clear of the print joins.");
}

export function labelPrintLayout(spec, paper, design = "blank", useScan = false) {
  const pageWidth = paper === "single" ? spec.width + 2 * sideMargin : letterWidth;
  const pageHeight = paper === "single" ? spec.height + headerHeight + footerHeight : letterHeight;
  const placement = placeArtwork(spec, design, useScan);
  const columns = paper === "single" ? [[0, spec.width]] : placement.columns;
  const rows = paper === "single" ? [[0, spec.height]] : [...placement.rows].reverse();
  const tiles = [];

  for (const [row, [y, top]] of rows.entries()) {
    for (const [column, [x, right]] of columns.entries()) {
      const width = right - x;
      const height = top - y;
      tiles.push({
        row, column, x, y, width, height,
        left: (pageWidth - width) / 2,
        bottom: footerHeight + (pageHeight - headerHeight - footerHeight - height) / 2,
      });
    }
  }

  return {
    pageWidth, pageHeight, columns: columns.length, rows: rows.length, tiles,
    artwork: placement.artwork, scanArea: placement.scanArea, regions: placement.regions,
  };
}
