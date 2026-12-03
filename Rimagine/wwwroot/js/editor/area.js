// Mask helpers for the Area tool (window tint now, wrap next).
// A mask is a hidden canvas: painted pixels are solid, unpainted pixels are transparent.
// The colour layer is shown only where the mask is painted.

import { distance } from "./placement.js";

// Masks are smaller than the photo, to keep the saved text small (the manual says about half).
// For very big photos we go smaller still: a mask is never wider than this.
const MASK_MAX_WIDTH = 1000;

// Works for both an <img> and a <canvas>
function sizeOf(source) {
    return {
        width: source.naturalWidth || source.width,
        height: source.naturalHeight || source.height
    };
}

// A new, empty mask for a photo of this size
export function createMaskCanvas(photoWidth, photoHeight) {
    const scale = Math.min(0.5, MASK_MAX_WIDTH / photoWidth);

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(photoWidth * scale));
    canvas.height = Math.max(1, Math.round(photoHeight * scale));
    return canvas;
}

// A saved mask (an image) copied onto a canvas we can paint on
export function maskCanvasFromImage(image) {
    const size = sizeOf(image);

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas;
}

// One soft round dab. erase = true removes paint instead of adding it.
function stamp(ctx, x, y, radius, erase) {
    const r = Math.max(0.5, radius);

    // solid in the middle, fading out in the outer 40% (the "soft edge")
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(0.6, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
}

// Paints (or erases) along a line from one point to another. Points are in MASK pixels.
// When from and to are the same point, this makes a single dab.
export function paintSegment(ctx, from, to, radius, erase) {
    const step = Math.max(1, radius * 0.25); // dabs overlap, so the stroke has no gaps
    const count = Math.max(1, Math.ceil(distance(from, to) / step));

    for (let i = 1; i <= count; i += 1) {
        const t = i / count;
        stamp(ctx, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, radius, erase);
    }
}

export function clearMask(canvas) {
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
}

// The mask as PNG text (this is what we save in the layout)
export function maskToPng(canvas) {
    return canvas.toDataURL("image/png");
}

// A new canvas filled with "fill", but only where the mask is painted.
// "fill" can be a colour text like "#000000" (tint, colour wrap) or a pattern (texture wrap).
export function colourLayerFromMask(maskSource, fill) {
    const size = sizeOf(maskSource);

    const layer = document.createElement("canvas");
    layer.width = size.width;
    layer.height = size.height;

    const ctx = layer.getContext("2d");
    ctx.drawImage(maskSource, 0, 0);

    // "source-in": the new fill is kept only where something already exists
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, size.width, size.height);

    return layer;
}

// A repeating pattern made from a texture image.
// One tile is drawn tileWidth pixels wide (in mask pixels), keeping the image's proportions.
export function createTilePattern(image, tileWidth) {
    const tile = document.createElement("canvas");
    tile.width = tileWidth;
    tile.height = Math.max(1, Math.round(tileWidth * image.naturalHeight / image.naturalWidth));

    const ctx = tile.getContext("2d");
    ctx.drawImage(image, 0, 0, tile.width, tile.height);
    return ctx.createPattern(tile, "repeat");
}