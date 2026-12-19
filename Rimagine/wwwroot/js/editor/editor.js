// Rimagine editor
// Rule: the UI changes the design object. render() draws it.
// We never read positions back from canvas objects.

import {
    wheelScale, pointGeometry, distance, clamp, handlesOf, hasHandles,
    insideWheel, distanceToSegment, moveHandle, moveBody, limitDelta
} from "./placement.js";
import { createWheelTool, createPointTool, createAreaTool } from "./tools.js";
import { createItemsPanel } from "./items-panel.js";
import { createAreaPanel } from "./area-panel.js";
import { createRealismPanel } from "./realism-panel.js";
import {
    CATEGORY, TWO_POINT_CATEGORIES, AREA_CATEGORIES, AREA_TYPES,
    AREA_TYPE_BY_CATEGORY, MAX_DECALS, itemsOfCategory, itemUsesRealism
} from "./slots.js";
import {
    createMaskCanvas, maskCanvasFromImage, clearMask, colourLayerFromMask, createTilePattern
} from "./area.js";
import { WRAP_COLOUR_PASSES, WRAP_TEXTURE_PASSES, WRAP_TEXTURE_TILE } from "./wrap-style.js";
import {
    HARMONIZE, measureLuminance, measureRegionLuminance, harmonizeProduct,
    ringTexture, ringOpacity, dropShadow
} from "./harmonize.js";
import { EXPORT, makeCaption, scaledCopy, canvasToBlob, downloadBlob } from "./export.js";
import { createCompare } from "../compare.js";
import { saveLayout, saveResult, loadLayout } from "./api.js";
import { applyLayout } from "./layout.js";

const MAX_DISPLAY_WIDTH = 1100; // the photo is never shown wider than this on screen
const HANDLE_HIT_PX = 16;       // tap area of a dot (16 px each side = 32 px wide, the manual asks for 28+)
const BODY_HIT_PX = 18;         // how close to a Two-Point item a click must be to grab it
const AUTOSAVE_DELAY_MS = 1500; // wait this long after the last change before saving
const RETRY_DELAY_MS = 5000;    // try again after a failed save
const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

// What the banner asks for, for each kind of painted area
const AREA_PROMPTS = {
    tint: "Paint the glass of the car. Use the Eraser to fix mistakes. Press Done (or Esc) when you are finished.",
    wrap: "Paint the body panels you want to wrap. Skip the windows, wheels and lights. Use the Eraser to fix mistakes. Press Done (or Esc) when you are finished."
};

const root = document.getElementById("editorRoot");
const banner = document.getElementById("banner");
const status = document.getElementById("editorStatus");
const notice = document.getElementById("editorNotice");
const saveStatus = document.getElementById("saveStatus");

// The "finish" buttons and the comparison window
const compareButton = document.getElementById("compareButton");
const exportButton = document.getElementById("exportButton");
const previewButton = document.getElementById("previewButton");
const finishStatus = document.getElementById("finishStatus");
const shareButton = document.getElementById("shareButton");
const shareBox = document.getElementById("shareBox");
const shareLink = document.getElementById("shareLink");
const copyLinkButton = document.getElementById("copyLinkButton");
const whatsappButton = document.getElementById("whatsappButton");
const compareBox = document.getElementById("compareBox");
const compareModalElement = document.getElementById("compareModal");

// Bootstrap's own script (loaded by the layout) opens and closes the window
const compareModal = window.bootstrap
    ? window.bootstrap.Modal.getOrCreateInstance(compareModalElement)
    : null;

// Which way the car in the photo faces: "left" or "right" (saved with the design record)
const carFacing = root.dataset.facing;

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
    settings: { matchLight: 0, shadow: 40, outputRealism: true },
    items: []
};

let activeTool = null;      // the tool that is running now (or null)
let toolSerial = 0;         // changes whenever a tool stops, so a slow start can notice it is outdated
let areaSession = null;     // while painting: { item, canvas } (canvas = the hidden working mask)
let drag = null;            // the dot or item that is being dragged now (or null)
let showHandles = true;     // switched off while the final picture is made
let composing = false;      // true while the final picture (Export, Compare, Share) is made
let carPhoto = null;        // the car photo (an <img>), used to measure the light around a product
let carLuminance = null;    // the average brightness of the whole car photo (0 to 255), measured once
let loading = 0;            // how many pictures are still loading (the export waits for 0)

// ---------- 2) The canvas (the VIEW) ----------
const canvas = new fabric.Canvas("editorCanvas", {
    selection: false,          // no drag-select box
    preserveObjectStacking: true,
    renderOnAddRemove: false   // we call renderAll() ourselves
});

// ---------- 3) Pictures we keep ready ----------
const imageCache = new Map();

