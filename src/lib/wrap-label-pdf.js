import {
  PDFDocument, PrintScaling, StandardFonts, clip, endPath, popGraphicsState,
  pushGraphicsState, rectangle, rgb, translate,
} from "pdf-lib";
import {
  archiveWrapArtwork, labelDesigns, labelPrintLayout, tileOverlap, wrapMakerMark,
} from "./wrap-label-layout.js";

const pt = (mm) => mm * 72 / 25.4;
const ink = rgb(0.14, 0.19, 0.21);
const secondary = rgb(0.32, 0.36, 0.38);

function color(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return rgb((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

function fill(page, tone, x, y, width, height) {
  page.drawRectangle({ x: pt(x), y: pt(y), width: pt(width), height: pt(height), color: color(tone) });
}

function outline(page, x, y, width, height) {
  page.drawRectangle({ x: pt(x), y: pt(y), width: pt(width), height: pt(height), borderColor: ink, borderWidth: pt(0.17) });
}

function line(page, x, y, endX, endY, { tone = ink, dashed = false } = {}) {
  page.drawLine({
    start: { x: pt(x), y: pt(y) },
    end: { x: pt(endX), y: pt(endY) },
    thickness: pt(0.23),
    color: tone,
    dashArray: dashed ? [pt(1.1), pt(0.85)] : undefined,
  });
}

function text(page, value, x, y, font, size, tone = ink, align = "left") {
  const pointSize = pt(size);
  const width = font.widthOfTextAtSize(value, pointSize);
  const shift = align === "center" ? width / 2 : align === "right" ? width : 0;
  page.drawText(value, { x: pt(x) - shift, y: pt(y), size: pointSize, font, color: tone });
}

function clipped(page, x, y, width, height, draw) {
  page.pushOperators(pushGraphicsState(), rectangle(pt(x), pt(y), pt(width), pt(height)), clip(), endPath());
  draw();
  page.pushOperators(popGraphicsState());
}

function tileContains(tile, region) {
  const tolerance = 1e-6;
  return region &&
    tile.x <= region.x + tolerance && tile.y <= region.y + tolerance &&
    tile.x + tile.width + tolerance >= region.x + region.width &&
    tile.y + tile.height + tolerance >= region.y + region.height;
}

function drawOriginal(page, spec, artwork, tile, art, fonts) {
  const { background, bands, panels, scale, voltage, makerColor } = artwork;
  drawBackground(page, spec, background, bands);
  for (const panel of panels) {
    if (!tileContains(tile, panel)) continue;
    page.drawPage(art[panel.index], { x: pt(panel.x), y: pt(panel.y), width: pt(panel.width), height: pt(panel.height) });
    if (panel.index === 1) {
      text(page, voltage.value, voltage.x, voltage.y, fonts.bold, 5.4 * scale, color(voltage.color), "center");
    }
  }
  return color(makerColor);
}

function drawArchive(page, spec, design, tile, scan, area) {
  const { x, y, width, height, cropStart, widthBeforeCrop, background, makerColor, bands } = archiveWrapArtwork(spec, design, scan, area);
  drawBackground(page, spec, background, bands);
  if (tileContains(tile, area)) {
    clipped(page, x, y, width, height, () => {
      page.drawImage(scan, { x: pt(x - cropStart * widthBeforeCrop), y: pt(y), width: pt(widthBeforeCrop), height: pt(height) });
    });
  }
  return color(makerColor);
}

function drawBackground(page, spec, background, bands) {
  fill(page, background, 0, 0, spec.width, spec.height);
  for (const [y, thickness, tone] of bands) fill(page, tone, 0, y, spec.width, thickness);
}

function drawWrap(page, spec, design, layout, tile, art, scan, fonts) {
  const { width, height, seamOverlap, switchCutout } = spec;
  let tone = secondary;
  if (art) tone = drawOriginal(page, spec, layout.artwork, tile, art, fonts);
  if (scan) tone = drawArchive(page, spec, design, tile, scan, layout.scanArea);

  if (tileContains(tile, layout.regions.find(({ type }) => type === "maker"))) {
    const { x, replica } = wrapMakerMark(spec, Boolean(labelDesigns[design].archive));
    text(page, "Crankin Cramers", x, 6.3, fonts.bold, 2.65, tone, "right");
    if (replica) text(page, replica, x, 11.4, fonts.bold, 2.85, tone, "right");
  }
  line(page, width - seamOverlap, 0, width - seamOverlap, height, { tone, dashed: true });
  if (switchCutout && tileContains(tile, layout.regions.find(({ type }) => type === "switch"))) {
    const radius = pt(switchCutout.diameter / 2);
    page.drawCircle({
      x: pt(switchCutout.x), y: pt(height - switchCutout.top), size: radius,
      borderColor: tone, borderWidth: pt(0.38), borderDashArray: [pt(1.8), pt(0.85)],
    });
  }
}

function drawSheet(page, layout, tile, index, design, spec, paper, art, scan, fonts) {
  const { pageWidth, pageHeight, columns, rows, tiles } = layout;
  const { left, bottom, width, height } = tile;
  const lastX = left + width;
  const top = bottom + height;
  const title = labelDesigns[design].name;
  const sheet = paper === "letter" ? "US LETTER / LANDSCAPE" : "ONE-PIECE WRAP";

  text(page, title, 18, pageHeight - 15, fonts.bold, 5.9);
  text(page, `${sheet}  /  ${index + 1} OF ${tiles.length}`, pageWidth - 18, pageHeight - 14, fonts.bold, 3.25, secondary, "right");
  text(page, "Print at 100% / Actual Size. Check the 1-inch square before cutting.", 18, pageHeight - 22, fonts.regular, 3.35, secondary);

  clipped(page, left, bottom, width, height, () => {
    page.pushOperators(pushGraphicsState(), translate(pt(left - tile.x), pt(bottom - tile.y)));
    drawWrap(page, spec, design, layout, tile, art, scan, fonts);
    page.pushOperators(popGraphicsState());
  });
  outline(page, left, bottom, width, height);
  for (const [x, dx] of [[left, -2.5], [lastX, 2.5]]) {
    for (const [y, dy] of [[bottom, -2.5], [top, 2.5]]) {
      line(page, x, y, x + dx, y);
      line(page, x, y, x, y + dy);
    }
  }
  if (tile.column + 1 < columns) {
    const join = lastX - tileOverlap;
    line(page, join, top, join, top + 2.5);
    line(page, join, bottom, join, bottom - 2.5);
    text(page, `ALIGN SHEET ${index + 2}`, join - 1.5, top + 1, fonts.bold, 2.55, secondary, "right");
  }
  if (tile.row + 1 < rows) {
    const join = bottom + tileOverlap;
    line(page, left - 4, join, left, join);
    line(page, lastX, join, lastX + 4, join);
  }

  const joins = rows > 1 ? "Join left to right, then top to bottom." : "Join the sheets left to right.";
  const trim = tiles.length > 1 ? `Trim to the rectangle. Overlap each paper join by ${tileOverlap} mm.` : "Trim to the rectangle.";
  text(page, trim, 18, 28.5, fonts.bold, 3.25);
  if (tiles.length > 1) text(page, `${joins} Tape the joins on the back.`, 18, 23.0, fonts.regular, 3.17, secondary);
  text(page, `Wrap: ${spec.width.toFixed(1)} x ${spec.height.toFixed(1)} mm. Close at the ${spec.seamOverlap} mm dashed seam.`, 18, 17.5, fonts.regular, 3.17, secondary);
  if (spec.switchCutout) text(page, `Side switch: Cut the ${spec.switchCutout.diameter} mm dashed circle and place the seam opposite it.`, 18, 12, fonts.regular, 3.17, secondary);
  if (scan) text(page, "Archive scan: Dennis Hallworth / TCI Library. Personal printing.", 18, 7.5, fonts.regular, 3.0, secondary);
  else if (labelDesigns[design].archive) text(page, "Redrawn reproduction for the modern case.", 18, 7.5, fonts.regular, 3.0, secondary);
  outline(page, pageWidth - 43.4, 7.5, 25.4, 25.4);
  text(page, "1 IN", pageWidth - 30.7, 18.7, fonts.bold, 3.1, secondary, "center");
}

export async function makeWrapLabelPdf({ spec, design, paper, scan }) {
  const pdf = await PDFDocument.create();
  const selected = labelDesigns[design];
  const layout = labelPrintLayout(spec, paper, design, Boolean(selected.archive && scan));
  pdf.setTitle(`${selected.name} - Vintage Dry Cell wrap label`);
  pdf.setAuthor("Crankin Cramers");
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);

  const [regular, bold] = await Promise.all([
    pdf.embedFont(StandardFonts.Helvetica),
    pdf.embedFont(StandardFonts.HelveticaBold),
  ]);
  let artworkPages;
  let archiveImage;
  if (selected.archive && scan) {
    const bytes = new Uint8Array(await scan.arrayBuffer());
    archiveImage = bytes[0] === 0x89 && bytes[1] === 0x50 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  } else if (selected.artworkPage !== undefined) {
    const url = new URL("./vintage-label-art.pdf", import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw new Error("Unable to load the wrap artwork.");
    const first = selected.artworkPage;
    artworkPages = await pdf.embedPdf(await response.arrayBuffer(), [first, first + 1, first + 2]);
  }
  layout.tiles.forEach((tile, index) => {
    const page = pdf.addPage([pt(layout.pageWidth), pt(layout.pageHeight)]);
    drawSheet(page, layout, tile, index, design, spec, paper, artworkPages, archiveImage, { regular, bold });
  });
  return pdf.save();
}
