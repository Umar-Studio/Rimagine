// Click tools for the editor.
// A tool is a small state machine: it waits for clicks, tells the user what to click next
// (through setPrompt), and adds items to the design object.

import { wheelFromClicks, pointFromClicks, distance, MIN_RIM_RADIUS } from "./placement.js";
import { paintSegment, maskToPng } from "./area.js";

const MIN_POINT_LENGTH = 20; // photo pixels; two clicks closer than this are surely a mistake
// ---------- small helpers shared by the tools ----------

// A blue dot that keeps the same size on screen, whatever the zoom
function makeDot(canvas, point) {
    const zoom = canvas.getZoom();
    return new fabric.Circle({
        left: point.x,
        top: point.y,
        radius: 6 / zoom,
        fill: "#0ea5e9",
        stroke: "#ffffff",
        strokeWidth: 2 / zoom,
        originX: "center",
        originY: "center",
        selectable: false,
        evented: false
    });
}

function setCrosshair(canvas, on) {
    const cursor = on ? "crosshair" : "default";
    canvas.defaultCursor = cursor;
    canvas.hoverCursor = cursor;
}

function removeShapes(canvas, shapes) {
    shapes.forEach(function (shape) {
        canvas.remove(shape);
    });
}

// Ignore right and middle mouse buttons (touch events have no button)
function isLeftClick(opt) {
    return opt.e.button === undefined || opt.e.button === 0;
}

// ======================================================
// Wheel tool: centre of front wheel, rim edge, centre of rear wheel
// ======================================================
export function createWheelTool({ canvas, design, product, setPrompt, onChange, onFinished }) {
    let step = "centre1";   // centre1 -> edge -> centre2 -> done
    let centre1 = null;     // first click: centre of the front wheel
    let rimRadius = 0;      // measured from the second click
    let pointer = null;     // mouse position while we wait for the edge click
    let firstWheel = null;  // the first wheel item we added
    let placed = 0;         // how many wheels were placed
    let guides = [];        // temporary helper shapes (NOT part of the design)

    function addWheel(cx, cy, r) {
        const item = { type: "wheel", productId: product.id, cx: cx, cy: cy, r: r, squash: 1, spin: 0 };
        design.items.push(item);
        if (firstWheel === null) {
            firstWheel = item;
        }
        placed += 1;
        onChange();
    }

    // Called by the editor at the end of every render()
    function drawGuides() {
        removeShapes(canvas, guides);
        guides = [];

        if (step === "edge" && centre1) {
            const zoom = canvas.getZoom();
            guides.push(makeDot(canvas, centre1));

            if (pointer) {
                guides.push(new fabric.Circle({
                    left: centre1.x,
                    top: centre1.y,
                    radius: distance(centre1, pointer),
                    fill: "transparent",
                    stroke: "#0ea5e9",
                    strokeWidth: 2 / zoom,
                    strokeDashArray: [8 / zoom, 6 / zoom],
                    originX: "center",
                    originY: "center",
                    selectable: false,
                    evented: false
                }));
            }
        }

        guides.forEach(function (g) {
            canvas.add(g);
        });
    }

    function onMouseDown(opt) {
        if (!isLeftClick(opt)) {
            return;
        }
        const p = canvas.getPointer(opt.e); // already in PHOTO pixels

        if (step === "centre1") {
            centre1 = { x: p.x, y: p.y };
            pointer = null;
            step = "edge";
            setPrompt("Click the OUTER EDGE of the metal rim (not the rubber tyre).");
            drawGuides();
            canvas.requestRenderAll();
        } else if (step === "edge") {
            const wheel = wheelFromClicks(centre1, p);

            if (wheel.r < MIN_RIM_RADIUS) {
                setPrompt("That is too close to the centre. Click the OUTER EDGE of the metal rim.");
                return;
            }

            rimRadius = wheel.r;
            step = "centre2";
            addWheel(wheel.cx, wheel.cy, wheel.r);
            setPrompt("Click the CENTRE of the rear wheel. (Press Esc to stop with one wheel.)");
        } else if (step === "centre2") {
            step = "done";
            addWheel(p.x, p.y, rimRadius); // same size as the first wheel
            cleanup();
            onFinished("Both wheels placed. Fine-tune them with the Squash and Spin sliders.", firstWheel);
        }
    }

    function onMouseMove(opt) {
        if (step !== "edge") {
            return;
        }
        pointer = canvas.getPointer(opt.e);
        drawGuides();
        canvas.requestRenderAll();
    }

    function start() {
        canvas.on("mouse:down", onMouseDown);
        canvas.on("mouse:move", onMouseMove);
        setCrosshair(canvas, true);
        setPrompt("Click the CENTRE of the front wheel.");
    }

    function cleanup() {
        canvas.off("mouse:down", onMouseDown);
        canvas.off("mouse:move", onMouseMove);
        setCrosshair(canvas, false);
        removeShapes(canvas, guides);
        guides = [];
        canvas.requestRenderAll();
    }

    function cancel() {
        step = "done";
        cleanup();
        if (placed === 0) {
            onFinished("Wheel tool cancelled. Pick a rim to start again.", null);
        } else {
            onFinished("One wheel placed. To place both again, remove it with ✕ and pick the rim again.", firstWheel);
        }
    }

    return { start: start, cancel: cancel, drawGuides: drawGuides };
}

