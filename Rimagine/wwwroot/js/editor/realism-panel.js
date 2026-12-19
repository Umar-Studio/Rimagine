// The Realism box: Match light, Shadow, the output choice, and the Harmonize on/off switch.
// Match light, Shadow and the output choice are saved with the design (design.settings).
// The view switch is only for looking at the screen.

export function createRealismPanel({ design, onEdited, onToggle }) {
    const matchInput = document.getElementById("matchLightRange");
    const matchValue = document.getElementById("matchLightValue");
    const shadowInput = document.getElementById("shadowRange");
    const shadowValue = document.getElementById("shadowValue");
    const toggle = document.getElementById("harmonizeToggle");
    const outputToggle = document.getElementById("outputRealismToggle");

    function showValues() {
        const match = design.settings.matchLight;
        matchValue.textContent = (match > 0 ? "+" : "") + match;
        shadowValue.textContent = design.settings.shadow;
    }

    // Put the saved values into the controls (used after a layout is loaded)
    function refresh() {
        matchInput.value = design.settings.matchLight;
        shadowInput.value = design.settings.shadow;
        outputToggle.checked = design.settings.outputRealism !== false;
        showValues();
    }

    matchInput.addEventListener("input", function () {
        design.settings.matchLight = Number(matchInput.value);
        showValues();
        onEdited();
    });

    shadowInput.addEventListener("input", function () {
        design.settings.shadow = Number(shadowInput.value);
        showValues();
        onEdited();
    });

    // Export, Compare and Share: realistic or plain?
    outputToggle.addEventListener("change", function () {
        design.settings.outputRealism = outputToggle.checked;
        onEdited();
    });

    toggle.addEventListener("change", onToggle);

    return {
        refresh: refresh,
        isEnabled: function () {
            return toggle.checked;
        }
    };
}