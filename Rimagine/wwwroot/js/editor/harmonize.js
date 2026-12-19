// Auto-Harmonize (Layer 3): makes a placed product look like it belongs in the photo.
//   H1 light match   H2 soft edge   H3 shadow   H4 grain   H5 never upscale
// ALL the numbers are here, so they can be tuned in one place.
// Tune them BY EYE on your demo cars, then write the final values in DECISIONS.md.

import { clamp } from "./placement.js";

export const HARMONIZE = {
    autoLightLimit: 0.2,       // H1: the automatic change of brightness is at most +-20%
    lightReference: "local",   // H1: "local" = the part of the photo AROUND the product, "photo" = the whole photo
    edgeSoftenPasses: 1,       // H2: how many times only the EDGE is feathered (0 = off). The colours are never blurred.
    noise: 8,                  // H4: grain strength (0 = no grain)
    shadowBlur: 6,             // H3: drop shadow blur, in photo pixels
    shadowOffsetY: 3,          // H3: how far the shadow falls down, in photo pixels
    shadowOpacity: 0.35,       // H3: black at this opacity when the Shadow slider is at its default
    wheelRingOpacity: 0.45,    // H3: inner shadow ring of a wheel, opacity at the rim edge
    wheelRingStart: 0.4,       // H3: the ring starts at 40% of the radius and grows to the edge
    shadowSliderDefault: 40,   // the Shadow slider value that gives exactly the numbers above
    maxWorkingSide: 1600,      // a prepared picture is never bigger than this
    cacheSize: 40              // how many prepared pictures we remember
};

// ---------------------------------------------------------------
// H1: brightness
// ---------------------------------------------------------------

// Average brightness (0 to 255) of pixel data, counting only pixels that are not see-through
function luminanceOf(data) {
    let sum = 0;
    let weight = 0;

    for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha < 16) {
            continue; // see-through pixel: it is not part of the picture
        }
        sum += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * alpha;
        weight += alpha;
    }

    return weight > 0 ? sum / weight : 128;
}

// Average brightness of a whole picture (an <img> or a <canvas>)
export function measureLuminance(source) {
    const sourceWidth = source.naturalWidth || source.width;
    const sourceHeight = source.naturalHeight || source.height;

    // a small copy is enough to measure an average
    const scale = Math.min(1, 64 / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return luminanceOf(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
}

// Average brightness of only the part of the photo AROUND a product (a square around its centre).
// The sky and the road far away do not count, only the light where the product will sit.
const regionCache = new Map();

export function measureRegionLuminance(photo, centreX, centreY, size) {
    const photoWidth = photo.naturalWidth || photo.width;
    const photoHeight = photo.naturalHeight || photo.height;

    const half = Math.max(8, size / 2);
    const sx = Math.max(0, Math.round(centreX - half));
    const sy = Math.max(0, Math.round(centreY - half));
    const ex = Math.min(photoWidth, Math.round(centreX + half));
    const ey = Math.min(photoHeight, Math.round(centreY + half));
    const sw = ex - sx;
    const sh = ey - sy;

    if (sw < 4 || sh < 4) {
        return measureLuminance(photo); // the product is outside the photo: use the whole photo
    }

    // nearby positions share one result (rounded to 16 px), so dragging stays smooth
    const key = photo.src + "|" + Math.round(sx / 16) + "|" + Math.round(sy / 16) + "|" +
        Math.round(sw / 16) + "|" + Math.round(sh / 16);
    if (regionCache.has(key)) {
        return regionCache.get(key);
    }

    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(photo, sx, sy, sw, sh, 0, 0, 32, 32);

    const value = luminanceOf(ctx.getImageData(0, 0, 32, 32).data);

    regionCache.set(key, value);
    if (regionCache.size > 400) {
        regionCache.delete(regionCache.keys().next().value);
    }
    return value;
}

// A product's brightness never changes, so we measure it once
const luminanceCache = new Map();

function productLuminance(image) {
    if (!luminanceCache.has(image.src)) {
        luminanceCache.set(image.src, measureLuminance(image));
    }
    return luminanceCache.get(image.src);
}

// How much brighter (+) or darker (-) should the product be, as a fraction (0.1 = 10%)?
// We do NOT mix with white: the colours are multiplied later, so a dark rim stays dark.
function autoLight(reference, productLum) {
    const wanted = reference / Math.max(1, productLum) - 1;

    if (Math.abs(wanted) < 0.05) {
        return 0; // already close enough: leave it alone
    }
    return clamp(wanted, -HARMONIZE.autoLightLimit, HARMONIZE.autoLightLimit);
}

// ---------------------------------------------------------------
// H2 + H1 + H4 in ONE pass over the pixels
// ---------------------------------------------------------------

// H2: soft edge. Only the ALPHA (the see-through channel) is feathered, inward.
// The colours are not touched, so spokes, logos and lines stay sharp.
function featherAlpha(data, width, height) {
    // a copy, so each pixel is computed from the ORIGINAL values
    const alpha = new Uint8ClampedArray(width * height);
    for (let i = 0; i < alpha.length; i += 1) {
        alpha[i] = data[i * 4 + 3];
    }

    for (let y = 0; y < height; y += 1) {
        const y0 = (y > 0 ? y - 1 : y) * width;
        const y1 = (y < height - 1 ? y + 1 : y) * width;
        const yc = y * width;

        for (let x = 0; x < width; x += 1) {
            const a = alpha[yc + x];
            if (a === 0) {
                continue; // see-through stays see-through
            }

            const x0 = x > 0 ? x - 1 : x;
            const x1 = x < width - 1 ? x + 1 : x;

            // 3x3 weighted average of the alpha: 1 2 1 / 2 4 2 / 1 2 1, divided by 16
            const blurred = (
                alpha[y0 + x0] + 2 * alpha[y0 + x] + alpha[y0 + x1] +
                2 * alpha[yc + x0] + 4 * a + 2 * alpha[yc + x1] +
                alpha[y1 + x0] + 2 * alpha[y1 + x] + alpha[y1 + x1]
            ) / 16;

            // never MORE opaque than before: the shape only gets a soft edge, it never grows (no halo)
            data[(yc + x) * 4 + 3] = Math.min(a, blurred);
        }
    }
}

function processPixels(ctx, width, height, gain, noise, featherPasses) {
    if (featherPasses <= 0 && gain === 1 && noise <= 0) {
        return; // nothing to do
    }

    const image = ctx.getImageData(0, 0, width, height);
    const d = image.data;

    // H2: soft edge (alpha only)
    for (let pass = 0; pass < featherPasses; pass += 1) {
        featherAlpha(d, width, height);
    }

    // H1 and H4: multiply the colours (gain) and add a little grey grain
    if (gain !== 1 || noise > 0) {
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] === 0) {
                continue; // only on the product, not on see-through pixels
            }

            // the same random shift for red, green and blue keeps the grain grey, like a phone photo
            const n = noise > 0 ? (Math.random() - 0.5) * noise : 0;
            d[i] = d[i] * gain + n;         // the array clamps the result to 0..255 by itself
            d[i + 1] = d[i + 1] * gain + n;
            d[i + 2] = d[i + 2] * gain + n;
        }
    }

    ctx.putImageData(image, 0, 0);
}