// ======================================================
// Two-Point tool: left end, right end
// (spoiler, front lip, rear diffuser, mirror caps, decals)
// ======================================================
export function createPointTool({ canvas, design, product, setPrompt, onChange, onFinished }) {
    let step = "left";      // left -> right -> done
    let pointA = null;      // first click
    let pointer = null;     // mouse position while we wait for the second click
    let guides = [];

    function drawGuides() {
        removeShapes(canvas, guides);
        guides = [];

        if (step === "right" && pointA) {
            const zoom = canvas.getZoom();
            guides.push(makeDot(canvas, pointA));

            if (pointer) {
                guides.push(new fabric.Line([pointA.x, pointA.y, pointer.x, pointer.y], {
                    stroke: "#0ea5e9",
                    strokeWidth: 2 / zoom,
                    strokeDashArray: [8 / zoom, 6 / zoom],
                    selectable: false,
                    evented: false
                }));
            }
        }

        guides.forEach(function (g) {
            canvas.add(g);
        });
    }

    function onMouseDown(opt) {
        if (!isLeftClick(opt)) {
            return;
        }
        const p = canvas.getPointer(opt.e);

        if (step === "left") {
            pointA = { x: p.x, y: p.y };
            pointer = null;
            step = "right";
            setPrompt("Click where the RIGHT end should go.");
            drawGuides();
            canvas.requestRenderAll();
        } else if (step === "right") {
            if (distance(pointA, p) < MIN_POINT_LENGTH) {
                setPrompt("The two points are too close. Click where the RIGHT end should go.");
                return;
            }

            const points = pointFromClicks(pointA, p); // A is always the left one
            const item = {
                type: "point",
                productId: product.id,
                ax: points.ax,
                ay: points.ay,
                bx: points.bx,
                by: points.by
            };

            step = "done";
            design.items.push(item);
            cleanup();
            onChange();
            onFinished("Placed " + product.name + ". If it looks backwards, the car facing of this design may be wrong.", item);
        }
    }

    function onMouseMove(opt) {
        if (step !== "right") {
            return;
        }
        pointer = canvas.getPointer(opt.e);
        drawGuides();
        canvas.requestRenderAll();
    }

    function start() {
        canvas.on("mouse:down", onMouseDown);
        canvas.on("mouse:move", onMouseMove);
        setCrosshair(canvas, true);
        setPrompt("Click where the LEFT end should go.");
    }

    function cleanup() {
        canvas.off("mouse:down", onMouseDown);
        canvas.off("mouse:move", onMouseMove);
        setCrosshair(canvas, false);
        removeShapes(canvas, guides);
        guides = [];
        canvas.requestRenderAll();
    }

    function cancel() {
        step = "done";
        cleanup();
        onFinished("Tool cancelled. Pick a product to start again.", null);
    }

    return { start: start, cancel: cancel, drawGuides: drawGuides };
}

