// Pure math for placing products.
// No canvas and no page here: numbers in, numbers out.

// Distance between two points {x, y}
export function distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

// ---------- Wheel tool ----------

// The first click is the centre, the second click is on the edge of the metal rim
export function wheelFromClicks(centre, edge) {
    return { cx: centre.x, cy: centre.y, r: distance(centre, edge) };
}

// How much to scale the rim image so that it is exactly one rim diameter (2 × r) wide and tall.
// (Squash is applied later, on the Group, so it stays horizontal on screen.)
export function wheelScale(r, imageWidth, imageHeight) {
    return { scaleX: (2 * r) / imageWidth, scaleY: (2 * r) / imageHeight };
}

// ---------- Two-Point tool ----------

// Takes the two clicks in ANY order and returns them as A (left) and B (right)
export function pointFromClicks(first, second) {
    const left = first.x <= second.x ? first : second;
    const right = first.x <= second.x ? second : first;
    return { ax: left.x, ay: left.y, bx: right.x, by: right.y };
}

// Everything the renderer needs to draw a Two-Point item
export function pointGeometry(item, imageWidth) {
    const length = distance({ x: item.ax, y: item.ay }, { x: item.bx, y: item.by });

    return {
        length: length,
        scale: length / imageWidth,                                          // one scale keeps the aspect ratio
        angle: Math.atan2(item.by - item.ay, item.bx - item.ax) * 180 / Math.PI, // radians to degrees
        centre: { x: (item.ax + item.bx) / 2, y: (item.ay + item.by) / 2 }
    };
}