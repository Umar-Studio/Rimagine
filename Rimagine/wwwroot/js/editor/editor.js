// Rimagine editor
// Rule: the UI changes the design object. render() draws it.
// We never read positions back from canvas objects.

const MAX_DISPLAY_WIDTH = 1100; // the photo is never shown wider than this on screen

const root = document.getElementById("editorRoot");
const banner = document.getElementById("banner");
const status = document.getElementById("editorStatus");

// ---------- 1) The design object (the MODEL) ----------
// Coordinates inside are always in ORIGINAL PHOTO PIXELS.
const design = {
    version: 1,
    photo: { w: 0, h: 0 },
    settings: { matchLight: 0, shadow: 40 },
    items: []
};

// The product the shopkeeper picked in the side panel
let selectedProduct = null;

// ---------- 2) The canvas (the VIEW) ----------
const canvas = new fabric.Canvas("editorCanvas", {
    selection: false,          // no drag-select box
    preserveObjectStacking: true,
    renderOnAddRemove: false   // we call renderAll() ourselves
});

// ---------- 3) Renderers: one small function per item type ----------
// Day 3 and Day 4 will add: wheel, point. Week 3 adds: tint, wrap.
const renderers = {};

// TEMPORARY (today's experiment, we remove it on Day 3)
renderers.marker = function (item) {
    canvas.add(new fabric.Circle({
        left: item.x,
        top: item.y,
        radius: item.r,
        fill: "rgba(239, 68, 68, 0.6)",
        originX: "center",
        originY: "center",
        selectable: false,
        evented: false
    }));
};

// Redraw everything from the design object
function render() {
    // remove every object (the background photo is not an object, so it stays)
    canvas.getObjects().slice().forEach(function (obj) {
        canvas.remove(obj);
    });

    design.items.forEach(function (item) {
        const draw = renderers[item.type];
        if (draw) {
            draw(item);
        }
    });

    canvas.renderAll();
}

// ---------- 4) Helpers ----------
function setBanner(text, type) {
    banner.className = "alert alert-" + (type || "info") + " py-2";
    banner.textContent = text;
}

function showStatus(extra) {
    const zoomPercent = Math.round(canvas.getZoom() * 100);
    status.textContent = "Photo " + design.photo.w + " × " + design.photo.h +
        " px · Display zoom " + zoomPercent + "%" + (extra ? " · " + extra : "");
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
    canvas.renderAll();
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

// ---------- 5) Wire everything ----------

// The side panel announces a product choice
document.addEventListener("product:selected", function (event) {
    selectedProduct = event.detail;
    setBanner("Selected: " + selectedProduct.name + ". The placing tools arrive in the next days.");
});

// TEMPORARY: show where you click, in PHOTO pixels (we use this idea for the tools on Day 3)
canvas.on("mouse:down", function (opt) {
    const p = canvas.getPointer(opt.e);
    showStatus("Last click at photo pixel (" + Math.round(p.x) + ", " + Math.round(p.y) + ")");
});

// Re-fit when the window size changes (wait until the user stops resizing)
let resizeTimer = null;
window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitCanvas, 150);
});

// TEMPORARY: lets us try things in the browser console
window.rimagine = { design: design, render: render };

loadPhoto(root.dataset.photoUrl);