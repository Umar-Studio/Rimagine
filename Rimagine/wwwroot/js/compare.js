// The Compare slider: two stacked pictures, and a range input that decides how much of the top one shows.
// No library. Used by the editor now, and by the public share page tomorrow.

// Builds the slider inside "container".
export function createCompare(container, beforeUrl, afterUrl, beforeLabel = "Before", afterLabel = "After") {
    container.innerHTML = "";
    container.classList.add("compare");

    // the bottom picture: the original
    const before = document.createElement("img");
    before.className = "compare-before";
    before.src = beforeUrl;
    before.alt = beforeLabel;
    before.draggable = false;

    // the top picture: the edited one (we cut away its left part with clip-path)
    const after = document.createElement("img");
    after.className = "compare-after";
    after.src = afterUrl;
    after.alt = afterLabel;
    after.draggable = false;

    // the white line and its round knob
    const divider = document.createElement("div");
    divider.className = "compare-divider";

    const labelBefore = document.createElement("span");
    labelBefore.className = "compare-label compare-label-before";
    labelBefore.textContent = beforeLabel;

    const labelAfter = document.createElement("span");
    labelAfter.className = "compare-label compare-label-after";
    labelAfter.textContent = afterLabel;

    // an invisible range input over everything: it receives the mouse, the finger and the keyboard
    const range = document.createElement("input");
    range.type = "range";
    range.className = "compare-range";
    range.min = "0";
    range.max = "100";
    range.value = "50";
    range.setAttribute("aria-label", "Compare " + beforeLabel + " and " + afterLabel);

    function update() {
        const percent = Number(range.value);
        after.style.clipPath = "inset(0 0 0 " + percent + "%)"; // show the edited picture to the right of the line
        divider.style.left = percent + "%";
    }

    range.addEventListener("input", update);
    update();

    container.append(before, after, divider, labelBefore, labelAfter, range);
}

// Any element like <div data-compare-before="..." data-compare-after="..."> becomes a slider by itself.
function initAll() {
    document.querySelectorAll("[data-compare-before]").forEach(function (element) {
        createCompare(
            element,
            element.dataset.compareBefore,
            element.dataset.compareAfter,
            element.dataset.compareBeforeLabel || "Before",
            element.dataset.compareAfterLabel || "After"
        );
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
} else {
    initAll();
}