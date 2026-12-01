// Rimagine editor
// Rule: the UI changes the design object. render() draws it.
// We never read positions back from canvas objects.

import { wheelScale } from "./placement.js";
import { createWheelTool } from "./tools.js";
import { createItemsPanel } from "./items-panel.js";

const MAX_DISPLAY_WIDTH = 1100; // the photo is never shown wider than this on screen
const CATEGORY = { Wheels: 1 }; // must match ProductCategory.cs

const root = document.getElementById("editorRoot");
const banner = document.getElementById("banner");
const status = document.getElementById("editorStatus");
const notice = document.getElementById("editorNotice");

// All products (active or not), embedded in the page by the server
const catalog = new Map(
    JSON.parse(document.getElementById("productData").textContent).map(function (p) {
        return [p.id, p];
    })
);

// ---------- 1) The design object (the MODEL) ----------
// Coordinates inside are always in ORIGINAL PHOTO PIXELS.
const design = {
    version: 1,
    photo: { w: 0, h: 0 },
    settings: { matchLight: 0, shadow: 40 },
    items: []
};

let activeTool = null; // the click tool that is running now (or null)

// ---------- 2) The canvas (the VIEW) ----------
const canvas = new fabric.Canvas("editorCanvas", {
    selection: false,          // no drag-select box
    preserveObjectStacking: true,
    renderOnAddRemove: false   // we call renderAll() ourselves
});

// ---------- 3) Product images (loaded once, then reused) ----------
const imageCache = new Map();

// Returns the loaded image, or null while it is still loading.
// When loading finishes, the editor redraws itself.
function getImage(url) {
    let entry = imageCache.get(url);

    if (!entry) {
        const element = new Image();
        entry = { element: element, ready: false };
        element.onload = function () {
            entry.ready = true;
            render();
        };
        element.src = url;
        imageCache.set(url, entry);
    }

    return entry.ready ? entry.element : null;
}

// ---------- 4) Renderers: one small function per item type ----------
let renderWarnings = new Set(); // messages found while drawing (shown under the canvas)

const renderers = {};

renderers.wheel = function (item) {
    const product = catalog.get(item.productId);
    if (!product || !product.imageUrl) {
        renderWarnings.add("Product removed: a product used in this design is no longer in the shop.");
        return;
    }

    // Layer 1: a dark disc that hides the old rim
    canvas.add(new fabric.Circle({
        left: item.cx,
        top: item.cy,
        radius: item.r,
        fill: "#111111",
        opacity: 0.95,
        originX: "center",
        originY: "center",
        selectable: false,
        evented: false
    }));

    const element = getImage(product.imageUrl);
    if (!element) {
        return; // still loading; render() runs again when the image is ready
    }

    // Layer 2: the new rim, spun by "spin"
    const scale = wheelScale(item.r, element.naturalWidth, element.naturalHeight);
    const rim = new fabric.Image(element, {
        originX: "center",
        originY: "center",
        left: 0,
        top: 0,
        scaleX: scale.scaleX,
        scaleY: scale.scaleY,
        angle: item.spin
    });

    // The Group squashes the (already spun) rim sideways, so the squash stays horizontal on screen.
    // The clip circle (radius r) keeps the rim inside the wheel.
    const group = new fabric.Group([rim], {
        scaleX: item.squash,
        scaleY: 1,
        selectable: false,
        evented: false,
        clipPath: new fabric.Circle({
            left: item.cx,
            top: item.cy,
            radius: item.r,
            originX: "center",
            originY: "center",
            absolutePositioned: true
        })
    });
    group.setPositionByOrigin(new fabric.Point(item.cx, item.cy), "center", "center");
    group.setCoords();
    canvas.add(group);

    if (2 * item.r > element.naturalWidth) {
        renderWarnings.add("A rim image is only " + element.naturalWidth +
            " px wide but the wheel on the photo is about " + Math.round(2 * item.r) +
            " px, so it may look blurry. Use a bigger PNG.");
    }
};

