// The "On this car" list and the controls of the selected item.
// It changes the design object and then asks the editor to redraw.

import { AREA_TYPES, itemUsesRealism } from "./slots.js";

export function createItemsPanel({ design, catalog, onChange, onEdited, onSelect, onEditArea }) {
    const list = document.getElementById("itemsList");
    const emptyText = document.getElementById("itemsEmpty");
    const resetButton = document.getElementById("resetAll");
    const hint = document.getElementById("controlsHint");
    const itemRealism = document.getElementById("itemRealism");
    const itemHarmonize = document.getElementById("itemHarmonize");
    const itemLight = document.getElementById("itemLight");
    const itemLightValue = document.getElementById("itemLightValue");
    const wheelControls = document.getElementById("wheelControls");
    const pointControls = document.getElementById("pointControls");
    const areaControls = document.getElementById("areaControls");
    const areaInfo = document.getElementById("areaInfo");
    const editAreaButton = document.getElementById("editAreaButton");
    const flipButton = document.getElementById("flipButton");
    const squash = document.getElementById("squashRange");
    const squashValue = document.getElementById("squashValue");
    const spin = document.getElementById("spinRange");
    const spinValue = document.getElementById("spinValue");

    let selected = null; // the selected item object (we keep the object, not a number, because numbers shift)

    function isArea(item) {
        return item !== null && AREA_TYPES.includes(item.type);
    }

    // Wheels and Two-Point items can have their own realism choice
    function hasRealism(item) {
        return item !== null && (item.type === "wheel" || item.type === "point");
    }

    function productName(item) {
        const product = catalog.get(item.productId);
        return product ? product.name : "Product removed";
    }

    function formatLight(value) {
        return (value > 0 ? "+" : "") + value;
    }

    // Show the right controls for the selected item
    function showControls() {
        const isWheel = selected !== null && selected.type === "wheel";
        const isPoint = selected !== null && selected.type === "point";
        const area = isArea(selected);

        wheelControls.classList.toggle("d-none", !isWheel);
        pointControls.classList.toggle("d-none", !isPoint);
        areaControls.classList.toggle("d-none", !area);
        itemRealism.classList.toggle("d-none", !hasRealism(selected));
        hint.classList.toggle("d-none", isWheel || isPoint || area);

        if (hasRealism(selected)) {
            const uses = itemUsesRealism(selected, catalog);
            const light = selected.light || 0;

            itemHarmonize.checked = uses;
            itemLight.value = light;
            itemLight.disabled = !uses;
            itemLightValue.textContent = formatLight(light);
        }

        if (isWheel) {
            squash.value = selected.squash;
            squashValue.textContent = Number(selected.squash).toFixed(2);
            spin.value = selected.spin;
            spinValue.textContent = Math.round(selected.spin) + "°";
        }

        if (area) {
            const product = catalog.get(selected.productId);

            let what = "";
            if (product && selected.type === "tint" && typeof product.tint === "number") {
                what = "Strength: " + product.tint + "%";
            } else if (product && selected.type === "wrap") {
                what = product.imageUrl ? "Texture wrap" : "Colour: " + product.color;
            }

            const painted = selected.maskPng ? "" : " · no area painted yet";
            areaInfo.textContent = what + painted;
        }
    }

    // Rebuild the list from the design object
    function refresh() {
        if (selected !== null && design.items.indexOf(selected) === -1) {
            selected = null; // it was removed
        }

        list.innerHTML = "";
        let wheelNumber = 0;

        design.items.forEach(function (item, index) {
            let label = productName(item);
            if (item.type === "wheel") {
                wheelNumber += 1;
                label += " (wheel " + wheelNumber + ")";
            }
            if (isArea(item) && !item.maskPng) {
                label += " (not painted yet)";
            }

            const row = document.createElement("li");
            row.className = "list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                + (item === selected ? " active" : "");
            row.dataset.index = index;

            const text = document.createElement("span");
            text.textContent = label; // textContent, never innerHTML: safe against scripts in names

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "btn btn-sm btn-outline-danger";
            remove.textContent = "✕";
            remove.title = "Remove";
            remove.dataset.action = "remove";

            row.append(text, remove);
            list.append(row);
        });

        emptyText.classList.toggle("d-none", design.items.length > 0);
        showControls();
    }

    // Select an item (or null for "nothing"), then tell the editor so it can redraw the dots
    function select(item) {
        selected = item;
        refresh();
        onSelect();
    }

    function getSelected() {
        return selected;
    }

    // One listener on the stable parent (event delegation)
    list.addEventListener("click", function (event) {
        const row = event.target.closest("li[data-index]");
        if (!row) {
            return;
        }
        const item = design.items[Number(row.dataset.index)];

        if (event.target.closest("[data-action='remove']")) {
            design.items.splice(design.items.indexOf(item), 1);
            onChange();
            return;
        }

        select(item);
    });

    // Realism of THIS item: on/off, and a little extra light
    itemHarmonize.addEventListener("change", function () {
        if (!hasRealism(selected)) {
            return;
        }
        selected.harmonize = itemHarmonize.checked;
        itemLight.disabled = !itemHarmonize.checked;
        onEdited();
    });

    itemLight.addEventListener("input", function () {
        if (!hasRealism(selected)) {
            return;
        }
        selected.light = Number(itemLight.value);
        itemLightValue.textContent = formatLight(selected.light);
        onEdited();
    });

    // Sliders: change the item, then only redraw (do NOT rebuild the sliders while they are dragged)
    squash.addEventListener("input", function () {
        if (selected === null) {
            return;
        }
        selected.squash = Number(squash.value);
        squashValue.textContent = selected.squash.toFixed(2);
        onEdited();
    });

    spin.addEventListener("input", function () {
        if (selected === null) {
            return;
        }
        selected.spin = Number(spin.value);
        spinValue.textContent = Math.round(selected.spin) + "°";
        onEdited();
    });

    flipButton.addEventListener("click", function () {
        if (selected === null || selected.type !== "point") {
            return;
        }
        selected.flip = !selected.flip;
        onEdited();
    });

    editAreaButton.addEventListener("click", function () {
        if (isArea(selected)) {
            onEditArea(selected);
        }
    });

    resetButton.addEventListener("click", function () {
        if (design.items.length === 0) {
            return;
        }
        if (confirm("Remove everything from this car?")) {
            design.items.length = 0;
            onChange();
        }
    });

    return { refresh: refresh, select: select, getSelected: getSelected };
}