// The Area tool's small control box: Brush / Eraser, size, Clear area, Done.
export function createAreaPanel({ onClear, onDone }) {
    const box = document.getElementById("areaTools");
    const brushButton = document.getElementById("brushButton");
    const eraserButton = document.getElementById("eraserButton");
    const sizeInput = document.getElementById("brushSize");
    const sizeValue = document.getElementById("brushSizeValue");
    const clearButton = document.getElementById("clearMask");
    const doneButton = document.getElementById("doneArea");

    // The tool reads this live object, so it always sees the current values
    const brush = { erase: false, size: Number(sizeInput.value) };

    function showMode() {
        brushButton.className = "btn btn-sm " + (brush.erase ? "btn-outline-primary" : "btn-primary");
        eraserButton.className = "btn btn-sm " + (brush.erase ? "btn-primary" : "btn-outline-primary");
    }

    brushButton.addEventListener("click", function () {
        brush.erase = false;
        showMode();
    });

    eraserButton.addEventListener("click", function () {
        brush.erase = true;
        showMode();
    });

    sizeInput.addEventListener("input", function () {
        brush.size = Number(sizeInput.value);
        sizeValue.textContent = brush.size;
    });

    clearButton.addEventListener("click", onClear);
    doneButton.addEventListener("click", onDone);

    return {
        show: function () {
            brush.erase = false; // always start with the Brush
            showMode();
            box.classList.remove("d-none");
        },
        hide: function () {
            box.classList.add("d-none");
        },
        getBrush: function () {
            return brush;
        }
    };
}