// Returns the loaded image, or null while it is still loading.
// When loading finishes, the editor redraws itself.
function getImage(url) {
    let entry = imageCache.get(url);

    if (!entry) {
        const element = new Image();
        entry = { element: element, ready: false };
        loading += 1;

        element.onload = function () {
            entry.ready = true;
            loading -= 1;
            render();
        };
        element.onerror = function () {
            loading -= 1; // it failed: we stop waiting for it
        };

        element.src = url;
        imageCache.set(url, entry);
    }

    return entry.ready ? entry.element : null;
}

// Width and height of an <img> or a <canvas>
function sizeOf(source) {
    return {
        w: source.naturalWidth || source.width,
        h: source.naturalHeight || source.height
    };
}

// The saved mask picture of an area item (loaded once from its PNG text)
const maskCache = new WeakMap(); // item -> { png, source }

function savedMask(item) {
    if (!item.maskPng) {
        return null; // nothing painted yet
    }

    const cached = maskCache.get(item);
    if (cached && cached.png === item.maskPng) {
        return cached.source; // null while the picture is still loading
    }

    const entry = { png: item.maskPng, source: null };
    maskCache.set(item, entry);
    loading += 1;

    const image = new Image();
    image.onload = function () {
        entry.source = image;
        loading -= 1;
        render();
    };
    image.onerror = function () {
        loading -= 1;
    };
    image.src = item.maskPng;

    return null;
}

// The mask to draw with: the live working mask while painting, otherwise the saved one
function maskSourceFor(item) {
    if (areaSession && areaSession.item === item) {
        return areaSession.canvas;
    }
    return savedMask(item);
}

// Texture patterns are made once per texture and tile size
const patternCache = new Map();

// What to fill a wrap with: a colour text, a texture pattern, or null (not ready / not valid)
function wrapFill(product, maskWidth) {
    if (product.imageUrl) {
        const texture = getImage(product.imageUrl);
        if (!texture) {
            return null; // still loading
        }

        const tileWidth = Math.max(8, Math.round(maskWidth * WRAP_TEXTURE_TILE));
        const key = product.imageUrl + "|" + tileWidth;
        if (!patternCache.has(key)) {
            patternCache.set(key, createTilePattern(texture, tileWidth));
        }
        return patternCache.get(key);
    }

    return HEX_COLOUR.test(product.color || "") ? product.color : null;
}

// ---------- Auto-realism: who gets it, and which light do we match? ----------

// Is realism allowed right now?
//  - while looking at the editor: the view switch decides (not saved)
//  - while making Export / Compare / Share: the saved "output" choice decides
function realismAllowed() {
    if (carLuminance === null) {
        return false;
    }
    return composing ? design.settings.outputRealism !== false : realismPanel.isEnabled();
}

// Does THIS item get realism? (allowed right now AND the item's own choice)
function realismFor(item) {
    return realismAllowed() && itemUsesRealism(item, catalog);
}

