const archive = "https://www.telephonecollectors.info/index.php/browse/printable-documents/battery-labels/";

export const labelDesigns = {
  none: { name: "No label" },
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
const centeredSpaceBelow = letterHeight / 2 - footerHeight;
const centeredSpaceAbove = letterHeight / 2 - headerHeight;
export const artworkPanelWidths = [118, 156, 118];
export const artworkPanelHeight = 96;

const originalStyles = {
  "field-ignitor": { base: "#F5E9CE", dark: "#192E43", accent: "#91332E", voltageY: 28 },
  "workshop-cell": { base: "#182F3B", dark: "#F9EACE", accent: "#D8A24F", voltageY: 29.1 },
  "farm-and-shop": { base: "#3C5F50", dark: "#F2E8D0", accent: "#A1452A", voltageY: 30.7 },
  "columbia-ignitor": { base: "#ADAF9E", dark: "#202441", accent: "#202441", voltageY: 20 },
  "blue-bell": { base: "#002384", dark: "#FFFFFF", accent: "#FFFFFF", voltageY: 20 },
};

function originalWrapArtwork(spec, design, front) {
  const { height } = spec;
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
  const circumference = spec.width - spec.seamOverlap;
  const scale = Math.min(
    front.artHeight / artworkPanelHeight,
    circumference / 494,
  );
  const bottom = front.y - artworkPanelHeight * scale / 2;
  const visible = design === "columbia-ignitor" ? [1] : design === "blue-bell" ? [0, 1] : [0, 1, 2];
  const panels = visible.map((index) => {
    const [left, right] = [
      [9, front.column[0] - artworkClearance],
      front.column,
      [front.column[1] + artworkClearance, circumference - 9],
    ][index];
    const panelScale = Math.min(scale, (right - left) / artworkPanelWidths[index]);
    const width = artworkPanelWidths[index] * panelScale;
    const height = artworkPanelHeight * panelScale;
    const idealCenter = [0.17, 0.5, 0.83][index] * circumference;
    const center = Math.max(left + width / 2, Math.min(idealCenter, right - width / 2));
    return { index, x: center - width / 2, y: front.y - height / 2, width, height };
  });
  return {
    background: style.base,
    makerColor: style.dark,
    bands,
    panels,
    scale,
    voltage: {
      value: spec.voltage ? `${spec.voltage} V DC` : "DC OUTPUT",
      x: front.x,
      y: bottom + (style.voltageY - 16) * scale,
      color: design === "farm-and-shop" ? "#243D35" : style.accent,
    },
  };
}

function archiveWrapArea(spec, design, front) {
  const circumference = spec.width - spec.seamOverlap;
  const height = front.artHeight;
  const width = Math.min(circumference * 0.4, height * (design === "columbia-ignitor" ? 0.67 : 1.55));
  return { x: front.x - width / 2, y: front.y - height / 2, width, height };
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

function makerRegion(spec, design) {
  const mark = wrapMakerMark(spec, Boolean(labelDesigns[design].archive));
  const width = mark.replica ? 62 : 31;
  return { type: "maker", x: mark.x - width, y: 4, width, height: mark.replica ? 11 : 7 };
}

function tileAxis(start, end, capacity, blocked) {
  const windows = [];
  const joins = blocked
    .map(([start, end]) => [start - tileOverlap - artworkClearance, end + artworkClearance])
    .sort(([a], [b]) => b - a);
  while (end - start > capacity + 1e-7) {
    // Take the farthest join that leaves all of the overlap in the background.
    let next = start + capacity - tileOverlap;
    for (const [from, to] of joins) {
      if (next > from && next < to) next = from;
    }
    if (next <= start + 1e-7) return null;
    windows.push([start, next + tileOverlap]);
    start = next;
  }
  return [...windows, [start, end]];
}

function tileAround(length, capacity, blocked, focus) {
  if (!focus) return tileAxis(0, length, capacity, blocked);
  const [start, end] = focus;
  const before = start > 0 ? tileAxis(0, start + tileOverlap, capacity, blocked) : [];
  const after = end < length ? tileAxis(end - tileOverlap, length, capacity, blocked) : [];
  return before && after ? [...before, focus, ...after] : null;
}

function frontSheet(spec, maker) {
  const circumference = spec.width - spec.seamOverlap;
  const x = circumference / 2;
  // Keep a broad front sheet while leaving space beside it for the supporting artwork.
  const halfWidth = Math.min(letterTileWidth / 2, circumference * 0.29, maker.x - x - artworkClearance);
  let y = spec.height / 2 - (spec.switchCutout ? 6 : 0);
  if (spec.height <= letterTileHeight) {
    y = Math.max(spec.height - centeredSpaceAbove, Math.min(y, centeredSpaceBelow));
  } else if (y > centeredSpaceBelow && y < centeredSpaceBelow + maker.y + maker.height + artworkClearance) {
    y = centeredSpaceBelow;
  }
  const artTop = spec.height - (spec.switchCutout ? spec.switchCutout.top + spec.switchCutout.diameter / 2 + 2 : 16);
  const artHeight = 2 * Math.min(y - 16, artTop - y, centeredSpaceBelow - tileOverlap - artworkClearance);
  return {
    x, y, artHeight,
    column: [x - halfWidth, x + halfWidth],
    row: [Math.max(0, y - centeredSpaceBelow), Math.min(spec.height, y + centeredSpaceAbove)],
  };
}

export function labelPrintLayout(spec, paper, design = "blank", useScan = false) {
  const single = paper === "single";
  const pageWidth = single ? spec.width + 2 * sideMargin : letterWidth;
  const pageHeight = single ? spec.height + headerHeight + footerHeight : letterHeight;
  const maker = makerRegion(spec, design);
  const front = labelDesigns[design].artworkPage !== undefined ? frontSheet(spec, maker) : null;
  const scanArea = front && useScan ? archiveWrapArea(spec, design, front) : null;
  const artwork = front && !scanArea ? originalWrapArtwork(spec, design, front) : null;
  const regions = [maker, ...(scanArea ? [scanArea] : artwork?.panels ?? [])];
  const columns = single ? [[0, spec.width]]
    : tileAround(spec.width, letterTileWidth, regions.map(({ x, width }) => [x, x + width]), front?.column);
  const rows = single ? [[0, spec.height]]
    : tileAround(spec.height, letterTileHeight, regions.map(({ y, height }) => [y, y + height]), front?.row)?.reverse();
  if (!columns || !rows) throw new Error("Unable to place the wrap artwork clear of the print joins.");

  const tiles = [];
  let firstTile;
  for (const [row, rowRange] of rows.entries()) {
    const [y, top] = rowRange;
    for (const [column, columnRange] of columns.entries()) {
      const [x, right] = columnRange;
      const width = right - x;
      const height = top - y;
      const isFront = front && front.row === rowRange && front.column === columnRange;
      const tile = {
        row, column, x, y, width, height,
        left: (pageWidth - width) / 2,
        bottom: isFront ? pageHeight / 2 - (front.y - y)
          : footerHeight + (pageHeight - headerHeight - footerHeight - height) / 2,
      };
      if (isFront) firstTile = tile;
      else tiles.push(tile);
    }
  }
  if (firstTile) tiles.unshift(firstTile);
  tiles.forEach((tile, index) => { tile.sheet = index + 1; });

  return {
    pageWidth, pageHeight, columns: columns.length, rows: rows.length, tiles,
    artwork, scanArea, regions,
  };
}