// ---------------------------------------------------------------
// The prepared product picture (cached)
// ---------------------------------------------------------------

// A small "least recently used" list of finished pictures
const pictureCache = new Map();

function remember(key, canvas) {
    pictureCache.set(key, canvas);
    if (pictureCache.size > HARMONIZE.cacheSize) {
        pictureCache.delete(pictureCache.keys().next().value); // the oldest one goes
    }
}

// Returns a canvas with the product prepared at the size it will be DRAWN (width x height, in photo pixels):
// light matched (H1), soft edge (H2), grain (H4). Never bigger than the original picture (H5).
//   reference  = the brightness (0 to 255) of the photo where the product will sit
//   matchLight = the extra light from the sliders (global + this item), in percent
export function harmonizeProduct({ image, width, height, reference, matchLight }) {
    // H5: never enlarge the original, and never go bigger than maxWorkingSide
    const limit = Math.min(
        1,
        image.naturalWidth / width,
        image.naturalHeight / height,
        HARMONIZE.maxWorkingSide / Math.max(width, height)
    );
    const w = Math.max(4, Math.round(width * limit));
    const h = Math.max(4, Math.round(height * limit));

    const productLum = productLuminance(image);
    const total = clamp(autoLight(reference, productLum) + matchLight / 100, -0.5, 0.5);

    const key = image.src + "|" + w + "x" + h + "|" + Math.round(total * 100);
    if (pictureCache.has(key)) {
        const cached = pictureCache.get(key);
        pictureCache.delete(key); // move it to the "newest" end
        pictureCache.set(key, cached);
        return cached;
    }

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, w, h);

    processPixels(ctx, w, h, 1 + total, HARMONIZE.noise, HARMONIZE.edgeSoftenPasses);

    remember(key, canvas);
    return canvas;
}

// ---------------------------------------------------------------
// H3: shadows
// ---------------------------------------------------------------

// The Shadow slider (0 to 100) as a factor: 1 means exactly the numbers above
function shadowStrength(slider) {
    return Math.max(0, slider) / HARMONIZE.shadowSliderDefault;
}

// Settings for the drop shadow of lips, spoilers, etc. Returns null when the slider is at 0.
export function dropShadow(slider) {
    const opacity = Math.min(0.9, HARMONIZE.shadowOpacity * shadowStrength(slider));
    if (opacity < 0.01) {
        return null;
    }
    return {
        color: "rgba(0, 0, 0, " + opacity.toFixed(2) + ")",
        blur: HARMONIZE.shadowBlur,
        offsetY: HARMONIZE.shadowOffsetY
    };
}

// How dark the inner ring of a wheel is at the rim edge
export function ringOpacity(slider) {
    return Math.min(0.9, HARMONIZE.wheelRingOpacity * shadowStrength(slider));
}

// A small round picture: see-through in the middle, dark toward the edge (made once per opacity)
const ringCache = new Map();

export function ringTexture(opacity) {
    const key = Math.round(opacity * 100);
    if (ringCache.has(key)) {
        return ringCache.get(key);
    }

    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d");
    const centre = size / 2;
    const gradient = ctx.createRadialGradient(centre, centre, 0, centre, centre, centre);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(HARMONIZE.wheelRingStart, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(0, 0, 0, " + opacity.toFixed(2) + ")");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    ringCache.set(key, canvas);
    return canvas;
}