// The brightness of the photo where a product will sit (a square around its centre), or of the whole photo
function referenceLuminance(centreX, centreY, size) {
    if (HARMONIZE.lightReference === "local" && carPhoto) {
        return measureRegionLuminance(carPhoto, centreX, centreY, size);
    }
    return carLuminance;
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

    const harmonize = realismFor(item);

    // Layer 2: the rim. With realism it is prepared at the size it is drawn (light, soft edge, grain).
    const source = harmonize
        ? harmonizeProduct({
            image: element,
            width: 2 * item.r,
            height: 2 * item.r,
            reference: referenceLuminance(item.cx, item.cy, item.r * 2.8),
            matchLight: design.settings.matchLight + (item.light || 0)
        })
        : element;

    const size = sizeOf(source);
    const scale = wheelScale(item.r, size.w, size.h);
    const rim = new fabric.Image(source, {
        originX: "center",
        originY: "center",
        left: 0,
        top: 0,
        scaleX: scale.scaleX,
        scaleY: scale.scaleY,
        angle: item.spin
    });

    const parts = [rim];

    // H3: an inner shadow ring, so the rim looks sunk into the wheel arch
    if (harmonize) {
        const opacity = ringOpacity(design.settings.shadow);
        if (opacity > 0.01) {
            const ring = ringTexture(opacity);
            parts.push(new fabric.Image(ring, {
                originX: "center",
                originY: "center",
                left: 0,
                top: 0,
                scaleX: (2 * item.r) / ring.width,
                scaleY: (2 * item.r) / ring.height
            }));
        }
    }

    // The Group squashes the (already spun) rim sideways, so the squash stays horizontal on screen.
    // The clip circle (radius r) keeps the rim inside the wheel.
    // objectCaching is off: no second resampling, so the rim stays sharp.
    const group = new fabric.Group(parts, {
        scaleX: item.squash,
        scaleY: 1,
        objectCaching: false,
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

    // H5: we never improve a picture by enlarging it, so we warn when the original is too small
    if (2 * item.r > element.naturalWidth) {
        renderWarnings.add("A rim image is only " + element.naturalWidth +
            " px wide but the wheel on the photo is about " + Math.round(2 * item.r) +
            " px, so it may look blurry. Use a bigger PNG.");
    }
};

// Two-Point items: spoiler, lips, diffuser, mirror caps, decals
renderers.point = function (item) {
    const product = catalog.get(item.productId);
    if (!product || !product.imageUrl) {
        renderWarnings.add("Product removed: a product used in this design is no longer in the shop.");
        return;
    }

    const element = getImage(product.imageUrl);
    if (!element) {
        return; // still loading
    }

    // The size it will be drawn at (the length comes from the two clicks, the height keeps the proportions)
    const natural = pointGeometry(item, element.naturalWidth);
    const drawnHeight = element.naturalHeight * (natural.length / element.naturalWidth);

    const harmonize = realismFor(item);

    const source = harmonize
        ? harmonizeProduct({
            image: element,
            width: natural.length,
            height: drawnHeight,
            reference: referenceLuminance(natural.centre.x, natural.centre.y, Math.max(40, natural.length * 1.2)),
            matchLight: design.settings.matchLight + (item.light || 0)
        })
        : element;

    const size = sizeOf(source);
    const g = pointGeometry(item, size.w);

    // Product PNGs face right, so mirror them for left-facing cars.
    // Decals are the exception: their text and logos must never read backwards.
    // The Flip button (item.flip) turns the automatic choice around.
    const autoMirror = carFacing === "left" && product.category !== CATEGORY.Decal;

    const options = {
        originX: "center",
        originY: "center",
        left: g.centre.x,
        top: g.centre.y,
        scaleX: g.scale,
        scaleY: g.scale,           // same scale on both axes: the shape is never stretched
        angle: g.angle,
        flipX: autoMirror !== (item.flip === true),
        objectCaching: false,      // no second resampling, so the picture stays sharp
        selectable: false,
        evented: false
    };

    // H3: a soft drop shadow (never for decals: a sticker is flat).
    // nonScaling: the numbers are in photo pixels, not in the picture's own pixels.
    if (harmonize && product.category !== CATEGORY.Decal) {
        const shadow = dropShadow(design.settings.shadow);
        if (shadow) {
            options.shadow = new fabric.Shadow({
                color: shadow.color,
                blur: shadow.blur,
                offsetX: 0,
                offsetY: shadow.offsetY,
                nonScaling: true
            });
        }
    }

    canvas.add(new fabric.Image(source, options));

    // H5: warn when the original is too small
    if (natural.length > element.naturalWidth) {
        renderWarnings.add("The image of " + product.name + " is only " + element.naturalWidth +
            " px wide but it is drawn about " + Math.round(natural.length) +
            " px wide, so it may look blurry. Use a bigger PNG.");
    }
};

// Draws a colour layer over the whole photo, once per "pass" (each pass has its own blend mode)
function addAreaLayer(layer, passes) {
    passes.forEach(function (pass) {
        canvas.add(new fabric.Image(layer, {
            left: 0,
            top: 0,
            originX: "left",
            originY: "top",
            scaleX: design.photo.w / layer.width,   // the mask is smaller than the photo: stretch it back
            scaleY: design.photo.h / layer.height,
            opacity: pass.opacity,
            globalCompositeOperation: pass.mode,
            objectCaching: false,
            selectable: false,
            evented: false
        }));
    });
}

// Window tint: black, only where the mask is painted, at the product's strength
renderers.tint = function (item) {
    const product = catalog.get(item.productId);
    if (!product) {
        renderWarnings.add("Product removed: a product used in this design is no longer in the shop.");
        return;
    }
    if (typeof product.tint !== "number") {
        return;
    }

    const source = maskSourceFor(item);
    if (!source) {
        return; // nothing painted yet, or still loading
    }

    addAreaLayer(colourLayerFromMask(source, "#000000"), [
        { mode: "source-over", opacity: product.tint / 100 }
    ]);
};

// Wrap / paint: a colour (or a texture), only where the mask is painted, blended with the photo
renderers.wrap = function (item) {
    const product = catalog.get(item.productId);
    if (!product) {
        renderWarnings.add("Product removed: a product used in this design is no longer in the shop.");
        return;
    }

    const source = maskSourceFor(item);
    if (!source) {
        return; // nothing painted yet, or still loading
    }

    const maskWidth = source.naturalWidth || source.width;
    const fill = wrapFill(product, maskWidth);
    if (!fill) {
        return; // the texture is still loading (or the colour is not valid)
    }

    const passes = product.imageUrl ? WRAP_TEXTURE_PASSES : WRAP_COLOUR_PASSES;
    addAreaLayer(colourLayerFromMask(source, fill), passes);
};

// The two dots of every item (the selected item gets bigger, blue dots and a line between them)
function drawHandles() {
    const zoom = canvas.getZoom();
    const selected = itemsPanel.getSelected();

    design.items.forEach(function (item) {
        if (!hasHandles(item)) {
            return; // area items have no dots
        }

        const isSelected = item === selected;
        const h = handlesOf(item);

        if (isSelected) {
            canvas.add(new fabric.Line([h.first.x, h.first.y, h.second.x, h.second.y], {
                stroke: "#0ea5e9",
                strokeWidth: 1.5 / zoom,
                selectable: false,
                evented: false
            }));
        }

        [h.first, h.second].forEach(function (point) {
            canvas.add(new fabric.Circle({
                left: point.x,
                top: point.y,
                radius: (isSelected ? 8 : 6) / zoom,
                fill: isSelected ? "#0ea5e9" : "#ffffff",
                stroke: isSelected ? "#ffffff" : "#475569",
                strokeWidth: 2 / zoom,
                originX: "center",
                originY: "center",
                selectable: false,
                evented: false
            }));
        });
    });
}

function drawItem(item) {
    const draw = renderers[item.type];
    if (draw) {
        draw(item);
    }
}

function isAreaItem(item) {
    return AREA_TYPES.includes(item.type);
}

// Redraw everything from the design object
function render() {
    // remove every object (the background photo is not an object, so it stays)
    canvas.getObjects().slice().forEach(function (obj) {
        canvas.remove(obj);
    });

    renderWarnings = new Set();

    // area items first, in the order of AREA_TYPES (wrap, then tint), so they lie UNDER the products
    AREA_TYPES.forEach(function (type) {
        design.items.filter(function (item) {
            return item.type === type;
        }).forEach(drawItem);
    });
    design.items.filter(function (item) {
        return !isAreaItem(item);
    }).forEach(drawItem);

    // dots are hidden while a tool is running (and while the final picture is made)
    if (showHandles && !activeTool) {
        drawHandles();
    }

    if (activeTool) {
        activeTool.drawGuides();
    }

    notice.textContent = Array.from(renderWarnings).join(" ");
    canvas.renderAll();
}

// While dragging or painting, the mouse can fire many events per frame: draw at most once per frame
let renderQueued = false;
function requestRender() {
    if (renderQueued) {
        return;
    }
    renderQueued = true;
    requestAnimationFrame(function () {
        renderQueued = false;
        render();
    });
}

// A change that adds or removes items: redraw the canvas, rebuild the list, and save
function commit() {
    // the item we are painting was removed (✕ or Reset all): end the tool first
    if (areaSession && design.items.indexOf(areaSession.item) === -1) {
        stopTool();
    }

    render();
    itemsPanel.refresh();
    scheduleSave();
}

// A change of values only (sliders, flip, switches): redraw and save
function edited() {
    render();
    scheduleSave();
}

const itemsPanel = createItemsPanel({
    design: design,
    catalog: catalog,
    onChange: commit,
    onEdited: edited,
    onSelect: render,
    onEditArea: function (item) {
        startAreaTool(item);
    }
});

const areaPanel = createAreaPanel({
    onClear: clearArea,
    onDone: function () {
        stopTool();
    }
});

// Match light, Shadow and the output choice are saved with the design; the view switch only changes what we SEE
const realismPanel = createRealismPanel({
    design: design,
    onEdited: edited,
    onToggle: render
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

// ---------- 6) Autosave ----------
let autosaveEnabled = false; // switched on only after the saved layout was loaded safely
let saveTimer = null;
let saving = false;
let dirty = false;           // true = there are changes that are not on the server yet
let saveAgain = false;

function setSaveStatus(text, cssClass) {
    saveStatus.textContent = text;
    saveStatus.className = "small me-3 " + (cssClass || "text-muted");
}

function timeNow() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Every change restarts the timer. Only after 1.5 s of quiet do we save (debounce).
function scheduleSave() {
    if (!autosaveEnabled) {
        return;
    }
    dirty = true;
    setSaveStatus("Unsaved changes…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, AUTOSAVE_DELAY_MS);
}

async function saveNow() {
    clearTimeout(saveTimer);

    if (saving) {
        saveAgain = true; // a save is already running; save once more when it ends
        return;
    }

    saving = true;
    dirty = false; // any change from now on sets it to true again
    setSaveStatus("Saving…");

    const result = await saveLayout(
        root.dataset.saveUrl,
        Number(root.dataset.designId),
        JSON.stringify(design)
    );

    saving = false;

    if (result.ok) {
        if (saveAgain) {
            saveAgain = false;
            saveNow();
            return;
        }
        if (!dirty) {
            setSaveStatus("All changes saved ✓ " + timeNow(), "text-success");
        }
        return;
    }

    dirty = true;
    if (result.expired) {
        setSaveStatus("Not saved: your login expired.", "text-danger");
        setBanner("Your login expired, so changes are not being saved. Open the Login page in a new tab, log in, then come back here. Your work is still on this screen.", "danger");
    } else {
        setSaveStatus("Not saved (" + result.error + "). Trying again…", "text-danger");
    }
    saveTimer = setTimeout(saveNow, RETRY_DELAY_MS);
}

// Warn before closing the tab if something is not saved yet
window.addEventListener("beforeunload", function (event) {
    if (dirty || saving) {
        event.preventDefault();
        event.returnValue = "";
    }
});

// ---------- 7) Loading: photo first, then the saved layout ----------
async function loadSavedLayout() {
    const result = await loadLayout(root.dataset.layoutUrl);

    if (!result.ok) {
        const reason = result.expired
            ? "Your login expired. Reload the page and log in again."
            : "The saved layout could not be loaded.";
        setBanner(reason + " Autosave is OFF, so your saved work is not overwritten.", "danger");
        setSaveStatus("Autosave is off", "text-danger");
        return;
    }

    if (result.layout) {
        const count = applyLayout(design, result.layout);
        realismPanel.refresh(); // put the saved values into the controls
        itemsPanel.refresh();
        render();
        setSaveStatus(count > 0 ? "Saved layout loaded" : "No changes yet");
    } else {
        setSaveStatus("No changes yet");
    }

    autosaveEnabled = true;
}

// Load the car photo first, then hand it to Fabric
function loadPhoto(url) {
    const element = new Image();

    element.onload = function () {
        design.photo.w = element.naturalWidth;
        design.photo.h = element.naturalHeight;

        // H1: how bright is this photo? (measured once). We also keep the photo to measure the light around a product.
        carPhoto = element;
        carLuminance = measureLuminance(element);

        const photo = new fabric.Image(element, {
            originX: "left",
            originY: "top",
            selectable: false,
            evented: false
        });

        canvas.setBackgroundImage(photo, function () {
            fitCanvas();
            render();
            loadSavedLayout();
        });
    };

    element.onerror = function () {
        setBanner("The car photo could not be loaded.", "danger");
    };

    element.src = url;
}

// ---------- 8) Tools and the slot rule ----------
function stopTool() {
    toolSerial += 1; // any tool that is still starting up is now outdated
    if (activeTool) {
        activeTool.cancel(); // this calls onToolFinished below, which sets activeTool to null
    }
}

// Runs when a tool ends (finished or cancelled)
function onToolFinished(message, item) {
    activeTool = null;
    areaSession = null;
    areaPanel.hide();
    setBanner(message);

    if (item && design.items.indexOf(item) !== -1) {
        itemsPanel.select(item);
    }
    render(); // also removes the helper shapes
}

function runTool(createTool, product) {
    stopTool();

    activeTool = createTool({
        canvas: canvas,
        design: design,
        product: product,
        setPrompt: function (text) {
            setBanner(text);
        },
        onChange: commit,
        onFinished: onToolFinished
    });

    activeTool.start();
    render(); // hides the dots while the tool is running
}

// ----- the Area tool (tint and wrap) -----

function loadMaskImage(png) {
    return new Promise(function (resolve) {
        const image = new Image();
        image.onload = function () {
            resolve(image);
        };
        image.onerror = function () {
            resolve(null);
        };
        image.src = png;
    });
}

// The hidden working canvas: empty for a new area, or the saved picture for an existing one
async function prepareMaskCanvas(item) {
    if (!item.maskPng) {
        return createMaskCanvas(design.photo.w, design.photo.h);
    }

    const image = await loadMaskImage(item.maskPng);
    return image ? maskCanvasFromImage(image) : null;
}

// A stroke just ended: the item has the new PNG text
function onAreaStrokeEnd() {
    const item = areaSession.item;

    // keep this mask ready, so the layer does not flicker when the tool closes
    maskCache.set(item, { png: item.maskPng, source: areaSession.canvas });

    itemsPanel.refresh(); // "not painted yet" may have changed
    render();
    scheduleSave();
}

function clearArea() {
    if (!areaSession) {
        return;
    }
    if (!confirm("Clear the whole painted area?")) {
        return;
    }

    const item = areaSession.item;
    clearMask(areaSession.canvas);
    item.maskPng = "";
    maskCache.set(item, { png: "", source: null });

    itemsPanel.refresh();
    render();
    scheduleSave();
}

async function startAreaTool(item) {
    stopTool();
    const serial = toolSerial;

    const maskCanvas = await prepareMaskCanvas(item);
    if (serial !== toolSerial) {
        return; // the user did something else while the mask was loading
    }
    if (!maskCanvas) {
        setBanner("The saved area could not be read.", "danger");
        return;
    }

    areaSession = { item: item, canvas: maskCanvas };

    activeTool = createAreaTool({
        canvas: canvas,
        design: design,
        item: item,
        maskCanvas: maskCanvas,
        getBrush: areaPanel.getBrush,
        prompt: AREA_PROMPTS[item.type],
        setPrompt: function (text) {
            setBanner(text);
        },
        onPainted: requestRender,
        onStrokeEnd: onAreaStrokeEnd,
        onFinished: onToolFinished
    });

    activeTool.start();
    areaPanel.show();
    render(); // hides the dots while painting
}

// Slot rule: one product per category. Another product of the same category takes its place.
function swapProducts(items, product) {
    items.forEach(function (item) {
        item.productId = product.id;
    });
    commit();
}

function chooseWheel(product) {
    const wheels = itemsOfCategory(design, catalog, CATEGORY.Wheels);

    if (wheels.length > 0) {
        stopTool();
        swapProducts(wheels, product);
        setBanner("Rim changed to " + product.name + ". To place the wheels again, remove them with ✕ first.");
        return;
    }

    runTool(createWheelTool, product);
}

function choosePointProduct(product) {
    const existing = itemsOfCategory(design, catalog, product.category);

    // Decals are the exception: up to 3 are allowed
    if (product.category === CATEGORY.Decal) {
        if (existing.length >= MAX_DECALS) {
            stopTool();
            setBanner("A car can have up to " + MAX_DECALS + " decals. Remove one with ✕ first.", "warning");
            return;
        }
        runTool(createPointTool, product);
        return;
    }

    if (existing.length > 0) {
        stopTool();
        swapProducts(existing, product);
        setBanner(product.name + " replaced the old one. To place it again, remove it with ✕ first.");
        return;
    }

    runTool(createPointTool, product);
}

function chooseAreaProduct(product) {
    const existing = itemsOfCategory(design, catalog, product.category);

    // Slot rule: the product (strength, colour or texture) changes, the painted area stays
    if (existing.length > 0) {
        stopTool();
        swapProducts(existing, product);
        itemsPanel.select(existing[0]);
        setBanner(product.name + " replaced the old one. To change the painted area, press “Paint / edit area”.");
        return;
    }

    const item = { type: AREA_TYPE_BY_CATEGORY[product.category], productId: product.id, maskPng: "" };
    design.items.push(item);
    commit();
    startAreaTool(item);
}

function chooseProduct(product) {
    if (product.category === CATEGORY.Wheels) {
        chooseWheel(product);
    } else if (TWO_POINT_CATEGORIES.includes(product.category)) {
        choosePointProduct(product);
    } else if (AREA_CATEGORIES.includes(product.category)) {
        chooseAreaProduct(product);
    } else {
        stopTool();
        setBanner("Selected: " + product.name + ". The tool for this category comes in the next days.");
    }
}

// ---------- 9) Finish: Compare, Export, Save preview, Share ----------
let busy = false;       // one job at a time
let compareUrl = null;  // the temporary address of the "after" picture (freed when the window closes)

function setFinishStatus(text, cssClass) {
    finishStatus.textContent = text;
    finishStatus.className = "small ms-2 " + (cssClass || "text-muted");
}

// Runs one job (compose, export...) with the buttons switched off, and shows a message if it fails
async function withBusy(message, task) {
    if (busy) {
        return;
    }

    busy = true;
    const buttons = [compareButton, exportButton, previewButton, shareButton];
    buttons.forEach(function (b) {
        b.disabled = true;
    });
    setFinishStatus(message);

    try {
        await task();
    } catch (error) {
        setFinishStatus(error.message || "Something went wrong.", "text-danger");
    } finally {
        busy = false;
        buttons.forEach(function (b) {
            b.disabled = false;
        });
    }
}

// Waits until every picture has finished loading (at most 8 seconds)
async function waitForPictures() {
    const started = Date.now();
    while (loading > 0 && Date.now() - started < 8000) {
        await new Promise(function (resolve) {
            setTimeout(resolve, 100);
        });
    }
    return loading === 0;
}

// Draws the design at the FULL resolution of the photo: no dots, with the "Preview" caption.
// Realism follows the saved "output" choice (settings.outputRealism) and each item's own choice.
// Returns a canvas with exactly the photo's pixels.
async function composeImage() {
    if (!design.photo.w) {
        throw new Error("The car photo is not loaded yet.");
    }

    stopTool();

    // make sure every picture is loaded before we draw the final image
    render();
    if (!(await waitForPictures())) {
        throw new Error("Some pictures are still loading. Please try again in a moment.");
    }

    // From here on there is NO "await", so the browser never shows the temporary big canvas.
    const saved = {
        zoom: canvas.getZoom(),
        width: canvas.getWidth(),
        height: canvas.getHeight(),
        retina: canvas.enableRetinaScaling
    };

    composing = true;
    showHandles = false;

    let output;
    try {
        // no extra pixels for sharp screens: we want exactly the photo's pixels
        canvas.enableRetinaScaling = false;

        // the canvas at 1:1 with the photo
        canvas.setZoom(1);
        canvas.setDimensions({ width: design.photo.w, height: design.photo.h });

        render();
        canvas.add(makeCaption(design.photo.w, design.photo.h));
        canvas.renderAll();

        output = canvas.toCanvasElement(1); // a copy: this is the exported picture
    } finally {
        // put everything back EXACTLY as it was
        composing = false;
        showHandles = true;
        canvas.enableRetinaScaling = saved.retina;
        canvas.setZoom(saved.zoom);
        canvas.setDimensions({ width: saved.width, height: saved.height });
        render(); // this also removes the caption from the visible canvas
    }

    return output;
}

async function exportImage() {
    await withBusy("Preparing the image…", async function () {
        const full = await composeImage();
        const blob = await canvasToBlob(full, "image/jpeg", EXPORT.jpegQuality);
        downloadBlob(blob, "rimagine-design-" + root.dataset.designId + ".jpg");
        setFinishStatus("Image exported ✓ " + timeNow() + " (" + full.width + " × " + full.height + " px)", "text-success");
    });
}

async function showCompare() {
    await withBusy("Preparing the comparison…", async function () {
        if (!compareModal) {
            throw new Error("The comparison window is not available on this page.");
        }

        const full = await composeImage();
        const small = scaledCopy(full, EXPORT.resultMaxSide); // a smaller copy is enough for the screen
        const blob = await canvasToBlob(small, "image/jpeg", EXPORT.resultQuality);

        if (compareUrl) {
            URL.revokeObjectURL(compareUrl);
        }
        compareUrl = URL.createObjectURL(blob);

        createCompare(compareBox, root.dataset.photoUrl, compareUrl);
        compareModal.show();
        setFinishStatus("");
    });
}

// A short pause (used while we wait for a running save)
function pause(milliseconds) {
    return new Promise(function (resolve) {
        setTimeout(resolve, milliseconds);
    });
}

// Makes sure every change is on the server (the share page reads the SAVED layout)
async function flushSave() {
    clearTimeout(saveTimer);

    while (saving) {
        await pause(100); // a save is running: wait for it
    }

    if (dirty) {
        await saveNow();
    }

    if (dirty) {
        throw new Error("Your latest changes could not be saved. Please try again in a moment.");
    }
}

// Draws the final picture and sends it to the server (the share page shows it)
async function uploadPreview() {
    const full = await composeImage();
    const small = scaledCopy(full, EXPORT.resultMaxSide);

    const result = await saveResult(
        root.dataset.resultUrl,
        Number(root.dataset.designId),
        small.toDataURL("image/jpeg", EXPORT.resultQuality)
    );

    if (!result.ok) {
        throw new Error(result.expired
            ? "Your login expired. Log in again, then try again."
            : "The preview was not saved: " + result.error);
    }
}

async function savePreview() {
    await withBusy("Saving the preview…", async function () {
        await uploadPreview();
        setFinishStatus("Preview saved ✓ " + timeNow(), "text-success");
    });
}

// Share: save the latest changes, save the preview, then show the link and the WhatsApp button
async function shareDesign() {
    await withBusy("Preparing the share link…", async function () {
        await flushSave();
        await uploadPreview();

        // The link uses the address you are using now. (On your PC's network address, a phone can open it.)
        const link = new URL(root.dataset.shareUrl, window.location.origin).href;
        shareLink.value = link;

        const message = "Here is a preview of your car with the new parts:";
        whatsappButton.href = "https://wa.me/?text=" + encodeURIComponent(message + " " + link);

        shareBox.classList.remove("d-none");
        setFinishStatus("Share link ready ✓ " + timeNow(), "text-success");
    });
}

// Copy the link. The modern way needs HTTPS or localhost; on plain http we use the older way.
async function copyShareLink() {
    shareLink.focus();
    shareLink.select();
    shareLink.setSelectionRange(0, shareLink.value.length);

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(shareLink.value);
        } else if (!document.execCommand("copy")) {
            throw new Error("copy failed");
        }
        setFinishStatus("Link copied ✓", "text-success");
    } catch (error) {
        setFinishStatus("The link is selected. Press Ctrl + C to copy it.", "text-warning");
    }
}

compareButton.addEventListener("click", showCompare);
exportButton.addEventListener("click", exportImage);
previewButton.addEventListener("click", savePreview);
shareButton.addEventListener("click", shareDesign);
copyLinkButton.addEventListener("click", copyShareLink);

// When the comparison window closes, free the memory of the temporary picture
compareModalElement.addEventListener("hidden.bs.modal", function () {
    compareBox.innerHTML = "";
    if (compareUrl) {
        URL.revokeObjectURL(compareUrl);
        compareUrl = null;
    }
});

// ---------- 10) Dragging dots and items (our own hit testing) ----------

// Is there a dot under point p? Returns { item, which } or null.
function findHandleAt(p) {
    const reach = HANDLE_HIT_PX / canvas.getZoom();

    // the selected item first, then the others from top to bottom
    const order = design.items.slice().reverse();
    const selected = itemsPanel.getSelected();
    const selectedIndex = selected ? order.indexOf(selected) : -1;
    if (selectedIndex !== -1) {
        order.splice(selectedIndex, 1);
        order.unshift(selected);
    }

    for (const item of order) {
        if (!hasHandles(item)) {
            continue; // area items have no dots
        }

        const h = handlesOf(item);
        if (distance(p, h.first) <= reach) {
            return { item: item, which: "first" };
        }
        if (distance(p, h.second) <= reach) {
            return { item: item, which: "second" };
        }
    }
    return null;
}

// A Two-Point item is thin, so we also accept clicks near it (at least half of its drawn height)
function pointReach(item, zoom) {
    let reach = BODY_HIT_PX / zoom;

    const product = catalog.get(item.productId);
    const entry = product && product.imageUrl ? imageCache.get(product.imageUrl) : null;
    if (entry && entry.ready) {
        const g = pointGeometry(item, entry.element.naturalWidth);
        reach = Math.max(reach, (entry.element.naturalHeight * g.scale) / 2);
    }
    return reach;
}

// Is there an item under point p? (the top-most one wins; area items are chosen from the list)
function findBodyAt(p) {
    const zoom = canvas.getZoom();

    for (const item of design.items.slice().reverse()) {
        if (item.type === "wheel") {
            if (insideWheel(item, p)) {
                return item;
            }
        } else if (item.type === "point") {
            const a = { x: item.ax, y: item.ay };
            const b = { x: item.bx, y: item.by };
            if (distanceToSegment(p, a, b) <= pointReach(item, zoom)) {
                return item;
            }
        }
    }
    return null;
}

// Change the NUMBERS in the design object, then redraw
function applyDrag(p) {
    if (drag.kind === "handle") {
        const inside = { x: clamp(p.x, 0, design.photo.w), y: clamp(p.y, 0, design.photo.h) };
        drag.which = moveHandle(drag.item, drag.which, inside);
    } else {
        const d = limitDelta(
            drag.snapshot,
            p.x - drag.start.x,
            p.y - drag.start.y,
            design.photo.w,
            design.photo.h
        );
        moveBody(drag.item, drag.snapshot, d.dx, d.dy);
    }

    drag.moved = true;
    requestRender();
}

canvas.on("mouse:down", function (opt) {
    // ignore right/middle buttons; while a tool is running, the tool owns the mouse
    const isLeftButton = opt.e.button === undefined || opt.e.button === 0;
    if (activeTool || !isLeftButton) {
        return;
    }

    const p = canvas.getPointer(opt.e); // already in PHOTO pixels

    const handle = findHandleAt(p);
    if (handle) {
        itemsPanel.select(handle.item);
        drag = { kind: "handle", item: handle.item, which: handle.which, moved: false };
        return;
    }

    const item = findBodyAt(p);
    if (item) {
        itemsPanel.select(item);
        drag = { kind: "body", item: item, start: p, snapshot: Object.assign({}, item), moved: false };
        return;
    }

    itemsPanel.select(null); // clicked on empty space
});

canvas.on("mouse:move", function (opt) {
    if (activeTool) {
        return;
    }

    const p = canvas.getPointer(opt.e);

    if (drag) {
        applyDrag(p);
        return;
    }

    // hover feedback
    if (findHandleAt(p)) {
        canvas.setCursor("grab");
    } else if (findBodyAt(p)) {
        canvas.setCursor("move");
    }
});

canvas.on("mouse:up", function () {
    if (!drag) {
        return;
    }

    const moved = drag.moved;
    drag = null;

    if (moved) {
        render();
        scheduleSave();
    }
});

// ---------- 11) Wire everything ----------

// The side panel announces a product choice
document.addEventListener("product:selected", function (event) {
    const product = catalog.get(event.detail.id);
    if (product) {
        chooseProduct(product);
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
window.rimagine = {
    design: design,
    render: render,
    commit: commit,
    savePreview: savePreview,
    info: function () {
        return { carLuminance: carLuminance, loading: loading };
    }
};

realismPanel.refresh();
itemsPanel.refresh();
loadPhoto(root.dataset.photoUrl);