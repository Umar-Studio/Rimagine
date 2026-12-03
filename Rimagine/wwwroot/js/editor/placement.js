// Pure math for placing products.
// No canvas and no page here: numbers in, numbers out.

export const MIN_RIM_RADIUS = 10; // photo pixels; a smaller rim is surely a mistake

export function distance(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
}

export function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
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
        scale: length / imageWidth,                                              // one scale keeps the aspect ratio
        angle: Math.atan2(item.by - item.ay, item.bx - item.ax) * 180 / Math.PI, // radians to degrees
        centre: { x: (item.ax + item.bx) / 2, y: (item.ay + item.by) / 2 }
    };
}

// ---------- The two dots of every item ----------

// Wheel: first = centre (moves), second = rim edge (resizes).
// Two-Point item: first = left end (A), second = right end (B).
export function handlesOf(item) {
    if (item.type === "wheel") {
        return {
            first: { x: item.cx, y: item.cy },
            second: { x: item.cx + item.r, y: item.cy }
        };
    }
    return {
        first: { x: item.ax, y: item.ay },
        second: { x: item.bx, y: item.by }
    };
}

// Wheels and Two-Point items have two dots. Area items (tint, wrap) have none.
export function hasHandles(item) {
    return item.type === "wheel" || item.type === "point";
}

// Moves ONE dot of an item to point p.
// Returns which dot is being dragged now (for a Two-Point item it can change, see below).
export function moveHandle(item, which, p) {
    if (item.type === "wheel") {
        if (which === "first") {
            item.cx = p.x;
            item.cy = p.y;
        } else {
            item.r = Math.max(MIN_RIM_RADIUS, distance({ x: item.cx, y: item.cy }, p));
        }
        return which;
    }

    if (which === "first") {
        item.ax = p.x;
        item.ay = p.y;
    } else {
        item.bx = p.x;
        item.by = p.y;
    }

    // If A was dragged past B, swap them, so A is always the left end (never upside down)
    if (item.ax > item.bx) {
        const ax = item.ax;
        const ay = item.ay;
        item.ax = item.bx;
        item.ay = item.by;
        item.bx = ax;
        item.by = ay;
        return which === "first" ? "second" : "first";
    }
    return which;
}

// Moves the whole item by (dx, dy), starting from a copy taken when the drag began
export function moveBody(item, start, dx, dy) {
    if (item.type === "wheel") {
        item.cx = start.cx + dx;
        item.cy = start.cy + dy;
    } else {
        item.ax = start.ax + dx;
        item.ay = start.ay + dy;
        item.bx = start.bx + dx;
        item.by = start.by + dy;
    }
}

// Shortens a move so both dots stay inside the photo
export function limitDelta(item, dx, dy, width, height) {
    const h = handlesOf(item);
    const minX = Math.min(h.first.x, h.second.x);
    const maxX = Math.max(h.first.x, h.second.x);
    const minY = Math.min(h.first.y, h.second.y);
    const maxY = Math.max(h.first.y, h.second.y);

    return {
        dx: clamp(dx, -minX, width - maxX),
        dy: clamp(dy, -minY, height - maxY)
    };
}

// ---------- Hit testing: "is this point on that item?" ----------

export function insideWheel(item, p) {
    return distance({ x: item.cx, y: item.cy }, p) <= item.r;
}

// Distance from point p to the line segment between a and b
export function distanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        return distance(p, a);
    }

    // how far along the segment is the closest point (0 = at a, 1 = at b)
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared, 0, 1);
    return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}