// Redraw everything from the design object
function render() {
    // remove every object (the background photo is not an object, so it stays)
    canvas.getObjects().slice().forEach(function (obj) {
        canvas.remove(obj);
    });

    renderWarnings = new Set();

    design.items.forEach(function (item) {
        const draw = renderers[item.type];
        if (draw) {
            draw(item);
        }
    });

    if (activeTool) {
        activeTool.drawGuides();
    }

    notice.textContent = Array.from(renderWarnings).join(" ");
    canvas.renderAll();
}

// A change that adds or removes items: redraw the canvas AND rebuild the list
function commit() {
    render();
    itemsPanel.refresh();
}

const itemsPanel = createItemsPanel({
    design: design,
    catalog: catalog,
    onChange: commit,
    onEdited: render
});

// ---------- 5) Helpers ----------
function setBanner(text, type) {
    banner.className = "alert alert-" + (type || "info") + " py-2";
    banner.textContent = text;
}

function showStatus() {
    const zoomPercent = Math.round(canvas.getZoom() * 100);
    status.textContent = "Photo " + design.photo.w + " × " + design.photo.h +
        " px · Display zoom " + zoomPercent + "%";
}

// Scale the canvas so the photo fits the available width
function fitCanvas() {
    if (!design.photo.w) {
        return;
    }

    const displayWidth = Math.min(root.clientWidth, MAX_DISPLAY_WIDTH);
    const zoom = displayWidth / design.photo.w;

    canvas.setZoom(zoom);
    canvas.setDimensions({
        width: design.photo.w * zoom,
        height: design.photo.h * zoom
    });
    showStatus();
}

// Load the car photo first, then hand it to Fabric
function loadPhoto(url) {
    const element = new Image();

    element.onload = function () {
        design.photo.w = element.naturalWidth;
        design.photo.h = element.naturalHeight;

        const photo = new fabric.Image(element, {
            originX: "left",
            originY: "top",
            selectable: false,
            evented: false
        });

        canvas.setBackgroundImage(photo, function () {
            fitCanvas();
            render();
        });
    };

    element.onerror = function () {
        setBanner("The car photo could not be loaded.", "danger");
    };

    element.src = url;
}

// ---------- 6) Tools ----------
function stopTool() {
    if (activeTool) {
        activeTool.cancel(); // this calls onFinished below, which sets activeTool to null
    }
}

function startWheelTool(product) {
    stopTool();

    activeTool = createWheelTool({
        canvas: canvas,
        design: design,
        product: product,
        setPrompt: function (text) {
            setBanner(text);
        },
        onChange: commit,
        onFinished: function (message) {
            activeTool = null;
            setBanner(message);

            const firstWheel = design.items.find(function (i) {
                return i.type === "wheel";
            });
            if (firstWheel) {
                itemsPanel.select(firstWheel);
            }
            render(); // also removes the helper shapes
        }
    });

    activeTool.start();
}

function chooseWheel(product) {
    const wheels = design.items.filter(function (i) {
        return i.type === "wheel";
    });

    if (wheels.length > 0) {
        // Slot rule: only one rim product per car. Swap it on the wheels that are already placed.
        stopTool();
        wheels.forEach(function (w) {
            w.productId = product.id;
        });
        commit();
        setBanner("Rim changed to " + product.name + ". To place the wheels again, remove them with ✕ first.");
        return;
    }

    startWheelTool(product);
}

// ---------- 7) Wire everything ----------

// The side panel announces a product choice
document.addEventListener("product:selected", function (event) {
    const product = catalog.get(event.detail.id);
    if (!product) {
        return;
    }

    if (product.category === CATEGORY.Wheels) {
        chooseWheel(product);
    } else {
        stopTool();
        setBanner("Selected: " + product.name + ". The tool for this category comes in the next days.");
    }
});

// Esc stops the running tool
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        stopTool();
    }
});

// Re-fit when the window size changes (wait until the user stops resizing)
let resizeTimer = null;
window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
        fitCanvas();
        render();
    }, 150);
});

// TEMPORARY: lets us try things in the browser console
window.rimagine = { design: design, render: render, commit: commit };

itemsPanel.refresh();
loadPhoto(root.dataset.photoUrl);