//numbers in, numbers out.

// Distance between two points {x, y}
export function distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

// Wheel tool: the first click is the centre, the second click is on the edge of the metal rim
export function wheelFromClicks(centre, edge) {
    return { cx: centre.x, cy: centre.y, r: distance(centre, edge) };
}

// How much to scale the rim image so that it is exactly one rim diameter (2 × r) wide and tall.
// (Squash is applied later, on the Group, so it stays horizontal on screen.)
export function wheelScale(r, imageWidth, imageHeight) {
    return { scaleX: (2 * r) / imageWidth, scaleY: (2 * r) / imageHeight };
}