// ======================================================
// Area tool: paint a mask with a soft Brush and Eraser
// (window tint now, wrap next)
// ======================================================
export function createAreaTool({
    canvas, design, item, maskCanvas, getBrush, prompt,
    setPrompt, onPainted, onStrokeEnd, onFinished
}) {
    const ctx = maskCanvas.getContext("2d");
    let painting = false;   // is the mouse button down?
    let last = null;        // the last painted point, in MASK pixels
    let pointer = null;     // the mouse position in PHOTO pixels (for the brush circle)
    let guides = [];

    // photo pixels -> mask pixels (the mask is smaller than the photo)
    function toMask(p) {
        const k = maskCanvas.width / design.photo.w;
        return { x: p.x * k, y: p.y * k };
    }

    // The brush size is in SCREEN pixels, so we divide by the zoom to get photo pixels
    function brushRadiusInMask() {
        const k = maskCanvas.width / design.photo.w;
        return (getBrush().size / 2 / canvas.getZoom()) * k;
    }

    // The circle that shows where and how big the brush is
    function drawGuides() {
        removeShapes(canvas, guides);
        guides = [];

        if (pointer) {
            const zoom = canvas.getZoom();
            const brush = getBrush();

            guides.push(new fabric.Circle({
                left: pointer.x,
                top: pointer.y,
                radius: brush.size / 2 / zoom,
                fill: "transparent",
                stroke: brush.erase ? "#ef4444" : "#0ea5e9",
                strokeWidth: 1.5 / zoom,
                originX: "center",
                originY: "center",
                selectable: false,
                evented: false
            }));
        }

        guides.forEach(function (g) {
            canvas.add(g);
        });
    }

    // The stroke is finished: save the mask as PNG text in the item (the model)
    function endStroke() {
        if (!painting) {
            return;
        }
        painting = false;
        last = null;

        item.maskPng = maskToPng(maskCanvas);
        onStrokeEnd();
    }

    function onMouseDown(opt) {
        if (!isLeftClick(opt)) {
            return;
        }

        pointer = canvas.getPointer(opt.e);
        painting = true;
        last = toMask(pointer);

        // a single dab at the first point
        paintSegment(ctx, last, last, brushRadiusInMask(), getBrush().erase);
        onPainted();
    }

    function onMouseMove(opt) {
        pointer = canvas.getPointer(opt.e);

        if (painting) {
            const to = toMask(pointer);
            paintSegment(ctx, last, to, brushRadiusInMask(), getBrush().erase);
            last = to;
            onPainted(); // redraw the tint (and the brush circle)
        } else {
            drawGuides();
            canvas.requestRenderAll();
        }
    }

    function onMouseUp() {
        endStroke();
    }

    function start() {
        canvas.on("mouse:down", onMouseDown);
        canvas.on("mouse:move", onMouseMove);
        canvas.on("mouse:up", onMouseUp);
        setCrosshair(canvas, true);
        setPrompt(prompt);
    }

    function cleanup() {
        canvas.off("mouse:down", onMouseDown);
        canvas.off("mouse:move", onMouseMove);
        canvas.off("mouse:up", onMouseUp);
        setCrosshair(canvas, false);
        removeShapes(canvas, guides);
        guides = [];
        canvas.requestRenderAll();
    }

    // Done and Esc both end here: the painted area is kept
    function cancel() {
        endStroke();
        cleanup();
        onFinished("Area saved. To change it later, select it in the list and press “Paint / edit area”.", item);
    }

    return { start: start, cancel: cancel, drawGuides: drawGuides };
}