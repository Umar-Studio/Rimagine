document.addEventListener("DOMContentLoaded", function () {
    var category = document.getElementById("Category");
    var imageBox = document.getElementById("imageBox");
    var tintBox = document.getElementById("tintBox");
    var wrapBox = document.getElementById("wrapBox");

    function update() {
        var value = category.value; // "" or "1" to "8"
        tintBox.classList.toggle("d-none", value !== "7");
        wrapBox.classList.toggle("d-none", value !== "8");
        imageBox.classList.toggle("d-none", value === "7");
    }

    category.addEventListener("change", update);
    update();
});