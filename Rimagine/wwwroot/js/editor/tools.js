// Click tools for the editor.
// A tool is a small state machine: it waits for clicks, tells the user what to click next
// (through setPrompt), and adds items to the design object.

import { wheelFromClicks, distance } from "./placement.js";

const MIN_RIM_RADIUS = 10; // in photo pixels; a smaller circle is surely a mistake

export function createWheelTool({ canvas, design, product, setPrompt, onChange, onFinished }) {
    let step = "centre1";   // centre1 -> edge -> centre2
    let centre1 = null;     // first click: centre of the front wheel
    let rimRadius = 0;      // measured from the second click
    let pointer = null;     // mouse position while we wait for the edge click
    let placed = 0;         // how many wheels were placed
    let guides = [];        // temporary helper shapes (they are NOT part of the design)

    // ----- the design object changes here (the model) -----
    function addWheel(cx, cy, r) {
        design.items.push({
            type: "wheel",
            productId: product.id,
            cx: cx,
            cy: cy,
            r: r,
            squash: 1,
            spin: 0
        });
        placed += 1;
        onChange();
    }

    // ----- helper shapes that guide the user's eye -----
    function makeDot(point) {
        const zoom = canvas.getZoom(); // dividing by zoom keeps the size constant on screen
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

    // Called by the editor at the end of every render()
    function drawGuides() {
        guides.forEach(function (g) {
            canvas.remove(g);
        });
        guides = [];

        if (step === "edge" && centre1) {
            const zoom = canvas.getZoom();
            guides.push(makeDot(centre1));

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

    // ----- mouse handlers -----
    function onMouseDown(opt) {
        // ignore right and middle mouse buttons (touch events have no button)
        if (opt.e.button !== undefined && opt.e.button !== 0) {
            return;
        }

        // already converted to PHOTO pixels by Fabric
        const p = canvas.getPointer(opt.e);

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
            addWheel(p.x, p.y, rimRadius); // same size as the first wheel
            cleanup();
            onFinished("Both wheels placed. Fine-tune them with the Squash and Spin sliders.");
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

    // ----- start and stop -----
    function start() {
        canvas.on("mouse:down", onMouseDown);
        canvas.on("mouse:move", onMouseMove);
        canvas.defaultCursor = "crosshair";
        canvas.hoverCursor = "crosshair";
        setPrompt("Click the CENTRE of the front wheel.");
    }

    function cleanup() {
        canvas.off("mouse:down", onMouseDown);
        canvas.off("mouse:move", onMouseMove);
        canvas.defaultCursor = "default";
        canvas.hoverCursor = "default";

        guides.forEach(function (g) {
            canvas.remove(g);
        });
        guides = [];
        canvas.requestRenderAll();
    }

    function cancel() {
        cleanup();
        if (placed === 0) {
            onFinished("Wheel tool cancelled. Pick a rim to start again.");
        } else {
            onFinished("One wheel placed. To place both again, remove it with ✕ and pick the rim again.");
        }
    }

    return { start: start, cancel: cancel, drawGuides: drawGuides };
}