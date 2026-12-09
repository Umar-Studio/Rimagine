// Auto-Harmonize (Layer 3): makes a placed product look like it belongs in the photo.
//   H1 light match   H2 edge soften   H3 shadow   H4 grain   H5 never upscale
// ALL the numbers are here, so they can be tuned in one place.
// Tune them BY EYE on your demo cars, then write the final values in DECISIONS.md.

import { clamp } from "./placement.js";

export const HARMONIZE = {
    autoLightLimit: 0.25,      // H1: the automatic brightness change is at most +-25%
    edgeSoften: true,          // H2: a tiny blur (3x3) so cut-out edges are not razor sharp
    noise: 12,                 // H4: grain strength (0 = no grain; colours move by up to +-noise/2)
    shadowBlur: 6,             // H3: drop shadow blur, in photo pixels
    shadowOffsetY: 3,          // H3: how far the shadow falls down, in photo pixels
    shadowOpacity: 0.35,       // H3: black at this opacity when the Shadow slider is at its default
    wheelRingOpacity: 0.45,    // H3: inner shadow ring of a wheel, opacity at the rim edge
    wheelRingStart: 0.4,       // H3: the ring starts at 40% of the radius and grows to the edge
    shadowSliderDefault: 40,   // the Shadow slider value that gives exactly the numbers above
    maxWorkingSide: 900,       // a prepared picture is never bigger than this (keeps drawing fast)
    cacheSize: 40              // how many prepared pictures we remember
};

// ---------------------------------------------------------------
// H1: brightness
// ---------------------------------------------------------------

// Average brightness (0 to 255) of a picture, counting only pixels that are not see-through.
// Works for the car photo and for a product.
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
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

    let sum = 0;
    let weight = 0;
    for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha < 16) {
            continue; // see-through pixel: it is not part of the product
        }
        sum += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * alpha;
        weight += alpha;
    }

    return weight > 0 ? sum / weight : 128;
}

// A product's brightness never changes, so we measure it once
const luminanceCache = new Map();

function productLuminance(image) {
    if (!luminanceCache.has(image.src)) {
        luminanceCache.set(image.src, measureLuminance(image));
    }
    return luminanceCache.get(image.src);
}

// The automatic part of the light match
function autoBrightness(carLuminance, productLum) {
    const limit = HARMONIZE.autoLightLimit;
    return clamp((carLuminance - productLum) / 255, -limit, limit);
}

// Mixes the product toward white (b > 0) or black (b < 0), painting only where the product has pixels.
// The amount is chosen so the AVERAGE brightness moves by exactly b * 255 levels.
function applyBrightness(ctx, width, height, b, productLum) {
    if (Math.abs(b) < 0.005) {
        return;
    }

    const amount = b > 0
        ? (b * 255) / Math.max(1, 255 - productLum)
        : (-b * 255) / Math.max(1, productLum);

    ctx.save();
    ctx.globalCompositeOperation = "source-atop"; // only where something is already drawn
    ctx.globalAlpha = Math.min(1, amount);
    ctx.fillStyle = b > 0 ? "#ffffff" : "#000000";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
}

// ---------------------------------------------------------------
// H2: soft edges (a 3x3 blur, weighted by alpha)
// ---------------------------------------------------------------

function softenEdges(ctx, width, height) {
    const source = ctx.getImageData(0, 0, width, height);
    const result = ctx.createImageData(width, height);
    const s = source.data;
    const o = result.data;

    // 1 2 1 / 2 4 2 / 1 2 1, divided by 16
    const kernel = [1, 2, 1, 2, 4, 2, 1, 2, 1];

    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            let r = 0;
            let g = 0;
            let b = 0;
            let a = 0;
            let k = 0;

            for (let dy = -1; dy <= 1; dy += 1) {
                const yy = Math.min(height - 1, Math.max(0, y + dy));
                for (let dx = -1; dx <= 1; dx += 1) {
                    const xx = Math.min(width - 1, Math.max(0, x + dx));
                    const i = (yy * width + xx) * 4;

                    // weight by alpha: a see-through pixel must not push its (meaningless) colour into the edge
                    const w = kernel[k] * s[i + 3];
                    k += 1;

                    r += s[i] * w;
                    g += s[i + 1] * w;
                    b += s[i + 2] * w;
                    a += w;
                }
            }

            const j = (y * width + x) * 4;
            if (a > 0) {
                o[j] = r / a;
                o[j + 1] = g / a;
                o[j + 2] = b / a;
            }
            o[j + 3] = a / 16; // the average alpha of the 3x3 neighbourhood
        }
    }

    ctx.putImageData(result, 0, 0);
}

// ---------------------------------------------------------------
// H4: grain
// ---------------------------------------------------------------

function addGrain(ctx, width, height, noise) {
    if (noise <= 0) {
        return;
    }

    const image = ctx.getImageData(0, 0, width, height);
    const d = image.data;

    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) {
            continue; // only on the product, not on see-through pixels
        }
        // the same shift for red, green and blue keeps the grain grey, like a phone photo
        const n = (Math.random() - 0.5) * noise;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n;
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
// light matched (H1), soft edges (H2), grain (H4). Never bigger than the original picture (H5).
export function harmonizeProduct({ image, width, height, carLuminance, matchLight }) {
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
    const total = clamp(autoBrightness(carLuminance, productLum) + matchLight / 100, -0.5, 0.5);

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

    applyBrightness(ctx, w, h, total, productLum);
    if (HARMONIZE.edgeSoften) {
        softenEdges(ctx, w, h);
    }
    addGrain(ctx, w, h, HARMONIZE.noise);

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