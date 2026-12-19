// Reading a saved layout safely.
// Stored data is not trusted blindly: every item is checked and rebuilt with only the fields we know.

import { pointFromClicks, clamp } from "./placement.js";

const PNG_PREFIX = "data:image/png;base64,";
const MAX_MASK_CHARS = 2000000;

function isNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
}

// The optional realism choices of ONE item (wheel or point). We copy them only when they exist.
function realismFields(raw) {
    const fields = {};

    if (typeof raw.harmonize === "boolean") {
        fields.harmonize = raw.harmonize;
    }
    if (isNumber(raw.light)) {
        fields.light = clamp(Math.round(raw.light), -20, 20);
    }
    return fields;
}

function cleanWheel(raw) {
    if (!Number.isInteger(raw.productId) || !isNumber(raw.cx) || !isNumber(raw.cy) ||
        !isNumber(raw.r) || raw.r <= 0) {
        return null;
    }

    const squash = isNumber(raw.squash) ? Math.min(1, Math.max(0.7, raw.squash)) : 1;
    const spin = isNumber(raw.spin) ? ((raw.spin % 360) + 360) % 360 : 0;

    return Object.assign(
        { type: "wheel", productId: raw.productId, cx: raw.cx, cy: raw.cy, r: raw.r, squash: squash, spin: spin },
        realismFields(raw)
    );
}

function cleanPoint(raw) {
    if (!Number.isInteger(raw.productId) || !isNumber(raw.ax) || !isNumber(raw.ay) ||
        !isNumber(raw.bx) || !isNumber(raw.by)) {
        return null;
    }

    const p = pointFromClicks({ x: raw.ax, y: raw.ay }, { x: raw.bx, y: raw.by });

    return Object.assign(
        {
            type: "point",
            productId: raw.productId,
            ax: p.ax,
            ay: p.ay,
            bx: p.bx,
            by: p.by,
            flip: raw.flip === true
        },
        realismFields(raw)
    );
}

function cleanArea(raw, type) {
    if (!Number.isInteger(raw.productId)) {
        return null;
    }

    // A mask must be a PNG data URL of a sane size. Anything else becomes "not painted yet".
    let maskPng = "";
    if (typeof raw.maskPng === "string" && raw.maskPng.length <= MAX_MASK_CHARS &&
        raw.maskPng.startsWith(PNG_PREFIX)) {
        maskPng = raw.maskPng;
    }

    return { type: type, productId: raw.productId, maskPng: maskPng };
}

function cleanItem(raw) {
    if (raw === null || typeof raw !== "object") {
        return null;
    }
    if (raw.type === "wheel") {
        return cleanWheel(raw);
    }
    if (raw.type === "point") {
        return cleanPoint(raw);
    }
    if (raw.type === "tint" || raw.type === "wrap") {
        return cleanArea(raw, raw.type);
    }
    return null; // unknown types are dropped
}

// Copies the saved settings and items into the design object. Returns how many items were loaded.
export function applyLayout(design, saved) {
    if (saved === null || typeof saved !== "object" || saved.version !== 1 || !Array.isArray(saved.items)) {
        return 0;
    }

    if (saved.settings && typeof saved.settings === "object") {
        if (isNumber(saved.settings.matchLight)) {
            design.settings.matchLight = clamp(Math.round(saved.settings.matchLight), -20, 20);
        }
        if (isNumber(saved.settings.shadow)) {
            design.settings.shadow = clamp(Math.round(saved.settings.shadow), 0, 100);
        }
        if (typeof saved.settings.outputRealism === "boolean") {
            design.settings.outputRealism = saved.settings.outputRealism;
        }
    }

    let count = 0;
    saved.items.forEach(function (raw) {
        const item = cleanItem(raw);
        if (item) {
            design.items.push(item);
            count += 1;
        }
    });
    return count;
}