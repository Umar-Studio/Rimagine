// The Realism box: Match light, Shadow, and the Harmonize on/off switch.
// The two sliders are saved with the design (design.settings). The switch is only for looking.

export function createRealismPanel({ design, onEdited, onToggle }) {
    const matchInput = document.getElementById("matchLightRange");
    const matchValue = document.getElementById("matchLightValue");
    const shadowInput = document.getElementById("shadowRange");
    const shadowValue = document.getElementById("shadowValue");
    const toggle = document.getElementById("harmonizeToggle");

    function showValues() {
        const match = design.settings.matchLight;
        matchValue.textContent = (match > 0 ? "+" : "") + match;
        shadowValue.textContent = design.settings.shadow;
    }

    // Put the saved values into the sliders (used after a layout is loaded)
    function refresh() {
        matchInput.value = design.settings.matchLight;
        shadowInput.value = design.settings.shadow;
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

    toggle.addEventListener("change", onToggle);

    return {
        refresh: refresh,
        isEnabled: function () {
            return toggle.checked;
        }
    };
}