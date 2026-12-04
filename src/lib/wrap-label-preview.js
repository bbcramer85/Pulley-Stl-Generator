import {
  archiveWrapArtwork, artworkPanelHeight, artworkPanelWidths, labelDesigns, labelPrintLayout, wrapMakerMark,
} from "./wrap-label-layout.js";

// Each row holds the side, front and side panels of one printed design.
const pixelsPerMm = 4;
const atlasWidths = artworkPanelWidths.map((width) => width * pixelsPerMm);
const atlasHeight = artworkPanelHeight * pixelsPerMm;
const localScans = new WeakMap();
let artworkAtlas;

async function loadImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function decodeScan(file) {
  const url = URL.createObjectURL(file);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function getArtworkAtlas() {
  artworkAtlas ??= loadImage(new URL("./vintage-label-preview.png", import.meta.url).href);
  try {
    return await artworkAtlas;
  } catch (error) {
    artworkAtlas = undefined;
    throw error;
  }
}

export async function makeWrapTexture(spec, { design, scan }) {
  const art = labelDesigns[design];
  const circumference = spec.width - spec.seamOverlap;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(circumference * pixelsPerMm);
  canvas.height = Math.round(spec.height * pixelsPerMm);
  const ctx = canvas.getContext("2d");
  ctx.scale(canvas.width / circumference, canvas.height / spec.height);

  // The print layout uses a bottom-left origin, so convert vertical positions here.
  const top = (y, height = 0) => spec.height - y - height;
  function background({ background, bands }) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, circumference, spec.height);
    for (const [y, thickness, tone] of bands) {
      ctx.fillStyle = tone;
      ctx.fillRect(0, top(y, thickness), circumference, thickness);
    }
  }
  function caption(value, x, y, size, color, align) {
    ctx.font = `bold ${size}px Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, top(y));
  }

  let makerColor = "#525C61";
  let image;
  if (scan) {
    if (!localScans.has(scan)) localScans.set(scan, decodeScan(scan));
    image = await localScans.get(scan).catch(() => null);
  }
  const { artwork, scanArea } = labelPrintLayout(spec, "letter", design, Boolean(image));
  if (image) {
    const layout = archiveWrapArtwork(spec, design, { width: image.naturalWidth, height: image.naturalHeight }, scanArea);
    background(layout);
    makerColor = layout.makerColor;
    const cropped = layout.cropStart * image.naturalWidth;
    ctx.drawImage(image, cropped, 0, image.naturalWidth - cropped, image.naturalHeight,
      layout.x, top(layout.y, layout.height), layout.width, layout.height);
  } else if (artwork) {
    const atlas = await getArtworkAtlas();
    background(artwork);
    makerColor = artwork.makerColor;
    for (const { index, x, y, width, height } of artwork.panels) {
      const sourceX = atlasWidths.slice(0, index).reduce((sum, size) => sum + size, 0);
      ctx.drawImage(atlas, sourceX, art.artworkPage / 3 * atlasHeight, atlasWidths[index], atlasHeight,
        x, top(y, height), width, height);
    }
    const { voltage, scale } = artwork;
    caption(voltage.value, voltage.x, voltage.y, 5.4 * scale, voltage.color, "center");
  } else {
    ctx.fillStyle = "#FAF9F4";
    ctx.fillRect(0, 0, circumference, spec.height);
  }

  const { x, replica } = wrapMakerMark(spec, Boolean(art.archive));
  caption("Crankin Cramers", x, 6.3, 2.65, makerColor, "right");
  if (replica) caption(replica, x, 11.4, 2.85, makerColor, "right");
  if (spec.switchCutout) {
    const { x, top, diameter } = spec.switchCutout;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, top, diameter / 2, 0, 2 * Math.PI);
    ctx.fill();
  }
  return { canvas, spec };
}
